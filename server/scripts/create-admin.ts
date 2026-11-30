// Creates (or resets the password of) an administrator. Production-safe: no demo data is touched.
//   ADMIN_EMAIL=owner@company.com ADMIN_PASSWORD='a-long-passphrase' npm run create-admin
import bcrypt from 'bcrypt';
import {randomUUID} from 'node:crypto';
import {db, execute} from '../src/db.js';
const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || '');
const name = String(process.env.ADMIN_NAME || 'Vidasha Administrator').trim();
async function main() {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Set ADMIN_EMAIL to a valid e-mail address.');
  if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  await execute('INSERT INTO admins(id,email,name,password_hash) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),password_hash=VALUES(password_hash)', [randomUUID(), email, name, await bcrypt.hash(password, 12)]);
  await execute("DELETE FROM sessions WHERE role='admin' AND user_id IN (SELECT id FROM admins WHERE email=?)", [email]);
  await execute('INSERT IGNORE INTO settings(id) VALUES(1)'); await execute('INSERT IGNORE INTO order_counter(id,seq) VALUES(1,0)');
  console.log(`Administrator ready: ${email}. Remove ADMIN_PASSWORD from your environment now.`);
  await db.end();
}
main().catch(async e => { console.error(e.message); await db.end(); process.exit(1); });
