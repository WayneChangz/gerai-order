import { createClient, type PostgrestError } from '@supabase/supabase-js';
import type { Api, Board, Category, Invite, MenuItem, PublicOrder, Report, Staff, StaffOrder, Stall, Storefront } from './types';
import { businessDate } from './format';

export function cleanError(msg: string) {
  if (/row-level security|permission denied/i.test(msg)) return 'Akaun ini tiada kebenaran untuk buat ini.';
  if (/JWT expired/i.test(msg)) return 'Sesi dah tamat. Log masuk semula.';
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'Tiada sambungan internet. Semak talian dan cuba lagi.';
  if (/invalid login credentials/i.test(msg)) return 'Emel atau kata laluan salah.';
  if (/already registered/i.test(msg)) return 'Emel ini dah ada akaun, mungkin dari app lain. Log masuk guna kata laluan yang sama.';
  if (/email not confirmed/i.test(msg)) return 'Sahkan emel dulu. Semak peti masuk.';
  if (/password should be/i.test(msg)) return 'Kata laluan mesti sekurang-kurangnya 6 aksara.';
  if (/staff_invites_open/i.test(msg)) return 'Emel ini dah dijemput.';
  if (/should be different/i.test(msg)) return 'Kata laluan baru mesti lain dari yang lama.';
  if (/rate limit|only request this after/i.test(msg)) return 'Terlalu banyak cubaan. Tunggu sekejap dan cuba lagi.';
  if (/not authorized/i.test(msg)) return 'Emel tak dapat dihantar ke alamat ini lagi. Hubungi pemilik.';
  return msg;
}

export function supabaseApi(url: string, anon: string): Api {
  // Hanya kunci anon dipakai di sini. RLS dan fungsi server yang jaga kebenaran.
  const sb = createClient(url, anon, { auth: { storageKey: 'gerai-auth' }, db: { schema: 'gerai' } });
  const must = async <T>(q: PromiseLike<{ data: unknown; error: PostgrestError | null }>): Promise<T> => {
    const { data, error } = await q;
    if (error) throw new Error(cleanError(error.message));
    return data as T;
  };
  // RLS menapis baris senyap-senyap: kalau tiada baris berubah, beritahu, jangan kata "disimpan".
  const wrote = async (q: PromiseLike<{ data: unknown; error: PostgrestError | null }>) => {
    if (!(await must<unknown[]>(q))?.length) throw new Error('Tak dapat simpan. Akaun ini tiada kebenaran, atau rekod dah dipadam.');
  };
  const rpc = <T>(fn: string, args?: object) => must<T>(sb.rpc(fn, args));

  // Suruh server hantar mesej WhatsApp dalam barisan. Order tetap berjalan walaupun ini gagal.
  let auto = false;
  const kick = () => { if (auto) void sb.functions.invoke('gerai-wa').catch(() => {}); };

  return {
    demo: false,
    storefront: () => rpc<Storefront>('get_storefront'),
    async placeOrder(o) { const r = await rpc<PublicOrder>('place_order', { p: o }); auto = r.stall.wa_auto; kick(); return r; },
    getOrder: (t) => rpc<PublicOrder | null>('get_order', { p_token: t }),
    cancelOrder: (t) => rpc<PublicOrder>('cancel_my_order', { p_token: t }),
    claimPayment: (t) => rpc<PublicOrder>('claim_payment', { p_token: t }),
    board: () => rpc<Board>('get_board'),
    async me() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      if (!u) return null;
      const mine = () => must<Staff | null>(sb.from('staff').select('id,full_name,email,role,is_active').eq('id', u.id).maybeSingle());
      let s = await mine();
      if (!s) { await rpc('join'); s = await mine(); }
      return { email: u.email ?? '', staff: s?.is_active ? s : null };
    },
    async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw new Error(cleanError(error.message)); },
    async signUp(email, password, name) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: location.origin + '/gerai' } });
      if (error) throw new Error(cleanError(error.message));
      // Supabase sorok emel yang dah berdaftar (mungkin dari app lain) dengan pulangkan pengguna tanpa identiti.
      if (data.user && !data.session && data.user.identities?.length === 0) throw new Error(cleanError('already registered'));
      return { needsConfirm: !data.session };
    },
    async requestReset(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/gerai/kata-laluan' }); if (error) throw new Error(cleanError(error.message)); },
    async changePassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw new Error(cleanError(error.message)); },
    async signOut() { await sb.auth.signOut(); },
    orders: () => must<StaffOrder[]>(sb.from('orders').select('*, order_items(name,choices,note,qty,line_total_sen,sort), wa_messages(status,created_at)')
      .or(`status.in.(new,cooking,ready),business_date.eq.${businessDate()}`).order('created_at').order('sort', { referencedTable: 'order_items' }).limit(1000)),
    async setStatus(id, status, reason = '') { await rpc('set_order_status', { p_id: id, p_status: status, p_reason: reason }); kick(); },
    async setEta(id, m) { await rpc('set_order_eta', { p_id: id, p_minutes: m }); kick(); },
    setPaid: (id, m) => rpc('set_order_paid', { p_id: id, p_method: m }),
    markRefunded: (id) => rpc('mark_refunded', { p_id: id }),
    setOpenUntil: (u) => rpc('set_open_until', { p_until: u }),
    setItemStock: (id, so, st) => rpc('set_item_stock', { p_id: id, p_sold_out: so, p_stock: st }),
    async stall() { const s = await must<Stall>(sb.from('stall').select('*').single()); auto = s.wa_auto; return s; },
    saveStall: (s) => wrote(sb.from('stall').update(s).eq('id', 1).select('id')),
    async menu() {
      const [items, categories] = await Promise.all([
        must<MenuItem[]>(sb.from('menu_items').select('*').order('sort').order('name')), must<Category[]>(sb.from('categories').select('*').order('sort').order('name'))]);
      return { items, categories };
    },
    saveItem: ({ id, ...i }) => wrote(id ? sb.from('menu_items').update(i).eq('id', id).select('id') : sb.from('menu_items').insert(i).select('id')),
    deleteItem: (id) => wrote(sb.from('menu_items').delete().eq('id', id).select('id')),
    saveCategory: ({ id, ...c }) => wrote(id ? sb.from('categories').update(c).eq('id', id).select('id') : sb.from('categories').insert(c).select('id')),
    deleteCategory: (id) => wrote(sb.from('categories').delete().eq('id', id).select('id')),
    async uploadImage(blob) {
      const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from('gerai-gambar').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
      if (error) throw new Error(cleanError(error.message));
      return sb.storage.from('gerai-gambar').getPublicUrl(path).data.publicUrl;
    },
    report: (from, to) => rpc<Report>('sales_report', { p_from: from, p_to: to }),
    async team() {
      const [staff, invites] = await Promise.all([
        must<Staff[]>(sb.from('staff').select('id,full_name,email,role,is_active').order('created_at')),
        must<Invite[]>(sb.from('staff_invites').select('id,full_name,email,role').is('accepted_at', null).order('created_at'))]);
      return { staff, invites };
    },
    invite: (full_name, email) => wrote(sb.from('staff_invites').insert({ full_name, email: email.trim().toLowerCase() }).select('id')),
    deleteInvite: (id) => wrote(sb.from('staff_invites').delete().eq('id', id).select('id')),
    setStaffActive: (id, is_active) => wrote(sb.from('staff').update({ is_active }).eq('id', id).select('id')),
    onChange(cb) {
      const ch = sb.channel('orders').on('postgres_changes', { event: '*', schema: 'gerai', table: 'orders' }, cb).subscribe();
      return () => { void sb.removeChannel(ch); };
    },
  };
}
