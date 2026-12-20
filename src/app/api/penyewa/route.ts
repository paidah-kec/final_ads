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
import type { Penyewa } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const penyewa = await getCollectionDocs<Penyewa>(
      COLLECTIONS.penyewa,
      'id_penyewa'
    );
    return NextResponse.json({ penyewa });
  } catch (error) {
    return handleRouteError(error, 'Gagal memuat data penyewa.');
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { nama, no_hp, identitas, alamat_asal, kontak_darurat } = body;

    if (!nama || !no_hp || !identitas) {
      return NextResponse.json(
        { error: 'Nama, nomor HP, dan nomor identitas (NIK/SIM) wajib diisi.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const newPenyewa = await db.runTransaction(async (tx) => {
      const counters = await readCountersInTx(tx);
      const id = await computeNextIdInTx(
        tx,
        counters.data,
        'penyewa',
        COLLECTIONS.penyewa,
        'id_penyewa'
      );

      const penyewaBaru: Penyewa = {
        id_penyewa: id,
        id_pengguna: null,
        nama: String(nama).trim(),
        no_hp: String(no_hp).trim(),
        identitas: String(identitas).trim(),
        alamat_asal: alamat_asal ? String(alamat_asal).trim() : '',
        kontak_darurat: kontak_darurat ? String(kontak_darurat).trim() : '',
      };

      tx.set(db.collection(COLLECTIONS.penyewa).doc(String(id)), penyewaBaru);
      setCounterInTx(tx, counters.ref, { penyewa: id });

      return penyewaBaru;
    });

    return NextResponse.json({ penyewa: newPenyewa }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Gagal menambah penyewa.');
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { id_penyewa, nama, no_hp, identitas, alamat_asal, kontak_darurat } =
      body;

    const idNum = Number(id_penyewa);
    if (!Number.isFinite(idNum) || idNum <= 0) {
      return NextResponse.json(
        { error: 'ID penyewa tidak valid.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const updatedPenyewa = await db.runTransaction(async (tx) => {
      const penyewaRef = db.collection(COLLECTIONS.penyewa).doc(String(idNum));
      const snap = await tx.get(penyewaRef);

      if (!snap.exists) {
        throw new ApiError(404, 'Penyewa tidak ditemukan.');
      }

      const current = snap.data() as Penyewa;
      const updates: Partial<Penyewa> = {};

      if (nama) updates.nama = String(nama).trim();
      if (no_hp) updates.no_hp = String(no_hp).trim();
      if (identitas) updates.identitas = String(identitas).trim();
      if (alamat_asal !== undefined) updates.alamat_asal = String(alamat_asal).trim();
      if (kontak_darurat !== undefined) {
        updates.kontak_darurat = String(kontak_darurat).trim();
      }

      if (Object.keys(updates).length > 0) {
        tx.update(penyewaRef, updates);
      }

      return { ...current, ...updates };
    });

    return NextResponse.json({ penyewa: updatedPenyewa });
  } catch (error) {
    return handleRouteError(error, 'Gagal memperbarui penyewa.');
  }
}
