import React from 'react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell} from 'recharts';
import {ArrowRight, BadgeCheck, Clock3, FileQuestion, IndianRupee, Layers, MessagesSquare, Package, Plus, Users, Wallet} from 'lucide-react';
import {api, fmt, short, date, label} from '../lib';
import {Button, Group, KpiCard, KpiGrid, Notice, Panel, Skeleton, Status} from '../components/ui';

const shades = ['#59182B', '#A88042', '#945D6D', '#D3B290', '#7D745F', '#6A7A70', '#BDA5A7'];
const axis = {fontSize: 12, fill: '#776963'};
const inr = (v: number) => v >= 1e7 ? `${(v / 1e7).toFixed(1)}Cr` : v >= 1e5 ? `${Math.round(v / 1e5)}L` : String(v);

export default function AdminDashboard() {
  const q = useQuery({queryKey: ['admin-dashboard'], queryFn: () => api('/admin/dashboard'), retry: 1, refetchInterval: 60000});
  const d = q.data;

  if (q.isPending) return <div aria-busy="true" role="status"><Skeleton className="h-16 w-80" /><div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[142px]" />)}</div><Skeleton className="mt-5 h-72" /></div>;
  if (q.isError) return <Notice tone="danger" title="The overview could not load" action={<Button variant="outline" onClick={() => q.refetch()}>Retry</Button>}>{(q.error as Error).message}. Check /api/health and the API server logs.</Notice>;

  const orderCount = Math.max(0, Number(d.orders.total || 0) - Number(d.orders.enquiries || 0));
  const revenue = Number(d.orders.revenue || 0), collected = Number(d.orders.collected || 0);
  const rate = revenue > 0 ? Math.round(collected / revenue * 100) : 0;
  const pendingCount = Number(d.pending.count || 0), enquiries = Number(d.orders.enquiries || 0);

  return <div>
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow">BUSINESS CONTROL CENTRE</p><h1 className="heading mt-2">Wholesale overview</h1><p className="mt-2 text-[14px] leading-6 text-muted">Company-wide performance across all sellers, orders and collections.</p></div>
      <div className="flex flex-wrap gap-2"><Link to="/admin/sellers" className="btn-outline"><Users size={16} /> Sales team</Link><Link to="/admin/products/new" className="btn-primary"><Plus size={17} /> New design</Link></div>
    </div>

    {(pendingCount > 0 || enquiries > 0) && <div className="mb-7 grid gap-3 lg:grid-cols-2">
      {pendingCount > 0 && <Notice tone="warning" title={`${pendingCount} payment${pendingCount > 1 ? 's' : ''} awaiting verification`} action={<Link to="/admin/payments" className="btn-outline !min-h-[38px] !bg-white !px-3.5 !text-[13px]">Review <ArrowRight size={15} /></Link>}>{short(d.pending.amount)} declared by sellers is not yet counted as collected.</Notice>}
      {enquiries > 0 && <Notice tone="info" title={`${enquiries} open enquir${enquiries > 1 ? 'ies' : 'y'}`} action={<Link to="/admin/orders" className="btn-outline !min-h-[38px] !bg-white !px-3.5 !text-[13px]">Open pipeline <ArrowRight size={15} /></Link>}>Quotation requests that have not been converted to orders.</Notice>}
    </div>}

    <Group title="Revenue & collections">
      <KpiGrid>
        <KpiCard tone="primary" label="Total order value" value={short(revenue)} sub="Non-cancelled orders, all sellers" icon={IndianRupee} />
        <KpiCard tone="success" label="Verified collections" value={short(collected)} sub={`${rate}% of order value collected`} icon={BadgeCheck} progress={rate} />
        <KpiCard label="Outstanding receivables" value={short(d.orders.dues)} sub="Unpaid balance on active orders" icon={Wallet} to="/admin/orders" />
        <KpiCard tone="warning" label="Awaiting verification" value={short(d.pending.amount)} sub={`${pendingCount} pending declaration${pendingCount === 1 ? '' : 's'}`} icon={Clock3} to="/admin/payments" />
      </KpiGrid>
    </Group>

    <Group title="Business activity">
      <KpiGrid>
        <KpiCard label="Orders placed" value={orderCount} sub="Confirmed order records" icon={Package} to="/admin/orders" />
        <KpiCard label="Open enquiries" value={enquiries} sub="Quotation requests in pipeline" icon={MessagesSquare} to="/admin/orders" />
        <KpiCard label="Active designs" value={d.products.active || 0} sub={`${d.products.total || 0} total · ${d.products.draft || 0} in draft`} icon={Layers} to="/admin/products" />
        <KpiCard label="Buyer accounts" value={d.buyers || 0} sub="Customers in the shared CRM" icon={Users} to="/admin/buyers" />
      </KpiGrid>
    </Group>

    <Group title="Trends">
      <div className="grid gap-5 xl:grid-cols-[1.4fr_.9fr]">
        <Panel eyebrow="SALES TREND" title="Order value, last 14 days">
          <div className="h-[280px] w-full">{d.trend.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={d.trend}><defs><linearGradient id="adminTrend" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#A88042" stopOpacity={.28} /><stop offset="100%" stopColor="#A88042" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#F0E9E2" /><XAxis dataKey="day" tick={axis} tickLine={false} axisLine={false} tickFormatter={(v: string) => v.slice(5)} /><YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={inr} /><Tooltip formatter={(v: any) => fmt(v)} labelFormatter={(v: any) => date(v)} /><Area type="monotone" dataKey="value" stroke="#59182B" strokeWidth={3} fill="url(#adminTrend)" /></AreaChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-[13px] text-muted">Orders will appear here once sales are recorded.</div>}</div>
        </Panel>
        <Panel eyebrow="WORKFLOW" title="Order pipeline">
          <div className="h-[200px]">{d.byStatus.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={d.byStatus} nameKey="name" dataKey="value" innerRadius={58} outerRadius={86} paddingAngle={3}>{d.byStatus.map((_: any, i: number) => <Cell key={i} fill={shades[i % shades.length]} />)}</Pie><Tooltip formatter={(v: any, n: any) => [v, label(n)]} /></PieChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-[13px] text-muted">No orders yet</div>}</div>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">{d.byStatus.map((s: any, i: number) => <li className="flex items-center gap-2 text-[13px] text-muted" key={s.name}><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{background: shades[i % shades.length]}} /><span className="flex-1 truncate">{label(s.name)}</span><b className="text-ink">{s.value}</b></li>)}</ul>
        </Panel>
      </div>
    </Group>

    <Group title="Products & recent activity">
      <div className="grid gap-5 xl:grid-cols-[.9fr_1.1fr]">
        <Panel eyebrow="PRODUCT PERFORMANCE" title="Sales by jewellery category">
          <div className="h-[320px]">{d.categories.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={d.categories} layout="vertical" margin={{left: 0, right: 18}}><CartesianGrid stroke="#EFE8E1" horizontal={false} /><XAxis type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={inr} /><YAxis type="category" dataKey="name" tick={axis} tickLine={false} axisLine={false} width={116} /><Tooltip formatter={(v: any) => fmt(v)} /><Bar dataKey="value" fill="#A88042" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-[13px] text-muted">No category sales recorded</div>}</div>
        </Panel>
        <Panel flush eyebrow="LATEST ACTIVITY" title="Recent orders & enquiries" action={<Link to="/admin/orders" className="inline-flex items-center gap-1 text-[13px] font-bold text-primary">View all <ArrowRight size={15} /></Link>}>
          {d.recent.length ? <div className="overflow-x-auto"><table className="table !min-w-[440px]"><thead><tr><th>Order</th><th>Buyer</th><th className="text-right">Value</th><th className="text-right">Status</th></tr></thead><tbody>{d.recent.map((o: any) => <tr key={o.id}><td><div className="font-mono text-[13px] font-bold text-primary">{o.number}</div><div className="mt-0.5 text-[12px] text-muted">{date(o.created_at)}</div></td><td className="font-semibold">{o.company || o.buyer_name}</td><td className="text-right font-semibold">{fmt(o.total)}</td><td className="text-right"><Status value={o.status} /></td></tr>)}</tbody></table></div> : <div className="flex flex-col items-center px-6 py-14 text-center text-[13px] text-muted"><FileQuestion className="mb-3 text-gold" /> New orders will appear in this table.</div>}
        </Panel>
      </div>
    </Group>
  </div>;
}
