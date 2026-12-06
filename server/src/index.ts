import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ZodError} from 'zod';
import {db, rows, execute} from './db.js';
import identity from './identity.js';
import catalogue from './catalog.js';
import admin from './admin.js';
import seller from './seller.js';
import tracking, {deliverEmails} from './buyer-tracking.js';

const isProd = process.env.NODE_ENV === 'production';
const here = path.dirname(fileURLToPath(import.meta.url));
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);

// ---- Fail fast on unsafe production configuration ----
if (isProd) {
  const problems: string[] = [];
  if (!process.env.DB_PASSWORD) problems.push('DB_PASSWORD is empty');
  if (!process.env.CLIENT_ORIGIN) problems.push('CLIENT_ORIGIN is not set (must be the public https:// address of this site)');
  else if (allowedOrigins.some(o => !o.startsWith('https://'))) console.warn('[config] CLIENT_ORIGIN is not https:// — session cookies are marked Secure and will not work over plain http.');
  if (problems.length) { console.error('[config] Refusing to start:\n - ' + problems.join('\n - ')); process.exit(1); }
}

const app = express();
app.disable('x-powered-by');
// Behind nginx / a load balancer set TRUST_PROXY=1 so rate limiting sees the real client IP.
if (process.env.TRUST_PROXY) app.set('trust proxy', /^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY);

app.use(helmet({
  referrerPolicy:{policy:"no-referrer"},
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'connect-src': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': null,
    },
  },
}));
app.use(compression());
app.use(express.json({limit: '1mb'}));
app.use(cookieParser());
app.use(cors({origin: allowedOrigins, credentials: true}));

// State-changing API calls must come from the configured origin (defence in depth on top of SameSite=Strict cookies).
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin.replace(/\/$/, ''))) return res.status(403).json({message: 'Invalid origin'});
  }
  next();
});
app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

app.get('/api/health', async (_req, res) => {
  try {
    await rows('SELECT 1');
    try {
      await rows('SELECT id FROM sellers LIMIT 1');
      await rows('SELECT seller_id FROM orders LIMIT 1');
      await rows('SELECT id FROM buyer_visits LIMIT 1');
      await rows('SELECT order_id FROM order_email_outbox LIMIT 1');
      res.json({ok: true, database: 'connected', seller_migration: 'ready', uptime_s: Math.round(process.uptime())});
    } catch {
      res.status(503).json({ok: false, database: 'connected', seller_migration: 'missing', message: 'Database schema is out of date. Apply server/schema.sql (new install) or the files in server/migrations (upgrade).'});
    }
  } catch {
    res.status(503).json({ok: false, database: 'unavailable', message: 'Check server/.env and the MySQL service.'});
  }
});

app.use('/api/buyer', tracking);
app.use('/api/seller', seller);
void deliverEmails();
setInterval(deliverEmails, 30000).unref();
app.use('/api/auth', identity);
app.use('/api/admin', admin);
app.use('/api', catalogue);
const uploadPath = path.join(here, '../uploads');
app.use('/api/uploads', express.static(uploadPath, {immutable: true, maxAge: '30d', fallthrough: false, setHeaders: res => res.setHeader('Cache-Control', 'public, max-age=2592000, immutable')}));
app.use('/api', (_req, res) => res.status(404).json({message: 'API endpoint not found'}));

// ---- Serve the built React app from the same origin in production ----
const clientDist = path.resolve(here, '../../client/dist');
if (isProd && fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use('/assets', express.static(path.join(clientDist, 'assets'), {immutable: true, maxAge: '1y'}));
  app.use(express.static(clientDist, {maxAge: '1h', index: false}));
  app.get('*', (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(clientDist, 'index.html')); });
} else if (isProd) {
  console.warn('[config] client/dist not found — run "npm run build" before starting in production.');
}

app.use((err: any, _req: any, res: any, _next: any) => {
  if (err instanceof ZodError) return res.status(400).json({message: err.issues.map(x => `${x.path.join('.')}: ${x.message}`).join('; ')});
  if (err?.type === 'entity.parse.failed') return res.status(400).json({message: 'Malformed request body'});
  if (err?.type === 'entity.too.large') return res.status(413).json({message: 'Request body is too large'});
  if (err?.code === 'ER_DUP_ENTRY') return res.status(409).json({message: 'Record already exists (duplicate SKU, email or mobile)'});
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({message: 'Uploaded file is too large'});
  if (err?.name === 'MulterError') return res.status(400).json({message: 'Upload failed: ' + err.message});
  const status = Number(err?.status) || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({message: status >= 500 ? 'An unexpected server error occurred' : err.message});
});

// ---- Housekeeping: purge expired sessions ----
async function purgeSessions() {
  try {
    await execute('DELETE FROM sessions WHERE expires_at<NOW()');
    await execute('DELETE FROM kiosk_sessions WHERE expires_at<NOW()');
  } catch (e: any) { console.warn('[housekeeping] session purge skipped:', e.message); }
}
purgeSessions();
setInterval(purgeSessions, 60 * 60 * 1000).unref();

const port = Number(process.env.PORT || 4000);
const server = app.listen(port, () => console.log(`Vidasha API listening on http://localhost:${port} (${isProd ? 'production' : 'development'})`));

// ---- Graceful shutdown (PM2 / Docker / systemd) ----
let closing = false;
async function shutdown(signal: string) {
  if (closing) return; closing = true;
  console.log(`${signal} received — shutting down`);
  server.close(async () => { try { await db.end(); } catch {} process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', reason => console.error('[unhandledRejection]', reason));
