export const rm = (sen: number) => `RM${(sen / 100).toFixed(2)}`;
export const orderNo = (n: number) => String(n).padStart(3, '0');
const TZ = 'Asia/Kuala_Lumpur';

/** 7.05 malam, 2.30 petang */
export function jam(iso: string | Date) {
  const [h, m] = new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).split(':').map(Number);
  const period = h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
  return `${h % 12 || 12}.${String(m).padStart(2, '0')} ${period}`;
}
const klDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ });

/** Hari niaga bertukar 5 pagi, sama macam fungsi business_date dalam database. */
export const businessDate = (d = new Date()) => klDate(new Date(d.getTime() - 5 * 3600e3));
export const addDays = (date: string, n: number) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const tarikh = (date: string) => {
  const d = new Date(date + 'T00:00:00Z');
  return `${['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'][d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
};

/** Masa seterusnya jam ini berlaku, contohnya "23:00" malam ni atau esok kalau dah lepas. */
export function nextTime(hhmm: string, now = new Date()) {
  const t = new Date(`${klDate(now)}T${hhmm.slice(0, 5)}:00+08:00`);
  return t > now ? t : new Date(t.getTime() + 864e5);
}

/** Pilihan masa pickup setiap 15 minit, dari masa siap paling awal sampai gerai tutup. */
export function pickupSlots(openUntil: string, prepMinutes: number, now = new Date()) {
  const step = 15 * 60e3, end = Date.parse(openUntil), out: string[] = [];
  for (let t = Math.ceil((now.getTime() + prepMinutes * 60e3) / step) * step; t <= end && out.length < 32; t += step) out.push(new Date(t).toISOString());
  return out;
}

export function normalizePhone(p: string) {
  let d = p.replace(/\D/g, '');
  if (d.startsWith('60')) d = d.slice(1);
  return /^01\d{8,9}$/.test(d) ? d : null;
}
export const waLink = (phone: string, text: string) => `https://wa.me/6${normalizePhone(phone) ?? phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
export const minsAgo = (iso: string) => { const m = Math.floor((Date.now() - Date.parse(iso)) / 60e3); return m < 1 ? 'baru masuk' : m < 60 ? `${m} minit` : `${Math.floor(m / 60)}j ${m % 60}m`; };

/** "8.50" -> 850 sen. Null kalau bukan nombor. */
export function parseRm(s: string) {
  const v = s.trim().replace(',', '.').replace(/^rm\s*/i, '');
  return /^\d{1,5}(\.\d{1,2})?$/.test(v) ? Math.round(parseFloat(v) * 100) : null;
}
export const csv = (rows: (string | number)[][]) => '\ufeff' + rows.map((r) => r.map((c) => {
  const s = typeof c === 'string' && /^[=+\-@]/.test(c) ? `'${c}` : String(c);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(',')).join('\r\n');

/** Minit yang tinggal; 0 kalau masa yang dijanjikan dah lepas. */
export const minsLeft = (iso: string, now = Date.now()) => Math.max(0, Math.ceil((Date.parse(iso) - now) / 60e3));

/** Mesej gerai kepada pelanggan, ikut status order. */
export function statusMessage(o: { status: string; customer_name: string; number: number; eta_at: string | null; cancel_reason: string }, stall: string, link: string) {
  const no = `*${orderNo(o.number)}*`, m = o.eta_at ? minsLeft(o.eta_at) : 0;
  const text = {
    new: `order ${no} dah kami terima dan sedang menunggu giliran.`,
    cooking: m ? `order ${no} tengah dimasak, siap dalam lebih kurang ${m} minit lagi.` : `order ${no} tengah dimasak.`,
    ready: `order ${no} dah siap. Boleh datang ambil, sebut nombor ini di gerai.`,
    cancelled: `maaf, order ${no} dibatalkan${o.cancel_reason ? `: ${o.cancel_reason.toLowerCase()}` : ''}.`,
  }[o.status] ?? `terima kasih kerana order ${no}.`;
  return [`Hai ${o.customer_name}, ${text}`, `- ${stall}`, ...(link ? ['', `Status order: ${link}`] : [])].join('\n');
}

/** Mesej WhatsApp siap isi: nombor, makanan, jumlah, cara bayar dan pautan status. */
export function orderMessage(o: { number: number; customer_name: string; total_sen: number; payment_method: string; paid_at: string | null; pickup_at: string | null; note: string; items: { qty: number; name: string; choices: string; note: string }[] }, link: string) {
  return [
    `Hai, saya ${o.customer_name} dah buat order *${orderNo(o.number)}*.`, '',
    ...o.items.map((l) => `${l.qty} x ${l.name}${l.choices || l.note ? ` (${[l.choices, l.note].filter(Boolean).join(', ')})` : ''}`),
    `Jumlah: *${rm(o.total_sen)}*`,
    `Bayaran: ${o.paid_at ? 'dah dibayar' : o.payment_method === 'qr' ? 'QR DuitNow' : 'tunai masa ambil'}`,
    `Ambil: ${o.pickup_at ? jam(o.pickup_at) : 'secepat mungkin'}`,
    ...(o.note ? [`Nota: ${o.note}`] : []), ...(link ? ['', link] : []),
  ].join('\n');
}
