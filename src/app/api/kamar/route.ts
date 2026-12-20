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
import type { Kamar, Tarif } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireRole(['Pemilik', 'Pengelola']);
    const [kamar, tarif] = await Promise.all([
      getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
      getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif'),
    ]);
    return NextResponse.json({ kamar, tarif });
  } catch (error) {
    return handleRouteError(error, 'Gagal memuat data kamar.');
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { no_kamar, ukuran, fasilitas, status_kamar } = body;

    if (!no_kamar || !ukuran || !fasilitas) {
      return NextResponse.json(
        { error: 'Nomor kamar, ukuran, dan fasilitas wajib diisi.' },
        { status: 400 }
      );
    }

    const noKamarTrimmed = String(no_kamar).trim();
    const db = getAdminDb();

    const newKamar = await db.runTransaction(async (tx) => {
      const [allKamarSnap, counters] = await Promise.all([
        tx.get(db.collection(COLLECTIONS.kamar)),
        readCountersInTx(tx),
      ]);

      const duplicate = allKamarSnap.docs.some((doc) => {
        const data = doc.data() as Kamar;
        return data.no_kamar?.toLowerCase() === noKamarTrimmed.toLowerCase();
      });

      if (duplicate) {
        throw new ApiError(400, 'Nomor kamar sudah terdaftar.');
      }

      const id = await computeNextIdInTx(
        tx,
        counters.data,
        'kamar',
        COLLECTIONS.kamar,
        'id_kamar'
      );

      const kamarBaru: Kamar = {
        id_kamar: id,
        no_kamar: noKamarTrimmed,
        ukuran: String(ukuran).trim(),
        fasilitas: String(fasilitas).trim(),
        status_kamar: status_kamar === 'Terisi' ? 'Terisi' : 'Kosong',
      };

      tx.set(db.collection(COLLECTIONS.kamar).doc(String(id)), kamarBaru);
      setCounterInTx(tx, counters.ref, { kamar: id });

      return kamarBaru;
    });

    return NextResponse.json({ kamar: newKamar }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Gagal menambah kamar.');
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { id_kamar, no_kamar, ukuran, fasilitas, status_kamar } = body;

    const idNum = Number(id_kamar);
    if (!Number.isFinite(idNum) || idNum <= 0) {
      return NextResponse.json({ error: 'ID kamar tidak valid.' }, { status: 400 });
    }

    const db = getAdminDb();
    const updatedKamar = await db.runTransaction(async (tx) => {
      const kamarRef = db.collection(COLLECTIONS.kamar).doc(String(idNum));
      const snap = await tx.get(kamarRef);

      if (!snap.exists) {
        throw new ApiError(404, 'Kamar tidak ditemukan.');
      }

      const current = snap.data() as Kamar;
      const updates: Partial<Kamar> = {};

      if (no_kamar) updates.no_kamar = String(no_kamar).trim();
      if (ukuran) updates.ukuran = String(ukuran).trim();
      if (fasilitas) updates.fasilitas = String(fasilitas).trim();
      if (status_kamar === 'Kosong' || status_kamar === 'Terisi') {
        updates.status_kamar = status_kamar;
      }

      if (Object.keys(updates).length > 0) {
        tx.update(kamarRef, updates);
      }

      return { ...current, ...updates };
    });

    return NextResponse.json({ kamar: updatedKamar });
  } catch (error) {
    return handleRouteError(error, 'Gagal memperbarui kamar.');
  }
}
