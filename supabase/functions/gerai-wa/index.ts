// Edge Function: kosongkan barisan mesej WhatsApp gerai. Belum dipasang; lihat docs/WHATSAPP.md.
// Sesiapa boleh memanggilnya, tapi ia hanya menghantar apa yang database dah masukkan dalam barisan, sekali setiap satu,
// dan tak pulangkan nombor atau nama pelanggan.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { send, type WaJob } from './send.ts';

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void };
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const env = (k: string) => Deno.env.get(k) ?? '';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const reply = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  const cfg = { token: env('GERAI_WA_TOKEN'), phoneId: env('GERAI_WA_PHONE_ID'), version: env('GERAI_WA_VERSION'), lang: env('GERAI_WA_LANG') || 'ms', site: env('GERAI_SITE_URL') };
  if (!cfg.token || !cfg.phoneId || !cfg.version || !cfg.site) return reply({ error: 'belum disediakan' }, 503);
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { db: { schema: 'gerai' }, auth: { persistSession: false } });
  const { data, error } = await db.rpc('wa_claim', { p_limit: 20 });
  if (error) return reply({ error: 'barisan tak dapat dibaca' }, 500);
  const jobs = data as WaJob[];
  const done = await Promise.all(jobs.map(async (j) => {
    const r = await send(j, cfg, fetch);
    await db.rpc('wa_done', { p_id: j.id, p_ok: r.ok, p_error: r.error });
    return r.ok;
  }));
  return reply({ sent: done.filter(Boolean).length, failed: done.filter((x) => !x).length });
});
