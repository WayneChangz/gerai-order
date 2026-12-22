import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { ChefHat, MessageCircle, Phone, Printer, Search } from 'lucide-react';
import { api } from '@/lib/api';
import type { OrderStatus, StaffOrder } from '@/lib/types';
import { businessDate, jam, minsAgo, minsLeft, nextTime, orderNo, parseRm, rm, statusMessage, waLink } from '@/lib/format';
import { beep, soundReady } from '@/lib/sound';
import { Field, Sheet, Status, Toggle, useAct } from '@/components/ui';

const COLS: [OrderStatus, string][] = [['new', 'Baru'], ['cooking', 'Dimasak'], ['ready', 'Siap']];

export default function Orders() {
  const q = useQuery({ queryKey: ['orders'], queryFn: api.orders, refetchInterval: 10_000, refetchIntervalInBackground: true });
  const stall = useQuery({ queryKey: ['stall'], queryFn: api.stall, refetchInterval: 60_000 });
  const act = useAct();
  const [find, setFind] = useState(''), [tab, setTab] = useState<OrderStatus>('new'), [collect, setCollect] = useState<StaffOrder | null>(null), [cancel, setCancel] = useState<StaffOrder | null>(null), [opening, setOpening] = useState(false), [print, setPrint] = useState<StaffOrder | null>(null);
  const seen = useRef<Set<string> | null>(null), [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!q.data) return;
    const ids = q.data.filter((o) => o.status === 'new').map((o) => o.id);
    if (seen.current && ids.some((i) => !seen.current!.has(i))) beep();
    seen.current = new Set([...(seen.current ?? []), ...ids]);
  }, [q.data]);
  // Skrin jangan padam sepanjang halaman order dibuka.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined, off = false;
    const get = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (off) void l.release(); else lock = l; }).catch(() => {}); };
    get(); document.addEventListener('visibilitychange', get);
    return () => { off = true; void lock?.release(); document.removeEventListener('visibilitychange', get); };
  }, []);
  useEffect(() => { if (!print) return; window.print(); setPrint(null); }, [print]);
  if (!q.data || !stall.data) return <Status q={q.data ? stall : q} />;

  const s = stall.data, open = !!s.open_until && Date.parse(s.open_until) > Date.now();
  const num = find.replace(/\D/g, ''), hits = num ? q.data.filter((o) => o.number === Number(num)) : [];
  const next = (o: StaffOrder) => {
    if (o.status === 'new') act.run(() => api.setStatus(o.id, 'cooking'));
    else if (o.status === 'cooking') act.run(() => api.setStatus(o.id, 'ready'), `Order ${orderNo(o.number)} siap`);
    else if (o.paid_at) act.run(() => api.setStatus(o.id, 'collected'), `Order ${orderNo(o.number)} diserah`, () => setFind(''));
    else setCollect(o);
  };
  const card = (o: StaffOrder) => <Card key={o.id} o={o} busy={act.busy} stallName={s.name} auto={s.wa_auto} onNext={() => next(o)} onEta={(m) => act.run(() => api.setEta(o.id, m), `Order ${orderNo(o.number)}: ${m} minit lagi`)} onCancel={() => setCancel(o)} onPrint={() => setPrint(o)}
    onBack={() => act.run(() => api.setStatus(o.id, o.status === 'collected' ? 'ready' : o.status === 'ready' ? 'cooking' : 'new'))}
    onPaid={(m) => act.run(() => api.setPaid(o.id, m), m ? 'Bayaran disahkan' : 'Tanda bayar dibuang')} onRefund={() => act.run(() => api.markRefunded(o.id), 'Pulangan direkod')} />;
  const finished = q.data.filter((o) => o.status === 'collected' || o.status === 'cancelled').reverse();
  const owed = finished.filter((o) => o.status === 'cancelled' && o.paid_at && !o.refunded_at);

  return (
    <main className="mx-auto max-w-[1240px] px-4 py-4">
      <h1 className="sr-only">Order</h1>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-3"><Toggle on={open} label="Terima order online" disabled={act.busy} onChange={(v) => v ? setOpening(true) : act.run(() => api.setOpenUntil(null), 'Gerai ditutup. Order online berhenti.')} />
          <span className="font-bold">{open ? `Buka sampai ${jam(s.open_until!)}` : 'Tutup, order online berhenti'}</span></div>
        <label className="relative min-w-60 flex-1"><span className="sr-only">Cari nombor order</span><Search className="absolute top-1/2 left-3 -translate-y-1/2 text-pudar" size={22} />
          <input className="field min-h-14 pl-11 text-xl font-bold" inputMode="numeric" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Taip nombor order pelanggan" /></label>
      </div>
      {!soundReady() && <p className="mb-3 text-sm text-pudar">Sentuh skrin sekali supaya bunyi order baru boleh keluar.</p>}
      {num ? <section aria-live="polite">{hits.length ? <div className="grid max-w-xl gap-4">{hits.map(card)}</div> : <p className="py-8 text-center text-lg">Tiada order nombor {orderNo(Number(num))} hari ini.</p>}</section> : <>
        {owed.length > 0 && <section className="mb-6"><h2 className="sign mb-2 text-2xl text-merah">Duit perlu dipulangkan</h2><div className="grid gap-4 lg:grid-cols-3">{owed.map(card)}</div></section>}
        <div className="mb-3 grid grid-cols-3 lg:hidden" role="tablist">{COLS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-12 border-b-4 font-bold ${tab === k ? 'border-biru' : 'border-garis text-pudar'}`}>{l} ({q.data.filter((o) => o.status === k).length})</button>)}</div>
        <div className="grid items-start gap-6 lg:grid-cols-3">{COLS.map(([k, l]) => { const list = q.data.filter((o) => o.status === k); return (
          <section key={k} className={tab === k ? '' : 'max-lg:hidden'} data-col={k}><h2 className="sign mb-3 text-3xl max-lg:hidden">{l} {list.length > 0 && `(${list.length})`}</h2>
            <div className="grid gap-4">{list.length ? list.map(card) : <p className="rounded-xl bg-lantai p-6 text-center text-pudar">{{ new: open ? 'Tiada order baru. Bunyi akan keluar bila ada order.' : 'Buka gerai untuk mula terima order.', cooking: 'Tiada yang sedang dimasak.', ready: 'Tiada yang menunggu diambil.' }[k as 'new']}</p>}</div></section>); })}</div>
        {finished.length > 0 && <details className="mt-8 border-t border-garis pt-3"><summary className="min-h-11 cursor-pointer font-bold">Selesai hari ini ({finished.length})</summary><div className="mt-2 grid items-start gap-4 lg:grid-cols-3">{finished.map(card)}</div></details>}
      </>}
      {collect && <Collect o={collect} busy={act.busy} onClose={() => setCollect(null)} onDone={(m) => act.run(async () => { await api.setPaid(collect.id, m); await api.setStatus(collect.id, 'collected'); }, `Order ${orderNo(collect.number)} dibayar dan diserah`, () => { setCollect(null); setFind(''); })} />}
      {cancel && <Cancel o={cancel} onClose={() => setCancel(null)} onDone={(r) => act.run(() => api.setStatus(cancel.id, 'cancelled', r), `Order ${orderNo(cancel.number)} dibatalkan`, () => setCancel(null))} />}
      {opening && <Opening close={s.close_time} onClose={() => setOpening(false)} onDone={(t) => act.run(() => api.setOpenUntil(t), 'Gerai dibuka', () => setOpening(false))} />}
      {print && createPortal(<Ticket o={print} stall={s.name} />, document.body)}
    </main>
  );
}

function Card({ o, busy, stallName, auto, onEta, onNext, onBack, onCancel, onPaid, onRefund, onPrint }: { o: StaffOrder; busy: boolean; stallName: string; auto: boolean; onEta: (m: number) => void; onNext: () => void; onBack: () => void; onCancel: () => void; onPaid: (m: 'qr' | null) => void; onRefund: () => void; onPrint: () => void }) {
  const live = ['new', 'cooking', 'ready'].includes(o.status);
  const msg = statusMessage(o, stallName, api.demo || !live ? '' : `${location.origin}/o/${o.token}`), wa = auto ? [...(o.wa_messages ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1)?.status : undefined;
  const go = { new: ['Tengah masak', 'btn-utama'], cooking: ['Dah siap', 'btn-biru'], ready: [o.paid_at ? 'Serah kepada pelanggan' : `Terima ${rm(o.total_sen)} dan serah`, 'btn-hijau'] }[o.status as 'new'];
  const small = 'min-h-11 px-1 text-sm font-semibold underline disabled:opacity-50';
  return (
    <article className="overflow-hidden rounded-xl border-[1.5px] border-[#b9bed4]" data-order={o.number}>
      <header className={`flex items-center gap-3 px-4 py-2 ${o.status === 'new' ? 'bg-jingga' : o.status === 'ready' ? 'bg-daun text-white' : 'bg-lantai'}`}>
        <span className="sign text-5xl tabular-nums">{orderNo(o.number)}</span>
        <span className="min-w-0 flex-1 leading-tight"><b className="block truncate">{o.customer_name || 'Order kaunter'}</b><span className="text-sm">{o.status === 'collected' ? `Diambil ${jam(o.collected_at!)}` : o.status === 'cancelled' ? `Batal. ${o.cancel_reason}` : o.pickup_at ? `Ambil pukul ${jam(o.pickup_at)}` : minsAgo(o.created_at)}</span></span>
        <span className="text-right leading-tight"><b className="block">{rm(o.total_sen)}</b><span className="text-sm font-semibold">{o.refunded_at ? 'Dipulangkan' : o.paid_at ? `Dah bayar ${o.payment_method === 'qr' ? 'QR' : 'tunai'}` : 'Belum bayar'}</span></span>
      </header>
      <div className="px-4 py-3">
        <ul className="space-y-1">{o.order_items.map((l, i) => <li key={i} className="flex gap-2"><b className="w-6 shrink-0 tabular-nums">{l.qty}x</b><span><b>{l.name}</b>{(l.choices || l.note) && <span className="block text-sm">{l.choices}{l.note && <b className="text-merah">{l.choices && '. '}{l.note}</b>}</span>}</span></li>)}</ul>
        {o.note && <p className="mt-2 rounded-lg bg-[#fff3cd] px-3 py-2 text-sm font-semibold">Nota: {o.note}</p>}
        {live && !o.paid_at && o.payment_method === 'qr' && <div className="mt-3 rounded-lg bg-lantai p-3 text-sm"><p className="mb-2 font-semibold">{o.payment_claimed_at ? 'Pelanggan kata dah bayar QR. Semak app bank dulu.' : 'Pilih bayar QR, belum bayar.'}</p><button className="btn btn-kosong w-full" disabled={busy} onClick={() => onPaid('qr')}>Sahkan terima {rm(o.total_sen)}</button></div>}
        {go && <button className={`btn mt-3 min-h-13 w-full ${go[1]}`} disabled={busy} onClick={onNext}>{o.status === 'new' && <ChefHat size={20} />}{go[0]}</button>}
        {(o.status === 'new' || o.status === 'cooking') && <div className="mt-3" role="group" aria-label="Berapa minit lagi siap">
          <p className="mb-1 text-sm font-semibold">{o.status === 'cooking' && o.eta_at ? (minsLeft(o.eta_at) ? `Pelanggan diberitahu: ${minsLeft(o.eta_at)} minit lagi` : <span className="text-merah">Masa yang dijanjikan dah lepas</span>) : 'Berapa minit lagi siap?'}</p>
          <div className="grid grid-cols-4 gap-2">{[5, 10, 15, 20].map((m) => <button key={m} className="btn btn-kosong min-h-12 px-0" aria-label={`${m} minit lagi`} disabled={busy} onClick={() => onEta(m)}>{m} min</button>)}</div></div>}
        {o.customer_phone && live && <a className={`btn mt-3 w-full ${o.status === 'ready' && !auto ? 'btn-hijau' : 'btn-kosong'}`} href={waLink(o.customer_phone, msg)} target="_blank" rel="noreferrer"><MessageCircle size={18} />{{ new: 'WhatsApp: order diterima', cooking: 'WhatsApp: tengah masak', ready: 'WhatsApp: dah siap' }[o.status as 'new']}</a>}
        {wa && wa !== 'skipped' && <p className={`mt-1 text-sm font-semibold ${wa === 'failed' ? 'text-merah' : 'text-pudar'}`}>{wa === 'failed' ? 'WhatsApp automatik tak sampai. Tekan butang WhatsApp di atas.' : wa === 'sent' ? 'WhatsApp automatik dah dihantar' : 'WhatsApp automatik sedang dihantar'}</p>}
        {o.status === 'cancelled' && o.paid_at && !o.refunded_at && <button className="btn btn-utama mt-3 w-full" disabled={busy} onClick={onRefund}>Dah pulangkan {rm(o.total_sen)}</button>}
        <div className="mt-1 flex flex-wrap items-center gap-x-4">
          {o.customer_phone && <a className={`${small} inline-flex items-center gap-1`} href={waLink(o.customer_phone, msg)} target="_blank" rel="noreferrer"><Phone size={15} />{o.customer_phone}</a>}
          {['cooking', 'ready', 'collected'].includes(o.status) && <button className={small} disabled={busy} onClick={onBack}>Undur</button>}
          {live && o.paid_at && <button className={small} disabled={busy} onClick={() => onPaid(null)}>Belum bayar sebenarnya</button>}
          {!api.demo && <button className={`${small} inline-flex items-center gap-1`} onClick={onPrint}><Printer size={15} />Cetak</button>}
          {live && <button className={`${small} ml-auto text-merah`} disabled={busy} onClick={onCancel}>Batalkan</button>}
        </div>
      </div>
    </article>
  );
}

function Collect({ o, busy, onClose, onDone }: { o: StaffOrder; busy: boolean; onClose: () => void; onDone: (m: 'cash' | 'qr') => void }) {
  const [got, setGot] = useState(''), sen = parseRm(got), change = sen == null ? null : sen - o.total_sen;
  const quick = [...new Set([o.total_sen, ...[500, 1000, 2000, 5000, 10000].map((n) => Math.ceil(o.total_sen / n) * n)])].sort((a, b) => a - b).slice(0, 4);
  return (
    <Sheet title={`Bayaran order ${orderNo(o.number)}`} onClose={onClose} footer={<div className="grid gap-3 sm:grid-cols-2"><button className="btn btn-hijau min-h-14" disabled={busy || (change != null && change < 0)} onClick={() => onDone('cash')}>Terima tunai, serah</button><button className="btn btn-biru min-h-14" disabled={busy} onClick={() => onDone('qr')}>Dah terima QR, serah</button></div>}>
      <p className="sign text-6xl text-biru">{rm(o.total_sen)}</p><p className="mb-4 font-semibold">{o.customer_name}</p>
      <Field label="Duit diterima (untuk kira baki)"><input className="field text-xl" inputMode="decimal" value={got} onChange={(e) => setGot(e.target.value)} placeholder="0.00" /></Field>
      <div className="mt-2 flex flex-wrap gap-2">{quick.map((n) => <button key={n} className="btn btn-kosong" onClick={() => setGot((n / 100).toFixed(2))}>{rm(n)}</button>)}</div>
      {change != null && <p className={`mt-4 text-2xl font-bold ${change < 0 ? 'text-merah' : 'text-daun'}`} role="status">{change < 0 ? `Kurang ${rm(-change)}` : `Baki ${rm(change)}`}</p>}
    </Sheet>
  );
}

function Cancel({ o, onClose, onDone }: { o: StaffOrder; onClose: () => void; onDone: (r: string) => void }) {
  const opts = ['Bahan dah habis', 'Pelanggan tak datang ambil', 'Pelanggan minta batal', 'Gerai tutup awal'], [r, setR] = useState(opts[0]);
  return <Sheet title={`Batalkan order ${orderNo(o.number)}`} onClose={onClose} footer={<button className="btn btn-utama w-full" onClick={() => onDone(r)}>Batalkan order</button>}>
    <p className="mb-3">Pelanggan akan nampak sebab ini pada pautan order.{o.paid_at && <b> Order ini dah dibayar, jadi {rm(o.total_sen)} perlu dipulangkan.</b>}</p>
    {opts.map((x) => <label key={x} className="flex min-h-11 items-center gap-3"><input type="radio" name="sebab" className="size-5 accent-biru" checked={r === x} onChange={() => setR(x)} />{x}</label>)}</Sheet>;
}

function Opening({ close, onClose, onDone }: { close: string; onClose: () => void; onDone: (iso: string) => void }) {
  const [t, setT] = useState(close.slice(0, 5));
  return <Sheet title="Buka gerai" onClose={onClose} footer={<button className="btn btn-hijau w-full" disabled={!t} onClick={() => onDone(nextTime(t).toISOString())}>Buka gerai</button>}>
    <Field label="Terima order online sampai pukul" hint="Order berhenti sendiri pada masa ini, walaupun anda lupa tutup."><input type="time" className="field" value={t} onChange={(e) => setT(e.target.value)} /></Field></Sheet>;
}

const Ticket = ({ o, stall }: { o: StaffOrder; stall: string }) => (
  <div className="cetak" style={{ width: '48mm', fontSize: 12, color: '#000' }}><div style={{ textAlign: 'center' }}>{stall}<div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.1 }}>{orderNo(o.number)}</div>{o.customer_name}<br />{businessDate(new Date(o.created_at))} {jam(o.created_at)}</div><hr />
    {o.order_items.map((l, i) => <div key={i} style={{ marginBottom: 4 }}><b>{l.qty} x {l.name}</b> {rm(l.line_total_sen)}{(l.choices || l.note) && <div>{[l.choices, l.note].filter(Boolean).join('. ')}</div>}</div>)}{o.note && <div>Nota: {o.note}</div>}<hr /><b>Jumlah {rm(o.total_sen)}</b> {o.paid_at ? 'Dah bayar' : 'Belum bayar'}</div>
);
