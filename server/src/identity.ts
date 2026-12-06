import {Router} from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import {z} from 'zod';
import {rows, execute} from './db.js';
import {asyncRoute, auth, clearSession, makeSession, SessionRequest} from './auth.js';
import {fail} from './shared.js';
const router = Router();
// Only failed attempts count towards the limit, so busy sales teams behind one office IP are not locked out.
const limiter = rateLimit({windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false, message: {message: 'Too many attempts. Try again in a few minutes.'}});
const credentials = z.object({email: z.string().trim().toLowerCase().email().max(190), password: z.string().min(1).max(200)});
// Comparing against a dummy hash when the account does not exist keeps response time the same,
// so the login form cannot be used to discover which e-mail addresses are registered.
const DUMMY_HASH = bcrypt.hashSync('vidasha-timing-guard', 12);
async function verify(user: any, password: string) { return bcrypt.compare(password, user?.password_hash || DUMMY_HASH).then(ok => !!user && ok); }

router.post('/admin/login', limiter, asyncRoute(async (req: any, res: any) => {
  const b = credentials.parse(req.body);
  const user = (await rows('SELECT id,name,password_hash FROM admins WHERE email=?', [b.email]))[0];
  if (!await verify(user, b.password)) throw fail(401, 'Invalid email or password');
  await clearSession(req, res, 'admin'); await makeSession(res, user.id, 'admin');
  res.json({role: 'admin', id: user.id, name: user.name});
}));
router.post('/seller/login', limiter, asyncRoute(async (req: any, res: any) => {
  const b = credentials.parse(req.body);
  const user = (await rows('SELECT id,name,email,password_hash,active FROM sellers WHERE email=?', [b.email]))[0];
  if (!await verify(user, b.password)) throw fail(401, 'Invalid email or password');
  if (!user.active) throw fail(403, 'This staff account is disabled. Contact your administrator.');
  await clearSession(req, res, 'seller'); await makeSession(res, user.id, 'seller');
  await execute('UPDATE sellers SET last_login=NOW() WHERE id=?', [user.id]);
  res.json({role: 'seller', id: user.id, name: user.name, email: user.email});
}));
// Legacy buyer login is disabled; sellers sign in with administrator-issued credentials.
router.post('/buyer/login', (_req, res) => res.status(410).json({message: 'Buyer login is disabled. Ask a staff member to assist you.'}));
router.post('/logout', asyncRoute(async (req: any, res: any) => {
  const role = req.query.role;
  if (role !== 'admin' && role !== 'seller') throw fail(400, 'Specify the role to sign out');
  await clearSession(req, res, role); res.json({ok: true});
}));
router.get('/me', auth, asyncRoute(async (req: SessionRequest, res: any) => res.json(req.identity)));
export default router;
