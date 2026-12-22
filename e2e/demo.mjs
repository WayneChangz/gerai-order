// Semak fail demo tunggal: aliran ringkas dan screenshot. Guna: node e2e/demo.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = 'file://' + process.cwd() + '/dist-demo/index.html', OUT = 'e2e/shots'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(), errs = [];
const mk = async (w, h) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await p.goto(url); await p.getByTestId('builder').waitFor(); return p; };
const shot = async (p, n, full) => { await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: !!full }); };
await Promise.all([
  (async () => { const p = await mk(390, 844); await shot(p, 'telefon-menu');
    const pilih = (t) => p.getByTestId('builder').getByText(t, { exact: true }).click();
    await pilih('Smoke BBQ'); await pilih('BBQ'); await p.getByText('Cipta Chikroll anda').scrollIntoViewIfNeeded(); await shot(p, 'telefon-pilihan'); await p.getByRole('button', { name: 'Tambah RM12.00' }).click();
    await pilih('Korean Spicy'); await pilih('Garlic Herb'); await p.getByRole('button', { name: 'Tambah RM11.00' }).click(); await p.getByRole('button', { name: /Lihat order \(2\)/ }).getByText('RM23.00').waitFor();
    await p.getByRole('button', { name: /Lihat order/ }).click(); await p.locator('dialog [name=name]').fill('Aina'); await p.locator('dialog [name=phone]').fill('012-345 6789'); await p.locator('dialog').getByText('QR DuitNow').click(); await shot(p, 'telefon-checkout');
    await p.getByRole('button', { name: /Hantar order/ }).click(); await p.getByText('008').waitFor(); await p.getByText('RM23.00').first().waitFor(); await shot(p, 'telefon-nombor', true);
    await p.getByRole('link', { name: 'Gerai', exact: true }).click(); await p.locator('[data-order="8"]').waitFor(); await shot(p, 'telefon-gerai');
    await p.locator('[data-order="8"]').getByRole('button', { name: '10 minit lagi' }).click(); await p.getByRole('tab', { name: /Dimasak/ }).click(); await shot(p, 'telefon-gerai-masak'); await p.locator('[data-order="8"]').getByRole('button', { name: 'Dah siap' }).click();
    await p.getByRole('link', { name: 'Pelanggan' }).click(); await p.getByRole('link', { name: /008 dah siap/ }).click(); await shot(p, 'telefon-siap'); })(),
  (async () => { const p = await mk(1280, 850); await shot(p, 'menu'); await p.getByRole('link', { name: 'Gerai', exact: true }).click(); await p.locator('[data-order="7"]').waitFor(); await shot(p, 'gerai-order');
    await p.locator('[data-order="4"]').getByRole('button', { name: /Terima/ }).click(); await shot(p, 'gerai-bayar'); await p.keyboard.press('Escape');
    for (const [l, n] of [['Menu', 'gerai-menu'], ['Jualan', 'gerai-jualan'], ['Tetapan', 'gerai-tetapan'], ['Kaunter', 'gerai-kaunter']]) { await p.getByRole('link', { name: l, exact: true }).click(); await shot(p, n, n !== 'gerai-order'); }
    await p.getByRole('link', { name: 'Tetapan' }).click(); await p.getByRole('link', { name: /Poster/ }).click(); await shot(p, 'poster', true); await p.getByRole('link', { name: 'Papan', exact: true }).click(); await shot(p, 'papan'); })(),
]);
await b.close(); console.log(errs.length ? errs.join('\n') : 'PASS demo, tiada ralat console'); process.exit(errs.length ? 1 : 0);
