import { useQuery } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '@/lib/api';
import { Logo } from '@/components/Brand';
import { Status } from '@/components/ui';

export default function Poster() {
  const q = useQuery({ queryKey: ['stall'], queryFn: api.stall });
  if (!q.data) return <Status q={q} />;
  const url = api.demo ? 'https://alamat-gerai-anda' : location.origin;
  const art = <div className="overflow-hidden bingkai text-center" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}><div className="px-8 pt-10 pb-12">
    <Logo name={q.data.name} className="mx-auto text-6xl" /><p className="laung mt-5 text-4xl text-jingga">{q.data.tagline}</p><p className="laung mt-2 text-3xl">Malas beratur? Order di sini</p>
    <div className="mx-auto my-6 w-64 rounded-2xl bg-white p-5"><QRCodeSVG value={url} size={216} className="h-auto w-full" /></div>
    <p className="text-xl font-bold">Scan, pilih makanan, dapat nombor.<br />Bila siap, sebut nombor dan ambil.</p><p className="mt-4 font-semibold">{url.replace(/^https?:\/\//, '')}</p></div></div>;
  return <main className="mx-auto max-w-lg px-4 py-5"><h1 className="sign mb-2 text-4xl">Poster QR</h1><p className="mb-4 text-pudar">{api.demo ? 'Contoh. Poster sebenar guna alamat laman gerai bila dah online.' : 'Cetak dan tampal di gerai.'}</p>{art}
    {!api.demo && <button className="btn btn-utama mt-4 w-full" onClick={() => window.print()}>Cetak poster</button>}{createPortal(<div className="cetak">{art}</div>, document.body)}</main>;
}
