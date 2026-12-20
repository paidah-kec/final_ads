export type Peran = 'Pemilik' | 'Pengelola' | 'Penyewa';
export type StatusKamar = 'Kosong' | 'Terisi';
export type Periode = 'Bulan' | 'Semester' | 'Tahun';
export type StatusSewa = 'Aktif' | 'Selesai' | 'BerakhirLebihAwal';
export type StatusTagihan = 'Terbit' | 'JatuhTempo' | 'Lunas' | 'Menunggak';
export type MetodeBayar = 'Tunai' | 'Transfer';
export type StatusKendala = 'Baru' | 'Diproses' | 'Selesai';

export interface Pengguna {
  id_pengguna: number;
  username: string;
  nama_lengkap: string;
  kata_sandi_hash: string;
  peran: Peran;
  aktif: boolean;
}

export interface Kamar {
  id_kamar: number;
  no_kamar: string;
  ukuran: string;
  fasilitas: string;
  status_kamar: StatusKamar;
}

export interface Penyewa {
  id_penyewa: number;
  id_pengguna: number | null;
  nama: string;
  no_hp: string;
  identitas: string;
  alamat_asal?: string;
  kontak_darurat?: string;
}

export interface Tarif {
  id_tarif: number;
  periode: Periode;
  nominal: number;
}

export interface Pengaturan {
  id_pengaturan: number;
  batas_hari_menunggak: number;
  id_pengguna: number;
  izinkan_pengelola_ubah_tarif?: boolean;
  izinkan_pengelola_tambah_penyewa?: boolean;
  batasi_penghapusan_tagihan?: boolean;
}

export interface Sewa {
  id_sewa: number;
  id_penyewa: number;
  id_kamar: number;
  id_tarif: number;
  tgl_mulai: string;
  tgl_berakhir: string;
  status_sewa: StatusSewa;
  tgl_keluar: string | null;
  keputusan_sisa_sewa: string | null;
  catatan_keputusan: string | null;
}

export interface PindahKamar {
  id_pindah: number;
  id_sewa: number;
  id_kamar_asal: number;
  id_kamar_tujuan: number;
  id_pengguna: number;
  tgl_pindah: string;
}

export interface Tagihan {
  id_tagihan: number;
  no_tagihan: string;
  id_sewa: number;
  tgl_terbit: string;
  tgl_jatuh_tempo: string;
  nominal: number;
  status_tagihan: StatusTagihan;
  sudah_diingatkan?: boolean;
}

export interface Pembayaran {
  id_pembayaran: number;
  id_tagihan: number;
  id_pengguna: number;
  tgl_bayar: string;
  jumlah_bayar: number;
  metode: MetodeBayar;
  bukti_bayar: string | null;
}

export interface KendalaFasilitas {
  id_kendala: number;
  id_penyewa: number;
  judul: string;
  kategori_fasilitas: string;
  deskripsi: string;
  tgl_lapor: string;
  status_penanganan: StatusKendala;
}

export interface DatabaseSchema {
  pengguna: Pengguna[];
  kamar: Kamar[];
  penyewa: Penyewa[];
  tarif: Tarif[];
  pengaturan: Pengaturan[];
  sewa: Sewa[];
  pindah_kamar: PindahKamar[];
  tagihan: Tagihan[];
  pembayaran: Pembayaran[];
  kendala_fasilitas: KendalaFasilitas[];
  last_backup_date?: string;
}

export interface SessionUser {
  id_pengguna: number;
  username: string;
  nama_lengkap: string;
  peran: Peran;
  id_penyewa?: number | null;
}
