import {toast} from 'sonner';
export const fmt=(value:any)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number(value)||0);
export const short=(value:any)=>{const n=Number(value)||0;return n>=1e7?`₹${(n/1e7).toFixed(2)} Cr`:n>=1e5?`₹${(n/1e5).toFixed(2)} L`:fmt(n)};
export const date=(v:any)=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—';
export const label=(s:any)=>String(s||'').replaceAll('_',' ').replace(/\b\w/g,(c:string)=>c.toUpperCase());
let buyerVisit:string|null=null;
export function setBuyerVisit(id:string|null){buyerVisit=id;}
export async function api<T=any>(url:string,options:RequestInit={}):Promise<T>{const headers:Record<string,string>={...(options.headers as Record<string,string>||{})};if(url.startsWith('/seller/')&&buyerVisit&&!headers['X-Buyer-Visit'])headers['X-Buyer-Visit']=buyerVisit;if(options.body&&!(options.body instanceof FormData))headers['Content-Type']='application/json';const response=await fetch('/api'+url,{credentials:'include',...options,headers});let data:any;try{data=await response.json();}catch{data={message:response.statusText||'Invalid server response'};}if(!response.ok)throw Error(data.message||'Request failed');return data;}
export const json=(method:string,body:any):RequestInit=>({method,body:JSON.stringify(body)});
export async function run(task:()=>Promise<any>,success='Saved successfully',after?:()=>any){try{const result=await task();toast.success(success);await after?.();return result;}catch(e:any){toast.error(e.message||'Something went wrong');return null;}}
export const sampleImg='https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=700&q=80';
