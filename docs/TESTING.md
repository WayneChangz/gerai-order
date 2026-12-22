# Ujian

Kali terakhir dijalankan: 22 Disember 2026.

| Ujian | Keputusan |
|---|---|
| Database: harga, stok, had, status, RLS, laporan (`supabase/tests/10_functional.sql`) | 75 / 75 lulus |
| Harga Dim Chikroll: 1, 2, 3, 4 dan 5 unit, perisa campur (`04_chikroll.sql`) | 7 / 7 lulus |
| 20 pelanggan rebut 5 karipap terakhir serentak (`20_concurrency.sh`) | lulus: tepat 5 order, nombor berturut, stok 0 |
| Unit: troli, RM, telefon, masa (`npm test`) | 15 / 15 lulus |
| Browser penuh, telefon pelanggan dan skrin gerai serentak (`e2e/flow.mjs`) | 23 / 23 lulus, tiada ralat console |
| Fail demo tunggal (`e2e/demo.mjs`) | lulus |

Ujian aliran penuh guna menu rekaan pelbagai jenis (`05_menu_fixture.sql`); ujian demo guna menu Dim Chikroll sebenar.

Ujian browser guna Supabase Auth (GoTrue) dan PostgREST sebenar secara tempatan.

    bash supabase/tests/run_local.sh
    su postgres -c "psql -d gerai_test" < supabase/tests/10_functional.sql
    bash supabase/tests/20_concurrency.sh
    npm test
    STACK=/folder/binari bash e2e/run.sh
    npm run build:demo && node e2e/demo.mjs

## Belum diuji

- Log masuk, skrin gerai dan emel tukar kata laluan pada Supabase Cloud. Menu, order dan batal oleh pelanggan dah diuji di sana.
- Supabase Realtime. Skrin gerai juga semak order setiap 10 saat, jadi order tetap masuk tanpanya.
- Edge Function WhatsApp (`gerai-wa`) dengan Supabase atau Meta sebenar. Bahagian susun mesej dan barisan dalam database dah diuji.
- Polisi Supabase Storage. Muat naik gambar diuji dengan storage tiruan.
- Bunyi order baru, cetakan tiket 58mm dan telefon fizikal.
