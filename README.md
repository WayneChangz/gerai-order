# Dim Chikroll: order online

Laman order untuk gerai Dim Chikroll. Tema, sos dan seasoning ikut poster gerai; logo dan gambar dilukis semula. Pelanggan order dari telefon, dapat nombor, sampai di gerai sebut nombor dan ambil.

React, TypeScript, Vite dan Tailwind, dengan Supabase (Postgres, Auth, Realtime, Storage). Projek ini berasingan dari BemosFix POS.

| Alamat | Untuk siapa |
|---|---|
| `/` | Pelanggan: menu, order, bayar |
| `/o/<token>` | Pelanggan: nombor order dan status |
| `/papan` | TV atau tablet: nombor yang dah siap |
| `/gerai` | Gerai: terima order, taip nombor, terima bayaran, serah |
| `/gerai/menu`, `/jualan`, `/tetapan`, `/poster` | Menu, laporan, tetapan, poster QR |

## Cuba tanpa akaun apa-apa

    npm install
    npm run dev

Tanpa `VITE_SUPABASE_URL`, app jalan dalam **mod demo**: data rekaan, disimpan dalam browser itu sahaja. `npm run build:demo` hasilkan satu fail `dist-demo/index.html`.

## Naikkan untuk kegunaan sebenar

Projek Supabase dikongsi dengan app lain. App ini guna schema `gerai` dan bucket `gerai-gambar` sahaja.

1. Jalankan fail dalam `supabase/migrations/` ikut turutan dalam SQL Editor. **Jangan guna `supabase db push`**: sejarah migrasi dikongsi satu projek dan akan bercanggah dengan app lain.
2. Jemput pemilik pertama dalam SQL Editor:

       insert into gerai.staff_invites (email, full_name, role) values ('emel-pemilik', 'Nama', 'owner');

3. Project Settings > API > Exposed schemas: **tambah** `gerai`, jangan buang yang sedia ada.
4. Hosting: Cloudflare Pages (pelan percuma). Sambung repo, build command `npm run build`, output `dist`. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` sebagai environment variables. Laluan seperti `/gerai` berfungsi sendiri kerana tiada `404.html`. Jangan sekali-kali guna kunci `service_role`.
5. Authentication: **tambah** `https://alamat-laman/**` ke Redirect URLs, dan biarkan Confirm email hidup, sebab jemputan bergantung pada emel yang sah. Kemudian pemilik daftar di `/gerai` (atau `/admin`).
6. Di `/gerai/tetapan`: nama gerai, WhatsApp, lokasi, QR DuitNow. Di `/gerai/menu`: semak menu dan harga.
7. Cetak poster QR, kemudian tekan suis untuk buka gerai.

## Peraturan penting

- Harga, pilihan, stok dan jumlah dikira dalam database (`place_order`), bukan dalam telefon pelanggan.
- Harga set: 1 RM12, 2 RM23. Setiap dua unit dapat harga set walaupun perisa berlainan (3 = RM35, 4 = RM46). Ubah di Menu.
- Akaun log masuk dikongsi antara app, tapi akses tidak. Akaun app lain tak nampak apa-apa di sini sehingga dijemput.
- Pelanggan tak boleh baca mana-mana jadual. Setiap order ada pautan rahsia sendiri.
- Nombor order mula dari 001 setiap hari. Hari bertukar pukul 5 pagi.
- Order berhenti sendiri pada waktu tutup yang dipilih masa buka gerai.
- Selepas order, pelanggan nampak "Order pending" yang bertukar ikut status, dan butang WhatsApp dengan mesej siap isi. Butang keluar bila WhatsApp gerai diisi dalam Tetapan.
- Gerai tukar status dengan satu tekan: Tengah masak, 5 / 10 / 15 / 20 minit lagi, Dah siap. Butang WhatsApp pada kad order buka mesej siap tulis kepada pelanggan. Penghantaran automatik dimatikan: [docs/WHATSAPP.md](docs/WHATSAPP.md).
- Bayaran QR disahkan oleh gerai selepas semak app bank. App tak bersambung dengan bank.
- Order tak boleh diserah selagi bayaran belum ditanda.
- Had: 3 order aktif bagi satu nombor telefon, dan jumlah order serentak boleh diubah. Nombor telefon tak disahkan dengan OTP, jadi order palsu masih mungkin; gerai boleh telefon dulu sebelum masak.

Keputusan ujian: [docs/TESTING.md](docs/TESTING.md)
