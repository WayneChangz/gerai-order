import { request, send, type WaJob } from '../../supabase/functions/gerai-wa/send';
import { describe, expect, it } from 'vitest';
import { businessDate, csv, jam, nextTime, normalizePhone, orderMessage, statusMessage, waLink, parseRm, pickupSlots, rm } from './format';
import { addLine, cartTotal, defaultChoices, unitPrice, validLines } from './cart';
import { sampleItems } from './sampleMenu';

const [roll] = sampleItems(), items = [roll];
const nasi = { ...roll, id: 'n', price_sen: 850, deal_qty: null, deal_price_sen: null, options: [{ id: 'g', name: 'Tambah', type: 'many' as const, choices: [{ id: 't', name: 'Telur', price_sen: 150 }] }] };
describe('troli', () => {
  it('harga ikut tambahan', () => expect(unitPrice(nasi, ['t'])).toBe(1000));
  it('pilihan asal ikut yang disyorkan', () => expect(defaultChoices(roll)).toEqual(['sos-garchee', 'sea-garlic-herb']));
  it('1 RM12, 2 RM23, 3 RM35, 4 RM46, perisa campur', () => {
    let c = addLine([], roll, 1, ['sos-garchee', 'sea-bbq'], ''); expect(cartTotal(c, items)).toBe(1200);
    c = addLine(c, roll, 1, ['sos-smoke-bbq', 'sea-bbq'], ''); expect(c).toHaveLength(2); expect(cartTotal(c, items)).toBe(2300);
    c = addLine(c, roll, 1, ['sea-bbq', 'sos-garchee'], ' '); expect(c).toHaveLength(2); expect(cartTotal(c, items)).toBe(3500);
    c = addLine(c, roll, 1, ['sos-garchee', 'sea-bbq'], ''); expect(cartTotal(c, items)).toBe(4600);
    expect(cartTotal(addLine(c, nasi, 2, ['t'], ''), [roll, nasi])).toBe(6600);
  });
  it('buang item habis atau pilihan tak sah', () => {
    const c = addLine([], roll, 1, defaultChoices(roll), '');
    expect(validLines(c, items)).toHaveLength(1); expect(validLines(c, [{ ...roll, is_sold_out: true }])).toHaveLength(0); expect(validLines(c, [{ ...roll, options: [] }])).toHaveLength(0);
  });
});
describe('format', () => {
  it('RM', () => { expect(rm(850)).toBe('RM8.50'); expect(parseRm('8.5')).toBe(850); expect(parseRm('RM 12')).toBe(1200); expect(parseRm('8.505')).toBeNull(); expect(parseRm('-3')).toBeNull(); });
  it('telefon', () => { expect(normalizePhone('+60 12-345 6789')).toBe('0123456789'); expect(normalizePhone('011-1234 5678')).toBe('01112345678'); expect(normalizePhone('03-1234')).toBeNull(); });
  it('jam Malaysia', () => { expect(jam('2026-12-22T11:05:00Z')).toBe('7.05 malam'); expect(jam('2026-12-22T16:00:00Z')).toBe('12.00 pagi'); expect(jam('2026-12-22T05:30:00Z')).toBe('1.30 tengah hari'); });
  it('hari niaga bertukar 5 pagi', () => { expect(businessDate(new Date('2026-12-22T17:00:00Z'))).toBe('2026-12-22'); expect(businessDate(new Date('2026-12-22T21:00:00Z'))).toBe('2026-12-23'); });
  it('buka sampai lepas tengah malam', () => { const now = new Date('2026-12-22T14:00:00Z'); expect(nextTime('23:00', now).toISOString()).toBe('2026-12-22T15:00:00.000Z'); expect(nextTime('02:00', now).toISOString()).toBe('2026-12-22T18:00:00.000Z'); });
  it('slot pickup', () => expect(pickupSlots('2026-12-22T13:00:00Z', 15, new Date('2026-12-22T12:01:00Z'))).toEqual(['2026-12-22T12:30:00.000Z', '2026-12-22T12:45:00.000Z', '2026-12-22T13:00:00.000Z']));
  it('mesej WhatsApp ada nombor, isi dan jumlah', () => {
    const m = orderMessage({ number: 7, customer_name: 'Aina', total_sen: 2300, payment_method: 'cash', paid_at: null, pickup_at: null, note: '', items: [{ qty: 1, name: 'Chikroll', choices: 'Garchee, BBQ', note: '' }, { qty: 1, name: 'Chikroll', choices: '', note: 'potong & asing' }] }, 'https://x/o/1');
    expect(m).toBe('Hai, saya Aina dah buat order *007*.\n\n1 x Chikroll (Garchee, BBQ)\n1 x Chikroll (potong & asing)\nJumlah: *RM23.00*\nBayaran: tunai masa ambil\nAmbil: secepat mungkin\n\nhttps://x/o/1');
    const u = new URL(waLink('+60 12-345 6789', m)); expect(u.pathname).toBe('/60123456789'); expect(u.searchParams.get('text')).toBe(m);
  });
  it('mesej gerai ikut status', () => {
    const o = { number: 7, customer_name: 'Aina', eta_at: null as string | null, cancel_reason: 'Bahan dah habis' };
    expect(statusMessage({ ...o, status: 'cooking' }, 'Dim', '')).toBe('Hai Aina, order *007* tengah dimasak.\n- Dim');
    expect(statusMessage({ ...o, status: 'cooking', eta_at: new Date(Date.now() + 9.5 * 60e3).toISOString() }, 'Dim', '')).toContain('10 minit lagi');
    expect(statusMessage({ ...o, status: 'ready' }, 'Dim', 'https://x/o/1')).toContain('dah siap'); expect(statusMessage({ ...o, status: 'cancelled' }, 'Dim', '')).toContain('dibatalkan: bahan dah habis.');
  });
  it('CSV tak jalankan formula', () => expect(csv([['=1+1', 'a,b']])).toBe('\ufeff\'=1+1,"a,b"'));
});

describe('WhatsApp automatik', () => {
  const j: WaJob = { id: '1', kind: 'eta', phone: '60123456789', name: 'Aina\nB', number: 7, total_sen: 2300, token: 'tok', reason: '', minutes: 10 };
  const c = { token: 'rahsia', phoneId: '555', version: 'v99.0', lang: 'ms', site: 'https://x' };
  it('templat dan parameter ikut jenis mesej', () => {
    const r = request(j, c), b = JSON.parse(r.init.body);
    expect(r.url).toBe('https://graph.facebook.com/v99.0/555/messages'); expect(b.to).toBe('60123456789'); expect(b.template.name).toBe('gerai_minit_lagi');
    expect(b.template.components[0].parameters.map((p: { text: string }) => p.text)).toEqual(['Aina B', '007', '10']);
    const n = (k: WaJob['kind'], m: number | null = null) => JSON.parse(request({ ...j, kind: k, minutes: m }, c).init.body).template;
    expect(n('cooking').name).toBe('gerai_tengah_masak'); expect(n('cooking', 5).name).toBe('gerai_minit_lagi'); expect(n('ready').name).toBe('gerai_dah_siap'); expect(n('cancelled').name).toBe('gerai_order_batal');
    expect(n('pending').components[0].parameters.at(-1).text).toBe('https://x/o/tok');
  });
  it('ralat direkod, tak dicampak', async () => {
    expect(await send(j, c, async () => ({ ok: true, status: 200, json: async () => ({}) }))).toEqual({ ok: true, error: '' });
    expect(await send(j, c, async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 132001, message: 'template' } }) }))).toEqual({ ok: false, error: '132001 template' });
    expect((await send(j, c, async () => { throw new Error('rahsia'); })).error).toBe('tak dapat hubungi WhatsApp');
  });
});
