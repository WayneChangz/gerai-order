import type { MenuItem } from './types';
export interface CartLine { key: string; item_id: string; qty: number; choices: string[]; note: string }

export const unitPrice = (item: MenuItem, choices: string[]) =>
  item.price_sen + item.options.flatMap((g) => g.choices).filter((c) => choices.includes(c.id)).reduce((s, c) => s + c.price_sen, 0);
export const choiceNames = (item: MenuItem, choices: string[]) => item.options.flatMap((g) => g.choices).filter((c) => choices.includes(c.id)).map((c) => c.name).join(', ');
export const defaultChoices = (item: MenuItem) => item.options.filter((g) => g.type === 'one' && g.choices.length).map((g) => (g.choices.find((c) => c.tag) ?? g.choices[0]).id);

export function addLine(cart: CartLine[], item: MenuItem, qty: number, choices: string[], note: string): CartLine[] {
  const key = [item.id, ...[...choices].sort(), note.trim()].join('|');
  const old = cart.find((l) => l.key === key);
  return old ? cart.map((l) => (l === old ? { ...l, qty: Math.min(50, l.qty + qty) } : l)) : [...cart, { key, item_id: item.id, qty, choices, note: note.trim() }];
}

/** Buang baris yang itemnya dah tiada, habis, atau pilihannya dah berubah. */
export function validLines(cart: CartLine[], items: MenuItem[]) {
  return cart.filter((l) => {
    const m = items.find((i) => i.id === l.item_id);
    if (!m || m.is_sold_out) return false;
    const all = m.options.flatMap((g) => g.choices.map((c) => c.id));
    return l.choices.every((c) => all.includes(c)) && m.options.every((g) => g.type === 'many' || g.choices.filter((c) => l.choices.includes(c.id)).length === 1);
  });
}
/** Jimat harga set, contohnya 2 RM23. Kira semua unit makanan yang sama, perisa campur pun boleh. */
export const dealDiscount = (cart: Pick<CartLine, 'item_id' | 'qty'>[], items: MenuItem[]) => items.reduce((s, m) => {
  if (!m.deal_qty || m.deal_price_sen == null) return s;
  const n = cart.filter((l) => l.item_id === m.id).reduce((t, l) => t + l.qty, 0);
  return s + Math.floor(n / m.deal_qty) * (m.deal_qty * m.price_sen - m.deal_price_sen);
}, 0);
export const cartTotal = (cart: CartLine[], items: MenuItem[]) =>
  -dealDiscount(cart, items) + cart.reduce((s, l) => { const m = items.find((i) => i.id === l.item_id); return s + (m ? unitPrice(m, l.choices) * l.qty : 0); }, 0);
export const inCart = (cart: CartLine[], id: string) => cart.filter((l) => l.item_id === id).reduce((s, l) => s + l.qty, 0);
