# Kos Nabila — Forest Green & Warm Ivory
Versi penyempurnaan antarmuka dari proyek ADS Kelompok 3. Backend, autentikasi, model data, dan aturan bisnis dipertahankan dari kiriman asli. Ini aplikasi demo lokal, bukan konfigurasi produksi publik.

## Menjalankan di Windows
1. Ekstrak ZIP ke folder baru, jangan menimpa versi asli.
2. Buka PowerShell di folder yang berisi package.json.
3. Instal dependensi: `npm.cmd ci`
4. Jalankan mode development: `npm.cmd run dev -- --hostname 127.0.0.1`
5. Buka http://localhost:3000. Jika server lama masih berjalan, hentikan dengan Ctrl+C atau tambahkan `--port 3001` pada perintah dev.
6. Untuk production build: hentikan dev dengan Ctrl+C, jalankan `npm.cmd run build`, lalu `npm.cmd run start -- --hostname 127.0.0.1`.

Akun demo: pemilik_nabila, pengelola_nabila, budi_k01. Kata sandi 123456. Gunakan hanya untuk demo lokal. 
ZIP berisi sumber proyek, konfigurasi npm, data asli aktif, serta font lokal DM Sans (OFL). Folder node_modules, .next, backup otomatis lama, dan PDF laporan tidak disertakan. Simpan ZIP asli dan folder data asli. Jika ingin memakai data terbaru dari laptop, hentikan server, cadangkan kedua folder data, lalu salin data/kos-nabila.json milikmu ke folder data versi baru.

## Perubahan
- Warna forest #163D35, jade #347A65, sage #B9D6C5, ivory #F5F3ED, gold #D4B483.
- Sidebar gelap dan navigasi mobile, header sticky, login split dengan identitas teks.
- Dashboard statistik dinamis, indikator hunian, tampilan kamar Grid/Tabel dari data API.
- Form modal kamar, penyewa, penyewaan, penerbitan tagihan.
- Grafik pendapatan menurut metode, ringkasan kendala, status dan pesan data kosong.
- Penyamaran nomor identitas pada daftar; nilai asli tetap ada dalam form dan basis data.
- Transisi ringan, focus indicator, reduced-motion serta font lokal.
- Tidak mengubah API, fungsi bisnis, atau data aktif. Tidak menambahkan dependensi npm.

## Hasil uji di lingkungan pengembangan
- TypeScript: lulus.
- Next.js production build: lulus (Next 15.5.31).
- 42 pemeriksaan HTTP lulus, termasuk login ketiga akun, halaman, akses API sesuai role, dan pembatasan tagihan penyewa.
- Validasi tampilan visual/browser dan interaksi CRUD end-to-end Windows belum dilakukan. Lakukan pengujian visual dan fungsi sebelum menggunakan hasil untuk presentasi.
- Data, status tagihan, dan aturan jatuh tempo tetap mengikuti implementasi asal; tidak dikoreksi dalam redesign ini.
