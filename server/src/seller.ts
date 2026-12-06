import {Router} from 'express';
import {queueOrderEmail,deliverEmails} from './buyer-tracking.js';
import rateLimit from 'express-rate-limit';
import {z} from 'zod';
import {rows,execute,transaction,uid,money,recalcOrder} from './db.js';
import {asyncRoute,auth,requireRole,SessionRequest} from './auth.js';
import {catalogueFilter,listProducts} from './catalog.js';
import {advanceSchema,cleanProduct,fail,getOrder,insertPayment,settingsPublic} from './shared.js';

const router=Router();
router.use(auth,requireRole('seller'));
const sellerId=(req:SessionRequest)=>req.identity!.id;
const filterFields=['category','style','collection','purity','metal_color','stone','occasion','gender'];
const buyerSchema=z.object({name:z.string().trim().min(2).max(120),mobile:z.string().regex(/^\d{10}$/),company:z.string().trim().max(200).default(''),city:z.string().trim().max(100).default(''),address:z.string().trim().max(1000).default(''),email:z.union([z.string().email(),z.literal('')]).default(''),gstin:z.string().trim().max(30).default('')});
const registerSchema=buyerSchema.extend({email:z.string().trim().email().max(190),city:z.string().trim().min(2).max(100)});
const buyNowSchema=z.object({product_id:z.string().uuid(),qty:z.coerce.number().int().positive(),note:z.string().max(500).default('')});
const checkoutSchema=z.object({address:z.string().trim().min(5).max(1000),type:z.enum(['order','enquiry']).default('order'),notes:z.string().max(3000).default(''),payment:advanceSchema.optional(),buy_now:buyNowSchema.optional()});
const checkoutLimit=rateLimit({windowMs:15*60*1000,limit:50,standardHeaders:'draft-7',legacyHeaders:false,message:{message:'Too many checkout attempts. Try again shortly.'}});
const visible=async()=>!!(await settingsPublic()).show_prices;

const profileFields='b.id,b.name,b.mobile,b.company,b.city,b.email,b.gstin,b.address,b.blocked';
async function activeVisit(req:SessionRequest,con?:any,lock=false){
 const [v]=await rows(`SELECT v.id visit_id,${profileFields} FROM buyer_visits v JOIN buyers b ON b.id=v.buyer_id WHERE v.session_token=?${lock?' FOR UPDATE':''}`,[req.sessionToken],con);
 return v;
}
router.get('/session',asyncRoute(async(req:SessionRequest,res:any)=>{
 const buyer=await activeVisit(req);
 if(!buyer||buyer.blocked)return res.json({seller:req.identity,buyer:null,visit_id:null,cart_count:0,design_count:0,wishlist_count:0});
 const [cart]=await rows('SELECT COALESCE(SUM(qty),0) qty,COUNT(*) designs FROM visit_cart WHERE visit_id=?',[buyer.visit_id]);
 const [wish]=await rows('SELECT COUNT(*) total FROM visit_wishlist WHERE visit_id=?',[buyer.visit_id]);
 res.json({seller:req.identity,buyer,visit_id:buyer.visit_id,cart_count:Number(cart.qty),design_count:Number(cart.designs),wishlist_count:Number(wish.total)});
}));
router.post('/buyer-session',checkoutLimit,asyncRoute(async(req:SessionRequest,res:any)=>{
 const data=z.discriminatedUnion('mode',[z.object({mode:z.literal('register'),buyer:registerSchema}),z.object({mode:z.literal('returning'),mobile:z.string().regex(/^\d{10}$/),email:z.string().trim().email().max(190)})]).parse(req.body);
 const visit=await transaction(async con=>{
  await rows('SELECT token FROM sessions WHERE token=? FOR UPDATE',[req.sessionToken],con);
  const current=await activeVisit(req,con,true);if(current&&!current.blocked)throw fail(409,'End the current buyer session first.');
  if(current)await execute('DELETE FROM buyer_visits WHERE session_token=?',[req.sessionToken],con);
  const mobile=data.mode==='register'?data.buyer.mobile:data.mobile;
  let [buyer]=await rows('SELECT * FROM buyers WHERE mobile=? FOR UPDATE',[mobile],con);
  if(data.mode==='register'){
   if(buyer)throw fail(409,'Mobile already registered. Choose returning buyer or contact admin.');
   const b=data.buyer,id=uid();await execute('INSERT INTO buyers(id,mobile,name,company,city,email,gstin,address) VALUES(?,?,?,?,?,?,?,?)',[id,b.mobile,b.name,b.company,b.city,b.email.toLowerCase(),b.gstin,b.address],con);buyer={id};
  }else if(!buyer||buyer.blocked||!buyer.email||buyer.email.toLowerCase()!==data.email.toLowerCase())throw fail(404,'No matching active buyer. Check the mobile and email or contact admin.');
  await execute('INSERT IGNORE INTO staff_buyers(seller_id,buyer_id) VALUES(?,?)',[sellerId(req),buyer.id],con);
  const id=uid();await execute('INSERT INTO buyer_visits(id,session_token,buyer_id) VALUES(?,?,?)',[id,req.sessionToken,buyer.id],con);return id;
 });res.status(201).json({visit_id:visit});
}));
router.delete('/buyer-session',asyncRoute(async(req:SessionRequest,res:any)=>{
 await transaction(async con=>{await rows('SELECT token FROM sessions WHERE token=? FOR UPDATE',[req.sessionToken],con);const current=await activeVisit(req,con,true);if(current&&current.visit_id!==req.get('X-Buyer-Visit'))throw fail(409,'Buyer session changed. Refresh before ending it.');await execute('DELETE FROM buyer_visits WHERE session_token=?',[req.sessionToken],con);});res.json({ok:true});
}));
// Every shopping request must name the visit the staff screen is displaying.
router.use(asyncRoute(async(req:SessionRequest,res:any,next:any)=>{
 const v=await activeVisit(req);
 if(!v||v.blocked||v.visit_id!==req.get('X-Buyer-Visit'))throw fail(409,'Buyer session changed or ended. Refresh the workspace.');
 req.visitId=v.visit_id;next();
}));
const visitId=(req:SessionRequest)=>req.visitId!;
router.get('/dashboard',asyncRoute(async(req:SessionRequest,res:any)=>{
 const id=sellerId(req), s=await settingsPublic();
 const [designs]=await rows("SELECT COUNT(*) total,COALESCE(SUM(is_new=1),0) new_arrivals,COALESCE(SUM(is_bestseller=1),0) featured FROM products WHERE status='active'");
 const [metrics]=await rows(`SELECT COUNT(*) orders,COALESCE(SUM(type='enquiry'),0) enquiries,
  COALESCE(SUM(CASE WHEN type='order' AND status<>'cancelled' THEN total ELSE 0 END),0) sales,
  COALESCE(SUM(CASE WHEN type='order' AND status<>'cancelled' THEN paid_verified ELSE 0 END),0) collected,
  COALESCE(SUM(CASE WHEN type='order' AND status<>'cancelled' THEN paid_pending ELSE 0 END),0) pending,
  COALESCE(SUM(CASE WHEN type='order' AND status<>'cancelled' THEN balance_due ELSE 0 END),0) dues,
  (SELECT COUNT(*) FROM staff_buyers sb WHERE sb.seller_id=?) buyers,
  COALESCE(SUM(DATE(created_at)=CURDATE()),0) today_orders
 FROM orders WHERE seller_id=?`,[id,id]);
 const [cart]=await rows('SELECT COUNT(*) designs,COALESCE(SUM(qty),0) pieces FROM visit_cart WHERE visit_id=?',[visitId(req)]);
 const [wishlist]=await rows('SELECT COUNT(*) total FROM visit_wishlist WHERE visit_id=?',[visitId(req)]);
 const arrivals=await rows("SELECT p.id,p.sku,p.name,p.category,p.collection,p.purity,p.gross_weight,p.price,p.moq,p.stock,p.is_new,p.is_bestseller,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM products p WHERE p.status='active' ORDER BY p.is_new DESC,p.created_at DESC,p.id LIMIT 8");
 const recent=await rows('SELECT o.id,o.number,o.type,o.status,o.total,o.paid_verified,o.paid_pending,o.balance_due,o.created_at,b.name buyer_name,b.company,b.mobile FROM orders o JOIN buyers b ON b.id=o.buyer_id WHERE o.seller_id=? ORDER BY o.created_at DESC LIMIT 7',[id]);
 res.json({settings:s,designs,metrics,cart,wishlist,arrivals:arrivals.map((p:any)=>cleanProduct(p,!!s.show_prices)),recent});
}));
router.get('/products',asyncRoute(async(req:SessionRequest,res:any)=>{
 const id=visitId(req);
 let out:any;
 if(req.query.saved==='1'){
  const q={...req.query};delete q.saved;const {where,args,order}=catalogueFilter(q);
  const page=Math.max(1,Number(q.page)||1), pageSize=Math.max(1,Math.min(100,Number(q.page_size)||24));
  const from=`FROM products p INNER JOIN visit_wishlist w ON w.product_id=p.id AND w.visit_id=? ${where}`;
  const [{total}]=await rows(`SELECT COUNT(*) total ${from}`,[id,...args]);
  const items=await rows(`SELECT p.*,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) AS image ${from} ORDER BY ${order},p.id LIMIT ? OFFSET ?`,[id,...args,pageSize,(page-1)*pageSize]);
  out={items,total,page,pages:Math.max(1,Math.ceil(total/pageSize))};
 }else out=await listProducts(req.query);
 const show=await visible();res.json({...out,items:out.items.map((p:any)=>cleanProduct(p,show))});
}));
router.get('/facets',asyncRoute(async(req:SessionRequest,res:any)=>{
 const output:any={};for(const field of filterFields){const q={...req.query};delete q[field];delete q.saved;const {where,args}=catalogueFilter(q);
  output[field]=await rows(`SELECT p.${field} value,COUNT(*) count FROM products p ${where} AND p.${field} IS NOT NULL AND p.${field}<>'' GROUP BY p.${field} ORDER BY count DESC`,args);
 }res.json(output);
}));
router.get('/products/:id',asyncRoute(async(req:SessionRequest,res:any)=>{
 const product=(await rows("SELECT * FROM products WHERE id=? AND status='active'",[req.params.id]))[0];if(!product)throw fail(404,'Design not available');
 product.images=(await rows('SELECT url FROM product_images WHERE product_id=? ORDER BY sort,id',[product.id])).map((r:any)=>r.url);
 product.tags=(await rows('SELECT tag FROM product_tags WHERE product_id=?',[product.id])).map((r:any)=>r.tag);
 const related=await rows("SELECT p.id,p.sku,p.name,p.category,p.style,p.collection,p.price,p.purity,p.gross_weight,p.moq,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM products p WHERE p.category=? AND p.id<>? AND p.status='active' LIMIT 6",[product.category,product.id]);
 const show=await visible();res.json({product:cleanProduct(product,show),related:related.map((p:any)=>cleanProduct(p,show))});
}));
router.get('/wishlist',asyncRoute(async(req:SessionRequest,res:any)=>{
 const items=await rows("SELECT p.*,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM visit_wishlist w JOIN products p ON p.id=w.product_id WHERE w.visit_id=? AND p.status='active' ORDER BY p.name",[visitId(req)]);
 const show=await visible();res.json(items.map((p:any)=>cleanProduct(p,show)));
}));
router.post('/wishlist/:id',asyncRoute(async(req:SessionRequest,res:any)=>{
 const product=(await rows("SELECT id FROM products WHERE id=? AND status='active'",[req.params.id]))[0];if(!product)throw fail(404,'Design not available');
 const id=visitId(req),found=(await rows('SELECT product_id FROM visit_wishlist WHERE visit_id=? AND product_id=?',[id,req.params.id]))[0];
 if(found)await execute('DELETE FROM visit_wishlist WHERE visit_id=? AND product_id=?',[id,req.params.id]);
 else await execute('INSERT INTO visit_wishlist(visit_id,product_id) VALUES(?,?)',[id,req.params.id]);
 res.json({saved:!found});
}));
router.post('/wishlist-to-cart',asyncRoute(async(req:SessionRequest,res:any)=>{
 await execute("INSERT INTO visit_cart(visit_id,product_id,qty,note) SELECT ?,p.id,p.moq,'' FROM visit_wishlist w JOIN products p ON p.id=w.product_id WHERE w.visit_id=? AND p.status='active' ON DUPLICATE KEY UPDATE qty=GREATEST(visit_cart.qty,VALUES(qty))",[visitId(req),visitId(req)]);res.json({ok:true});
}));
async function cartView(id:string){
 const items=await rows("SELECT c.product_id,c.qty,c.note,p.sku,p.name,p.category,p.style,p.purity,p.moq,p.stock,p.status,p.price,p.gross_weight,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM visit_cart c JOIN products p ON p.id=c.product_id WHERE c.visit_id=? ORDER BY p.name",[id]);
 const s=await settingsPublic(),subtotal=money(items.reduce((sum:number,p:any)=>sum+Number(p.price)*Number(p.qty),0)),gst=money(subtotal*Number(s.gst_rate)/100);
 return {items:items.map((p:any)=>cleanProduct(p,!!s.show_prices)),subtotal:s.show_prices?subtotal:null,gst:s.show_prices?gst:null,total:s.show_prices?money(subtotal+gst):null,settings:s};
}
router.get('/cart',asyncRoute(async(req:SessionRequest,res:any)=>res.json(await cartView(visitId(req)))));
router.get('/buy-now/:id',asyncRoute(async(req:SessionRequest,res:any)=>{
 const qty=z.coerce.number().int().positive().parse(req.query.qty);
 const p=(await rows("SELECT p.id product_id,p.sku,p.name,p.category,p.style,p.purity,p.moq,p.stock,p.status,p.price,p.gross_weight,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM products p WHERE p.id=? AND p.status='active'",[req.params.id]))[0];
 if(!p)throw fail(404,'Design unavailable');
 if(qty<Number(p.moq)||qty>Number(p.stock))throw fail(400,`Select between ${p.moq} and ${p.stock} pieces`);
 const settings=await settingsPublic(),subtotal=money(Number(p.price)*qty),gst=money(subtotal*Number(settings.gst_rate)/100);
 res.json({mode:'buy_now',items:[cleanProduct({...p,qty,note:''},!!settings.show_prices)],subtotal:settings.show_prices?subtotal:null,gst:settings.show_prices?gst:null,total:settings.show_prices?money(subtotal+gst):null,settings});
}));

router.post('/cart/:id/add',asyncRoute(async(req:SessionRequest,res:any)=>{
 const b=z.object({qty:z.coerce.number().int().positive(),note:z.string().max(500).default('')}).parse(req.body);
 await transaction(async con=>{
  // Serialize additive operations for the same seller across tablets or browser tabs.
  if(!(await rows('SELECT id FROM buyer_visits WHERE id=? FOR UPDATE',[visitId(req)],con)).length)throw fail(409,'Buyer session ended');
  const product=(await rows("SELECT id,moq,stock,status FROM products WHERE id=? AND status='active'",[req.params.id],con))[0];
  if(!product)throw fail(404,'Design unavailable');
  if(b.qty<Number(product.moq))throw fail(400,`Minimum order quantity is ${product.moq}`);
  const existing=(await rows('SELECT qty FROM visit_cart WHERE visit_id=? AND product_id=?',[visitId(req),req.params.id],con))[0];
  const total=Number(existing?.qty||0)+b.qty;
  if(total>Number(product.stock))throw fail(409,`Only ${product.stock} pieces are available`);
  await execute('INSERT INTO visit_cart(visit_id,product_id,qty,note) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE qty=VALUES(qty),note=VALUES(note)',[visitId(req),req.params.id,total,b.note],con);
 });res.json({ok:true});
}));
router.put('/cart/:id',asyncRoute(async(req:SessionRequest,res:any)=>{
 const b=z.object({qty:z.coerce.number().int().min(1),note:z.string().max(500).default('')}).parse(req.body);
 const p=(await rows('SELECT moq,stock,status FROM products WHERE id=?',[req.params.id]))[0];if(!p||p.status!=='active')throw fail(404,'Design unavailable');
 if(b.qty<Number(p.moq))throw fail(400,`Minimum order quantity is ${p.moq}`);
 if(b.qty>Number(p.stock))throw fail(409,`Only ${p.stock} pieces are available`);
 await execute('INSERT INTO visit_cart(visit_id,product_id,qty,note) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE qty=VALUES(qty),note=VALUES(note)',[visitId(req),req.params.id,b.qty,b.note]);res.json({ok:true});
}));
router.delete('/cart/:id',asyncRoute(async(req:SessionRequest,res:any)=>{await execute('DELETE FROM visit_cart WHERE visit_id=? AND product_id=?',[visitId(req),req.params.id]);res.json({ok:true});}));
router.delete('/cart',asyncRoute(async(req:SessionRequest,res:any)=>{await execute('DELETE FROM visit_cart WHERE visit_id=?',[visitId(req)]);res.json({ok:true});}));

router.post('/checkout',checkoutLimit,asyncRoute(async(req:SessionRequest,res:any)=>{
 const data=checkoutSchema.parse(req.body),id=sellerId(req);
 if(data.type==='enquiry'&&data.payment)throw fail(400,'Payments are recorded only for orders, not enquiries.');
 const result=await transaction(async con=>{
  // Lock this seller record to serialize simultaneous checkouts on multiple tabs.
  const seller=(await rows('SELECT id,active FROM sellers WHERE id=? FOR UPDATE',[id],con))[0];if(!seller?.active)throw fail(403,'Seller account unavailable');
  const buyer=await activeVisit(req,con,true);if(!buyer||buyer.blocked||buyer.visit_id!==visitId(req))throw fail(409,'Buyer session changed');
  if(!buyer.email)throw fail(400,'Buyer email is required. Contact admin.');
  // Buy Now creates a one-item order without touching any designs saved in the persistent cart.
  const items=data.buy_now
   ? await rows("SELECT p.id product_id,p.sku,p.name,p.purity,p.gross_weight,p.price,p.moq,p.stock,p.status,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM products p WHERE p.id=? FOR UPDATE",[data.buy_now.product_id],con)
   : await rows("SELECT c.*,p.sku,p.name,p.purity,p.gross_weight,p.price,p.moq,p.stock,p.status,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM visit_cart c JOIN products p ON p.id=c.product_id WHERE c.visit_id=? FOR UPDATE",[visitId(req)],con);
  if(!items.length)throw fail(400,'Select at least one available design before checkout');
  if(data.buy_now){items[0].qty=data.buy_now.qty;items[0].note=data.buy_now.note;}
  for(const i of items){if(i.status!=='active')throw fail(409,`${i.name} is unavailable`);if(i.qty<i.moq)throw fail(400,`MOQ for ${i.sku} is ${i.moq}`);if(i.qty>i.stock)throw fail(409,`Only ${i.stock} pieces available for ${i.sku}`);}
  const company=(await rows('SELECT gst_rate,show_prices FROM settings WHERE id=1',[],con))[0];if(!company)throw fail(503,'Company settings unavailable');
  if(!company.show_prices&&data.type==='order')throw fail(400,'Prices are hidden; save as an enquiry instead.');
  const subtotal=money(items.reduce((sum:number,i:any)=>sum+Number(i.price)*Number(i.qty),0)),gst=money(subtotal*Number(company.gst_rate)/100),total=money(subtotal+gst);
  if(data.payment&&data.payment.amount>total)throw fail(400,'Payment cannot exceed the order total');
  const b={...buyer,address:data.address};const buyerId=buyer.id;
  await execute('UPDATE buyers SET address=? WHERE id=?',[data.address,buyerId],con);
  const seqRow=(await rows('SELECT seq FROM order_counter WHERE id=1 FOR UPDATE',[],con))[0];if(!seqRow)throw fail(503,'Order counter is not initialized. Run the seed script.');
  const seq=seqRow.seq+1;await execute('UPDATE order_counter SET seq=? WHERE id=1',[seq],con);
  const number=`VD-${String(new Date().getFullYear()).slice(-2)}-${String(seq).padStart(4,'0')}`,orderId=uid();
  const order={id:orderId,number,buyer_id:buyerId,seller_id:id,type:data.type,status:'pending',subtotal,gst_rate:company.gst_rate,gst,total,balance_due:data.type==='order'?total:0,notes:data.notes,buyer_name:b.name,buyer_mobile:b.mobile,buyer_company:b.company,buyer_city:b.city,buyer_address:b.address,buyer_email:b.email,buyer_gstin:b.gstin};
  const keys=Object.keys(order);await execute(`INSERT INTO orders(${keys.join(',')}) VALUES(${keys.map(()=>'?').join(',')})`,keys.map(k=>(order as any)[k]),con);
  for(const i of items)await execute('INSERT INTO order_items(id,order_id,product_id,sku,name,image,purity,gross_weight,qty,unit_price,line_total,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[uid(),orderId,i.product_id,i.sku,i.name,i.image,i.purity,i.gross_weight,i.qty,i.price,money(Number(i.qty)*Number(i.price)),i.note],con);
  await execute('INSERT INTO order_history(id,order_id,status,note) VALUES(?,?,?,?)',[uid(),orderId,'pending','Order created by staff'],con);
  if(data.payment)await insertPayment(con,order,data.payment,'seller','pending');
  if(data.type==='order')await recalcOrder(con,orderId);
  if(!data.buy_now)await execute('DELETE FROM visit_cart WHERE visit_id=?',[visitId(req)],con);
  if(data.type==='order')await queueOrderEmail(con,order,items,data.payment);
  return {email_status:data.type==='order'?'queued':'not_queued',id:orderId,number,type:data.type,total,payment_declared:data.payment?.amount||0,payment_status:data.payment?'pending':'none'};
 });res.status(201).json(result);void deliverEmails();
}));
router.get('/orders',asyncRoute(async(req:SessionRequest,res:any)=>{
 const id=sellerId(req),status=String(req.query.status||''),q=String(req.query.q||'').trim().slice(0,100);
 let where='o.seller_id=?',args:any[]=[id];if(status&&['pending','confirmed','in_production','ready','dispatched','delivered','cancelled'].includes(status)){where+=' AND o.status=?';args.push(status);}
 if(q){where+=' AND (o.number LIKE ? OR b.name LIKE ? OR b.company LIKE ? OR b.mobile LIKE ?)';args.push(...Array(4).fill('%'+q+'%'));}
 const records=await rows(`SELECT o.id,o.number,o.type,o.status,o.total,o.paid_verified,o.paid_pending,o.balance_due,o.created_at,b.name buyer_name,b.company,b.mobile,(SELECT COUNT(*) FROM order_items oi WHERE oi.order_id=o.id) designs FROM orders o JOIN buyers b ON b.id=o.buyer_id WHERE ${where} ORDER BY o.created_at DESC LIMIT 250`,args);
 res.json(records);
}));
router.get('/payments',asyncRoute(async(req:SessionRequest,res:any)=>{
 const id=sellerId(req),q=String(req.query.q||'').trim().slice(0,100),status=String(req.query.status||''),mode=String(req.query.mode||'');
 let where='o.seller_id=?',args:any[]=[id];
 if(['pending','verified','rejected'].includes(status)){where+=' AND p.status=?';args.push(status);}
 if(['UPI','NEFT/RTGS','Cheque','Cash','Card'].includes(mode)){where+=' AND p.mode=?';args.push(mode);}
 if(q){where+=' AND (o.number LIKE ? OR b.name LIKE ? OR b.company LIKE ? OR b.mobile LIKE ? OR p.reference LIKE ?)';args.push(...Array(5).fill('%'+q+'%'));}
 const items=await rows(`SELECT p.id,p.order_id,p.amount,p.mode,p.reference,p.paid_on,p.status,p.source,p.note,p.created_at,p.verified_at,o.number order_number,o.total order_total,b.name buyer_name,b.company,b.mobile FROM payments p JOIN orders o ON o.id=p.order_id JOIN buyers b ON b.id=o.buyer_id WHERE ${where} ORDER BY p.created_at DESC LIMIT 250`,args);
 const [totals]=await rows(`SELECT COUNT(*) payment_count,COALESCE(SUM(CASE WHEN p.status='verified' THEN p.amount ELSE 0 END),0) verified,COALESCE(SUM(CASE WHEN p.status='pending' THEN p.amount ELSE 0 END),0) pending,COALESCE(SUM(CASE WHEN p.status='verified' AND p.paid_on=CURDATE() THEN p.amount ELSE 0 END),0) today FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.seller_id=?`,[id]);
 const [dues]=await rows("SELECT COALESCE(SUM(balance_due),0) due FROM orders WHERE seller_id=? AND type='order' AND status<>'cancelled'",[id]);
 res.json({items,summary:{...totals,due:dues.due}});
}));
router.get('/payments/eligible-orders',asyncRoute(async(req:SessionRequest,res:any)=>{
 const items=await rows("SELECT o.id,o.number,o.total,o.balance_due,o.paid_pending,b.name buyer_name,b.company FROM orders o JOIN buyers b ON b.id=o.buyer_id WHERE o.seller_id=? AND o.type='order' AND o.status<>'cancelled' AND o.balance_due>0 ORDER BY o.created_at DESC LIMIT 150",[sellerId(req)]);
 res.json(items);
}));
router.get('/orders/:id',asyncRoute(async(req:SessionRequest,res:any)=>{
 const order=(await rows('SELECT id FROM orders WHERE id=? AND seller_id=?',[req.params.id,sellerId(req)]))[0];if(!order)throw fail(404,'Order not found');const full=await getOrder(order.id);delete full.admin_notes;const [mail]=await rows('SELECT sent_at,attempts FROM order_email_outbox WHERE order_id=?',[order.id]);full.email_status=mail?(mail.sent_at?'sent':mail.attempts>=12?'failed':'queued'):'not_queued';res.json({order:full});
}));
router.post('/orders/:id/payment',asyncRoute(async(req:SessionRequest,res:any)=>{
 const b=advanceSchema.parse(req.body);
 await transaction(async con=>{
  const order=(await rows('SELECT * FROM orders WHERE id=? AND seller_id=? FOR UPDATE',[req.params.id,sellerId(req)],con))[0];
  if(!order)throw fail(404,'Order not found');if(order.status==='cancelled'||order.type!=='order')throw fail(400,'Payment not allowed for this order');
  await insertPayment(con,order,b,'seller','pending');await recalcOrder(con,order.id);
 });res.status(201).json({ok:true});
}));
router.get('/customers',asyncRoute(async(req:SessionRequest,res:any)=>{
 const q=String(req.query.q||'').trim().slice(0,100),id=sellerId(req),args:any[]=[id];let where='sb.seller_id=?';
 if(q){where+=' AND (b.name LIKE ? OR b.mobile LIKE ? OR b.company LIKE ?)';args.push(...Array(3).fill('%'+q+'%'));}
 const records=await rows(`SELECT b.id,b.name,b.mobile,b.company,b.city,b.email,b.gstin,COUNT(o.id) orders,MAX(o.created_at) last_order,
 COALESCE(SUM(CASE WHEN o.type='order' AND o.status<>'cancelled' THEN o.total ELSE 0 END),0) total,
 COALESCE(SUM(CASE WHEN o.type='order' AND o.status<>'cancelled' THEN o.balance_due ELSE 0 END),0) due
 FROM staff_buyers sb JOIN buyers b ON b.id=sb.buyer_id LEFT JOIN orders o ON o.buyer_id=b.id AND o.seller_id=sb.seller_id WHERE ${where} GROUP BY b.id ORDER BY last_order DESC LIMIT 250`,args);
 res.json(records);
}));
router.get('/customers/:id',asyncRoute(async(req:SessionRequest,res:any)=>{
 const customer=(await rows('SELECT b.id,b.name,b.mobile,b.company,b.city,b.email,b.gstin,b.address FROM buyers b WHERE b.id=? AND EXISTS(SELECT 1 FROM staff_buyers sb WHERE sb.buyer_id=b.id AND sb.seller_id=?)',[req.params.id,sellerId(req)]))[0];
 if(!customer)throw fail(404,'Customer not found');
 const orders=await rows('SELECT id,number,type,status,total,paid_verified,paid_pending,balance_due,created_at FROM orders WHERE buyer_id=? AND seller_id=? ORDER BY created_at DESC',[req.params.id,sellerId(req)]);
 res.json({customer,orders});
}));
export default router;
