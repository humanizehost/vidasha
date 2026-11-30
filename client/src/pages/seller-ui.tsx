import React from 'react';
import {ArrowRight, CheckCircle2, Clock3, CreditCard, IndianRupee, Wallet} from 'lucide-react';
import {fmt} from '../lib';
import {cn} from '../components/ui';

export const panel='rounded-[18px] border border-[#E8DED5] bg-white shadow-[0_4px_18px_rgba(42,25,20,.035)]';
export const inputStyle='h-11 w-full rounded-xl border border-[#E3DAD1] bg-white px-3.5 text-[14px] outline-none focus:border-[#A98243]';
export const money=(value:any)=>fmt(value??0);
export function HeadingBlock({eyebrow,title,description,action}:{eyebrow:string;title:string;description?:string;action?:React.ReactNode}){
 return <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div className="min-w-0"><div className="mb-2 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#986829]">{eyebrow}</div><h1 className="font-heading text-[28px] font-extrabold leading-tight tracking-[-.035em] text-[#211915] md:text-[32px]">{title}</h1>{description&&<p className="mt-2 max-w-2xl text-[14px] leading-6 text-[#76675F]">{description}</p>}</div>{action}</div>
}
export function SurfaceHeader({title,subtitle,action}:{title:string;subtitle?:string;action?:React.ReactNode}){
 return <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEE5DC] px-5 py-4 md:px-6"><div><h2 className="font-heading text-[17px] font-bold text-ink">{title}</h2>{subtitle&&<p className="mt-1 text-[12px] text-muted">{subtitle}</p>}</div>{action}</header>
}
export function AmountTile({label,value,hint,kind='neutral'}:{label:string;value:any;hint?:string;kind?:'primary'|'success'|'warning'|'neutral'}){
 const dark=kind==='primary';const Icon=kind==='success'?CheckCircle2:kind==='warning'?Clock3:kind==='primary'?IndianRupee:Wallet;
 return <div className={cn('relative overflow-hidden rounded-2xl border p-4 md:p-5',dark?'border-[#5C1524] bg-[#5C1524] text-white':'border-[#E7DDD4] bg-white text-ink')}>
   {dark&&<div aria-hidden="true" className="absolute -right-9 -top-12 h-32 w-32 rounded-full border-[17px] border-white/[.06]"/>}
   <div className="relative flex items-start justify-between gap-3"><span className={cn('text-[13px] font-semibold',dark?'text-[#E9CDD2]':'text-[#6E605B]')}>{label}</span><span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl',dark?'bg-white/15':'bg-[#F7F0E9] text-primary')}><Icon size={18}/></span></div>
   <div className="relative mt-4 whitespace-nowrap text-[21px] font-extrabold tracking-[-.04em] md:text-[24px]">{money(value)}</div>
   {hint&&<p className={cn('relative mt-2 text-[12px]',dark?'text-[#E5C4CB]':'text-muted')}>{hint}</p>}
 </div>;
}
export function InfoField({label,value}:{label:string;value:any}){return <div className="min-w-0 border-b border-[#F3EDE8] pb-3"><dt className="mb-1 text-[12px] font-medium text-[#897A73]">{label}</dt><dd className="break-words text-[14px] font-semibold leading-6 text-ink">{value||'—'}</dd></div>}
export function AlertEmpty({title,description,action}:{title:string;description?:string;action?:React.ReactNode}){return <div className="px-6 py-16 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#F8F0E7] text-primary"><CreditCard/></div><h3 className="mt-4 font-heading text-[18px] font-bold">{title}</h3>{description&&<p className="mx-auto mt-2 max-w-sm text-[14px] leading-6 text-muted">{description}</p>}{action&&<div className="mt-5">{action}</div>}</div>}
export function TextLinkArrow(){return <ArrowRight size={16} aria-hidden="true"/>}
