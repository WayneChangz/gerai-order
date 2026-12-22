import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, ClipboardList, Plus, Settings as Cog, UtensilsCrossed } from 'lucide-react';
import { api } from '@/lib/api';
import { Field, Status, useAct } from '@/components/ui';
import Menu from './Menu';
import Orders from './gerai/Orders';
import MenuAdmin from './gerai/MenuAdmin';
import Sales from './gerai/Sales';
import Settings from './gerai/Settings';
import Poster from './gerai/Poster';

export default function Gerai() {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: 60_000 });
  useEffect(() => api.onChange(() => { void qc.invalidateQueries({ queryKey: ['orders'] }); void qc.invalidateQueries({ queryKey: ['report'] }); }), [qc, me.data?.staff?.id]);
  useEffect(() => { document.title = 'Gerai: order'; }, []);
  const { pathname } = useLocation();
  if (me.data === undefined) return <Status q={me} />;
  const out = () => api.signOut().then(() => qc.invalidateQueries());
  if (!me.data) return <Login />;
  if (pathname === '/gerai/kata-laluan') return <Password />;
  if (!me.data.staff) return <div className="mx-auto max-w-md p-8"><h1 className="sign text-4xl">Akaun belum ada akses</h1><p className="my-4">Akaun {me.data.email} belum dijemput ke gerai ini. Minta pemilik jemput emel ini dalam Tetapan, kemudian log masuk semula.</p><button className="btn btn-biru" onClick={out}>Log keluar</button></div>;
  const owner = me.data.staff.role === 'owner';
  const tabs = [['', 'Order', ClipboardList], ['kaunter', 'Kaunter', Plus], ['menu', 'Menu', UtensilsCrossed], ...(owner ? [['jualan', 'Jualan', BarChart3], ['tetapan', 'Tetapan', Cog]] : [])] as [string, string, typeof Cog][];
  return (
    <div className="min-h-dvh">
      <nav className="bg-biru text-white print:hidden" aria-label="Menu gerai"><div className="scroll-x mx-auto flex max-w-[1240px] items-stretch sm:px-4">
        {tabs.map(([to, l, I]) => <NavLink key={to} end={!to} to={`/gerai${to && '/' + to}`} className={({ isActive }) => `flex min-h-14 flex-1 items-center justify-center gap-x-2 px-2 text-sm font-bold max-sm:flex-col max-sm:py-1.5 sm:flex-none sm:px-5 sm:text-base ${isActive ? 'bg-white text-biru' : 'hover:bg-biru-tua'}`}><I size={20} />{l}</NavLink>)}
        <button className="ml-auto hidden px-4 font-semibold underline sm:block" onClick={out}>Log keluar</button></div></nav>
      <Routes>
        <Route index element={<Orders />} />
        <Route path="kaunter" element={<Menu counter />} />
        <Route path="menu" element={<MenuAdmin owner={owner} />} />
        {owner && <><Route path="jualan" element={<Sales />} /><Route path="tetapan" element={<Settings onSignOut={out} />} /><Route path="poster" element={<Poster />} /></>}
        <Route path="*" element={<Navigate to="/gerai" replace />} />
      </Routes>
    </div>
  );
}

function Password() {
  const nav = useNavigate(), [pw, setPw] = useState(''), act = useAct();
  return (
    <main className="mx-auto max-w-sm px-4 py-10"><h1 className="sign mb-6 text-5xl text-biru">Kata laluan baru</h1>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act.run(() => api.changePassword(pw), 'Kata laluan ditukar', () => nav('/gerai')); }}>
        <Field label="Kata laluan baru" hint="Sekurang-kurangnya 8 aksara."><input className="field" type="password" name="new-password" autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <button className="btn btn-utama w-full" disabled={act.busy}>Simpan kata laluan</button></form>
      <Link to="/gerai" className="mt-4 inline-flex min-h-11 items-center underline">Kembali</Link></main>
  );
}

function Login() {
  const qc = useQueryClient(), [reg, setReg] = useState(false), [f, setF] = useState({ name: '', email: '', pw: '' }), [err, setErr] = useState(''), [info, setInfo] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (reg) { const r = await api.signUp(f.email.trim(), f.pw, f.name); if (r.needsConfirm) { setInfo('Semak emel dan tekan pautan pengesahan, kemudian log masuk.'); setReg(false); return; } } else await api.signIn(f.email.trim(), f.pw);
      await qc.invalidateQueries();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <main className="mx-auto max-w-sm px-4 py-10"><h1 className="sign mb-1 text-5xl text-biru">{reg ? 'Daftar akaun' : 'Log masuk gerai'}</h1>
      <p className="mb-6 text-pudar">{reg ? 'Guna emel yang dijemput oleh pemilik gerai.' : 'Untuk pemilik dan staf gerai.'}</p>
      <form onSubmit={go} className="space-y-4">
        {reg && <Field label="Nama"><input className="field" name="name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>}
        <Field label="Emel"><input className="field" type="email" name="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Kata laluan"><input className="field" type="password" name="password" minLength={reg ? 8 : 6} autoComplete={reg ? 'new-password' : 'current-password'} required value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} /></Field>
        {info && <p role="status" className="font-semibold text-daun">{info}</p>}{err && <p role="alert" className="font-semibold text-merah">{err}</p>}
        <button className="btn btn-utama w-full" disabled={busy}>{reg ? 'Daftar' : 'Log masuk'}</button></form>
      {!reg && <button type="button" className="mt-4 mr-6 min-h-11 underline" disabled={busy} onClick={async () => {
        setErr(''); setInfo(''); if (!/^\S+@\S+$/.test(f.email.trim())) return setErr('Isi emel dulu, kemudian tekan Lupa kata laluan.');
        try { await api.requestReset(f.email.trim()); setInfo('Kalau emel ini ada akaun, pautan tukar kata laluan dah dihantar.'); } catch (x) { setErr((x as Error).message); } }}>Lupa kata laluan?</button>}
      <button className="mt-4 min-h-11 underline" onClick={() => { setReg(!reg); setErr(''); }}>{reg ? 'Dah ada akaun? Log masuk' : 'Kali pertama? Daftar akaun'}</button></main>
  );
}
