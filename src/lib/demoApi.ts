// Mod demo: semua data dalam browser ini sahaja. Guna bila Supabase belum disambung.
// Peraturan sebenar ada dalam supabase/migrations; di sini cukup untuk tunjuk aliran kerja.
import type { Api, MenuItem, OrderStatus, PublicOrder, Report, StaffOrder, Stall, Category, Staff, Invite } from './types';
import { addDays, businessDate, normalizePhone } from './format';
import { choiceNames, dealDiscount, unitPrice } from './cart';
import { load, save } from './store';
import { sampleCategories, sampleItems } from './sampleMenu';

interface DemoOrder extends StaffOrder { business_date: string; client_ref: string; lines: { item_id: string; qty: number }[] }
interface State { v: number; stall: Stall; categories: Category[]; items: MenuItem[]; orders: DemoOrder[]; staff: Staff[]; invites: Invite[]; signedIn: boolean; day: string }
const KEY = 'gerai-demo', V = 4;
const id = () => crypto.randomUUID();
const ago = (m: number) => new Date(Date.now() - m * 60e3).toISOString();

function seed(): State {
  const items = sampleItems();
  const s: State = {
    v: V, day: businessDate(), signedIn: true, items, categories: sampleCategories, orders: [], invites: [],
    staff: [{ id: 'demo-owner', full_name: 'Pemilik gerai', email: 'pemilik@contoh.my', role: 'owner', is_active: true }],
    stall: { name: 'Dim Chikroll', tagline: 'Sekali gigit, memang nak lagi!', phone: '', location_text: '', maps_url: '', notice: '', hours_text: '', close_time: '23:00',
      open_until: new Date(Date.now() + 5 * 3600e3).toISOString(), prep_minutes: 15, max_active_orders: 40, accept_cash: true, accept_qr: true, qr_image_url: 'demo:qr', qr_account_name: 'DIM CHIKROLL', wa_auto: false },
  };
  const m = items[0], [sos, sea] = m.options.map((g) => g.choices.map((c) => c.id));
  // pick: [kuantiti, sos, seasoning]
  const add = (o: { n: number; day: string; at: string; name: string; status: OrderStatus; pay: 'cash' | 'qr'; paid: boolean; claimed?: boolean; note?: string; pick: [number, number, number][] }) => {
    const lines = o.pick.map(([qty, a, b]) => { const choices = [sos[a], sea[b]]; return { qty, choices, item_id: m.id, total: unitPrice(m, choices) * qty }; });
    const late = ['ready', 'collected'].includes(o.status), discount = dealDiscount(lines, items);
    s.orders.push({ id: id(), token: id(), client_ref: id(), business_date: o.day, number: o.n, status: o.status, source: 'online', customer_name: o.name, customer_phone: '0120000000', note: o.note ?? '',
      pickup_at: null, eta_at: null, total_sen: lines.reduce((t, l) => t + l.total, 0) - discount, discount_sen: discount, payment_method: o.pay, payment_claimed_at: o.claimed ? o.at : null, paid_at: o.paid ? o.at : null, refunded_at: null, cancel_reason: '',
      created_at: o.at, cooking_at: o.status === 'new' ? null : o.at, ready_at: late ? o.at : null, collected_at: o.status === 'collected' ? o.at : null, lines: [],
      order_items: lines.map((l, i) => ({ name: m.name, choices: choiceNames(m, l.choices), note: '', qty: l.qty, line_total_sen: l.total, sort: i })) });
  };
  // Dua minggu jualan rekaan, corak tetap supaya nombor tak berubah setiap kali buka.
  for (let d = 13; d >= 1; d--) {
    const day = addDays(s.day, -d), n = 9 + ((d * 7) % 6) + ([0, 5, 6].includes(new Date(day + 'T00:00:00Z').getUTCDay()) ? 8 : 0);
    for (let k = 1; k <= n; k++) add({ n: k, day, at: day + 'T12:00:00Z', name: '', status: 'collected', pay: (k * d) % 5 < 2 ? 'qr' : 'cash', paid: true, pick: [[1 + (k % 2), [1, 0, 1, 2, 1][(k + d) % 5], (k * d) % 3], ...((k % 4 === 0 ? [[1, 2, 1]] : []) as [number, number, number][])] });
  }
  const t = s.day;
  add({ n: 1, day: t, at: ago(70), name: 'Hafiz', status: 'collected', pay: 'cash', paid: true, pick: [[2, 1, 0]] });
  add({ n: 2, day: t, at: ago(55), name: 'Mei Ling', status: 'collected', pay: 'qr', paid: true, pick: [[1, 0, 2], [1, 1, 0]] });
  add({ n: 3, day: t, at: ago(19), name: 'Suresh', status: 'ready', pay: 'qr', paid: true, claimed: true, pick: [[1, 2, 1]] });
  add({ n: 4, day: t, at: ago(14), name: 'Farah', status: 'ready', pay: 'cash', paid: false, pick: [[2, 1, 0]] });
  add({ n: 5, day: t, at: ago(8), name: 'Danial', status: 'cooking', pay: 'cash', paid: false, note: 'Asingkan plastik', pick: [[2, 0, 2], [1, 2, 1]] });
  add({ n: 6, day: t, at: ago(5), name: 'Wei Jie', status: 'cooking', pay: 'qr', paid: true, claimed: true, pick: [[1, 1, 2]] });
  add({ n: 7, day: t, at: ago(1), name: 'Kak Ros', status: 'new', pay: 'qr', paid: false, claimed: true, pick: [[1, 1, 0], [1, 2, 1]] });
  return s;
}

const FLOW: Record<string, OrderStatus[]> = { new: ['cooking', 'cancelled'], cooking: ['ready', 'new', 'cancelled'], ready: ['collected', 'cooking', 'cancelled'], collected: ['ready'], cancelled: [] };

export function demoApi(): Api & { reset(): void } {
  let s = load<State | null>(KEY, null) as State;
  // Demo lama (hari lain atau versi lain) dibina semula supaya order aktif sentiasa nampak baru.
  if (!s || s.v !== V || s.day !== businessDate()) s = seed();
  const subs = new Set<() => void>();
  const done = () => { save(KEY, s); subs.forEach((f) => f()); };
  window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { s = JSON.parse(e.newValue); subs.forEach((f) => f()); } });
  const byToken = (t: string) => s.orders.find((o) => o.token === t);
  const byId = (i: string) => { const o = s.orders.find((x) => x.id === i); if (!o) throw new Error('Order tak dijumpai'); return o; };
  const active = () => s.orders.filter((o) => ['new', 'cooking', 'ready'].includes(o.status));
  const restock = (o: DemoOrder) => o.lines.forEach((l) => { const m = s.items.find((i) => i.id === l.item_id); if (m && m.stock_left != null) m.stock_left += l.qty; });
  const clone = <T,>(x: T): T => structuredClone(x);
  const pub = (o: DemoOrder): PublicOrder => clone({ ...o, items: o.order_items, stall: s.stall,
    ahead: ['new', 'cooking'].includes(o.status) ? active().filter((x) => x.status !== 'ready' && x.created_at < o.created_at).length : 0 });

  return {
    demo: true,
    reset() { s = seed(); done(); },
    async storefront() {
      const open = !!s.stall.open_until && Date.parse(s.stall.open_until) > Date.now();
      return clone({ stall: { ...s.stall, is_open: open }, categories: s.categories, items: s.items.filter((i) => i.is_active).map((i) => ({ ...i, is_sold_out: i.is_sold_out || i.stock_left === 0 })) });
    },
    async placeOrder(p) {
      const dup = s.orders.find((o) => o.client_ref === p.client_ref); if (dup) return pub(dup);
      const phone = normalizePhone(p.phone);
      if (p.source === 'online') {
        if (!s.stall.open_until || Date.parse(s.stall.open_until) <= Date.now()) throw new Error('Gerai dah tutup, order tak boleh dihantar');
        if (!phone) throw new Error('Nombor WhatsApp tak betul. Contoh: 012-345 6789');
      }
      const lines = p.items.map((l) => { const m = s.items.find((i) => i.id === l.item_id && i.is_active); if (!m) throw new Error('Ada item yang dah tiada dalam menu. Semak semula order'); return { l, m }; });
      for (const { m } of lines) {
        const need = p.items.filter((x) => x.item_id === m.id).reduce((t, x) => t + x.qty, 0);
        if (m.is_sold_out || m.stock_left === 0) throw new Error(`${m.name} dah habis`);
        if (m.stock_left != null && m.stock_left < need) throw new Error(`${m.name} tinggal ${m.stock_left} sahaja`);
      }
      lines.forEach(({ l, m }) => { if (m.stock_left != null) m.stock_left -= l.qty; });
      const day = businessDate();
      const o: DemoOrder = { id: id(), token: id(), client_ref: p.client_ref, business_date: day, number: 1 + Math.max(0, ...s.orders.filter((x) => x.business_date === day).map((x) => x.number)),
        status: 'new', source: p.source, customer_name: p.name.trim(), customer_phone: phone ?? '', note: p.note.trim(), pickup_at: p.pickup_at, eta_at: null, payment_method: p.payment_method,
        total_sen: lines.reduce((t, { l, m }) => t + unitPrice(m, l.choices) * l.qty, 0) - dealDiscount(p.items, s.items), discount_sen: dealDiscount(p.items, s.items), payment_claimed_at: null, paid_at: null, refunded_at: null, cancel_reason: '',
        created_at: new Date().toISOString(), cooking_at: null, ready_at: null, collected_at: null, lines: p.items.map((l) => ({ item_id: l.item_id, qty: l.qty })),
        order_items: lines.map(({ l, m }, i) => ({ name: m.name, choices: choiceNames(m, l.choices), note: l.note, qty: l.qty, line_total_sen: unitPrice(m, l.choices) * l.qty, sort: i })) };
      s.orders.push(o); done(); return pub(o);
    },
    async getOrder(t) { const o = byToken(t); return o ? pub(o) : null; },
    async cancelOrder(t) {
      const o = byToken(t); if (!o) throw new Error('Order tak dijumpai');
      if (o.status !== 'new') throw new Error('Order dah mula dimasak, tak boleh dibatalkan di sini. Hubungi gerai');
      if (o.paid_at || o.payment_claimed_at) throw new Error('Order ini dah dibayar. Hubungi gerai untuk batal dan pulangan duit');
      o.status = 'cancelled'; o.cancel_reason = 'Dibatalkan pelanggan'; restock(o); done(); return pub(o);
    },
    async claimPayment(t) { const o = byToken(t); if (!o) throw new Error('Order tak dijumpai'); o.payment_claimed_at ??= new Date().toISOString(); done(); return pub(o); },
    async board() { return { name: s.stall.name, cooking: active().filter((o) => o.status === 'cooking').map((o) => o.number), ready: active().filter((o) => o.status === 'ready').map((o) => o.number) }; },
    async me() { return s.signedIn ? { email: s.staff[0].email, staff: s.staff[0] } : null; },
    async signIn() { s.signedIn = true; done(); },
    async signUp() { s.signedIn = true; done(); return { needsConfirm: false }; },
    async requestReset() { /* tiada emel dalam demo */ },
    async changePassword() { /* tiada kata laluan dalam demo */ },
    async signOut() { s.signedIn = false; done(); },
    async orders() { return clone(s.orders.filter((o) => o.business_date === businessDate() || ['new', 'cooking', 'ready'].includes(o.status))); },
    async setStatus(i, st, reason = '') {
      const o = byId(i), now = new Date().toISOString();
      if (o.status === st) return;
      if (!FLOW[o.status].includes(st)) throw new Error(`Order #${o.number} dah berubah status. Skrin akan dikemas kini`);
      if (st === 'collected' && !o.paid_at) throw new Error(`Order #${o.number} belum dibayar`);
      o.status = st; o.cancel_reason = reason; if (st === 'new') { o.eta_at = null; o.cooking_at = null; }
      if (st === 'cooking') { o.cooking_at ??= now; o.ready_at = null; } else if (st === 'ready') { o.ready_at ??= now; o.collected_at = null; }
      else if (st === 'collected') o.collected_at = now; else if (st === 'cancelled') restock(o);
      done();
    },
    async setEta(i, m) {
      const o = byId(i); if (!['new', 'cooking'].includes(o.status)) throw new Error(`Order #${o.number} dah berubah status. Skrin akan dikemas kini`);
      o.status = 'cooking'; o.cooking_at ??= new Date().toISOString(); o.eta_at = new Date(Date.now() + m * 60e3).toISOString(); done();
    },
    async setPaid(i, m) { const o = byId(i); o.paid_at = m ? o.paid_at ?? new Date().toISOString() : null; if (m) o.payment_method = m; done(); },
    async markRefunded(i) { byId(i).refunded_at = new Date().toISOString(); done(); },
    async setOpenUntil(u) { s.stall.open_until = u; done(); },
    async setItemStock(i, so, st) { const m = s.items.find((x) => x.id === i); if (m) { m.is_sold_out = so; m.stock_left = st; } done(); },
    async stall() { return clone(s.stall); },
    async saveStall(p) { Object.assign(s.stall, p); done(); },
    async menu() { return clone({ items: [...s.items].sort((a, b) => a.sort - b.sort), categories: [...s.categories].sort((a, b) => a.sort - b.sort) }); },
    async saveItem(i) { if (i.id) Object.assign(s.items.find((x) => x.id === i.id)!, i); else s.items.push({ ...i, id: id() }); done(); },
    async deleteItem(i) { s.items = s.items.filter((x) => x.id !== i); done(); },
    async saveCategory(c) { if (c.id) Object.assign(s.categories.find((x) => x.id === c.id)!, c); else s.categories = [...s.categories, { ...c, id: id() }]; done(); },
    async deleteCategory(i) { s.categories = s.categories.filter((x) => x.id !== i); s.items.forEach((x) => { if (x.category_id === i) x.category_id = null; }); done(); },
    uploadImage: (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(new Error('Gambar tak dapat dibaca')); r.readAsDataURL(blob); }),
    async report(from, to) {
      const all = s.orders.filter((o) => o.business_date >= from && o.business_date <= to), ok = all.filter((o) => o.paid_at && o.status !== 'cancelled');
      const sum = (l: DemoOrder[]) => l.reduce((t, o) => t + o.total_sen, 0);
      const days: Report['days'] = []; for (let d = from; d <= to; d = addDays(d, 1)) { const x = ok.filter((o) => o.business_date === d); days.push({ date: d, total_sen: sum(x), orders: x.length }); }
      const items = new Map<string, Report['items'][number]>();
      ok.flatMap((o) => o.order_items).forEach((l) => { const e = items.get(l.name) ?? { name: l.name, qty: 0, total_sen: 0 }; e.qty += l.qty; e.total_sen += l.line_total_sen; items.set(l.name, e); });
      ok.forEach((o) => { const e = items.get(o.order_items[0].name); if (e) e.total_sen -= o.discount_sen; });
      const choices = new Map<string, number>(); ok.flatMap((o) => o.order_items).forEach((l) => l.choices.split(', ').filter(Boolean).forEach((c) => choices.set(c, (choices.get(c) ?? 0) + l.qty)));
      return { choices: [...choices].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty), total_sen: sum(ok), orders: ok.length, cash_sen: sum(ok.filter((o) => o.payment_method === 'cash')), qr_sen: sum(ok.filter((o) => o.payment_method === 'qr')),
        cancelled: all.filter((o) => o.status === 'cancelled').length, unrefunded_sen: sum(all.filter((o) => o.status === 'cancelled' && o.paid_at && !o.refunded_at)), days, items: [...items.values()].sort((a, b) => b.qty - a.qty) };
    },
    async team() { return clone({ staff: s.staff, invites: s.invites }); },
    async invite(full_name, email) { s.invites.push({ id: id(), full_name, email, role: 'staff' }); done(); },
    async deleteInvite(i) { s.invites = s.invites.filter((x) => x.id !== i); done(); },
    async setStaffActive(i, a) { s.staff.find((x) => x.id === i)!.is_active = a; done(); },
    onChange(cb) { subs.add(cb); return () => { subs.delete(cb); }; },
  };
}
