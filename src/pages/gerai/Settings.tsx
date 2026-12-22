import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Stall } from '@/lib/types';
import { normalizePhone } from '@/lib/format';
import { shrink } from '@/lib/image';
import { DemoQr } from '@/components/DemoQr';
import { Field, Status, Toggle, useAct } from '@/components/ui';

export default function Settings({ onSignOut }: { onSignOut: () => void }) {
  const q = useQuery({ queryKey: ['stall'], queryFn: api.stall }), act = useAct();
  const [s, setS] = useState<Stall | null>(null), [err, setErr] = useState(''), [up, setUp] = useState(false);
  useEffect(() => { if (q.data) setS((x) => x ?? q.data); }, [q.data]);
  if (!s) return <Status q={q} />;
  const set = (p: Partial<Stall>) => setS({ ...s, ...p });
  const text = (k: 'name' | 'tagline' | 'phone' | 'location_text' | 'maps_url' | 'notice' | 'hours_text' | 'qr_account_name', label: string, max: number, hint?: string) => <Field label={label} hint={hint}><input className="field" name={k} maxLength={max} value={s[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>;
  const save = () => {
    setErr('');
    if (!s.name.trim()) return setErr('Isi nama gerai.');
    if (s.phone && !normalizePhone(s.phone)) return setErr('Nombor telefon gerai tak betul.');
    if (s.maps_url && !/^https:\/\//i.test(s.maps_url)) return setErr('Pautan peta mesti bermula dengan https://');
    if (!s.accept_cash && !s.accept_qr) return setErr('Pilih sekurang-kurangnya satu cara bayar.');
    if (s.accept_qr && !s.qr_image_url) return setErr('Muat naik gambar QR DuitNow dulu.');
    if (!(s.prep_minutes >= 1 && s.prep_minutes <= 180)) return setErr('Masa siap mesti antara 1 hingga 180 minit.');
    if (!(s.max_active_orders >= 1 && s.max_active_orders <= 500)) return setErr('Had order mesti antara 1 hingga 500.');
    // open_until diurus di skrin Order; jangan timpa dengan nilai lama.
    act.run(() => api.saveStall({ name: s.name.trim(), tagline: s.tagline, phone: s.phone, location_text: s.location_text, maps_url: s.maps_url, notice: s.notice, hours_text: s.hours_text, close_time: s.close_time, prep_minutes: s.prep_minutes, max_active_orders: s.max_active_orders, accept_cash: s.accept_cash, accept_qr: s.accept_qr, qr_image_url: s.qr_image_url, qr_account_name: s.qr_account_name }), 'Tetapan disimpan');
  };
  const upload = async (f?: File) => { if (!f) return; setUp(true); try { set({ qr_image_url: await api.uploadImage(await shrink(f, 1000)) }); } catch (e) { setErr((e as Error).message); } finally { setUp(false); } };
  return (
    <main className="mx-auto max-w-[900px] px-4 py-5"><h1 className="sign mb-5 text-4xl">Tetapan</h1>{q.data && <Setup s={q.data} />}
      <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
        <section className="space-y-4"><h2 className="sign text-2xl">Maklumat gerai</h2>{text('name', 'Nama gerai', 60)}{text('tagline', 'Ayat pendek bawah nama', 120)}{text('phone', 'WhatsApp gerai', 20)}{text('hours_text', 'Waktu niaga', 120, 'Contoh: Isnin hingga Sabtu, 5 petang sampai 11 malam.')}{text('location_text', 'Lokasi', 200)}{text('maps_url', 'Pautan Google Maps', 500)}{text('notice', 'Pengumuman', 200, 'Keluar di atas menu. Contoh: Esok cuti.')}</section>
        <section className="space-y-4"><h2 className="sign text-2xl">Order dan bayaran</h2>
          <div className="grid grid-cols-2 gap-3"><Field label="Masa siap (minit)"><input className="field" type="number" min={1} max={180} value={s.prep_minutes || ''} onChange={(e) => set({ prep_minutes: +e.target.value })} /></Field><Field label="Biasa tutup pukul"><input className="field" type="time" value={s.close_time.slice(0, 5)} onChange={(e) => e.target.value && set({ close_time: e.target.value })} /></Field></div>
          <Field label="Had order serentak" hint="Order online berhenti sekejap bila sebanyak ini belum diambil."><input className="field" type="number" min={1} max={500} value={s.max_active_orders || ''} onChange={(e) => set({ max_active_orders: +e.target.value })} /></Field>
          <div className="flex items-center justify-between"><span className="font-semibold">Terima tunai masa ambil</span><Toggle on={s.accept_cash} label="Terima tunai" onChange={(v) => set({ accept_cash: v })} /></div>
          <div className="flex items-center justify-between"><span className="font-semibold">Terima QR DuitNow</span><Toggle on={s.accept_qr} label="Terima QR DuitNow" onChange={(v) => set({ accept_qr: v })} /></div>
          <div className="flex items-center gap-4">{s.qr_image_url && <div className="w-28 shrink-0">{s.qr_image_url === 'demo:qr' ? <DemoQr /> : <img src={s.qr_image_url} alt="QR DuitNow gerai" />}</div>}<label className="btn btn-kosong">{up ? 'Memuat naik…' : 'Muat naik gambar QR'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} /></label></div>
          {text('qr_account_name', 'Nama pada akaun QR', 80, 'Pelanggan semak nama ini sebelum bayar.')}</section>
      </div>
      <div className="sticky bottom-0 mt-6 border-t border-garis bg-white py-3">{err && <p role="alert" className="mb-2 font-semibold text-merah">{err}</p>}<button className="btn btn-utama w-full md:w-auto" disabled={act.busy || up} onClick={save}>Simpan tetapan</button></div>
      <section className="mt-8 grid gap-3 sm:grid-cols-2"><Link className="btn btn-kosong" to="/gerai/poster">Poster QR untuk gerai</Link><Link className="btn btn-kosong" to="/papan">Papan nombor untuk TV atau tablet</Link></section>
      <Team />{!api.demo && <Link to="/gerai/kata-laluan" className="mt-6 mr-6 inline-flex min-h-11 items-center underline">Tukar kata laluan</Link>}<button className="mt-6 min-h-11 underline" onClick={onSignOut}>Log keluar</button>
    </main>
  );
}

/** Apa yang belum diisi sebelum gerai boleh terima order sebenar. Hilang bila semua siap. */
function Setup({ s }: { s: Stall }) {
  const todo = [[s.location_text, 'Lokasi, supaya pelanggan tahu mana nak ambil'], [s.phone, 'WhatsApp gerai, untuk pelanggan bertanya'], [s.hours_text, 'Waktu niaga'], [s.accept_qr && s.qr_image_url, 'Gambar QR DuitNow, kalau nak terima bayaran QR']].filter(([v]) => !v);
  if (!todo.length) return null;
  return <section className="mb-7 rounded-2xl bg-biru p-5 text-white"><h2 className="sign text-2xl text-jingga">Belum diisi</h2><ul className="mt-2 list-disc space-y-1 pl-5">{todo.map(([, l]) => <li key={l as string}>{l}</li>)}</ul></section>;
}

function Team() {
  const q = useQuery({ queryKey: ['team'], queryFn: api.team }), act = useAct(), [f, setF] = useState({ name: '', email: '' });
  if (!q.data) return <Status q={q} />;
  return <section className="mt-10"><h2 className="sign text-2xl">Staf</h2><p className="mb-3 text-pudar">Staf boleh urus order dan tanda makanan habis. Harga, jualan dan tetapan untuk pemilik sahaja.</p>
    <ul>{q.data.staff.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 border-b border-garis py-3"><span className="min-w-0"><b>{p.full_name}</b> <span className="text-pudar">{p.role === 'owner' ? 'Pemilik' : 'Staf'}</span><span className="block truncate text-sm text-pudar">{p.email}</span></span>{p.role === 'staff' && <Toggle on={p.is_active} label={`Akses ${p.full_name}`} onChange={(v) => act.run(() => api.setStaffActive(p.id, v))} />}</li>)}
      {q.data.invites.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 border-b border-garis py-3"><span className="min-w-0"><b>{p.full_name}</b><span className="block truncate text-sm text-pudar">{p.email}, belum daftar</span></span><button className="min-h-11 underline" onClick={() => act.run(() => api.deleteInvite(p.id))}>Batal jemputan</button></li>)}</ul>
    <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); act.run(() => api.invite(f.name.trim(), f.email.trim()), 'Dijemput. Minta staf daftar di halaman /gerai guna emel ini.', () => setF({ name: '', email: '' })); }}><input className="field" placeholder="Nama staf" aria-label="Nama staf" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /><input className="field" type="email" placeholder="Emel staf" aria-label="Emel staf" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /><button className="btn btn-biru">Jemput</button></form></section>;
}
