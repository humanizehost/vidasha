import type {Request, Response, NextFunction} from 'express';
import crypto from 'node:crypto';
import {rows, execute} from './db.js';
export type SessionRequest = Request & {sessionToken?: string; visitId?: string; identity?: {id: string; role: 'admin' | 'buyer' | 'seller'; name: string; mobile?: string; email?: string}};
export const cookieName = (role: 'admin' | 'seller' | 'buyer') => `vidasha_${role}_session`;
const legacyCookie = 'vidasha_session';
const SESSION_DAYS = 7;
const hashed = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export async function makeSession(res: Response, id: string, role: 'admin' | 'buyer' | 'seller') {
  const raw = crypto.randomBytes(32).toString('hex');
  // Expiry is computed by MySQL so it always matches the NOW() used to validate it, whatever the server timezone.
  await execute('INSERT INTO sessions(token,role,user_id,expires_at) VALUES(?,?,?,DATE_ADD(NOW(),INTERVAL ? DAY))', [hashed(raw), role, id, SESSION_DAYS]);
  res.cookie(cookieName(role), raw, {httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', maxAge: SESSION_DAYS * 86400000, path: '/'});
}
export async function clearSession(req: Request, res: Response, role: 'admin' | 'seller' | 'buyer') {
  const name = cookieName(role); const raw = req.cookies?.[name];
  if (raw) await execute('DELETE FROM sessions WHERE token=?', [hashed(raw)]);
  res.clearCookie(name, {path: '/'});
  // The old single-role cookie is obsolete. Clearing it cannot sign out a newer independent role session.
  res.clearCookie(legacyCookie, {path: '/'});
}
export async function auth(req: SessionRequest, res: Response, next: NextFunction) {
  try {
    // The protected route selects the role; a cookie from the other role is never trusted.
    const desiredRole = req.baseUrl.startsWith('/api/admin') ? 'admin' : req.baseUrl.startsWith('/api/seller') ? 'seller' : req.query.role === 'admin' ? 'admin' : req.query.role === 'seller' ? 'seller' : null;
    if (!desiredRole) return res.status(400).json({message: 'Specify a valid account role'});
    const raw = req.cookies?.[cookieName(desiredRole)]; if (!raw) return res.status(401).json({message: 'Sign in required'});
    const s = await rows('SELECT role,user_id FROM sessions WHERE token=? AND expires_at>NOW()', [hashed(raw)]);
    if (!s.length || s[0].role !== desiredRole) return res.status(401).json({message: 'Session expired'});
    const role = s[0].role;
    const user = await rows(role === 'admin' ? 'SELECT id,name,email FROM admins WHERE id=?' : role === 'seller' ? 'SELECT id,name,email,active FROM sellers WHERE id=?' : 'SELECT id,name,mobile,blocked FROM buyers WHERE id=?', [s[0].user_id]);
    if (!user.length || user[0].blocked || user[0].active === 0) return res.status(403).json({message: 'Account unavailable or blocked'});
    req.sessionToken = hashed(raw); req.identity = {id: user[0].id, role, name: user[0].name || 'Team member', mobile: user[0].mobile, email: user[0].email}; next();
  } catch (e) { next(e); }
}
export function requireRole(role: 'admin' | 'buyer' | 'seller') { return (req: SessionRequest, res: Response, next: NextFunction) => { if (req.identity?.role !== role) return res.status(403).json({message: 'Access denied'}); next(); }; }
export const asyncRoute = (fn: any) => (req: any, res: any, next: any) => Promise.resolve(fn(req, res, next)).catch(next);
