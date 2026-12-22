import { describe, expect, it } from 'vitest';
import { businessDate, csv, jam, nextTime, normalizePhone, parseRm, pickupSlots, rm } from './format';
import { addLine, cartTotal, defaultChoices, unitPrice, validLines } from './cart';
import { sampleItems } from './sampleMenu';

const items = sampleItems(), nasi = items[0];
describe('troli', () => {
  it('harga ikut pilihan', () => expect(unitPrice(nasi, ['s-lebih', 't-telur'])).toBe(1050));
  it('item sama bergabung, pilihan lain berasingan', () => {
    let c = addLine([], nasi, 1, ['s-biasa', 't-telur'], ''); c = addLine(c, nasi, 2, ['t-telur', 's-biasa'], ' '); c = addLine(c, nasi, 1, ['s-lebih'], '');
    expect(c.map((l) => l.qty)).toEqual([3, 1]); expect(cartTotal(c, items)).toBe(3 * 1000 + 900);
  });
  it('buang item habis atau pilihan tak sah', () => {
    const c = addLine([], nasi, 1, defaultChoices(nasi), '');
    expect(validLines(c, items)).toHaveLength(1); expect(validLines(c, [{ ...nasi, is_sold_out: true }])).toHaveLength(0); expect(validLines(c, [{ ...nasi, options: [] }])).toHaveLength(0);
  });
});
describe('format', () => {
  it('RM', () => { expect(rm(850)).toBe('RM8.50'); expect(parseRm('8.5')).toBe(850); expect(parseRm('RM 12')).toBe(1200); expect(parseRm('8.505')).toBeNull(); expect(parseRm('-3')).toBeNull(); });
  it('telefon', () => { expect(normalizePhone('+60 12-345 6789')).toBe('0123456789'); expect(normalizePhone('011-1234 5678')).toBe('01112345678'); expect(normalizePhone('03-1234')).toBeNull(); });
  it('jam Malaysia', () => { expect(jam('2026-12-22T11:05:00Z')).toBe('7.05 malam'); expect(jam('2026-12-22T16:00:00Z')).toBe('12.00 pagi'); expect(jam('2026-12-22T05:30:00Z')).toBe('1.30 tengah hari'); });
  it('hari niaga bertukar 5 pagi', () => { expect(businessDate(new Date('2026-12-22T17:00:00Z'))).toBe('2026-12-22'); expect(businessDate(new Date('2026-12-22T21:00:00Z'))).toBe('2026-12-23'); });
  it('buka sampai lepas tengah malam', () => { const now = new Date('2026-12-22T14:00:00Z'); expect(nextTime('23:00', now).toISOString()).toBe('2026-12-22T15:00:00.000Z'); expect(nextTime('02:00', now).toISOString()).toBe('2026-12-22T18:00:00.000Z'); });
  it('slot pickup', () => expect(pickupSlots('2026-12-22T13:00:00Z', 15, new Date('2026-12-22T12:01:00Z'))).toEqual(['2026-12-22T12:30:00.000Z', '2026-12-22T12:45:00.000Z', '2026-12-22T13:00:00.000Z']));
  it('CSV tak jalankan formula', () => expect(csv([['=1+1', 'a,b']])).toBe('\ufeff\'=1+1,"a,b"'));
});
