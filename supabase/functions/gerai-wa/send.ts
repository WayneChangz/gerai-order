// Bahagian tulen: tukar satu kerja dalam barisan kepada permintaan WhatsApp Cloud API. Diuji dalam src/lib/lib.test.ts.
export type WaKind = 'pending' | 'cooking' | 'eta' | 'ready' | 'cancelled';
export interface WaJob { id: string; kind: WaKind; phone: string; name: string; number: number; total_sen: number; token: string; reason: string; minutes: number | null }
export interface WaConfig { token: string; phoneId: string; version: string; lang: string; site: string }

/** Templat yang mesti diluluskan Meta dahulu, kategori Utility. Teks penuh ada dalam docs/WHATSAPP.md. */
export function template(j: WaJob, site: string): { name: string; params: string[] } {
  const no = String(j.number).padStart(3, '0'), nama = j.name || 'pelanggan';
  switch (j.kind) {
    case 'pending': return { name: 'gerai_order_pending', params: [nama, no, `RM${(j.total_sen / 100).toFixed(2)}`, `${site}/o/${j.token}`] };
    case 'cooking': return j.minutes ? { name: 'gerai_minit_lagi', params: [nama, no, String(j.minutes)] } : { name: 'gerai_tengah_masak', params: [nama, no] };
    case 'eta': return { name: 'gerai_minit_lagi', params: [nama, no, String(j.minutes ?? 1)] };
    case 'ready': return { name: 'gerai_dah_siap', params: [nama, no] };
    case 'cancelled': return { name: 'gerai_order_batal', params: [nama, no, j.reason || 'Hubungi gerai'] };
  }
}

export function request(j: WaJob, c: WaConfig): { url: string; init: { method: string; headers: Record<string, string>; body: string } } {
  const t = template(j, c.site);
  // Meta tolak parameter yang ada baris baru, tab atau banyak ruang berturut-turut.
  const parameters = t.params.map((text) => ({ type: 'text', text: text.replace(/\s+/g, ' ').trim() || '-' }));
  return {
    url: `https://graph.facebook.com/${c.version}/${c.phoneId}/messages`,
    init: {
      method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: j.phone, type: 'template', template: { name: t.name, language: { code: c.lang }, components: [{ type: 'body', parameters }] } }),
    },
  };
}

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
/** Hantar satu mesej. Tak pernah campak ralat: ralat direkod pada mesej itu supaya mesej lain tetap keluar. */
export async function send(j: WaJob, c: WaConfig, f: Fetch): Promise<{ ok: boolean; error: string }> {
  try {
    const { url, init } = request(j, c), r = await f(url, init);
    if (r.ok) return { ok: true, error: '' };
    const e = ((await r.json().catch(() => null)) as { error?: { code?: number; message?: string } } | null)?.error;
    return { ok: false, error: `${e?.code ?? r.status} ${e?.message ?? 'ditolak'}` };
  } catch { return { ok: false, error: 'tak dapat hubungi WhatsApp' }; }
}
