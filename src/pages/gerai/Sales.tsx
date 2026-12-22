import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { addDays, businessDate, csv, rm, tarikh } from '@/lib/format';
import { Status } from '@/components/ui';

export default function Sales() {
  const [n, setN] = useState(14), to = businessDate(), from = addDays(to, 1 - n);
  const q = useQuery({ queryKey: ['report', from, to], queryFn: () => api.report(from, to), placeholderData: (p) => p });
  const r = q.data; if (!r) return <Status q={q} />;
  const max = Math.max(1, ...r.days.map((d) => d.total_sen)), top = r.items.slice(0, 10), maxQ = Math.max(1, ...top.map((i) => i.qty)), best = r.days.reduce((a, b) => (b.total_sen > a.total_sen ? b : a));
  const download = () => {
    const rows = [['Tarikh', 'Order', 'Jualan RM'], ...r.days.map((d) => [d.date, d.orders, (d.total_sen / 100).toFixed(2)]), [], ['Makanan', 'Kuantiti', 'Jualan RM'], ...r.items.map((i) => [i.name, i.qty, (i.total_sen / 100).toFixed(2)]), [], ['Pilihan', 'Kuantiti'], ...r.choices.map((c) => [c.name, c.qty])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' })); a.download = `jualan-${from}-${to}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-5">
      <div className="mb-5 flex flex-wrap items-center gap-3"><h1 className="sign mr-auto text-4xl">Jualan</h1>
        <select className="field w-auto" aria-label="Tempoh" value={n} onChange={(e) => setN(+e.target.value)}><option value={1}>Hari ini</option><option value={7}>7 hari</option><option value={14}>14 hari</option><option value={30}>30 hari</option><option value={90}>90 hari</option></select>
        {!api.demo && <button className="btn btn-kosong" onClick={download}>Muat turun CSV</button>}</div>
      <p className="sign text-[clamp(3.5rem,12vw,6rem)] text-biru" data-testid="sales-total">{rm(r.total_sen)}</p>
      <p className="mb-6 text-lg">{r.orders} order dibayar{r.orders > 0 && `, purata ${rm(Math.round(r.total_sen / r.orders))} seorang`}{r.cancelled > 0 && `. ${r.cancelled} dibatalkan`}.</p>
      {r.unrefunded_sen > 0 && <p className="mb-6 rounded-xl bg-[#fdecec] p-3 font-semibold text-merah">{rm(r.unrefunded_sen)} dari order batal belum dipulangkan kepada pelanggan.</p>}
      {r.total_sen > 0 && <div className="mb-8"><h2 className="mb-2 font-bold">Cara bayar</h2><div className="flex h-4 gap-0.5 overflow-hidden rounded-full"><i className="bg-jingga" style={{ width: `${(100 * r.cash_sen) / r.total_sen}%` }} /><i className="flex-1 bg-biru" /></div>
        <p className="mt-2 flex flex-wrap justify-between gap-x-6"><span><i className="mr-2 inline-block size-3 rounded-sm bg-jingga" />Tunai {rm(r.cash_sen)}</span><span><i className="mr-2 inline-block size-3 rounded-sm bg-biru" />QR {rm(r.qr_sen)}</span></p></div>}
      <div className="grid gap-10 md:grid-cols-2">
        {n > 1 && <section><h2 className="sign mb-3 text-2xl">{best.total_sen ? `Paling laris ${tarikh(best.date)}` : 'Jualan harian'}</h2>
          <ul className={n > 30 ? 'max-h-[600px] overflow-y-auto' : ''}>{[...r.days].reverse().map((d) => <li key={d.date} className="grid grid-cols-[68px_minmax(0,1fr)_84px] items-center gap-2 py-1 text-sm"><span>{tarikh(d.date)}</span><span className="h-5"><i className={`block h-full rounded-r-md ${d === best ? 'bg-jingga' : 'bg-biru'}`} style={{ width: `${(100 * d.total_sen) / max}%` }} /></span><span className="text-right tabular-nums" title={`${d.orders} order`}>{rm(d.total_sen)}</span></li>)}</ul></section>}
        <section><h2 className="sign mb-3 text-2xl">Makanan paling banyak dijual</h2>{top.length ? <ul>{top.map((i) => <li key={i.name} className="mb-3"><div className="flex justify-between gap-3 text-sm"><b>{i.name}</b><span className="whitespace-nowrap tabular-nums">{i.qty} terjual, {rm(i.total_sen)}</span></div><i className="mt-1 block h-2.5 rounded-r-md bg-biru" style={{ width: `${(100 * i.qty) / maxQ}%` }} /></li>)}</ul> : <p className="text-pudar">Belum ada jualan dalam tempoh ini.</p>}
          {r.choices.length > 0 && <><h2 className="sign mt-8 mb-3 text-2xl">Pilihan paling laku</h2><ul>{r.choices.slice(0, 12).map((c) => <li key={c.name} className="mb-2 grid grid-cols-[110px_minmax(0,1fr)_40px] items-center gap-2 text-sm"><b>{c.name}</b><i className="block h-4 rounded-r-md bg-jingga" style={{ width: `${(100 * c.qty) / r.choices[0].qty}%` }} /><span className="text-right tabular-nums">{c.qty}</span></li>)}</ul></>}</section>
      </div>
      <p className="mt-6 text-sm text-pudar">Hari niaga dikira dari 5 pagi ke 5 pagi, supaya jualan lepas tengah malam masuk hari yang sama.</p>
    </main>
  );
}
