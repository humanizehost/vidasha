import React, {useState} from 'react';
import {Link, Navigate, useNavigate} from 'react-router-dom';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {ArrowRight, BadgeCheck, Eye, EyeOff, Gem, LockKeyhole, Mail, ShieldCheck, TrendingUp, Users, Wallet, Grid2X2, Loader2} from 'lucide-react';
import {api, json} from '../lib';
import {cn} from '../components/ui';

type Role = 'seller' | 'admin';

const copy = {
  seller: {
    badge: 'Staff workspace',
    title: 'Staff sign in',
    subtitle: 'Sign in to present designs, manage your buyers and track every order.',
    headline: 'Fine jewellery, thoughtfully sold.',
    lead: 'One refined workspace for presenting exceptional designs, building trusted buyer relationships and following every order and payment.',
    features: [
      [Grid2X2, 'Curated catalogue', 'Browse and filter the full design collection with live pricing.'],
      [Users, 'Buyer relationships', 'Keep buyer profiles, order history and follow-ups in one place.'],
      [Wallet, 'Orders & collections', 'Record advances, track dues and watch payments get verified.'],
    ],
  },
  admin: {
    badge: 'Administrator console',
    title: 'Admin sign in',
    subtitle: 'Sign in with your administrator account to manage the catalogue, team and finances.',
    headline: 'Complete control of your wholesale business.',
    lead: 'Monitor sales, manage your sales team, verify payments and keep the design catalogue current, all from one console.',
    features: [
      [TrendingUp, 'Live business overview', 'Revenue, collections and receivables across every staff member.'],
      [Users, 'Team & access control', 'Create staff accounts, reset credentials and revoke access instantly.'],
      [BadgeCheck, 'Payment verification', 'Review declared payments and keep balances accurate.'],
    ],
  },
} as const;

// A subtle jaali-style lattice used as the decorative background of the brand panel.
const lattice = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'%3E%3Cg fill='none' stroke='%23C69214' stroke-opacity='.16' stroke-width='1'%3E%3Cpath d='M36 4 68 36 36 68 4 36Z'/%3E%3Cpath d='M36 20 52 36 36 52 20 36Z'/%3E%3C/g%3E%3C/svg%3E")`;

export function Login({role}: {role: Role}) {
  const c = copy[role];
  const navigate = useNavigate();
  const qc = useQueryClient();
  const home = role === 'seller' ? '/seller' : '/admin';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Already signed in? Skip the form.
  const me = useQuery({queryKey: ['identity', role], queryFn: () => api('/auth/me?role=' + role), retry: false, staleTime: 0});
  if (me.data?.role === role) return <Navigate replace to={home} />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const data = await api(`/auth/${role}/login`, json('POST', {email: email.trim(), password}));
      if (data.role !== role) throw Error('Incorrect account type');
      await qc.invalidateQueries({queryKey: ['identity', role]});
      navigate(home, {replace: true});
    } catch (err: any) {
      setError(err.message || 'Sign-in failed. Please try again.');
      setPassword('');
    } finally { setBusy(false); }
  }

  return (
    <div className="login-layout grid min-h-[100dvh] bg-canvas text-ink lg:grid-cols-[1.08fr_1fr]">
      <a href="#signin" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">Skip to sign in</a>

      {/* ───────── Brand panel (left) ───────── */}
      <aside className="login-brand relative hidden overflow-hidden bg-[#3B0D19] text-white lg:flex lg:flex-col lg:justify-between" aria-label="About Vidasha Jaipur">
        <div aria-hidden="true" className="absolute inset-0" style={{backgroundImage: lattice}} />
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(900px_520px_at_85%_-10%,rgba(198,146,20,.28),transparent_60%),radial-gradient(700px_500px_at_-10%_110%,rgba(124,33,58,.65),transparent_60%)]" />
        <div aria-hidden="true" className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-[#C69214]/50 to-transparent" />

        <div className="relative px-14 pt-12 xl:px-20 xl:pt-14">
          <img src="/vidasha-logo-dark.png" alt="VIDASHA JAIPUR" width={1040} height={347} className="-ml-7 block h-auto w-[290px] xl:w-[320px]" />
        </div>

        <div className="relative px-14 xl:px-20">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C69214]/40 bg-white/5 px-3.5 py-1.5 text-[12px] font-semibold uppercase tracking-[.14em] text-[#F0D58E]">
            <Gem size={14} /> Private wholesale platform
          </div>
          <h1 className="mt-6 max-w-[520px] font-display text-[40px] font-bold leading-[1.12] tracking-[-.035em] xl:text-[46px]">{c.headline}</h1>
          <p className="mt-5 max-w-[500px] text-[16px] leading-7 text-[#E9D3D8]">{c.lead}</p>
          <ul className="mt-10 max-w-[520px] space-y-5">
            {c.features.map(([Icon, title, desc]: any) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[#C69214]/35 bg-white/[.06] text-[#F0D58E]"><Icon size={20} /></span>
                <span><span className="block text-[15px] font-semibold">{title}</span><span className="mt-0.5 block text-[14px] leading-6 text-[#D9BEC5]">{desc}</span></span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center justify-between px-14 pb-9 text-[12.5px] text-[#C9A9B0] xl:px-20">
          <span>© {new Date().getFullYear()} Vidasha Jaipur</span>
          <span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-[#E3BE63]" /> Encrypted, role-based access</span>
        </div>
      </aside>

      {/* ───────── Sign-in panel (right) ───────── */}
      <main id="signin" className="login-form-panel relative flex flex-col items-center justify-center px-5 py-5 sm:px-8">
        <div className="mb-8 lg:hidden">
          <img src="/vidasha-logo-light.png" alt="VIDASHA JAIPUR" width={1040} height={347} className="mx-auto block h-auto w-[210px]" />
        </div>

        <div className="w-full max-w-[440px]">
          <div className="login-card rounded-[22px] border border-[#E8DCD0] bg-white p-7 shadow-[0_20px_60px_rgba(56,33,24,.08)] sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F8EFE3] px-3 py-1.5 text-[12px] font-bold uppercase tracking-[.12em] text-[#8A5F1E]">
              <LockKeyhole size={13} /> {c.badge}
            </div>
            <h2 className="mt-5 font-display text-[30px] font-bold tracking-tight">{c.title}</h2>
            <p className="mt-2 text-[14.5px] leading-6 text-muted">{c.subtitle}</p>

            <form onSubmit={submit} className="login-form mt-5 space-y-4" noValidate={false}>
              <label className="block">
                <span className="label">Work email</span>
                <span className="relative block">
                  <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A29792]" />
                  <input className="field !pl-11" type="email" name="email" autoComplete="username" inputMode="email" autoFocus required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@company.com" data-testid="login-email" />
                </span>
              </label>

              <label className="block">
                <span className="label">Password</span>
                <span className="relative block">
                  <LockKeyhole size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A29792]" />
                  <input className="field !pl-11 !pr-12" data-testid="login-password" type={visible ? 'text' : 'password'} name="password" autoComplete="current-password" required value={password}
                    onChange={e => setPassword(e.target.value)} onKeyUp={e => setCapsLock(e.getModifierState?.('CapsLock') || false)} onBlur={() => setCapsLock(false)} placeholder="Enter your password" />
                  <button type="button" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible}
                    className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-[#7A6A62] hover:bg-[#F6F0EA]">
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
                {capsLock && <span className="mt-2 block text-[12.5px] font-medium text-amber-700">Caps Lock is on.</span>}
              </label>

              <div aria-live="polite" className={error ? '' : '!mt-0'}>
                {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] font-medium text-red-800">{error}</div>}
              </div>

              <button type="submit" disabled={busy || !email || !password} data-testid="submit-login"
                className={cn('btn-primary w-full !min-h-[50px] !text-[15px]')}>
                {busy ? <><Loader2 size={18} className="animate-spin" /> Signing in…</> : <>Sign in <ArrowRight size={18} /></>}
              </button>
            </form>

            <p className="mt-7 flex items-start gap-2 border-t border-[#F1E9E0] pt-5 text-[12.5px] leading-5 text-muted">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#A17643]" />
              <span>Authorised staff only. {role === 'seller' ? 'Credentials are issued by your administrator. If you cannot sign in, ask them to reset your password.' : 'All sign-in attempts are rate limited and sessions expire automatically.'}</span>
            </p>
          </div>
          <p className="mt-6 text-center text-[12.5px] text-[#8C7E76] lg:hidden">© {new Date().getFullYear()} Vidasha Jaipur · Private wholesale workspace</p>
          {role === 'seller' && <p className="mt-5 hidden text-center text-[12.5px] text-[#8C7E76] lg:block">Need access? Contact your Vidasha administrator.</p>}
        </div>
      </main>
    </div>
  );
}
