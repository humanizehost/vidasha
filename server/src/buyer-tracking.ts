import {Router} from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import {z} from 'zod';
import {rows,execute,transaction} from './db.js';
import {asyncRoute} from './auth.js';
import {fail} from './shared.js';
const hash=(token:string)=>crypto.createHash('sha256').update(token).digest('hex');
const esc=(v:any)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const fmt=(v:any)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(v)||0);
export async function queueOrderEmail(con:any,order:any,items:any[],payment:any){
 const token=crypto.randomBytes(32).toString('hex');
 await execute('INSERT INTO buyer_order_links(order_id,token_hash,expires_at) VALUES(?,?,DATE_ADD(NOW(),INTERVAL 365 DAY))',[order.id,hash(token)],con);
 await execute('INSERT INTO order_email_outbox(order_id,recipient,payload) VALUES(?,?,?)',[order.id,order.buyer_email,JSON.stringify({token,number:order.number,name:order.buyer_name,type:order.type,total:order.total,subtotal:order.subtotal,gst:order.gst,payment:payment?.amount||0,items:items.map(i=>({name:i.name,sku:i.sku,qty:i.qty,price:i.price}))})],con);
}
let working=false;
export async function deliverEmails(){
 const key=process.env.RESEND_API_KEY,from=process.env.ORDER_EMAIL_FROM,base=process.env.PUBLIC_APP_URL?.replace(/\/$/,'');
 if(working||!key||!from||!base)return;
 try{const u=new URL(base);if(u.protocol!=='https:'&&!(process.env.NODE_ENV!=='production'&&u.hostname==='localhost'))return;}catch{return;}
 working=true;
 try{const pending=await rows('SELECT order_id FROM order_email_outbox WHERE sent_at IS NULL AND next_attempt<=NOW() AND attempts<12 ORDER BY next_attempt LIMIT 10');
 for(const {order_id} of pending){await transaction(async con=>{
 const [job]=await rows('SELECT * FROM order_email_outbox WHERE order_id=? AND sent_at IS NULL AND next_attempt<=NOW() AND attempts<12 FOR UPDATE',[order_id],con);if(!job)return;
 try{const p=typeof job.payload==='string'?JSON.parse(job.payload):job.payload;const link=base+'/buyer/track#'+p.token;
 const lines=p.items.map((i:any)=>`${i.name} (${i.sku}) × ${i.qty} — ${fmt(i.price*i.qty)}`);
 const text=`Hello ${p.name},\nYour ${p.type==='order'?'order':'enquiry'} ${p.number} has been received.\n${lines.join('\n')}\nSubtotal: ${fmt(p.subtotal)}\nGST: ${fmt(p.gst)}\nTotal: ${fmt(p.total)}\nPayment declared (pending verification): ${fmt(p.payment)}\nTrack your order securely: ${link}\nKeep this private link confidential.\nVidasha Jaipur`;
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'vidasha-order-'+order_id},body:JSON.stringify({from,to:[job.recipient],subject:`Vidasha Jaipur | ${p.number}`,text,html:`<div style="font:16px Arial;color:#3f0f1c;max-width:600px;margin:auto"><h2>Vidasha Jaipur</h2><p>${esc(p.name)}, your ${esc(p.type)} ${esc(p.number)} has been received.</p><ul>${lines.map((l:string)=>`<li>${esc(l)}</li>`).join('')}</ul><p>Subtotal ${fmt(p.subtotal)} · GST ${fmt(p.gst)}</p><h3>Total ${fmt(p.total)}</h3><p>Payment declared (pending verification): ${fmt(p.payment)}</p><p><a style="background:#5c1524;color:white;padding:12px 18px;display:inline-block;text-decoration:none" href="${esc(link)}">Track your order</a></p><p>Keep this private link confidential.</p></div>`}),signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('Email provider HTTP '+response.status);
 await execute("UPDATE order_email_outbox SET sent_at=NOW(),last_error=NULL,payload=JSON_OBJECT() WHERE order_id=?",[order_id],con);
 }catch(e:any){await execute('UPDATE order_email_outbox SET attempts=attempts+1,next_attempt=DATE_ADD(NOW(),INTERVAL 10 MINUTE),last_error=? WHERE order_id=?',[String(e?.message||'Delivery failed').slice(0,255),order_id],con);}
 });}
 }catch(e:any){console.warn('[order email]',e.code||'worker unavailable');}finally{working=false;}
}
const router=Router();
router.post('/track',rateLimit({windowMs:60000,limit:60}),asyncRoute(async(req:any,res:any)=>{
 const {token}=z.object({token:z.string().regex(/^[a-f0-9]{64}$/)}).parse(req.body);
 const [order]=await rows('SELECT o.id,o.number,o.type,o.status,o.total,o.subtotal,o.gst,o.paid_verified,o.paid_pending,o.balance_due,o.created_at FROM buyer_order_links l JOIN orders o ON o.id=l.order_id JOIN buyers b ON b.id=o.buyer_id WHERE l.token_hash=? AND l.expires_at>NOW() AND b.blocked=0',[hash(token)]);
 if(!order)throw fail(404,'Tracking link is invalid or expired. Contact Vidasha Jaipur.');
 const items=await rows('SELECT sku,name,qty,unit_price,line_total,purity,gross_weight FROM order_items WHERE order_id=?',[order.id]);
 const history=await rows('SELECT status,created_at FROM order_history WHERE order_id=? ORDER BY created_at',[order.id]);
 delete order.id;res.json({order,items,history});
}));
export default router;
