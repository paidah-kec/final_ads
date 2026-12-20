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
  MetodeBayar,
  Pembayaran,
  Penyewa,
  Sewa,
  StatusTagihan,
  Tagihan,
  Tarif,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireRole(['Pengelola', 'Pemilik', 'Penyewa']);

    const [sewaList, tagihanList, pembayaranList, kamarList, penyewaList, tarifList] =
      await Promise.all([
        getCollectionDocs<Sewa>(COLLECTIONS.sewa, 'id_sewa'),
        getCollectionDocs<Tagihan>(COLLECTIONS.tagihan, 'id_tagihan'),
        getCollectionDocs<Pembayaran>(COLLECTIONS.pembayaran, 'id_pembayaran'),
        getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
        getCollectionDocs<Penyewa>(COLLECTIONS.penyewa, 'id_penyewa'),
        getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif'),
      ]);

    const sewaMap = new Map(sewaList.map((s) => [s.id_sewa, s]));
    const kamarMap = new Map(kamarList.map((k) => [k.id_kamar, k]));
    const penyewaMap = new Map(penyewaList.map((p) => [p.id_penyewa, p]));
    const tarifMap = new Map(tarifList.map((tr) => [tr.id_tarif, tr]));

    if (user.peran === 'Penyewa') {
      // KNF-02 & KF-11: Penyewa hanya dapat melihat tagihan dan riwayat miliknya sendiri
      const mySewaIds = new Set(
        sewaList
          .filter((s) => s.id_penyewa === user.id_penyewa)
          .map((s) => s.id_sewa)
      );

      const myTagihan = tagihanList
        .filter((t) => mySewaIds.has(t.id_sewa))
        .map((t) => {
          const sewa = sewaMap.get(t.id_sewa);
          const kamar = sewa ? kamarMap.get(sewa.id_kamar) : undefined;
          const tarif = sewa ? tarifMap.get(sewa.id_tarif) : undefined;
          return {
            ...t,
            no_kamar: kamar?.no_kamar || '-',
            periode: tarif?.periode || 'Bulan',
          };
        });

      const myTagihanMap = new Map(myTagihan.map((t) => [t.id_tagihan, t]));
      const myPembayaran = pembayaranList
        .filter((p) => myTagihanMap.has(p.id_tagihan))
        .map((p) => ({
          ...p,
          no_tagihan: myTagihanMap.get(p.id_tagihan)?.no_tagihan || '-',
        }));

      return NextResponse.json({
        tagihan: myTagihan,
        pembayaran: myPembayaran,
      });
    }

    // Pengelola & Pemilik
    const tagihan = tagihanList.map((t) => {
      const sewa = sewaMap.get(t.id_sewa);
      const penyewa = sewa ? penyewaMap.get(sewa.id_penyewa) : undefined;
      const kamar = sewa ? kamarMap.get(sewa.id_kamar) : undefined;
      return {
        ...t,
        nama_penyewa: penyewa?.nama || '-',
        no_kamar: kamar?.no_kamar || '-',
      };
    });

    const tagihanMap = new Map(tagihan.map((t) => [t.id_tagihan, t]));
    const pembayaran = pembayaranList.map((p) => {
      const t = tagihanMap.get(p.id_tagihan);
      return {
        ...p,
        no_tagihan: t?.no_tagihan || '-',
        nama_penyewa: t?.nama_penyewa || '-',
        no_kamar: t?.no_kamar || '-',
      };
    });

    return NextResponse.json({ tagihan, pembayaran });
  } catch (error) {
    return handleRouteError(error, 'Gagal memuat data pembayaran.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { id_tagihan, tgl_bayar, jumlah_bayar, metode, bukti_bayar } = body;

    if (!id_tagihan || !tgl_bayar || !jumlah_bayar || !metode) {
      return NextResponse.json(
        { error: 'Tagihan, tanggal bayar, jumlah, dan metode wajib diisi.' },
        { status: 400 }
      );
    }

    const idTagihanNum = Number(id_tagihan);
    const jumlah = Number(jumlah_bayar);
    if (!Number.isFinite(idTagihanNum) || idTagihanNum <= 0) {
      return NextResponse.json({ error: 'ID tagihan tidak valid.' }, { status: 400 });
    }
    if (!Number.isFinite(jumlah) || jumlah <= 0) {
      return NextResponse.json({ error: 'Jumlah pembayaran harus lebih dari 0.' }, { status: 400 });
    }

    const metodeValid: MetodeBayar = metode === 'Transfer' ? 'Transfer' : 'Tunai';
    if (metodeValid === 'Transfer' && (!bukti_bayar || String(bukti_bayar).trim() === '')) {
      return NextResponse.json(
        { error: 'Bukti pembayaran wajib dilampirkan untuk metode Transfer.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const result = await db.runTransaction(async (tx) => {
      const tagihanRef = db.collection(COLLECTIONS.tagihan).doc(String(idTagihanNum));
      const [tagihanSnap, counters] = await Promise.all([
        tx.get(tagihanRef),
        readCountersInTx(tx),
      ]);

      if (!tagihanSnap.exists) {
        throw new ApiError(404, 'Tagihan tidak ditemukan.');
      }

      const tagihan = tagihanSnap.data() as Tagihan;

      // UC-11 3a: Cegah pembayaran ganda pada tagihan yang sudah Lunas
      if (tagihan.status_tagihan === 'Lunas') {
        throw new ApiError(
          400,
          'Tagihan ini sudah berstatus Lunas dan tidak dapat dicatat ulang.'
        );
      }

      const idPembayaran = await computeNextIdInTx(
        tx,
        counters.data,
        'pembayaran',
        COLLECTIONS.pembayaran,
        'id_pembayaran'
      );

      const newPembayaran: Pembayaran = {
        id_pembayaran: idPembayaran,
        id_tagihan: tagihan.id_tagihan,
        id_pengguna: user.id_pengguna,
        tgl_bayar: String(tgl_bayar),
        jumlah_bayar: jumlah,
        metode: metodeValid,
        bukti_bayar: bukti_bayar ? String(bukti_bayar).trim() : null,
      };

      // UC-11 6a: Jika jumlah kurang dari nominal, status tidak berubah menjadi Lunas
      let isLunas = false;
      let statusTagihan: StatusTagihan = tagihan.status_tagihan;
      if (jumlah >= tagihan.nominal) {
        statusTagihan = 'Lunas';
        isLunas = true;
        tx.update(tagihanRef, { status_tagihan: 'Lunas' });
      }

      tx.set(
        db.collection(COLLECTIONS.pembayaran).doc(String(idPembayaran)),
        newPembayaran
      );
      setCounterInTx(tx, counters.ref, { pembayaran: idPembayaran });

      return {
        isLunas,
        pembayaran: newPembayaran,
        status_tagihan: statusTagihan,
      };
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Gagal mencatat pembayaran.');
  }
}
