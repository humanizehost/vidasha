import React from 'react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {ArrowRight, CalendarDays, IndianRupee, Store, Users} from 'lucide-react';
import AdminDashboard from './admin-dashboard';
import {api, fmt, short} from '../lib';
import {Group, KpiCard, KpiGrid, Notice, Panel, Status} from '../components/ui';

function Empty({text}: {text: string}) { return <p className="px-6 py-10 text-center text-[13px] text-muted">{text}</p>; }

export default function AdminOverview() {
  const q = useQuery({queryKey: ['admin', 'insights'], queryFn: () => api('/admin/insights'), refetchInterval: 60000});
  const d = q.data;
  return <div>
    <AdminDashboard />
    {q.isError && <div className="mt-8"><Notice tone="danger" title="Sales insights could not load">{(q.error as Error).message}</Notice></div>}
    {d && <Group title="Sales intelligence" description="Today, this month and where the money is sitting.">
      <KpiGrid>
        <KpiCard compact label="Today's order value" value={short(d.today.value)} sub={`${d.today.count} order${d.today.count === 1 ? '' : 's'} created today`} icon={IndianRupee} />
        <KpiCard compact label="This month's order value" value={short(d.month.value)} sub={`${d.month.count} order${d.month.count === 1 ? '' : 's'} this month`} icon={CalendarDays} />
        <KpiCard compact label="Buyers served today" value={d.buyersToday} sub="Unique buyers with orders or enquiries" icon={Users} />
        <KpiCard compact label="Average order value" value={d.month.count ? short(Number(d.month.value) / Number(d.month.count)) : '₹0'} sub="This month, non-cancelled" icon={Store} />
      </KpiGrid>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel flush eyebrow="COLLECTIONS" title="By payment mode" action={<span className="text-[12px] text-muted">Only verified payments count as collected</span>}>
          {d.paymentsByMode.length ? <div className="overflow-x-auto"><table className="table !min-w-[420px]"><thead><tr><th>Mode</th><th className="text-right">Entries</th><th className="text-right">Verified</th><th className="text-right">Pending</th></tr></thead><tbody>{d.paymentsByMode.map((p: any) => <tr key={p.mode}><td className="font-semibold">{p.mode}</td><td className="text-right">{p.count}</td><td className="text-right font-semibold">{fmt(p.verified)}</td><td className="text-right text-[#95692F]">{fmt(p.pending)}</td></tr>)}</tbody></table></div> : <Empty text="No payments recorded yet." />}
        </Panel>
        <Panel flush eyebrow="CUSTOMERS" title="Top wholesale buyers" action={<Link className="text-[13px] font-bold text-primary" to="/admin/buyers">All buyers</Link>}>
          {d.topBuyers.length ? <div className="overflow-x-auto"><table className="table !min-w-[460px]"><thead><tr><th>Buyer / firm</th><th className="text-right">Orders</th><th className="text-right">Value</th><th className="text-right">Due</th></tr></thead><tbody>{d.topBuyers.map((b: any) => <tr key={b.id}><td><div className="font-semibold">{b.company || b.name}</div><div className="text-[12px] text-muted">{b.mobile}{b.city ? ' · ' + b.city : ''}</div></td><td className="text-right">{b.orders}</td><td className="text-right font-semibold">{fmt(b.total)}</td><td className={'text-right ' + (Number(b.due) > 0 ? 'font-semibold text-primary' : 'text-muted')}>{fmt(b.due)}</td></tr>)}</tbody></table></div> : <Empty text="Buyers will be ranked here once orders are placed." />}
        </Panel>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel flush eyebrow="RECEIVABLES" title="Largest outstanding orders" action={<Link className="inline-flex items-center gap-1 text-[13px] font-bold text-primary" to="/admin/orders">All orders <ArrowRight size={14} /></Link>}>
          {d.outstanding.length ? <div className="overflow-x-auto"><table className="table !min-w-[420px]"><thead><tr><th>Order / buyer</th><th className="text-right">Total</th><th className="text-right">Due</th></tr></thead><tbody>{d.outstanding.map((o: any) => <tr key={o.id}><td><div className="font-mono text-[13px] font-bold">{o.number}</div><div className="text-[12px] text-muted">{o.company || o.buyer_name}</div></td><td className="text-right">{fmt(o.total)}</td><td className="text-right font-bold text-primary">{fmt(o.balance_due)}</td></tr>)}</tbody></table></div> : <Empty text="No outstanding balances. Everything is collected." />}
        </Panel>
        <Panel flush eyebrow="FINANCE" title="Recent payment entries" action={<Link className="inline-flex items-center gap-1 text-[13px] font-bold text-primary" to="/admin/payments">Verify payments <ArrowRight size={14} /></Link>}>
          {d.recentPayments.length ? <div className="overflow-x-auto"><table className="table !min-w-[420px]"><thead><tr><th>Order / mode</th><th className="text-right">Amount</th><th className="text-right">Status</th></tr></thead><tbody>{d.recentPayments.map((p: any) => <tr key={p.id}><td><div className="font-mono text-[13px] font-bold">{p.number}</div><div className="text-[12px] text-muted">{p.mode} · {p.buyer_name}</div></td><td className="text-right font-semibold">{fmt(p.amount)}</td><td className="text-right"><Status value={p.status} /></td></tr>)}</tbody></table></div> : <Empty text="No payment entries yet." />}
        </Panel>
      </div>
    </Group>}
  </div>;
}
