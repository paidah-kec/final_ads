import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { DatabaseSchema } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'kos-nabila.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function createSeedData(): DatabaseSchema {
  const defaultHash = bcrypt.hashSync('123456', 10);

  return {
    pengguna: [
      {
        id_pengguna: 1,
        username: 'pemilik_nabila',
        nama_lengkap: 'Dg. Naba (Pemilik)',
        kata_sandi_hash: defaultHash,
        peran: 'Pemilik',
        aktif: true,
      },
      {
        id_pengguna: 2,
        username: 'pengelola_nabila',
        nama_lengkap: 'Siti Rahma (Pengelola)',
        kata_sandi_hash: defaultHash,
        peran: 'Pengelola',
        aktif: true,
      },
      {
        id_pengguna: 3,
        username: 'budi_k01',
        nama_lengkap: 'Budi Santoso',
        kata_sandi_hash: defaultHash,
        peran: 'Penyewa',
        aktif: true,
      },
      {
        id_pengguna: 4,
        username: 'rina_k02',
        nama_lengkap: 'Rina Wijaya',
        kata_sandi_hash: defaultHash,
        peran: 'Penyewa',
        aktif: true,
      },
      {
        id_pengguna: 5,
        username: 'sari_k05',
        nama_lengkap: 'Sari Lestari',
        kata_sandi_hash: defaultHash,
        peran: 'Penyewa',
        aktif: true,
      },
    ],
    kamar: [
      { id_kamar: 1, no_kamar: 'K-01', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 2, no_kamar: 'K-02', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 3, no_kamar: 'K-03', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Kosong' },
      { id_kamar: 4, no_kamar: 'K-04', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 5, no_kamar: 'K-05', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 6, no_kamar: 'K-06', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Kosong' },
      { id_kamar: 7, no_kamar: 'K-07', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 8, no_kamar: 'K-08', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 9, no_kamar: 'K-09', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 10, no_kamar: 'K-10', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
      { id_kamar: 11, no_kamar: 'K-11', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Kosong' },
      { id_kamar: 12, no_kamar: 'K-12', ukuran: '3 x 5 meter', fasilitas: 'Jendela, WC umum luar, parkir, air PDAM, listrik gratis', status_kamar: 'Terisi' },
    ],
    penyewa: [
      { id_penyewa: 1, id_pengguna: 3, nama: 'Budi Santoso', no_hp: '0812-3456-7891', identitas: '7306011203990001', alamat_asal: 'Makassar', kontak_darurat: '0812-0000-1111 (Ibu Budi)' },
      { id_penyewa: 2, id_pengguna: 4, nama: 'Rina Wijaya', no_hp: '0813-4567-8902', identitas: '7306024506000002', alamat_asal: 'Gowa', kontak_darurat: '0813-0000-2222 (Ayah Rina)' },
      { id_penyewa: 3, id_pengguna: null, nama: 'Dimas Pratama', no_hp: '0852-6789-0123', identitas: '7306031508980003', alamat_asal: 'Maros', kontak_darurat: '0852-0000-3333' },
      { id_penyewa: 4, id_pengguna: 5, nama: 'Sari Lestari', no_hp: '0821-2345-6789', identitas: '7306045201010004', alamat_asal: 'Takalar', kontak_darurat: '0821-0000-4444' },
      { id_penyewa: 5, id_pengguna: null, nama: 'Ahmad Fauzi', no_hp: '0853-3456-7890', identitas: '7306051011970005', alamat_asal: 'Bone', kontak_darurat: '0853-0000-5555' },
      { id_penyewa: 6, id_pengguna: null, nama: 'Dewi Anggraeni', no_hp: '0815-7890-1234', identitas: '7306066004020006', alamat_asal: 'Bulukumba', kontak_darurat: '0815-0000-6666' },
      { id_penyewa: 7, id_pengguna: null, nama: 'Eko Prasetyo', no_hp: '0878-9012-3456', identitas: '7306072207990007', alamat_asal: 'Sinjai', kontak_darurat: '0878-0000-7777' },
      { id_penyewa: 8, id_pengguna: null, nama: 'Hendra Kusuma', no_hp: '0819-4567-8912', identitas: '7306081809000008', alamat_asal: 'Parepare', kontak_darurat: '0819-0000-8888' },
      { id_penyewa: 9, id_pengguna: null, nama: 'Erwin', no_hp: '0852-1122-3344', identitas: '7306090505960009', alamat_asal: 'Samata', kontak_darurat: '0852-0000-9999' },
    ],
    tarif: [
      { id_tarif: 1, periode: 'Bulan', nominal: 500000 },
      { id_tarif: 2, periode: 'Semester', nominal: 2250000 },
      { id_tarif: 3, periode: 'Tahun', nominal: 4500000 },
    ],
    pengaturan: [
      {
        id_pengaturan: 1,
        batas_hari_menunggak: 7,
        id_pengguna: 1,
        izinkan_pengelola_ubah_tarif: false,
        izinkan_pengelola_tambah_penyewa: true,
        batasi_penghapusan_tagihan: true,
      },
    ],
    sewa: [
      { id_sewa: 1, id_penyewa: 1, id_kamar: 1, id_tarif: 1, tgl_mulai: '2026-12-01', tgl_berakhir: '2026-12-31', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 2, id_penyewa: 2, id_kamar: 2, id_tarif: 2, tgl_mulai: '2026-09-01', tgl_berakhir: '2027-02-28', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 3, id_penyewa: 3, id_kamar: 4, id_tarif: 3, tgl_mulai: '2026-07-01', tgl_berakhir: '2027-06-30', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 4, id_penyewa: 4, id_kamar: 5, id_tarif: 1, tgl_mulai: '2026-12-05', tgl_berakhir: '2027-01-04', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 5, id_penyewa: 5, id_kamar: 7, id_tarif: 2, tgl_mulai: '2026-08-01', tgl_berakhir: '2027-01-31', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 6, id_penyewa: 6, id_kamar: 8, id_tarif: 3, tgl_mulai: '2026-10-01', tgl_berakhir: '2027-09-30', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 7, id_penyewa: 7, id_kamar: 9, id_tarif: 2, tgl_mulai: '2026-11-20', tgl_berakhir: '2027-05-19', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 8, id_penyewa: 8, id_kamar: 10, id_tarif: 1, tgl_mulai: '2026-12-01', tgl_berakhir: '2026-12-31', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
      { id_sewa: 9, id_penyewa: 9, id_kamar: 12, id_tarif: 3, tgl_mulai: '2026-01-01', tgl_berakhir: '2026-12-31', status_sewa: 'Aktif', tgl_keluar: null, keputusan_sisa_sewa: null, catatan_keputusan: null },
    ],
    pindah_kamar: [],
    tagihan: [
      { id_tagihan: 1, no_tagihan: 'TGH-2026-01', id_sewa: 1, tgl_terbit: '2026-12-01', tgl_jatuh_tempo: '2026-12-28', nominal: 500000, status_tagihan: 'Terbit', sudah_diingatkan: false },
      { id_tagihan: 2, no_tagihan: 'TGH-2026-02', id_sewa: 4, tgl_terbit: '2026-12-05', tgl_jatuh_tempo: '2026-12-18', nominal: 500000, status_tagihan: 'JatuhTempo', sudah_diingatkan: false },
      { id_tagihan: 3, no_tagihan: 'TGH-2026-03', id_sewa: 7, tgl_terbit: '2026-11-20', tgl_jatuh_tempo: '2026-12-01', nominal: 2250000, status_tagihan: 'Menunggak', sudah_diingatkan: true },
      { id_tagihan: 4, no_tagihan: 'TGH-2026-04', id_sewa: 2, tgl_terbit: '2026-09-01', tgl_jatuh_tempo: '2026-09-08', nominal: 2250000, status_tagihan: 'Lunas', sudah_diingatkan: false },
      { id_tagihan: 5, no_tagihan: 'TGH-2026-05', id_sewa: 3, tgl_terbit: '2026-07-01', tgl_jatuh_tempo: '2026-07-08', nominal: 4500000, status_tagihan: 'Lunas', sudah_diingatkan: false },
      { id_tagihan: 6, no_tagihan: 'TGH-2026-06', id_sewa: 8, tgl_terbit: '2026-12-01', tgl_jatuh_tempo: '2026-12-08', nominal: 500000, status_tagihan: 'Lunas', sudah_diingatkan: false },
    ],
    pembayaran: [
      { id_pembayaran: 1, id_tagihan: 4, id_pengguna: 2, tgl_bayar: '2026-12-05', jumlah_bayar: 2250000, metode: 'Transfer', bukti_bayar: 'bukti_trf_rina_des2026.jpg' },
      { id_pembayaran: 2, id_tagihan: 5, id_pengguna: 2, tgl_bayar: '2026-12-02', jumlah_bayar: 4500000, metode: 'Transfer', bukti_bayar: 'bukti_trf_dimas_des2026.jpg' },
      { id_pembayaran: 3, id_tagihan: 6, id_pengguna: 2, tgl_bayar: '2026-12-03', jumlah_bayar: 500000, metode: 'Tunai', bukti_bayar: 'kuitansi_hendra_des2026.pdf' },
    ],
    kendala_fasilitas: [
      { id_kendala: 1, id_penyewa: 1, judul: 'Kran air WC umum lantai 1 bocor', kategori_fasilitas: 'WC umum', deskripsi: 'Kran air di WC umum bagian kiri menetes terus sejak kemarin malam.', tgl_lapor: '2026-12-18', status_penanganan: 'Baru' },
      { id_kendala: 2, id_penyewa: 1, judul: 'Lampu area parkir depan redup', kategori_fasilitas: 'Parkir & Listrik', deskripsi: 'Lampu teras dekat parkiran motor berkedip dan redup saat malam.', tgl_lapor: '2026-12-10', status_penanganan: 'Diproses' },
      { id_kendala: 3, id_penyewa: 4, judul: 'Aliran air PDAM kecil saat pagi', kategori_fasilitas: 'Air PDAM', deskripsi: 'Sekitar pukul 06.00 WITA aliran air agak kecil di kamar mandi umum.', tgl_lapor: '2026-12-04', status_penanganan: 'Selesai' },
    ],
    last_backup_date: new Date().toISOString().slice(0, 10),
  };
}

export function readDb(): DatabaseSchema {
  ensureDirs();
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  const db = JSON.parse(raw) as DatabaseSchema;
  performDailyBackupIfNeeded(db);
  return db;
}

export function writeDb(db: DatabaseSchema): void {
  ensureDirs();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

function performDailyBackupIfNeeded(db: DatabaseSchema): void {
  const today = new Date().toISOString().slice(0, 10);
  const backupFile = path.join(BACKUP_DIR, `kos-nabila-${today}.json`);
  if (!fs.existsSync(backupFile)) {
    fs.writeFileSync(backupFile, JSON.stringify(db, null, 2), 'utf-8');
    db.last_backup_date = today;
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
  }
}

export function createManualBackup(): string {
  ensureDirs();
  const db = readDb();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `kos-nabila-manual-${stamp}.json`;
  fs.writeFileSync(path.join(BACKUP_DIR, filename), JSON.stringify(db, null, 2), 'utf-8');
  return filename;
}

export function listBackups(): string[] {
  ensureDirs();
  return fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort().reverse();
}

export function nextId<T>(items: T[], key: keyof T): number {
  if (items.length === 0) return 1;
  return Math.max(...items.map((item) => Number(item[key]) || 0)) + 1;
}
