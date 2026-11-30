// Dependency-free regression checks for the route ordering and premium UI assets.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=(name)=>fs.readFileSync(path.join(root,name),'utf8');
const index=read('server/src/index.ts');
const catalogue=read('server/src/catalog.ts');
const app=read('client/src/App.tsx');
const admin=read('server/src/admin.ts');
const seller=read('server/src/seller.ts');
const schema=read('server/schema.sql');
const login=read('client/src/pages/login.tsx');
const shell=read('client/src/components/shell.tsx');
const checks={
  'Sign-in is a split layout (brand panel + form)': login.includes('lg:grid-cols-[') && login.includes('Brand panel') && login.includes('data-testid="submit-login"'),
  'App opens on the sign-in page': app.includes('path="/" element={<Navigate to="/seller/login"'),
  'Sidebar navigation is grouped and role specific': shell.includes("title: 'Sales & finance'") && shell.includes("title: 'Workspace'"),
  'schema.sql is complete (sellers, seller carts, seller_id)': schema.includes('CREATE TABLE IF NOT EXISTS sellers') && schema.includes('seller_cart_items') && schema.includes('seller_id CHAR(36)') && schema.includes("ENUM('admin','buyer','seller')"),
  'Sellers never receive internal admin notes': seller.includes('delete full.admin_notes'),
  'Security headers and graceful shutdown present': index.includes('helmet(') && index.includes("process.on('SIGTERM'"),
  'No demo credentials are hard-coded in server routes': !/Vidasha@2026|Seller@2026/.test(index+admin+seller+read('server/src/identity.ts')),
  'Admin route mounts ahead of generic catalogue route': index.search(/app\.use\('\/api\/admin',\s*admin\)/)>=0 && index.search(/app\.use\('\/api\/admin',\s*admin\)/)<index.search(/app\.use\('\/api',\s*catalogue\)/),
  'Catalogue authentication scoped to products': catalogue.includes("router.use(['/products', '/products/*'], auth)"),
  'Admin route is role guarded': admin.includes("router.use(auth,requireRole('admin'))"),
  'Seller route is role guarded': seller.includes("router.use(auth,requireRole('seller'))"),
  'No public Admin entry button': !app.includes('entry-admin'),
  'No seller-to-admin switch button': !app.includes('switch-workspace'),
  'Brand assets for both themes exist': fs.existsSync(path.join(root,'client/public/vidasha-logo-dark.png'))&&fs.existsSync(path.join(root,'client/public/vidasha-logo-light.png')),
  'Seller Buyers directory has dedicated component': read('client/src/pages/kiosk.tsx').includes('export function SellerCustomers'),
  'Admin Sales Team uses authenticated API': read('client/src/pages/admin-sellers.tsx').includes("api('/admin/sellers')"),
  'Strict SQL date grouping fixed': admin.includes("GROUP BY DATE_FORMAT(created_at,'%Y-%m-%d')"),
  'Dedicated product editor routes': app.includes('products/new') && app.includes('products/:id/edit'),
  'Admin product editor offers import': read('client/src/pages/admin-product-editor.tsx').includes('/admin/import'),
  'Admin reports use standalone dashboard': read('client/src/pages/admin-insights.tsx').includes("from './admin-dashboard'"),
};
for(const [label,ok] of Object.entries(checks))console.log(`${ok?'PASS':'FAIL'} - ${label}`);
if(Object.values(checks).some(x=>!x))process.exit(1);
