// Tiny Supabase-style gateway for local tests: /auth/v1 -> GoTrue, /rest/v1 -> PostgREST.
import http from 'node:http';
// Storage ditiru dalam memori: cukup untuk uji muat naik dari browser, bukan polisi storage sebenar.
const files = new Map();
const routes = [['/auth/v1', 9999], ['/rest/v1', 3000]];
http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'content-range, x-total-count');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const st = req.url.match(/^\/storage\/v1\/object\/(public\/)?(.+)$/);
  if (st && req.method === 'GET') { const f = files.get(st[2]); res.writeHead(f ? 200 : 404, { 'Content-Type': f?.type ?? 'text/plain' }); return res.end(f?.body); }
  if (st) { const b = []; req.on('data', (c) => b.push(c)); return req.on('end', () => {
    const raw = Buffer.concat(b), ct = req.headers['content-type'] || ''; let body = raw, type = ct;
    if (ct.startsWith('multipart')) { const sig = raw.indexOf('RIFF'); body = raw.subarray(sig, raw.lastIndexOf('\r\n--')); type = 'image/webp'; }
    files.set(st[2], { body, type }); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ Key: st[2], Id: '1' })); }); }
  const r = routes.find(([p]) => req.url.startsWith(p));
  if (!r) { res.writeHead(404); return res.end('not found'); }
  const headers = { ...req.headers }; delete headers.host;
  // Supabase's gateway turns the apikey into the bearer token when none is sent.
  if (!headers.authorization && headers.apikey) headers.authorization = 'Bearer ' + headers.apikey;
  const up = http.request({ host: '127.0.0.1', port: r[1], path: req.url.slice(r[0].length) || '/', method: req.method, headers }, (u) => {
    const h = { ...u.headers }; delete h['access-control-allow-origin'];
    res.writeHead(u.statusCode, h); u.pipe(res);
  });
  up.on('error', (e) => { res.writeHead(502); res.end(String(e)); });
  req.pipe(up);
}).listen(54321, '127.0.0.1', () => console.log('gateway on :54321'));
