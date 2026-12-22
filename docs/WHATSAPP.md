# WhatsApp

**Sekarang (percuma):** gerai tekan satu butang untuk tukar status (Tengah masak, 5 / 10 / 15 / 20 minit, Dah siap). Laman pelanggan bertukar sendiri. Butang "WhatsApp: ..." pada kad order membuka WhatsApp kepada pelanggan dengan mesej siap ditulis; staf cuma tekan hantar.

**Automatik (dimatikan):** kod dah ada, tapi belum pernah dicuba dengan akaun Meta sebenar. Ia guna WhatsApp Cloud API rasmi dan Meta caj setiap mesej. Jangan guna robot tak rasmi, sebab nombor gerai boleh disekat.

Untuk hidupkan:

1. Buat akaun WhatsApp Business Platform di Meta dan sahkan perniagaan. Nombor untuk robot tak boleh nombor yang masih dipakai dalam app WhatsApp biasa.
2. Daftar lima templat ini, kategori Utility, bahasa Melayu (`ms`). Nama dan turutan pemboleh ubah mesti sama:

| Nama | Teks |
|---|---|
| `gerai_order_pending` | Hai {{1}}, order {{2}} berjumlah {{3}} dah kami terima. Semak status di {{4}} bila-bila masa. |
| `gerai_tengah_masak` | Hai {{1}}, order {{2}} tengah dimasak. |
| `gerai_minit_lagi` | Hai {{1}}, order {{2}} siap dalam lebih kurang {{3}} minit lagi. |
| `gerai_dah_siap` | Hai {{1}}, order {{2}} dah siap. Boleh datang ambil di gerai. |
| `gerai_order_batal` | Hai {{1}}, maaf, order {{2}} dibatalkan. Sebab: {{3}}. Hubungi gerai kalau ada soalan. |

3. Pasang `supabase/functions/gerai-wa` sebagai Edge Function dan isi secrets `GERAI_WA_TOKEN`, `GERAI_WA_PHONE_ID`, `GERAI_WA_VERSION` (versi Graph API semasa), `GERAI_SITE_URL`, dan `GERAI_WA_LANG` kalau bukan `ms`.
4. Uji dengan satu order, kemudian `update gerai.stall set wa_auto = true;`. Untuk matikan, tukar kepada `false`.

Mesej yang gagal ditunjuk pada kad order, dan butang WhatsApp biasa sentiasa ada. Nombor pelanggan hanya boleh dibaca oleh staf gerai yang log masuk.
