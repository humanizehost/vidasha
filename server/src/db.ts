import dotenv from 'dotenv';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import mysql, {type PoolConnection} from 'mysql2/promise';
// Load server/.env wherever the process was launched from. In production, real environment variables
// (systemd, Docker, PM2) always win over the file; in development the file wins over stray shell variables.
dotenv.config({path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env'), override: process.env.NODE_ENV !== 'production'});

export const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', database: process.env.DB_NAME || 'vidasha_crm',
  waitForConnections: true, connectionLimit: Number(process.env.DB_POOL || 12), decimalNumbers: true, dateStrings: true, multipleStatements: false,
  charset: 'utf8mb4',
});
export async function rows(sql: string, params: any[] = [], conn: any = db): Promise<any[]> { const [data] = await conn.query(sql, params); return data as any[]; }
export async function execute(sql: string, params: any[] = [], conn: any = db): Promise<any> { const [result] = await conn.execute(sql, params); return result; }
export const uid = () => crypto.randomUUID();
export const money = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;
export async function transaction<T>(fn: (con: PoolConnection) => Promise<T>): Promise<T> {
  const con = await db.getConnection();
  try { await con.beginTransaction(); const result = await fn(con); await con.commit(); return result; }
  catch (e) { await con.rollback(); throw e; }
  finally { con.release(); }
}
export async function recalcOrder(con: PoolConnection, orderId: string) {
  await execute(`UPDATE orders o SET paid_verified=(SELECT COALESCE(SUM(amount),0) FROM payments WHERE order_id=o.id AND status='verified'),paid_pending=(SELECT COALESCE(SUM(amount),0) FROM payments WHERE order_id=o.id AND status='pending') WHERE o.id=?`, [orderId], con);
  await execute(`UPDATE orders SET balance_due=GREATEST(0,total-paid_verified) WHERE id=?`, [orderId], con);
}
