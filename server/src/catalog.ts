import {Router} from 'express';
import {rows} from './db.js';
import {asyncRoute,auth,SessionRequest} from './auth.js';
import {settingsPublic,cleanProduct,fail} from './shared.js';
const router=Router();
router.get('/settings/public',asyncRoute(async(_req:any,res:any)=>res.json(await settingsPublic())));
router.use(['/products', '/products/*'], auth);
const fields=['category','style','collection','purity','metal_color','stone','occasion','gender'];
export function catalogueFilter(q:any,admin=false){const clauses:string[]=[];const args:any[]=[];
 if(!admin)clauses.push("p.status='active'");
 for(const field of fields){const val=String(q[field]||'').split(',').filter(Boolean);if(val.length){clauses.push(`p.${field} IN (${val.map(()=>'?').join(',')})`);args.push(...val);}}
 if(admin&&q.status&&['active','draft'].includes(String(q.status))){clauses.push('p.status=?');args.push(q.status);}
 for(const [key,column,comparison] of [['min_price','price','>='],['max_price','price','<='],['min_weight','gross_weight','>='],['max_weight','gross_weight','<='],['max_moq','moq','<=']] as const){if(q[key]!==undefined&&q[key]!==''&&!isNaN(Number(q[key]))){clauses.push(`p.${column}${comparison}?`);args.push(Number(q[key]));}}
 if(q.flag==='new')clauses.push('p.is_new=1');if(q.flag==='bestseller')clauses.push('p.is_bestseller=1');if(q.flag==='in_stock')clauses.push('p.stock>0');
 if(q.q){clauses.push('(p.name LIKE ? OR p.sku LIKE ? OR p.collection LIKE ? OR p.id IN (SELECT product_id FROM product_tags WHERE tag LIKE ?))');const s='%'+String(q.q).slice(0,100)+'%';args.push(s,s,s,s);}
 const sorts:any={featured:'p.is_bestseller DESC,p.is_new DESC,p.created_at DESC',newest:'p.created_at DESC',price_asc:'p.price ASC',price_desc:'p.price DESC',weight_asc:'p.gross_weight ASC',weight_desc:'p.gross_weight DESC',moq_asc:'p.moq ASC'};
 return {where:clauses.length?'WHERE '+clauses.join(' AND '):'',args,order:sorts[String(q.sort)]||sorts.featured};
}
export async function listProducts(q:any,admin=false){const {where,args,order}=catalogueFilter(q,admin);const page=Math.max(1,Math.min(99999,Number(q.page)||1));const pageSize=Math.max(1,Math.min(100,Number(q.page_size)||24));const [{total}]=await rows(`SELECT COUNT(*) total FROM products p ${where}`,args);
 const items=await rows(`SELECT p.*,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) AS image FROM products p ${where} ORDER BY ${order},p.id LIMIT ? OFFSET ?`,[...args,pageSize,(page-1)*pageSize]);return {items,total,page,pages:Math.max(1,Math.ceil(total/pageSize))};}
router.get('/products',asyncRoute(async(req:SessionRequest,res:any)=>{const data=await listProducts(req.query);const settings=await settingsPublic();res.json({...data,items:data.items.map((p:any)=>cleanProduct(p,req.identity?.role==='admin'||!!settings.show_prices))});}));
router.get('/products/facets',asyncRoute(async(req:SessionRequest,res:any)=>{const facets:any={};for(const key of fields){const filters={...req.query};delete (filters as any)[key];const {where,args}=catalogueFilter(filters);facets[key]=await rows(`SELECT p.${key} value,COUNT(*) count FROM products p ${where} AND p.${key} IS NOT NULL AND p.${key}<>'' GROUP BY p.${key} ORDER BY count DESC`,args);}res.json(facets);}));
router.get('/products/:id',asyncRoute(async(req:SessionRequest,res:any)=>{const prod=await rows('SELECT * FROM products WHERE id=?'+(req.identity?.role!=='admin'?" AND status='active'":''),[req.params.id]);if(!prod.length)throw fail(404,'Product not found');const p=prod[0];p.images=(await rows('SELECT url FROM product_images WHERE product_id=? ORDER BY sort,id',[p.id])).map((i:any)=>i.url);p.tags=(await rows('SELECT tag FROM product_tags WHERE product_id=?',[p.id])).map((i:any)=>i.tag);const related=await rows('SELECT p.id,p.sku,p.name,p.price,p.purity,p.gross_weight,p.moq,(SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort,id LIMIT 1) image FROM products p WHERE p.category=? AND p.id<>? AND p.status=\'active\' LIMIT 8',[p.category,p.id]);const s=await settingsPublic();const visible=req.identity?.role==='admin'||!!s.show_prices;res.json({product:cleanProduct(p,visible),related:related.map((i:any)=>cleanProduct(i,visible))});}));
export default router;
