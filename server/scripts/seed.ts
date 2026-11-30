import 'dotenv/config';
import bcrypt from 'bcrypt';
import {randomUUID} from 'node:crypto';
import {db,rows,execute,money} from '../src/db.js';
const categories=['Necklace Sets','Chokers','Rani Haar','Earrings & Jhumkas','Rings','Bangles & Kadas','Pendants','Maang Tikka','Bracelets',"Men's Collection"];
const names=['Gulabi','Rajwada','Padma','Meher','Kesar','Noor','Chandrika','Sheesh Mahal','Maharani','Mor Pankh','Hawa Mahal','Amber','Jharokha','Jal Mahal','Tarang','Rooh','Zeenat','Sunehri','Aarohi','Rangrez','Aaina','Mehrangarh','Panchrangi','Saanjh','Aabha','Kamal','Tara','Nayab'];
const styles=['Polki','Kundan','Jadau','Temple','Diamond','Meenakari','Antique','Gemstone'];
const collections=['The Royal Edit','Heritage Jaipur','Wedding Darbar','Noor Collection','Festive Treasures','Modern Heirlooms'];
const stones=['Polki Diamond','Pearl','Ruby','Emerald','Kundan','Sapphire','CZ','Uncut Diamond'];
const images=[
 'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1602173574767-37ac01994b2a?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1518370265276-f22b706aeac8?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1611085583191-a3b181a88401?auto=format&fit=crop&w=1000&q=85',
 'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=1000&q=85'
];
const uid=()=>randomUUID();
async function main(){
 if(process.env.NODE_ENV==='production'&&process.env.SEED_ALLOW_PRODUCTION!=='1'){console.error('Refusing to load DEMO data into a production database. Use `npm run create-admin` instead.');process.exit(1);}
 const demoAdminEmail=(process.env.ADMIN_EMAIL||'admin@vidasha.com').toLowerCase(),demoAdminPassword=process.env.ADMIN_PASSWORD||'Vidasha@2026',demoSellerPassword='Seller@2026Vidasha';
 const adminId=uid();const passwordHash=await bcrypt.hash(demoAdminPassword,12);
 await execute(`INSERT INTO admins(id,email,name,password_hash) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),password_hash=VALUES(password_hash)`,[adminId,'admin@vidasha.com','Vidasha Administrator',passwordHash]);
 await execute('INSERT INTO sellers(id,name,email,mobile,password_hash,active) VALUES(?,?,?,?,?,1) ON DUPLICATE KEY UPDATE name=VALUES(name)',[uid(),'Demo Seller','seller@vidasha.com','9999900000',await bcrypt.hash(demoSellerPassword,12)]);
 await execute(`INSERT IGNORE INTO settings(id,exhibition_name,booth,access_pin,gst_rate,show_prices,company_name,company_address,gstin,bank_details,upi_id) VALUES(1,?,'A-21','1234',3,1,'Vidasha Jaipur',?,'',?,?)`,['Jaipur Jewellery Show 2026','Johari Bazaar, Jaipur, Rajasthan 302003, India','Bank: Demo Exhibition Bank\nAccount name: Vidasha Jaipur\nAccount number: 000000000000\nIFSC: DEMO0000001 (replace before real payments)','vidasha-demo@upi']);
 await execute('UPDATE settings SET company_address=COALESCE(NULLIF(company_address,\'\'),?),bank_details=COALESCE(NULLIF(bank_details,\'\'),?),upi_id=COALESCE(NULLIF(upi_id,\'\'),?) WHERE id=1',['Johari Bazaar, Jaipur, Rajasthan 302003, India','Bank: Demo Exhibition Bank\nAccount name: Vidasha Jaipur\nAccount number: 000000000000\nIFSC: DEMO0000001 (replace before real payments)','vidasha-demo@upi']);
 await execute('INSERT IGNORE INTO order_counter(id,seq) VALUES(1,0)');
 const buyerId=uid();await execute('INSERT INTO buyers(id,mobile,name,company,city,email,gstin,pin,blocked,last_login) VALUES(?,?,?,?,?,?,?,?,0,NOW()) ON DUPLICATE KEY UPDATE name=VALUES(name),company=VALUES(company)',[buyerId,'9876543210','Anita Mehta','Anita Jewellers','Mumbai','anita@example.com','',null]);
 const realBuyer=(await rows('SELECT id FROM buyers WHERE mobile=?',['9876543210']))[0].id;
 const ids:string[]=[];
 for(let n=0;n<520;n++){
  const catIndex=n%10, category=categories[catIndex], style=styles[(n*3+Math.floor(n/10))%8], purity=['22KT','18KT','14KT','925 Silver'][Math.floor(n/13)%4], stone=stones[(n*7+Math.floor(n/10))%stones.length];
  const sku=`VD-${String(n+1).padStart(5,'0')}`;
  const name=`${names[n%names.length]} ${style} ${category.replace(/ & /g,' ')} ${Math.floor(n/28)+1}`;
  const weightBase=catIndex===0?35:catIndex===1?28:catIndex===2?66:catIndex===3?12:catIndex===4?6:catIndex===5?24:catIndex===6?9:catIndex===7?11:catIndex===8?18:22;
  const gross=money(weightBase+(n%17)*1.17),net=money(gross*(0.77+(n%5)*0.02)),carat=money(1+(n%9)*0.75),making=400+(n%13)*120;
  const metalRate=purity==='22KT'?7600:purity==='18KT'?6300:purity==='14KT'?4800:90;
  const price=money(net*metalRate+net*making+carat*(purity==='925 Silver'?300:2000+(n%6)*1200));
  const productId=uid();await execute(`INSERT INTO products(id,sku,name,description,category,style,collection,metal,purity,metal_color,stone,occasion,gender,gross_weight,net_weight,stone_carat,making_charge,price,moq,stock,lead_time_days,is_new,is_bestseller,status)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name)`,[productId,sku,name,`Artisan-crafted ${style.toLowerCase()} ${category.toLowerCase()}, inspired by Jaipur's royal ateliers. Wholesale exhibition collection; final finish may vary by batch.`,category,style,collections[Math.floor(n/9)%collections.length],purity==='925 Silver'?'Silver':'Gold',purity,['Yellow','Rose','White'][n%3],stone,['Bridal','Festive','Cocktail','Daily Wear','Gifting'][n%5],catIndex===9?'Men':'Women',gross,net,carat,making,price,1+(n%25),n%8===0?0:15+n%90,7+n%28,n%7===0,n%9===0,n%23===0?'draft':'active']);
  const id=(await rows('SELECT id FROM products WHERE sku=?',[sku]))[0].id;ids.push(id);
  if(!(await rows('SELECT id FROM product_images WHERE product_id=? LIMIT 1',[id])).length){for(let k=0;k<3;k++)await execute('INSERT INTO product_images(product_id,url,sort) VALUES(?,?,?)',[id,images[(n+k*2)%images.length],k]);}
  await execute('INSERT IGNORE INTO product_tags(product_id,tag) VALUES(?,?),(?,?)',[id,style.toLowerCase(),id,'jaipur heritage']);
 }
 for(const i of [1,8,12])await execute('INSERT IGNORE INTO wishlist(buyer_id,product_id) VALUES(?,?)',[realBuyer,ids[i]]);
 if(!(await rows('SELECT id FROM orders WHERE buyer_id=? LIMIT 1',[realBuyer])).length){
  const c=await db.getConnection();try{await c.beginTransaction();
   const first=uid(),second=uid();let seq=(await rows('SELECT seq FROM order_counter WHERE id=1 FOR UPDATE',[],c))[0].seq;
   const nowYear=String(new Date().getFullYear()).slice(2);
   const price1=(await rows('SELECT * FROM products WHERE id=?',[ids[1]],c))[0],price2=(await rows('SELECT * FROM products WHERE id=?',[ids[2]],c))[0];
   const subtotal1=money(price1.price*price1.moq), gst1=money(subtotal1*.03),total1=money(subtotal1+gst1);
   const subtotal2=money(price2.price*price2.moq),gst2=money(subtotal2*.03),total2=money(subtotal2+gst2);
   await execute(`INSERT INTO orders(id,number,buyer_id,type,status,subtotal,gst_rate,gst,total,balance_due,notes) VALUES(?,?,?,'order','in_production',?,3,?,?,?,?)`,[first,`VD-${nowYear}-${String(++seq).padStart(4,'0')}`,realBuyer,subtotal1,gst1,total1,money(total1-50000),'Bridal delivery required within 3 weeks'],c);
   await execute('INSERT INTO order_items(id,order_id,product_id,sku,name,image,purity,gross_weight,qty,unit_price,line_total,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[uid(),first,price1.id,price1.sku,price1.name,images[1],price1.purity,price1.gross_weight,price1.moq,price1.price,subtotal1,'Custom gold polish'],c);
   for(const status of ['pending','confirmed','in_production'])await execute('INSERT INTO order_history(id,order_id,status,note) VALUES(?,?,?,?)',[uid(),first,status,`Demo progress: ${status}`],c);
   await execute('INSERT INTO payments(id,order_id,buyer_id,amount,mode,reference,paid_on,status,source,verified_at) VALUES(?,?,?,?,?,?,?,?,?,NOW())',[uid(),first,realBuyer,50000,'NEFT/RTGS','DEMO-VERIFIED',new Date().toISOString().slice(0,10),'verified','admin'],c);
   await execute('INSERT INTO payments(id,order_id,buyer_id,amount,mode,reference,paid_on,status,source) VALUES(?,?,?,?,?,?,?,?,?)',[uid(),first,realBuyer,25000,'UPI','DEMO-PENDING',new Date().toISOString().slice(0,10),'pending','buyer'],c);
   await execute('UPDATE orders SET paid_verified=50000,paid_pending=25000 WHERE id=?',[first],c);
   await execute(`INSERT INTO orders(id,number,buyer_id,type,status,subtotal,gst_rate,gst,total,balance_due,notes) VALUES(?,?,?,'enquiry','pending',?,3,?,?,?,'Request quote for mixed assortment')`,[second,`VD-${nowYear}-${String(++seq).padStart(4,'0')}`,realBuyer,subtotal2,gst2,total2,total2],c);
   await execute('INSERT INTO order_items(id,order_id,product_id,sku,name,image,purity,gross_weight,qty,unit_price,line_total,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[uid(),second,price2.id,price2.sku,price2.name,images[2],price2.purity,price2.gross_weight,price2.moq,price2.price,subtotal2,'Please quote alternate stones'],c);
   await execute('INSERT INTO order_history(id,order_id,status,note) VALUES(?,?,?,?)',[uid(),second,'pending','Enquiry submitted'],c);
   await execute('UPDATE order_counter SET seq=? WHERE id=1',[seq],c);
   await c.commit();
  }catch(e){await c.rollback();throw e;}finally{c.release();}
 }
 console.log('Seed complete: 520 designs across 10 categories; admin + demo buyer; demo orders/payments.');
 console.log(`Demo admin: ${demoAdminEmail}`);
 console.log('Demo seller: seller@vidasha.com / Seller@2026Vidasha  (DEMO ONLY - change before real use)');
 await db.end();
}
main().catch(async e=>{console.error(e);await db.end();process.exit(1);});
