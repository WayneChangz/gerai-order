import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { Category, MenuItem, OptionGroup } from '@/lib/types';
import { parseRm, rm } from '@/lib/format';
import { shrink } from '@/lib/image';
import { artNames, FoodImage } from '@/components/Art';
import { Field, Sheet, Status, Toggle, useAct } from '@/components/ui';

type Draft = Omit<MenuItem, 'id'> & { id?: string };
const money = (sen: number) => (sen / 100).toFixed(2);

export default function MenuAdmin({ owner }: { owner: boolean }) {
  const q = useQuery({ queryKey: ['menu'], queryFn: api.menu }), act = useAct();
  const [edit, setEdit] = useState<Draft | null>(null), [cats, setCats] = useState(false);
  if (!q.data) return <Status q={q} />;
  const { items, categories } = q.data;
  const groups = [...categories, { id: '', name: 'Tanpa bahagian', sort: 99 }].map((c) => ({ ...c, items: items.filter((i) => (i.category_id ?? '') === c.id) })).filter((g) => g.items.length);
  const blank = (): Draft => ({ category_id: categories[0]?.id ?? null, name: '', description: '', price_sen: 0, deal_qty: null, deal_price_sen: null, image: 'art:pinggan', options: [], is_active: true, is_sold_out: false, stock_left: null, sort: items.length + 1 });
  return (
    <main className="mx-auto max-w-[900px] px-4 py-5">
      <div className="mb-2 flex flex-wrap items-center gap-3"><h1 className="sign mr-auto text-4xl">Menu</h1>{owner && <><button className="btn btn-kosong" onClick={() => setCats(true)}>Bahagian</button><button className="btn btn-utama" onClick={() => setEdit(blank())}><Plus size={20} />Tambah makanan</button></>}</div>
      <p className="mb-4 text-pudar">Tutup suis bila makanan habis. Isi baki kalau nak hadkan jumlah hari ini, kosongkan kalau tak perlu.</p>
      {groups.map((g) => <section key={g.id} className="mb-6"><h2 className="sign text-2xl">{g.name}</h2>
        <ul>{g.items.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-garis py-3" data-testid="admin-item">
          <FoodImage image={m.image} name="" className="size-14 overflow-hidden rounded-xl" />
          <div className="min-w-40 flex-1">{owner ? <button className="text-left font-bold underline" onClick={() => setEdit(m)}>{m.name}</button> : <b>{m.name}</b>}<div className="text-sm text-pudar">{rm(m.price_sen)}{m.deal_qty && `, ${m.deal_qty} untuk ${rm(m.deal_price_sen!)}`}{!m.is_active && ', disorok dari menu'}</div></div>
          <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
            <label className="flex items-center gap-2 text-sm">Baki<StockInput key={String(m.stock_left)} value={m.stock_left} onSave={(n) => act.run(() => api.setItemStock(m.id, m.is_sold_out, n), 'Baki disimpan')} /></label>
            <span className="flex items-center gap-2 text-sm font-semibold"><span className="w-10 text-right">{m.is_sold_out ? 'Habis' : 'Ada'}</span><Toggle on={!m.is_sold_out} label={`${m.name} ada dijual`} disabled={act.busy} onChange={(v) => act.run(() => api.setItemStock(m.id, !v, m.stock_left))} /></span></div>
        </li>)}</ul></section>)}
      {!items.length && <p className="p-10 text-center">Menu masih kosong. Tambah makanan pertama.</p>}
      {edit && <Editor draft={edit} categories={categories} busy={act.busy} onClose={() => setEdit(null)} onSave={(d) => act.run(() => api.saveItem(d), 'Menu disimpan', () => setEdit(null))} onDelete={(id) => act.run(() => api.deleteItem(id), 'Dipadam dari menu', () => setEdit(null))} />}
      {cats && <Categories list={categories} onClose={() => setCats(false)} />}
    </main>
  );
}

function StockInput({ value, onSave }: { value: number | null; onSave: (n: number | null) => void }) {
  const [v, setV] = useState(value == null ? '' : String(value));
  const commit = () => { const n = v.trim() === '' ? null : Number(v); if (n !== null && (!Number.isInteger(n) || n < 0 || n > 9999)) { toast.error('Baki mesti nombor bulat'); setV(value == null ? '' : String(value)); } else if (n !== value) onSave(n); };
  return <input className="field w-20 text-center" inputMode="numeric" placeholder="bebas" value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
}

function Categories({ list, onClose }: { list: Category[]; onClose: () => void }) {
  const act = useAct(), [name, setName] = useState('');
  return <Sheet title="Bahagian menu" onClose={onClose}>
    {list.map((c, i) => <div key={c.id} className="mb-2 flex gap-2"><input className="field" aria-label={`Nama bahagian ${i + 1}`} defaultValue={c.name} maxLength={40} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== c.name) act.run(() => api.saveCategory({ ...c, name: v }), 'Disimpan'); }} />
      <button className="btn btn-kosong" aria-label={`Padam ${c.name}`} onClick={() => act.run(() => api.deleteCategory(c.id), 'Bahagian dipadam. Makanannya masih ada.')}><Trash2 size={18} /></button></div>)}
    <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) act.run(() => api.saveCategory({ name: name.trim(), sort: Math.max(0, ...list.map((c) => c.sort)) + 1 }), 'Bahagian ditambah', () => setName('')); }}><input className="field" placeholder="Bahagian baru" aria-label="Bahagian baru" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /><button className="btn btn-biru">Tambah</button></form></Sheet>;
}

function Editor({ draft, categories, busy, onClose, onSave, onDelete }: { draft: Draft; categories: Category[]; busy: boolean; onClose: () => void; onSave: (d: Draft) => void; onDelete: (id: string) => void }) {
  const [d, setD] = useState(draft), [price, setPrice] = useState(draft.id ? money(draft.price_sen) : ''), [deal, setDeal] = useState({ q: draft.deal_qty ? String(draft.deal_qty) : '', p: draft.deal_price_sen == null ? '' : money(draft.deal_price_sen) }), [err, setErr] = useState(''), [sure, setSure] = useState(false), [up, setUp] = useState(false);
  const [extra, setExtra] = useState<Record<string, string>>(() => Object.fromEntries(draft.options.flatMap((g) => g.choices).map((c) => [c.id, money(c.price_sen)])));
  const setG = (i: number, g: OptionGroup | null) => setD({ ...d, options: g ? d.options.map((x, k) => (k === i ? g : x)) : d.options.filter((_, k) => k !== i) });
  const nid = () => crypto.randomUUID().slice(0, 8);
  const save = () => {
    const p = parseRm(price); if (!d.name.trim()) return setErr('Isi nama makanan.'); if (p == null) return setErr('Harga tak betul. Contoh: 8.50');
    const dq = deal.q.trim() ? Number(deal.q) : null, dp = deal.p.trim() ? parseRm(deal.p) : null;
    if ((dq === null) !== (dp === null) || (dq !== null && (!Number.isInteger(dq) || dq < 2 || dq > 50))) return setErr('Harga set perlukan kuantiti (2 ke atas) dan harga, atau kosongkan dua-dua.');
    if (dq !== null && dp! > dq * p) return setErr('Harga set lebih mahal dari beli satu-satu.');
    const options: OptionGroup[] = [];
    for (const g of d.options) {
      const choices = g.choices.filter((c) => c.name.trim()).map((c) => ({ ...c, name: c.name.trim(), price_sen: parseRm(extra[c.id] || '0') ?? -1 }));
      if (!choices.length) continue; if (!g.name.trim()) return setErr('Isi nama untuk setiap kumpulan pilihan.'); if (choices.some((c) => c.price_sen < 0)) return setErr(`Harga tambahan dalam ${g.name} tak betul.`);
      options.push({ ...g, name: g.name.trim(), choices });
    }
    onSave({ ...d, name: d.name.trim(), price_sen: p, deal_qty: dq, deal_price_sen: dp, options });
  };
  const upload = async (f?: File) => { if (!f) return; setUp(true); try { const url = await api.uploadImage(await shrink(f, 800)); setD((x) => ({ ...x, image: url })); } catch (e) { setErr((e as Error).message); } finally { setUp(false); } };
  return (
    <Sheet title={draft.id ? 'Ubah makanan' : 'Tambah makanan'} onClose={onClose} footer={<>{err && <p role="alert" className="mb-2 font-semibold text-merah">{err}</p>}<button className="btn btn-utama w-full" disabled={busy || up} onClick={save}>Simpan</button></>}>
      <div className="space-y-4">
        <div className="flex items-center gap-4"><FoodImage image={d.image} name="" className="size-24 shrink-0 overflow-hidden rounded-2xl" /><div className="space-y-2"><label className="btn btn-kosong"><ImagePlus size={19} />{up ? 'Memuat naik…' : 'Muat naik gambar'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} /></label>
          <select className="field" aria-label="Atau pilih lukisan" value={d.image.startsWith('art:') ? d.image : ''} onChange={(e) => setD({ ...d, image: e.target.value })}><option value="" disabled>Gambar sendiri</option>{artNames.map((a) => <option key={a} value={`art:${a}`}>Lukisan {a.replace('-', ' ')}</option>)}</select></div></div>
        <Field label="Nama"><input className="field" name="item-name" maxLength={80} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Harga (RM)"><input className="field" name="item-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="8.50" /></Field>
          <Field label="Bahagian"><select className="field" value={d.category_id ?? ''} onChange={(e) => setD({ ...d, category_id: e.target.value || null })}><option value="">Tiada</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field></div>
        <div className="grid grid-cols-2 gap-3"><Field label="Harga set: berapa unit"><input className="field" name="deal-qty" inputMode="numeric" value={deal.q} onChange={(e) => setDeal({ ...deal, q: e.target.value })} placeholder="2" /></Field><Field label="Harga untuk set itu (RM)"><input className="field" name="deal-price" inputMode="decimal" value={deal.p} onChange={(e) => setDeal({ ...deal, p: e.target.value })} placeholder="23.00" /></Field></div>
        <Field label="Penerangan"><textarea className="field" rows={2} maxLength={240} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} /></Field>
        <div className="flex items-center justify-between"><span className="font-semibold">Tunjuk dalam menu</span><Toggle on={d.is_active} label="Tunjuk dalam menu" onChange={(v) => setD({ ...d, is_active: v })} /></div>
        <div><h3 className="font-semibold">Pilihan dan tambahan</h3>
          {d.options.map((g, i) => <div key={g.id} className="mt-2 rounded-xl bg-lantai p-3"><div className="flex gap-2"><input className="field" aria-label="Nama kumpulan" placeholder="Contoh: Tahap pedas" value={g.name} onChange={(e) => setG(i, { ...g, name: e.target.value })} /><button className="btn btn-kosong" aria-label="Buang kumpulan" onClick={() => setG(i, null)}><Trash2 size={18} /></button></div>
            <select className="field my-2" aria-label="Jenis pilihan" value={g.type} onChange={(e) => setG(i, { ...g, type: e.target.value as 'one' })}><option value="one">Wajib pilih satu</option><option value="many">Boleh pilih beberapa, atau tiada</option></select>
            {g.choices.map((c, k) => <div key={c.id} className="mb-2 flex gap-2"><input className="field" aria-label="Nama pilihan" placeholder="Pilihan" value={c.name} onChange={(e) => setG(i, { ...g, choices: g.choices.map((x, z) => (z === k ? { ...x, name: e.target.value } : x)) })} /><input className="field max-w-24" aria-label="Harga tambahan" inputMode="decimal" placeholder="+0.00" value={extra[c.id] ?? ''} onChange={(e) => setExtra({ ...extra, [c.id]: e.target.value })} /></div>)}
            <button className="min-h-11 font-semibold underline" onClick={() => setG(i, { ...g, choices: [...g.choices, { id: nid(), name: '', price_sen: 0 }] })}>Tambah pilihan</button></div>)}
          <button className="btn btn-kosong mt-2" onClick={() => setD({ ...d, options: [...d.options, { id: nid(), name: '', type: 'many', choices: [{ id: nid(), name: '', price_sen: 0 }] }] })}>Tambah kumpulan pilihan</button></div>
        {draft.id && (sure ? <div className="rounded-xl bg-[#fdecec] p-3"><p className="mb-2 font-semibold">Padam {draft.name}? Rekod jualan lama tak terjejas.</p><button className="btn btn-utama" onClick={() => onDelete(draft.id!)}>Ya, padam</button></div> : <button className="min-h-11 text-merah underline" onClick={() => setSure(true)}>Padam dari menu</button>)}
      </div>
    </Sheet>
  );
}
