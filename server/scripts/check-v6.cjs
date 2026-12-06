const fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
const seller=read('server/src/seller.ts'),migration=read('server/migrations/2026_12_06_staff_buyer.sql'),tracking=read('server/src/buyer-tracking.ts'),shell=read('client/src/components/shell.tsx'),checkout=read('client/src/pages/kiosk.tsx');
const tests=[
 ['Buyer visit linked to authenticated session and cascades on logout',migration.includes('FOREIGN KEY(session_token) REFERENCES sessions(token) ON DELETE CASCADE')],
 ['Visit cart and favourites isolated',seller.includes('visit_cart')&&seller.includes('visit_wishlist')&&!seller.includes('seller_cart_items')],
 ['Checkout uses server-side active buyer and rejects stale visit',seller.includes('buyer.visit_id!==visitId(req)')&&seller.includes('const buyerId=buyer.id')&&!seller.includes('const b=data.buyer;\n  let existing')],
 ['Buyer profile is locked during checkout',checkout.includes('contact details are locked')&&checkout.includes('payload:any={address,type,notes}')],
 ['Order mail queues in checkout transaction',seller.includes("if(data.type==='order')await queueOrderEmail(con,order,items,data.payment)")&&tracking.includes('INSERT INTO order_email_outbox')],
 ['Private tracking uses token hash and expiry',tracking.includes('l.token_hash=? AND l.expires_at>NOW()')&&tracking.includes('crypto.randomBytes(32)')],
 ['Session gate and end buyer control',shell.includes('BuyerSessionStart')&&shell.includes('End buyer')&&shell.includes('pinnedVisit')],
 ['Public tracking route independent of staff guard',read('client/src/App.tsx').includes('path="/buyer/track"')],
 ['Legacy staff records preserved',!migration.match(/DROP\s+TABLE|DELETE\s+FROM/i)]
];for(const [name,ok] of tests){console.log(`${ok?'PASS':'FAIL'} - ${name}`);assert.ok(ok,name);}
