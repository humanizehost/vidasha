import React, {Suspense, useEffect, useState, useRef} from 'react';
import {Link, NavLink, Navigate, Outlet, useLocation, useNavigate} from 'react-router-dom';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {BadgeCheck, Bell, CalendarDays, ClipboardList, Grid2X2, Heart, Layers, LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingBag, UploadCloud, UserRoundCog, Users, Wallet, X} from 'lucide-react';
import {api, run, short, setBuyerVisit} from '../lib';
import {BuyerSessionStart} from '../pages/buyer-session';
import {Avatar, Skeleton, cn} from './ui';

type Item = {to: string; label: string; icon: any; end?: boolean};
type Group = {title: string; items: Item[]};

const sellerNav: Group[] = [
  {title: 'Workspace', items: [
    {to: '/seller', label: 'Dashboard', icon: LayoutDashboard, end: true},
    {to: '/seller/catalogue', label: 'Catalogue', icon: Grid2X2},
    {to: '/seller/wishlist', label: 'Favourites', icon: Heart},
  ]},
  {title: 'Sales', items: [
    {to: '/seller/cart', label: 'Cart', icon: ShoppingBag},
    {to: '/seller/orders', label: 'Orders', icon: Package},
    {to: '/seller/customers', label: 'Buyers', icon: Users},
    {to: '/seller/payments', label: 'Payments', icon: Wallet},
  ]},
];
const adminNav: Group[] = [
  {title: 'Overview', items: [{to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true}]},
  {title: 'Catalogue', items: [
    {to: '/admin/products', label: 'Products', icon: Layers},
    {to: '/admin/import', label: 'Import', icon: UploadCloud},
  ]},
  {title: 'Sales & finance', items: [
    {to: '/admin/orders', label: 'Orders', icon: ClipboardList},
    {to: '/admin/payments', label: 'Payments', icon: BadgeCheck},
    {to: '/admin/buyers', label: 'Buyers', icon: Users},
  ]},
  {title: 'Administration', items: [
    {to: '/admin/sellers', label: 'Staff', icon: UserRoundCog},
    {to: '/admin/settings', label: 'Company Settings', icon: Settings},
  ]},
];

function pageTitle(path: string, groups: Group[]) {
  const exact = groups.flatMap(g => g.items).find(i => i.to === path);
  if (exact) return exact.label;
  if (/\/products\/new$/.test(path)) return 'New design';
  if (/\/products\/[^/]+\/edit$/.test(path)) return 'Edit design';
  if (/catalogue\//.test(path)) return 'Product details';
  if (/checkout/.test(path)) return 'Checkout';
  if (/invoices\//.test(path)) return 'Order summary';
  if (/orders\//.test(path)) return 'Order details';
  return 'Workspace';
}

export function RoleGuard({role}: {role: 'admin' | 'seller'}) {
  const q = useQuery({queryKey: ['identity', role], queryFn: () => api('/auth/me?role=' + role), retry: false});
  if (q.isPending) return <div role="status" className="grid min-h-screen place-items-center text-[15px] text-muted">Checking your account…</div>;
  if (q.isError || q.data?.role !== role) return <Navigate replace to={role === 'admin' ? '/admin/login' : '/seller/login'} />;
  return <Workspace role={role} identity={q.data} />;
}

export function Workspace({role, identity}: {role: 'seller' | 'admin'; identity: any}) {
  const admin = role === 'admin';
  const groups = admin ? adminNav : sellerNav;
  const nav = useNavigate(); const qc = useQueryClient(); const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  const pinnedVisit=useRef<string|null>(null);

  const session = useQuery({queryKey: ['seller', 'session'], queryFn: () => api('/seller/session'), enabled: !admin, refetchInterval:15000, refetchOnWindowFocus:true});
  // Shares its cache entry with the Overview page, so the badge costs no extra request there.
  const dash = useQuery({queryKey: ['admin-dashboard'], queryFn: () => api('/admin/dashboard'), enabled: admin, refetchInterval: 60000, retry: 1});
  const pending = admin ? Number(dash.data?.pending?.count || 0) : 0;
  const badge = (to: string) => admin ? (to === '/admin/payments' ? pending : 0) : (to === '/seller/cart' ? Number(session.data?.cart_count || 0) : 0);

  useEffect(() => { setDrawer(false); window.scrollTo({top: 0}); }, [loc.pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [drawer]);

  async function logout() {
    const r = await run(() => api('/auth/logout?role=' + role, {method: 'POST'}), 'Signed out');
    if (r) { if(!admin)setBuyerVisit(null);qc.removeQueries({queryKey: ['identity', role]}); qc.removeQueries({queryKey: [role]}); qc.removeQueries({queryKey: ['admin-dashboard']}); nav(admin ? '/admin/login' : '/seller/login', {replace: true}); }
  }
  async function startBuyer(){
    await qc.cancelQueries({queryKey:['seller']});
    qc.removeQueries({predicate:q=>q.queryKey[0]==='seller'&&q.queryKey[1]!=='session'});
    pinnedVisit.current=null;await session.refetch();nav('/seller',{replace:true});
  }
  async function endBuyer(){
    if(!window.confirm('End this buyer session? Unsaved cart and favourites will be cleared. Completed orders are kept.'))return;
    const result=await run(()=>api('/seller/buyer-session',{method:'DELETE',headers:{'X-Buyer-Visit':session.data?.visit_id||''}}),'Buyer session ended');
    if(result){pinnedVisit.current=null;setBuyerVisit(null);await startBuyer();}
  }
  if(!admin){
    if(pinnedVisit.current&&session.data?.visit_id!==pinnedVisit.current&&!session.isPending&&!session.isError){
      setBuyerVisit(null);return <div className="grid min-h-screen place-items-center p-4"><section className="card max-w-md p-6"><h1 className="text-lg font-bold">Buyer session changed</h1><p className="mt-2 text-sm text-muted">The buyer session was changed in another tab. Reload to open the current buyer safely.</p><button className="btn-primary mt-4" onClick={()=>window.location.assign('/seller')}>Reload workspace</button></section></div>;
    }
    if(session.data?.visit_id)pinnedVisit.current=session.data.visit_id;
    setBuyerVisit(session.data?.visit_id||null);
    if(session.isPending)return <div className="grid min-h-screen place-items-center text-muted">Loading staff workspace…</div>;
    if(session.isError)return <div className="grid min-h-screen place-items-center p-5"><div className="card p-5"><p role="alert">{(session.error as Error).message}</p><button className="btn-outline mt-3" onClick={()=>session.refetch()}>Retry</button><button className="btn-outline mt-3 ml-2" onClick={logout}>Staff sign out</button></div></div>;
    if(!session.data?.buyer)return <BuyerSessionStart onStart={startBuyer} onLogout={logout}/>;
  }
  const title = pageTitle(loc.pathname, groups);
  const today = new Date().toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'});

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">Skip to content</a>

      <aside aria-label="Sidebar" className={cn('fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-[#3F0F1C] text-white shadow-2xl transition-transform duration-200 xl:translate-x-0 xl:shadow-none', drawer ? 'translate-x-0' : '-translate-x-full')}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(420px_260px_at_100%_0%,rgba(198,146,20,.16),transparent_65%)]" />
        <div className="relative flex items-center justify-between px-5 pt-6">
          <Link to={admin ? '/admin' : '/seller'} aria-label="Vidasha home" className="-ml-3 block w-[196px]"><img src="/vidasha-logo-dark.png" alt="VIDASHA JAIPUR" width={1040} height={347} className="block h-auto w-full" /></Link>
          <button onClick={() => setDrawer(false)} className="rounded-lg p-2 text-[#E9D3D8] hover:bg-white/10 xl:hidden" aria-label="Close navigation"><X size={20} /></button>
        </div>
        <div className="relative mx-5 mt-3 inline-flex w-fit items-center rounded-full border border-[#C69214]/40 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[.14em] text-[#F0D58E]">{admin ? 'Management console' : 'Staff workspace'}</div>

        <nav className="relative mt-5 flex-1 space-y-6 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
          {groups.map(g => (
            <div key={g.title}>
              {groups.length > 1 && g.items.length > 0 && g.title !== 'Overview' && <p className="mb-2 px-3.5 text-[11px] font-bold uppercase tracking-[.14em] text-[#B58E98]">{g.title}</p>}
              <div className="space-y-1">
                {g.items.map(({to, label, icon: Icon, end}) => {
                  const count = badge(to);
                  return (
                    <NavLink key={to} to={to} end={end} data-testid={'nav-' + to.replaceAll('/', '-')}
                      className={({isActive}) => cn('group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-colors', isActive ? 'bg-white/[.1] text-white' : 'text-[#E0CBD0] hover:bg-white/[.06] hover:text-white')}>
                      {({isActive}) => <>
                        {isActive && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[#E3BE63]" />}
                        <Icon size={19} className={isActive ? 'text-[#E8C46A]' : 'text-[#C9A9B0] group-hover:text-white'} />
                        <span className="flex-1">{label}</span>
                        {count > 0 && <span aria-label={`${count} pending`} className="min-w-[22px] rounded-full bg-[#E3BE63] px-1.5 text-center text-[12px] font-bold leading-[22px] text-[#3F0F1C]">{count > 99 ? '99+' : count}</span>}
                      </>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="relative border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[.06] p-3">
            <Avatar name={identity.name} size={40} tone="dark" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{identity.name}</p>
              <p className="truncate text-[12px] text-[#CDB0B7]">{identity.email}</p>
            </div>
          </div>
          <button type="button" onClick={logout} data-testid="sign-out" className="mt-3 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[14px] font-medium text-[#E0CBD0] hover:bg-white/[.07] hover:text-white"><LogOut size={18} /> Sign out</button>
        </div>
      </aside>
      {drawer && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-[#140E12]/55 backdrop-blur-[2px] xl:hidden" onClick={() => setDrawer(false)} />}

      <div className="app-main min-w-0 xl:pl-[272px]">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-3 border-b border-line bg-white/95 px-4 backdrop-blur md:px-5 xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button className="rounded-lg p-2 hover:bg-canvas xl:hidden" onClick={() => setDrawer(true)} aria-label="Open navigation" aria-expanded={drawer}><Menu size={22} /></button>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-medium text-muted">{admin ? 'Management console' : 'Staff workspace'}</p>
              <h2 className="truncate font-display text-[18px] font-bold leading-tight">{title}</h2>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            {admin?<span className="hidden items-center gap-2 rounded-full border border-line bg-canvas px-3.5 py-2 text-[12.5px] font-medium text-muted md:inline-flex"><CalendarDays size={15} /> {today}</span>:<div className="flex min-w-0 items-center gap-2"><div className="min-w-0 max-w-[130px] sm:max-w-[220px]"><p className="text-[11px] text-muted">Active buyer</p><p className="truncate text-sm font-bold" title={session.data?.buyer?.name}>{session.data?.buyer?.name}</p></div><button onClick={endBuyer} className="btn-outline !min-h-[38px] !px-2 !text-xs whitespace-nowrap"><LogOut size={14}/> <span>End buyer</span></button></div>}
            {admin && (
              <Link to="/admin/payments" aria-label={pending ? `${pending} payments awaiting verification` : 'No payments awaiting verification'} title={pending ? `${pending} payment${pending > 1 ? 's' : ''} awaiting verification${dash.data ? ' (' + short(dash.data.pending.amount) + ')' : ''}` : 'Payments'} className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-[#5F5552] hover:bg-canvas">
                <Bell size={18} />
                {pending > 0 && <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-primary px-1 text-center text-[11px] font-bold leading-[18px] text-white">{pending > 99 ? '99+' : pending}</span>}
              </Link>
            )}
            <div className="flex items-center gap-3 border-l border-line pl-3 sm:pl-4">
              <span className="hidden text-right lg:block"><span className="block text-[14px] font-bold leading-tight">{identity.name}</span><span className="block text-[12px] text-muted">{admin ? 'Administrator' : 'Staff'}</span></span>
              <span className="hidden sm:block"><Avatar name={identity.name} size={40} /></span>
            </div>
          </div>
        </header>
        <main id="main-content" className="mx-auto max-w-[1520px] px-4 py-6 md:px-5 xl:px-8 md:py-6"><Suspense fallback={<div role="status" aria-busy="true"><Skeleton className="h-14 w-72" /><div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[130px]" />)}</div></div>}><Outlet key={admin?'admin':session.data?.visit_id} /></Suspense></main>
      </div>
    </div>
  );
}
