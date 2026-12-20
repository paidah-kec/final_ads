import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { readDb, writeDb, nextId, createManualBackup, listBackups } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  try {
    await requireRole(['Pemilik', 'Pengelola']);
    const db = readDb();

    const totalKamar = db.kamar.length;
    const kamarTerisi = db.kamar.filter((k) => k.status_kamar === 'Terisi').length;
    const kamarKosong = db.kamar.filter((k) => k.status_kamar === 'Kosong').length;

    const tagihanLunas = db.tagihan.filter((t) => t.status_tagihan === 'Lunas').length;
    const tagihanMenunggu = db.tagihan.filter((t) => t.status_tagihan !== 'Lunas');
    const totalTertagihMenunggu = tagihanMenunggu.reduce((acc, t) => acc + t.nominal, 0);

    const pengaturan = db.pengaturan[0] || {
      id_pengaturan: 1,
      batas_hari_menunggak: 7,
      id_pengguna: 1,
      izinkan_pengelola_ubah_tarif: false,
      izinkan_pengelola_tambah_penyewa: true,
      batasi_penghapusan_tagihan: true,
    };

    const pengguna = db.pengguna.map((u) => ({
      id_pengguna: u.id_pengguna,
      username: u.username,
      nama_lengkap: u.nama_lengkap,
      peran: u.peran,
      aktif: u.aktif,
    }));

    return NextResponse.json({
      ringkasan: {
        totalKamar,
        kamarTerisi,
        kamarKosong,
        tagihanLunas,
        tagihanMenungguCount: tagihanMenunggu.length,
        totalTertagihMenunggu,
      },
      tarif: db.tarif,
      pengaturan,
      pengguna,
      backups: listBackups().slice(0, 5),
      lastBackupDate: db.last_backup_date,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    return NextResponse.json({ error: 'Gagal memuat data dashboard.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Pemilik']);
    const body = await req.json();
    const db = readDb();

    if (body.action === 'update_hak_akses') {
      const p = db.pengaturan[0];
      if (p) {
        p.izinkan_pengelola_ubah_tarif = Boolean(body.izinkan_pengelola_ubah_tarif);
        p.izinkan_pengelola_tambah_penyewa = Boolean(body.izinkan_pengelola_tambah_penyewa);
        p.batasi_penghapusan_tagihan = Boolean(body.batasi_penghapusan_tagihan);
        p.id_pengguna = user.id_pengguna;
      }
      writeDb(db);
      return NextResponse.json({ ok: true, pengaturan: db.pengaturan[0] });
    }

    if (body.action === 'update_tarif') {
      const { id_tarif, nominal } = body;
      const t = db.tarif.find((item) => item.id_tarif === Number(id_tarif));
      if (!t) return NextResponse.json({ error: 'Tarif tidak ditemukan.' }, { status: 404 });
      t.nominal = Number(nominal);
      writeDb(db);
      return NextResponse.json({ ok: true, tarif: db.tarif });
    }

    if (body.action === 'update_user_role') {
      const { id_pengguna, peran, aktif } = body;
      const target = db.pengguna.find((u) => u.id_pengguna === Number(id_pengguna));
      if (!target) return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
      if (peran) target.peran = peran;
      if (typeof aktif === 'boolean') target.aktif = aktif;
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'create_user') {
      const { username, nama_lengkap, kataSandi, peran } = body;
      if (!username || !nama_lengkap || !kataSandi || !peran) {
        return NextResponse.json({ error: 'Semua field akun wajib diisi.' }, { status: 400 });
      }
      if (db.pengguna.some((u) => u.username.toLowerCase() === String(username).toLowerCase())) {
        return NextResponse.json({ error: 'Username sudah digunakan.' }, { status: 400 });
      }
      const newUser = {
        id_pengguna: nextId(db.pengguna, 'id_pengguna'),
        username: String(username).trim(),
        nama_lengkap: String(nama_lengkap).trim(),
        kata_sandi_hash: bcrypt.hashSync(String(kataSandi), 10),
        peran,
        aktif: true,
      };
      db.pengguna.push(newUser);
      writeDb(db);
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'backup_now') {
      const filename = createManualBackup();
      return NextResponse.json({ ok: true, filename, backups: listBackups().slice(0, 5) });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Hanya Pemilik yang dapat mengubah pengaturan ini.' }, { status: 403 });
    return NextResponse.json({ error: 'Gagal menyimpan pengaturan.' }, { status: 500 });
  }
}
