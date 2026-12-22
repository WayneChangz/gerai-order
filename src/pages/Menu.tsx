import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Clock, MapPin, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { MenuItem, PayMethod, Storefront } from '@/lib/types';
import { addLine, cartTotal, choiceNames, defaultChoices, inCart, unitPrice, validLines, type CartLine } from '@/lib/cart';
import { jam, normalizePhone, orderNo, pickupSlots, rm } from '@/lib/format';
import { load, myOrders, rememberOrder, save } from '@/lib/store';
import { FoodImage } from '@/components/Art';
import { Field, Qty, Sheet, Status } from '@/components/ui';

/** Laman pelanggan. Dengan `counter`, skrin yang sama dipakai staf untuk order di kaunter. */
export default function Menu({ counter = false }: { counter?: boolean }) {
  const cartKey = counter ? 'gerai-cart-kaunter' : 'gerai-cart';
  const q = useQuery({ queryKey: ['storefront'], queryFn: api.storefront, refetchInterval: 30_000 });
  const [cart, setCart] = useState<CartLine[]>(() => load(cartKey, []));
  const [pick, setPick] = useState<MenuItem | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => save(cartKey, cart), [cart, cartKey]);
  const data = q.data;
  useEffect(() => {
    if (!data) return;
    setCart((c) => { const ok = validLines(c, data.items); if (ok.length === c.length) return c; toast.info('Ada item dalam order yang dah habis, jadi dibuang.'); return ok; });
  }, [data]);
  useEffect(() => { if (data && !counter) document.title = `Order ${data.stall.name}`; }, [data, counter]);
  if (!data) return <Status q={q} />;

  const canOrder = counter || data.stall.is_open;
  const count = cart.reduce((s, l) => s + l.qty, 0), total = cartTotal(cart, data.items);
  const groups = [...data.categories.map((c) => ({ ...c, items: data.items.filter((i) => i.category_id === c.id) })),
    { id: 'lain', name: 'Lain-lain', items: data.items.filter((i) => !data.categories.some((c) => c.id === i.category_id)) }].filter((g) => g.items.length);
  const checkout = <Checkout data={data} cart={cart} setCart={setCart} counter={counter} onDone={() => { setCart([]); setOpen(false); }} />;

  return (
    <div className="pb-28 lg:pb-10">
      {counter ? <h1 className="sign px-4 pt-5 text-4xl lg:px-6">Order kaunter</h1> : <Header data={data} />}
      <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-6">
        <main>
          <nav className="scroll-x sticky top-0 z-10 flex gap-1 border-b border-garis bg-white px-4 lg:px-0" aria-label="Bahagian menu">
            {groups.map((g) => <button key={g.id} className="min-h-12 shrink-0 px-3 font-bold whitespace-nowrap text-kanvas hover:underline" onClick={() => document.getElementById(`k-${g.id}`)?.scrollIntoView({ behavior: 'smooth' })}>{g.name}</button>)}
          </nav>
          {!groups.length && <p className="p-10 text-center text-pudar">Menu belum diisi.</p>}
          {groups.map((g) => (
            <section key={g.id} id={`k-${g.id}`} className="scroll-mt-14 px-4 pt-6 lg:px-0">
              <h2 className="sign mb-3 text-3xl">{g.name}</h2>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3">
                {g.items.map((m) => {
                  const n = inCart(cart, m.id), off = m.is_sold_out || !canOrder;
                  return (
                    <li key={m.id}>
                      <button className="group block w-full text-left disabled:cursor-not-allowed" disabled={off} onClick={() => setPick(m)} data-testid="menu-item">
                        <span className={`relative block ${m.is_sold_out ? 'grayscale' : ''}`}>
                          <FoodImage image={m.image} name="" className="aspect-square w-full overflow-hidden rounded-2xl" />
                          {m.is_sold_out ? <span className="sign absolute inset-x-0 bottom-0 rounded-b-2xl bg-dakwat py-2 text-center text-xl text-white">Habis</span>
                            : canOrder && <span className={`absolute right-2 bottom-2 grid size-11 place-items-center rounded-full border-2 border-white font-bold text-white ${n ? 'bg-daun' : 'bg-cili group-hover:bg-cili-tua'}`}>{n || <Plus size={22} strokeWidth={3} />}</span>}
                        </span>
                        <span className="mt-2 block leading-snug font-bold">{m.name}</span>
                        <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-pudar">{m.description}</span>
                        <span className="mt-1 block font-bold text-cili">{rm(m.price_sen)}{m.stock_left != null && m.stock_left > 0 && m.stock_left <= 10 && <span className="ml-2 text-sm font-semibold text-dakwat">tinggal {m.stock_left}</span>}</span>
                      </button>
                    </li>);
                })}
              </ul>
            </section>))}
        </main>
        <aside className="hidden pt-6 lg:block">
          <div className="sticky top-4 max-h-[calc(100dvh-32px)] overflow-y-auto rounded-2xl border-[1.5px] border-garis p-5"><h2 className="sign mb-4 text-3xl">Order anda</h2>{checkout}</div>
        </aside>
      </div>
      {count > 0 && <div className="fixed inset-x-0 bottom-0 z-20 border-t border-garis bg-white p-3 lg:hidden">
        <button className="btn btn-cili min-h-14 w-full justify-between text-lg" onClick={() => setOpen(true)}><span className="flex items-center gap-2"><ShoppingBag size={22} />Lihat order ({count})</span><span>{rm(total)}</span></button>
      </div>}
      {pick && <ItemSheet item={pick} already={inCart(cart, pick.id)} onClose={() => setPick(null)} onAdd={(n, ch, note) => { setCart((c) => addLine(c, pick, n, ch, note)); setPick(null); }} />}
      {open && <Sheet title="Order anda" onClose={() => setOpen(false)}>{checkout}</Sheet>}
    </div>
  );
}

function Header({ data: { stall } }: { data: Storefront }) {
  const mine = useQuery({ queryKey: ['mine'], refetchInterval: 15_000, queryFn: async () => (await Promise.all(myOrders().map((o) => api.getOrder(o.token)))).filter((o) => o && ['new', 'cooking', 'ready'].includes(o.status)) });
  return (
    <header>
      <div className="bg-kuning"><div className="kanopi" />
        <div className="mx-auto max-w-[1240px] px-4 pt-6 pb-6 lg:px-6">
          <h1 className="sign text-[clamp(3.2rem,15vw,7rem)] text-cili">{stall.name}</h1>
          <p className="mt-2 text-lg font-semibold">{stall.tagline}</p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-semibold">
            <span className="flex items-center gap-2"><Clock size={19} />{stall.is_open ? `Buka sampai ${jam(stall.open_until!)}, siap lebih kurang ${stall.prep_minutes} minit` : 'Tutup sekarang'}</span>
            {stall.location_text && <span className="flex items-center gap-2"><MapPin size={19} className="shrink-0" />{stall.maps_url ? <a className="underline" href={stall.maps_url} target="_blank" rel="noreferrer">{stall.location_text}</a> : stall.location_text}</span>}
          </div>
        </div>
      </div>
      {!stall.is_open && <p className="bg-dakwat px-4 py-3 text-center font-semibold text-white">Gerai tutup. Menu boleh ditengok, order dibuka semula bila gerai mula niaga.</p>}
      {stall.notice && <p className="bg-kanvas px-4 py-3 text-center font-semibold text-white">{stall.notice}</p>}
      {mine.data?.map((o) => o && <Link key={o.token} to={`/o/${o.token}`} className={`block px-4 py-3 text-center font-bold text-white underline ${o.status === 'ready' ? 'bg-daun' : 'bg-cili'}`}>
        Order {orderNo(o.number)} {o.status === 'ready' ? 'dah siap, datang ambil' : o.status === 'cooking' ? 'sedang disediakan' : 'dah dihantar ke gerai'}</Link>)}
    </header>
  );
}

function ItemSheet({ item, already, onClose, onAdd }: { item: MenuItem; already: number; onClose: () => void; onAdd: (n: number, choices: string[], note: string) => void }) {
  const [ch, setCh] = useState(() => defaultChoices(item)), [n, setN] = useState(1), [note, setNote] = useState('');
  const max = Math.min(50, item.stock_left == null ? 50 : item.stock_left - already);
  return (
    <Sheet title={item.name} onClose={onClose} footer={max < 1 ? <p className="text-center font-semibold">Semua yang tinggal dah ada dalam order anda.</p> :
      <div className="flex gap-3"><Qty value={n} onChange={setN} max={max} label={item.name} /><button className="btn btn-cili flex-1" onClick={() => onAdd(n, ch, note)}>Tambah {rm(unitPrice(item, ch) * n)}</button></div>}>
      <div className="mb-4 flex gap-4"><FoodImage image={item.image} name={item.name} className="size-28 shrink-0 overflow-hidden rounded-2xl" /><div><p>{item.description}</p><p className="mt-1 text-lg font-bold text-cili">{rm(item.price_sen)}</p></div></div>
      {item.options.map((g) => (
        <fieldset key={g.id} className="mb-5"><legend className="mb-1 font-bold">{g.name}{g.type === 'many' && <span className="font-normal text-pudar"> (kalau nak)</span>}</legend>
          {g.choices.map((c) => <label key={c.id} className="flex min-h-11 items-center gap-3 border-b border-garis">
            <input type={g.type === 'one' ? 'radio' : 'checkbox'} name={g.id} className="size-5 accent-cili" checked={ch.includes(c.id)}
              onChange={(e) => setCh((x) => g.type === 'one' ? [...x.filter((y) => !g.choices.some((z) => z.id === y)), c.id] : e.target.checked ? [...x, c.id] : x.filter((y) => y !== c.id))} />
            <span className="flex-1">{c.name}</span>{c.price_sen > 0 && <span className="text-pudar">+{rm(c.price_sen)}</span>}</label>)}
        </fieldset>))}
      <Field label="Pesanan khas"><input className="field" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: tak nak timun" /></Field>
    </Sheet>
  );
}

function Checkout({ data, cart, setCart, counter, onDone }: { data: Storefront; cart: CartLine[]; setCart: (f: (c: CartLine[]) => CartLine[]) => void; counter: boolean; onDone: () => void }) {
  const nav = useNavigate(), qc = useQueryClient(), { stall, items } = data;
  const saved = load('gerai-me', { name: '', phone: '' });
  const [f, setF] = useState({ name: counter ? '' : saved.name, phone: counter ? '' : saved.phone, note: '', pickup: '' });
  const [pay, setPay] = useState<PayMethod>(stall.accept_cash ? 'cash' : 'qr');
  const [ref, setRef] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const slots = useMemo(() => stall.open_until ? pickupSlots(stall.open_until, stall.prep_minutes) : [], [stall.open_until, stall.prep_minutes, data]);
  const total = cartTotal(cart, items);
  if (!cart.length) return <p className="text-pudar">Belum ada apa-apa. Tekan makanan untuk tambah.</p>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (!counter && !f.name.trim()) return setErr('Isi nama untuk pickup.');
    if (!counter && !normalizePhone(f.phone)) return setErr('Nombor telefon tak betul. Contoh: 012-345 6789');
    setBusy(true);
    try {
      const o = await api.placeOrder({ client_ref: ref, source: counter ? 'kaunter' : 'online', name: f.name, phone: f.phone, note: f.note, pickup_at: f.pickup || null, payment_method: pay, expected_total_sen: total,
        items: cart.map((l) => ({ item_id: l.item_id, qty: l.qty, choices: l.choices, note: l.note })) });
      setRef(crypto.randomUUID()); void qc.invalidateQueries();
      if (counter) { toast.success(`Order ${orderNo(o.number)} masuk. Beri nombor ini kepada pelanggan.`, { duration: 10_000 }); onDone(); nav('/gerai'); }
      else { save('gerai-me', { name: f.name, phone: f.phone }); rememberOrder({ token: o.token, number: o.number, at: Date.now() }); onDone(); nav(`/o/${o.token}`); }
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <ul>{cart.map((l) => { const m = items.find((i) => i.id === l.item_id); return m && (
        <li key={l.key} className="border-b border-garis py-3 first:pt-0">
          <div className="flex justify-between gap-3"><span className="font-bold">{m.name}</span><span className="font-bold tabular-nums">{rm(unitPrice(m, l.choices) * l.qty)}</span></div>
          {(l.choices.length > 0 || l.note) && <p className="text-sm text-pudar">{[choiceNames(m, l.choices), l.note].filter(Boolean).join('. ')}</p>}
          <div className="mt-2 flex items-center justify-between"><Qty value={l.qty} label={m.name} max={m.stock_left == null ? 50 : l.qty + Math.max(0, m.stock_left - inCart(cart, m.id))} onChange={(q) => setCart((c) => c.map((x) => (x.key === l.key ? { ...x, qty: q } : x)))} />
            <button type="button" className="grid size-11 place-items-center rounded-full text-pudar hover:bg-lantai" aria-label={`Buang ${m.name}`} onClick={() => setCart((c) => c.filter((x) => x.key !== l.key))}><Trash2 size={19} /></button></div>
        </li>); })}</ul>
      <div className="flex justify-between text-xl font-bold"><span>Jumlah</span><span>{rm(total)}</span></div>
      <Field label={counter ? 'Nama (kalau nak)' : 'Nama'}><input className="field" name="name" autoComplete="name" maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      {!counter && <>
        <Field label="Nombor telefon" hint="Gerai hubungi nombor ini kalau ada masalah dengan order."><input className="field" name="phone" type="tel" autoComplete="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="012-345 6789" /></Field>
        <Field label="Masa pickup"><select className="field" name="pickup" value={f.pickup} onChange={(e) => setF({ ...f, pickup: e.target.value })}><option value="">Secepat mungkin (lebih kurang {stall.prep_minutes} minit)</option>{slots.map((s) => <option key={s} value={s}>{jam(s)}</option>)}</select></Field>
        <Field label="Nota untuk gerai"><input className="field" name="note" maxLength={200} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field></>}
      <fieldset><legend className="mb-1 font-semibold">Cara bayar</legend><div className="grid gap-2">
        {([['cash', 'Tunai masa ambil', stall.accept_cash], ['qr', 'QR DuitNow', stall.accept_qr]] as const).filter((x) => x[2]).map(([k, l]) => (
          <label key={k} className={`flex min-h-12 items-center gap-3 rounded-[10px] border-[1.5px] px-3 font-semibold ${pay === k ? 'border-cili bg-[#fdeeee]' : 'border-[#b9bed4]'}`}><input type="radio" name="pay" className="size-5 accent-cili" checked={pay === k} onChange={() => setPay(k)} />{l}</label>))}</div></fieldset>
      {err && <p role="alert" className="rounded-[10px] bg-[#fdeeee] p-3 font-semibold text-cili-tua">{err}</p>}
      <button className="btn btn-cili min-h-14 w-full text-lg" disabled={busy || (!counter && !stall.is_open)}>{busy ? 'Menghantar…' : `Hantar order ${rm(total)}`}</button>
    </form>
  );
}
