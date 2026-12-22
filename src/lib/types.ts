export type OrderStatus = 'new' | 'cooking' | 'ready' | 'collected' | 'cancelled';
export type PayMethod = 'cash' | 'qr';
export interface Choice { id: string; name: string; price_sen: number; tag?: string }
export interface OptionGroup { id: string; name: string; type: 'one' | 'many'; choices: Choice[] }
export interface Category { id: string; name: string; sort: number }
export interface MenuItem {
  id: string; category_id: string | null; name: string; description: string; price_sen: number; deal_qty: number | null; deal_price_sen: number | null; image: string;
  options: OptionGroup[]; is_active: boolean; is_sold_out: boolean; stock_left: number | null; sort: number;
}
export interface Stall {
  name: string; tagline: string; phone: string; location_text: string; maps_url: string; notice: string; hours_text: string;
  close_time: string; open_until: string | null; prep_minutes: number; max_active_orders: number;
  accept_cash: boolean; accept_qr: boolean; qr_image_url: string; qr_account_name: string; wa_auto: boolean;
}
export type PublicStall = Pick<Stall, 'name' | 'tagline' | 'phone' | 'location_text' | 'maps_url' | 'notice' | 'hours_text' | 'open_until' | 'prep_minutes' | 'accept_cash' | 'accept_qr'> & { is_open: boolean };
export interface Storefront { stall: PublicStall; categories: Category[]; items: MenuItem[] }
export interface OrderLine { name: string; choices: string; note: string; qty: number; line_total_sen: number }
interface OrderBase {
  token: string; number: number; status: OrderStatus; customer_name: string; note: string; pickup_at: string | null; eta_at: string | null; total_sen: number; discount_sen: number;
  payment_method: PayMethod; payment_claimed_at: string | null; paid_at: string | null; refunded_at: string | null; cancel_reason: string;
  created_at: string; cooking_at: string | null; ready_at: string | null; collected_at: string | null;
}
export interface PublicOrder extends OrderBase {
  items: OrderLine[]; ahead: number;
  stall: Pick<Stall, 'name' | 'phone' | 'location_text' | 'maps_url' | 'prep_minutes' | 'qr_image_url' | 'qr_account_name' | 'wa_auto'>;
}
export interface StaffOrder extends OrderBase { id: string; source: 'online' | 'kaunter'; customer_phone: string; order_items: (OrderLine & { sort: number })[]; wa_messages?: { status: 'queued' | 'sending' | 'sent' | 'failed' | 'skipped'; created_at: string }[] }
export interface OrderInput {
  client_ref: string; source: 'online' | 'kaunter'; name: string; phone: string; note: string; pickup_at: string | null; payment_method: PayMethod;
  expected_total_sen: number; items: { item_id: string; qty: number; choices: string[]; note: string }[];
}
export interface Staff { id: string; full_name: string; email: string; role: 'owner' | 'staff'; is_active: boolean }
export interface Invite { id: string; full_name: string; email: string; role: 'owner' | 'staff' }
export interface Report {
  total_sen: number; orders: number; cash_sen: number; qr_sen: number; cancelled: number; unrefunded_sen: number;
  days: { date: string; total_sen: number; orders: number }[]; items: { name: string; qty: number; total_sen: number }[];
  choices: { name: string; qty: number }[];
}
export interface Board { name: string; cooking: number[]; ready: number[] }

/** Satu set operasi, dua pelaksanaan: Supabase (sebenar) dan demo (dalam browser). */
export interface Api {
  demo: boolean;
  storefront(): Promise<Storefront>;
  placeOrder(o: OrderInput): Promise<PublicOrder>;
  getOrder(token: string): Promise<PublicOrder | null>;
  cancelOrder(token: string): Promise<PublicOrder>;
  claimPayment(token: string): Promise<PublicOrder>;
  board(): Promise<Board>;
  me(): Promise<{ email: string; staff: Staff | null } | null>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, name: string): Promise<{ needsConfirm: boolean }>;
  signOut(): Promise<void>;
  requestReset(email: string): Promise<void>;
  changePassword(password: string): Promise<void>;
  orders(): Promise<StaffOrder[]>;
  setStatus(id: string, status: OrderStatus, reason?: string): Promise<void>;
  setEta(id: string, minutes: number): Promise<void>;
  setPaid(id: string, method: PayMethod | null): Promise<void>;
  markRefunded(id: string): Promise<void>;
  setOpenUntil(until: string | null): Promise<void>;
  setItemStock(id: string, soldOut: boolean, stock: number | null): Promise<void>;
  stall(): Promise<Stall>;
  saveStall(s: Partial<Stall>): Promise<void>;
  menu(): Promise<{ items: MenuItem[]; categories: Category[] }>;
  saveItem(i: Omit<MenuItem, 'id'> & { id?: string }): Promise<void>;
  deleteItem(id: string): Promise<void>;
  saveCategory(c: { id?: string; name: string; sort: number }): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  uploadImage(blob: Blob): Promise<string>;
  report(from: string, to: string): Promise<Report>;
  team(): Promise<{ staff: Staff[]; invites: Invite[] }>;
  invite(name: string, email: string): Promise<void>;
  deleteInvite(id: string): Promise<void>;
  setStaffActive(id: string, active: boolean): Promise<void>;
  onChange(cb: () => void): () => void;
}
