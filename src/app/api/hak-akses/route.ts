import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getAdminDb } from '@/lib/firebaseAdmin';
import {
  COLLECTIONS,
  computeNextIdInTx,
  createFirestoreBackup,
  getCollectionDocs,
  getPengaturan,
  listFirestoreBackups,
  readCountersInTx,
  setCounterInTx,
} from '@/lib/db';
import { ApiError, handleRouteError, requireRole } from '@/lib/auth';
import type { Kamar, Pengaturan, Pengguna, Peran, Tagihan, Tarif } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_ROLES: Peran[] = ['Pemilik', 'Pengelola', 'Penyewa'];

export async function GET() {
  try {
    await requireRole(['Pemilik', 'Pengelola']);

    const [kamarList, tagihanList, tarifList, pengaturan, penggunaList, backupInfo] =
      await Promise.all([
        getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
        getCollectionDocs<Tagihan>(COLLECTIONS.tagihan, 'id_tagihan'),
        getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif'),
        getPengaturan(),
        getCollectionDocs<Pengguna>(COLLECTIONS.users, 'id_pengguna'),
        listFirestoreBackups(5),
      ]);

    const totalKamar = kamarList.length;
    const kamarTerisi = kamarList.filter((k) => k.status_kamar === 'Terisi').length;
    const kamarKosong = kamarList.filter((k) => k.status_kamar === 'Kosong').length;

    const tagihanLunas = tagihanList.filter((t) => t.status_tagihan === 'Lunas').length;
    const tagihanMenunggu = tagihanList.filter((t) => t.status_tagihan !== 'Lunas');
    const totalTertagihMenunggu = tagihanMenunggu.reduce((acc, t) => acc + t.nominal, 0);

    const pengguna = penggunaList.map((u) => ({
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
      tarif: tarifList,
      pengaturan,
      pengguna,
      backups: backupInfo.backups,
      lastBackupDate: backupInfo.lastBackupDate,
    });
  } catch (error) {
    return handleRouteError(error, 'Gagal memuat data dashboard.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Pemilik']);
    const body = await req.json();
    const db = getAdminDb();

    if (body.action === 'update_hak_akses') {
      const updates: Partial<Pengaturan> = {
        id_pengaturan: 1,
        izinkan_pengelola_ubah_tarif: Boolean(body.izinkan_pengelola_ubah_tarif),
        izinkan_pengelola_tambah_penyewa: Boolean(body.izinkan_pengelola_tambah_penyewa),
        batasi_penghapusan_tagihan: Boolean(body.batasi_penghapusan_tagihan),
        id_pengguna: user.id_pengguna,
      };

      await db.collection(COLLECTIONS.pengaturan).doc('1').set(updates, { merge: true });
      const pengaturan = await getPengaturan();
      return NextResponse.json({ ok: true, pengaturan });
    }

    if (body.action === 'update_tarif') {
      const idTarif = Number(body.id_tarif);
      const nominal = Number(body.nominal);
      if (!Number.isFinite(idTarif) || idTarif <= 0 || !Number.isFinite(nominal) || nominal <= 0) {
        return NextResponse.json(
          { error: 'ID tarif dan nominal harus valid dan lebih dari 0.' },
          { status: 400 }
        );
      }

      const ref = db.collection(COLLECTIONS.tarif).doc(String(idTarif));
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) {
          throw new ApiError(404, 'Tarif tidak ditemukan.');
        }
        tx.update(ref, { nominal });
      });

      const tarif = await getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif');
      return NextResponse.json({ ok: true, tarif });
    }

    if (body.action === 'update_user_role') {
      const idPengguna = Number(body.id_pengguna);
      const { peran, aktif } = body;

      if (!Number.isFinite(idPengguna) || idPengguna <= 0) {
        return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 });
      }
      if (peran !== undefined && !VALID_ROLES.includes(peran as Peran)) {
        return NextResponse.json({ error: 'Peran pengguna tidak valid.' }, { status: 400 });
      }

      const ref = db.collection(COLLECTIONS.users).doc(String(idPengguna));
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) {
          throw new ApiError(404, 'Pengguna tidak ditemukan.');
        }
        const updates: Partial<Pengguna> = {};
        if (peran !== undefined) updates.peran = peran as Peran;
        if (typeof aktif === 'boolean') updates.aktif = aktif;
        if (Object.keys(updates).length > 0) {
          tx.update(ref, updates);
        }
      });

      return NextResponse.json({ ok: true });
    }

    if (body.action === 'create_user') {
      const { username, nama_lengkap, kataSandi, peran } = body;
      if (!username || !nama_lengkap || !kataSandi || !peran) {
        return NextResponse.json(
          { error: 'Semua field akun wajib diisi.' },
          { status: 400 }
        );
      }
      if (!VALID_ROLES.includes(peran as Peran)) {
        return NextResponse.json({ error: 'Peran pengguna tidak valid.' }, { status: 400 });
      }

      const normalizedUsername = String(username).trim().toLowerCase();
      const kataSandiHash = bcrypt.hashSync(String(kataSandi), 10);

      await db.runTransaction(async (tx) => {
        const [usersSnap, counters] = await Promise.all([
          tx.get(db.collection(COLLECTIONS.users)),
          readCountersInTx(tx),
        ]);

        const exists = usersSnap.docs.some((doc) => {
          const data = doc.data() as Pengguna;
          return data.username?.toLowerCase() === normalizedUsername;
        });
        if (exists) {
          throw new ApiError(400, 'Username sudah digunakan.');
        }

        const id = await computeNextIdInTx(
          tx,
          counters.data,
          'users',
          COLLECTIONS.users,
          'id_pengguna'
        );

        const newUser: Pengguna = {
          id_pengguna: id,
          username: String(username).trim(),
          nama_lengkap: String(nama_lengkap).trim(),
          kata_sandi_hash: kataSandiHash,
          peran: peran as Peran,
          aktif: true,
        };

        tx.set(db.collection(COLLECTIONS.users).doc(String(id)), newUser);
        setCounterInTx(tx, counters.ref, { users: id });
      });

      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (body.action === 'backup_now') {
      const { filename } = await createFirestoreBackup(user.id_pengguna);
      const { backups } = await listFirestoreBackups(5);
      return NextResponse.json({ ok: true, filename, backups });
    }

    return NextResponse.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });
  } catch (error) {
    return handleRouteError(
      error,
      'Gagal menyimpan pengaturan.',
      'Hanya Pemilik yang dapat mengubah pengaturan ini.'
    );
  }
}
