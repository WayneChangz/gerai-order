import type { Category, MenuItem } from './types';
// Menu Dim Chikroll, sama dengan supabase/migrations/20261222000004_dim_chikroll.sql.
export const sampleCategories: Category[] = [{ id: 'cat-roll', name: 'Chicken roll', sort: 1 }];
export const sampleItems = (): MenuItem[] => [{
  id: 'chikroll', category_id: 'cat-roll', name: 'Chikroll', description: 'Pilih sos dan seasoning kegemaran anda', price_sen: 1200, deal_qty: 2, deal_price_sen: 2300,
  image: 'art:chikroll', is_active: true, is_sold_out: false, stock_left: null, sort: 1,
  options: [
    { id: 'sos', name: 'Sauce filling', type: 'one', choices: [{ id: 'sos-smoke-bbq', name: 'Smoke BBQ', price_sen: 0 }, { id: 'sos-garchee', name: 'Garchee', price_sen: 0, tag: 'Highly recommended' }, { id: 'sos-korean-spicy', name: 'Korean Spicy', price_sen: 0 }] },
    { id: 'seasoning', name: 'Seasoning', type: 'one', choices: [{ id: 'sea-garlic-herb', name: 'Garlic Herb', price_sen: 0 }, { id: 'sea-spicy-korean', name: 'Spicy Korean', price_sen: 0 }, { id: 'sea-bbq', name: 'BBQ', price_sen: 0 }] },
  ],
}];
