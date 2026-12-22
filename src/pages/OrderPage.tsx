import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, MapPin, MessageCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { jam, minsLeft, orderMessage, orderNo, rm, waLink } from '@/lib/format';
import { beep } from '@/lib/sound';
import { DemoQr } from '@/components/DemoQr';
import { Status, useAct } from '@/components/ui';

export default function OrderPage() {
  const { token = '' } = useParams(), act = useAct(), was = useRef<string | null>(null);
  const q = useQuery({ queryKey: ['order', token], queryFn: () => api.getOrder(token), refetchInterval: (x) => ['collected', 'cancelled'].includes(x.state.data?.status ?? '') ? false : 5000, refetchIntervalInBackground: true });
  const o = q.data;
  useEffect(() => {
    if (!o) return;
    document.title = o.status === 'ready' ? `SIAP: order ${orderNo(o.number)}` : `Order ${orderNo(o.number)}`;
    if (was.current && was.current !== 'ready' && o.status === 'ready') { beep(); try { navigator.vibrate?.([300, 150, 300]); } catch { /* tak disokong */ } }
    was.current = o.status;
  }, [o]);
  if (o === undefined) return <Status q={q} />;
  if (o === null) return <div className="p-10 text-center"><h1 className="sign text-4xl">Order tak dijumpai</h1><p className="my-4">Semak pautan, atau buat order baru.</p><Link to="/" className="btn btn-utama">Lihat menu</Link></div>;

  const ready = o.status === 'ready', dead = o.status === 'cancelled', step = ['new', 'cooking', 'ready', 'collected'].indexOf(o.status);
  const head = { new: 'Order pending', cooking: 'Makanan sedang disediakan', ready: 'Dah siap, datang ambil', collected: 'Dah diambil. Selamat menjamu selera', cancelled: 'Order dibatalkan' }[o.status];
  const left = o.status === 'cooking' && o.eta_at ? minsLeft(o.eta_at) : null;
  const mapQ = o.stall.maps_url;
  return (
    <main className="pb-12">
      <div className={ready ? 'bg-jingga' : dead ? 'bg-garis' : 'bg-biru text-white'}>
        <div className="mx-auto max-w-[560px] px-4 pt-8 pb-8 text-center">
          <div className={`tag mx-auto w-[min(100%,330px)] ${ready ? 'siap goyang' : ''}`} data-testid="order-number">
            <p className="text-lg font-bold">Nombor order</p><p className={`sign text-[9.5rem] tabular-nums ${dead ? 'line-through opacity-60' : ''}`}>{orderNo(o.number)}</p><p className="truncate text-lg font-bold">{o.customer_name || o.stall.name}</p>
          </div>
          <h1 className="sign mt-6 text-4xl" role="status">{head}</h1>
          <p className="mt-2 text-lg font-semibold">{dead ? o.cancel_reason : ready ? 'Sebut nombor ini di gerai.' : o.status === 'collected' ? '' : o.status === 'new' ? `Order dah masuk dan menunggu gerai mula masak. ${o.pickup_at ? `Datang pukul ${jam(o.pickup_at)}.` : o.ahead > 0 ? `${o.ahead} order di depan anda.` : ''} Halaman ini bertukar sendiri.` :
            left !== null ? <>{left ? `Siap dalam lebih kurang ${left} minit lagi.` : 'Sekejap lagi siap.'} Sebut nombor ini bila sampai.</> :
            o.pickup_at ? `Datang pukul ${jam(o.pickup_at)} dan sebut nombor ini.` : <>{o.ahead > 0 ? `${o.ahead} order di depan anda.` : 'Order anda yang seterusnya.'} Sebut nombor ini bila sampai.</>}</p>
        </div>
      </div>
      <div className="mx-auto max-w-[560px] space-y-8 px-4 pt-6">
        {!dead && <ol className="grid grid-cols-4 text-center text-sm font-semibold">{['Pending', 'Dimasak', 'Siap', 'Diambil'].map((l, i) => (
          <li key={l} aria-current={i === step ? 'step' : undefined} className={i <= step ? '' : 'text-pudar'}><span className="flex items-center"><i className={`h-1 flex-1 ${i === 0 ? 'opacity-0' : ''} ${i <= step ? 'bg-daun' : 'bg-garis'}`} /><i className={`grid size-8 place-items-center rounded-full ${i <= step ? 'bg-daun text-white' : 'bg-garis'}`}>{i <= step && <Check size={18} strokeWidth={3} />}</i><i className={`h-1 flex-1 ${i === 3 ? 'opacity-0' : ''} ${i < step ? 'bg-daun' : 'bg-garis'}`} /></span><span className="mt-1 block">{l}</span></li>))}</ol>}

        {o.stall.wa_auto && ['new', 'cooking'].includes(o.status) && <p className="text-center font-semibold">Status order juga dihantar ke WhatsApp anda.</p>}
        {o.stall.phone && !dead && o.status !== 'collected' && <div><a className="btn btn-hijau min-h-14 w-full text-lg" href={waLink(o.stall.phone, orderMessage(o, api.demo ? '' : location.href))} target="_blank" rel="noreferrer"><MessageCircle size={22} />Hantar order ke WhatsApp gerai</a>
          <p className="mt-2 text-center text-sm text-pudar">Order dah masuk walaupun anda tak hantar WhatsApp.</p></div>}

        <section><h2 className="sign mb-2 text-2xl">Isi order</h2>
          <ul>{o.items.map((l, i) => <li key={i} className="flex justify-between gap-4 border-b border-garis py-2"><span><b>{l.qty} x {l.name}</b>{(l.choices || l.note) && <span className="block text-sm text-pudar">{[l.choices, l.note].filter(Boolean).join('. ')}</span>}</span><span className="tabular-nums">{rm(l.line_total_sen)}</span></li>)}</ul>
          {o.discount_sen > 0 && <p className="flex justify-between pt-3 font-semibold text-daun"><span>Jimat harga set</span><span>-{rm(o.discount_sen)}</span></p>}
          <p className="flex justify-between py-3 text-lg font-bold"><span>Jumlah</span><span>{rm(o.total_sen)}</span></p>{o.note && <p className="text-pudar">Nota: {o.note}</p>}</section>

        {!dead && o.status !== 'collected' && (o.paid_at ? <p className="flex items-center gap-2 text-lg font-bold text-daun"><Check />Bayaran {rm(o.total_sen)} dah diterima</p>
          : o.payment_method === 'cash' ? <p className="text-lg"><b>Sediakan {rm(o.total_sen)}</b> tunai masa ambil.</p>
          : <section className="rounded-2xl bg-lantai p-5 text-center"><h2 className="sign text-3xl">Bayar {rm(o.total_sen)}</h2>
              <div className="mx-auto my-4 w-60 rounded-xl bg-white p-3">{o.stall.qr_image_url === 'demo:qr' ? <DemoQr /> : <img src={o.stall.qr_image_url} alt="QR DuitNow gerai" className="w-full" />}</div>
              {o.stall.qr_account_name && <p className="font-bold">{o.stall.qr_account_name}</p>}
              <p className="mx-auto mt-1 mb-4 max-w-[40ch] text-pudar">Scan guna app bank atau e-wallet. Kalau guna telefon yang sama, screenshot QR ini dan pilih dari galeri dalam app bank.</p>
              {o.payment_claimed_at ? <p className="font-bold">Menunggu gerai sahkan bayaran.</p> : <button className="btn btn-biru w-full" disabled={act.busy} onClick={() => act.run(() => api.claimPayment(token))}>Saya dah bayar</button>}</section>)}
        {dead && o.paid_at && <p className="font-semibold">{o.refunded_at ? `Bayaran ${rm(o.total_sen)} dah dipulangkan.` : `Gerai akan pulangkan ${rm(o.total_sen)}. Hubungi gerai kalau belum terima.`}</p>}

        {o.stall.location_text && <p className="flex items-start gap-2"><MapPin className="shrink-0" />{mapQ ? <a className="font-semibold underline" href={mapQ} target="_blank" rel="noreferrer">{o.stall.location_text}</a> : o.stall.location_text}</p>}
        <div className="grid gap-3">
          {o.stall.phone && (dead || o.status === 'collected') && <a className="btn btn-kosong" href={waLink(o.stall.phone, `Hai, saya nak tanya pasal order nombor ${orderNo(o.number)}.`)} target="_blank" rel="noreferrer">WhatsApp gerai</a>}
          <Link to="/" className="btn btn-kosong">Order lagi</Link>
          {o.status === 'new' && !o.paid_at && !o.payment_claimed_at && <button className="min-h-11 text-merah underline" disabled={act.busy} onClick={() => act.run(() => api.cancelOrder(token))}>Batalkan order</button>}
        </div>
      </div>
    </main>
  );
}
