# Kos Nabila — Cloud Firestore Edition

Aplikasi Next.js App Router untuk pengelolaan kamar, penyewa, penyewaan, tagihan, pembayaran, laporan keuangan, dan kendala fasilitas **Kos Nabila**. Seluruh pembacaan/penulisan data berjalan di sisi server melalui Route Handlers (`src/app/api/**`) menggunakan **Firebase Admin SDK** ke **Cloud Firestore**.

## Environment Variables Wajib

Salin `.env.example` menjadi `.env.local` untuk pengembangan lokal, dan isi variable yang sama di **Vercel Project Settings -> Environment Variables** sebelum redeploy:

| Variable | Wajib | Keterangan |
| --- | --- | --- |
| `FIREBASE_PROJECT_ID` | Ya | Project ID dari Firebase Console / Service Account JSON (`project_id`). |
| `FIREBASE_CLIENT_EMAIL` | Ya | Email Service Account (`client_email`). |
| `FIREBASE_PRIVATE_KEY` | Ya | Private key Service Account (`private_key`). Format escape `\n` otomatis diubah menjadi newline oleh `src/lib/firebaseAdmin.ts`. |
| `SESSION_SECRET` | Ya (Produksi) | String acak minimal 32 karakter untuk menandatangani cookie sesi HMAC-SHA256 (`HttpOnly`, `SameSite=Lax`, `Secure` saat `NODE_ENV=production`). |

> **Catatan keamanan:** Jangan pernah menyimpan file Service Account JSON atau `.env.local` ke repository Git.

## Migrasi Data Awal (Seed Firestore)

1. Pastikan `.env.local` sudah terisi kredensial Firebase Admin.
2. Cek pratinjau data tanpa menulis ke Firestore:
   ```bash
   node scripts/seed-firestore.mjs --dry-run
   ```
3. Jalankan seed sekali jalan dari `data/kos-nabila.json`:
   ```bash
   npm run seed:firestore
   ```
   Koleksi yang dibuat: `users`, `kamar`, `penyewa`, `tarif`, `pengaturan`, `sewa`, `pindah_kamar`, `tagihan`, `pembayaran`, `kendala`, serta metadata `_meta/counters` dan `_meta/backup`.

## Pengembangan & Build

```bash
npm install
npm run dev
```

Untuk verifikasi produksi lokal:
```bash
npm run build
npm run start
```

Akun demo bawaan seed (kata sandi `123456`): `pemilik_nabila`, `pengelola_nabila`, `budi_k01`.
