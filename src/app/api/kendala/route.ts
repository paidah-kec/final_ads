import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import {
  COLLECTIONS,
  computeNextIdInTx,
  getCollectionDocs,
  readCountersInTx,
  setCounterInTx,
} from '@/lib/db';
import { ApiError, handleRouteError, requireRole } from '@/lib/auth';
import type {
  Kamar,
  KendalaFasilitas,
  Penyewa,
  Sewa,
  StatusKendala,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_STATUS: StatusKendala[] = ['Baru', 'Diproses', 'Selesai'];

export async function GET() {
  try {
    const user = await requireRole(['Penyewa', 'Pengelola', 'Pemilik']);

    const [kendalaList, penyewaList, sewaList, kamarList] = await Promise.all([
      getCollectionDocs<KendalaFasilitas>(COLLECTIONS.kendala, 'id_kendala'),
      getCollectionDocs<Penyewa>(COLLECTIONS.penyewa, 'id_penyewa'),
      getCollectionDocs<Sewa>(COLLECTIONS.sewa, 'id_sewa'),
      getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
    ]);

    const filtered =
      user.peran === 'Penyewa'
        ? kendalaList.filter((k) => k.id_penyewa === user.id_penyewa)
        : kendalaList;

    const penyewaMap = new Map(penyewaList.map((p) => [p.id_penyewa, p]));
    const kamarMap = new Map(kamarList.map((km) => [km.id_kamar, km]));

    const enriched = filtered.map((k) => {
      const penyewa = penyewaMap.get(k.id_penyewa);
      const sewaAktif = sewaList.find(
        (s) => s.id_penyewa === k.id_penyewa && s.status_sewa === 'Aktif'
      );
      const kamar = sewaAktif ? kamarMap.get(sewaAktif.id_kamar) : undefined;
      return {
        ...k,
        nama_penyewa: penyewa?.nama || '-',
        no_kamar: kamar?.no_kamar || '-',
      };
    });

    return NextResponse.json({ kendala: enriched });
  } catch (error) {
    return handleRouteError(error, 'Gagal memuat laporan kendala.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Penyewa']);
    const body = await req.json();
    const { judul, kategori_fasilitas, deskripsi } = body;

    if (!judul || !deskripsi) {
      return NextResponse.json(
        { error: 'Judul dan deskripsi kendala wajib diisi.' },
        { status: 400 }
      );
    }
    if (!user.id_penyewa) {
      return NextResponse.json(
        { error: 'Akun penyewa tidak terhubung dengan data penyewa.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const newKendala = await db.runTransaction(async (tx) => {
      const counters = await readCountersInTx(tx);
      const id = await computeNextIdInTx(
        tx,
        counters.data,
        'kendala',
        COLLECTIONS.kendala,
        'id_kendala'
      );

      const kendalaBaru: KendalaFasilitas = {
        id_kendala: id,
        id_penyewa: user.id_penyewa as number,
        judul: String(judul).trim(),
        kategori_fasilitas: kategori_fasilitas
          ? String(kategori_fasilitas)
          : 'WC umum',
        deskripsi: String(deskripsi).trim(),
        tgl_lapor: new Date().toISOString().slice(0, 10),
        status_penanganan: 'Baru',
      };

      tx.set(db.collection(COLLECTIONS.kendala).doc(String(id)), kendalaBaru);
      setCounterInTx(tx, counters.ref, { kendala: id });

      return kendalaBaru;
    });

    return NextResponse.json({ kendala: newKendala }, { status: 201 });
  } catch (error) {
    return handleRouteError(
      error,
      'Gagal mengirim laporan kendala.',
      'Hanya Penyewa yang dapat mengirim laporan kendala.'
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const idKendalaNum = Number(body.id_kendala);
    const { status_penanganan } = body;

    if (!Number.isFinite(idKendalaNum) || idKendalaNum <= 0) {
      return NextResponse.json(
        { error: 'ID laporan kendala tidak valid.' },
        { status: 400 }
      );
    }

    if (!VALID_STATUS.includes(status_penanganan as StatusKendala)) {
      return NextResponse.json(
        { error: 'Status penanganan tidak valid.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const updatedKendala = await db.runTransaction(async (tx) => {
      const ref = db.collection(COLLECTIONS.kendala).doc(String(idKendalaNum));
      const snap = await tx.get(ref);

      if (!snap.exists) {
        throw new ApiError(404, 'Laporan kendala tidak ditemukan.');
      }

      const current = snap.data() as KendalaFasilitas;
      const statusValid = status_penanganan as StatusKendala;
      tx.update(ref, { status_penanganan: statusValid });

      return { ...current, status_penanganan: statusValid };
    });

    return NextResponse.json({ ok: true, kendala: updatedKendala });
  } catch (error) {
    return handleRouteError(error, 'Gagal memperbarui status kendala.');
  }
}
