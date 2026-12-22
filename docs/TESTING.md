# Ujian

Kali terakhir dijalankan: 22 Disember 2026.

| Ujian | Keputusan |
|---|---|
| Database: harga, stok, had, status, RLS, laporan (`supabase/tests/10_functional.sql`) | 53 / 53 lulus |
| 20 pelanggan rebut 5 karipap terakhir serentak (`20_concurrency.sh`) | lulus: tepat 5 order, nombor berturut, stok 0 |
| Unit: troli, RM, telefon, masa (`npm test`) | 10 / 10 lulus |
| Browser penuh, telefon pelanggan dan skrin gerai serentak (`e2e/flow.mjs`) | 21 / 21 lulus, tiada ralat console |
| Fail demo tunggal (`e2e/demo.mjs`) | lulus |

Ujian browser guna Supabase Auth (GoTrue) dan PostgREST sebenar secara tempatan.

    bash supabase/tests/run_local.sh
    su postgres -c "psql -d gerai_test" < supabase/tests/10_functional.sql
    bash supabase/tests/20_concurrency.sh
    npm test
    STACK=/folder/binari bash e2e/run.sh
    npm run build:demo && node e2e/demo.mjs

## Belum diuji

- Supabase Cloud dan Vercel sebenar (akaun belum disambung).
- Supabase Realtime. Skrin gerai juga semak order setiap 10 saat, jadi order tetap masuk tanpanya.
- Polisi Supabase Storage. Muat naik gambar diuji dengan storage tiruan.
- Bunyi order baru, cetakan tiket 58mm dan telefon fizikal.
