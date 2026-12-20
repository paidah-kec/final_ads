import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import {
  COLLECTIONS,
  computeNextIdInTx,
  getCollectionDocs,
  getPengaturan,
  readCountersInTx,
  setCounterInTx,
} from '@/lib/db';
import { ApiError, handleRouteError, requireRole } from '@/lib/auth';
import { formatDateId, formatRupiah } from '@/lib/format';
import type {
  Kamar,
  Penyewa,
  Sewa,
  StatusTagihan,
  Tagihan,
  Tarif,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_STATUS: StatusTagihan[] = ['Terbit', 'JatuhTempo', 'Lunas', 'Menunggak'];

export async function GET() {
  try {
    await requireRole(['Pengelola', 'Pemilik']);

    const [tagihanList, sewaList, penyewaList, kamarList, tarifList, pengaturan] =
      await Promise.all([
        getCollectionDocs<Tagihan>(COLLECTIONS.tagihan, 'id_tagihan'),
        getCollectionDocs<Sewa>(COLLECTIONS.sewa, 'id_sewa'),
        getCollectionDocs<Penyewa>(COLLECTIONS.penyewa, 'id_penyewa'),
        getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
        getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif'),
        getPengaturan(),
      ]);

    const sewaMap = new Map(sewaList.map((s) => [s.id_sewa, s]));
    const penyewaMap = new Map(penyewaList.map((p) => [p.id_penyewa, p]));
    const kamarMap = new Map(kamarList.map((k) => [k.id_kamar, k]));
    const tarifMap = new Map(tarifList.map((tr) => [tr.id_tarif, tr]));

    const tagihanLengkap = tagihanList.map((t) => {
      const sewa = sewaMap.get(t.id_sewa);
      const penyewa = sewa ? penyewaMap.get(sewa.id_penyewa) : undefined;
      const kamar = sewa ? kamarMap.get(sewa.id_kamar) : undefined;
      const tarif = sewa ? tarifMap.get(sewa.id_tarif) : undefined;

      const teksPengingat = `Halo Sdr/i ${penyewa?.nama || 'Penyewa'} (Kamar ${kamar?.no_kamar || '-'}), tagihan ${t.no_tagihan} sebesar ${formatRupiah(t.nominal)} jatuh tempo pada ${formatDateId(t.tgl_jatuh_tempo)}. Mohon konfirmasi ke Pengelola setelah melakukan pembayaran. Terima kasih.`;

      return {
        ...t,
        nama_penyewa: penyewa?.nama || '-',
        no_hp: penyewa?.no_hp || '-',
        no_kamar: kamar?.no_kamar || '-',
        periode: tarif?.periode || 'Bulan',
        teks_pengingat: teksPengingat,
      };
    });

    const sewaAktif = sewaList
      .filter((s) => s.status_sewa === 'Aktif')
      .map((s) => ({
        id_sewa: s.id_sewa,
        nama_penyewa: penyewaMap.get(s.id_penyewa)?.nama || '-',
        no_kamar: kamarMap.get(s.id_kamar)?.no_kamar || '-',
        nominal: tarifMap.get(s.id_tarif)?.nominal || 500000,
      }));

    return NextResponse.json({
      tagihan: tagihanLengkap,
      batas_hari_menunggak: pengaturan.batas_hari_menunggak,
      sewaAktif,
    });
  } catch (error) {
    return handleRouteError(error, 'Gagal memuat data tagihan.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const db = getAdminDb();

    if (body.action === 'terbitkan') {
      const idSewa = Number(body.id_sewa);
      const tglJatuhTempo = body.tgl_jatuh_tempo ? String(body.tgl_jatuh_tempo) : '';

      if (!Number.isFinite(idSewa) || idSewa <= 0) {
        return NextResponse.json(
          { error: 'Pilih sewa aktif yang valid terlebih dahulu.' },
          { status: 400 }
        );
      }

      const newTagihan = await db.runTransaction(async (tx) => {
        const sewaRef = db.collection(COLLECTIONS.sewa).doc(String(idSewa));
        const [sewaSnap, counters] = await Promise.all([
          tx.get(sewaRef),
          readCountersInTx(tx),
        ]);

        if (!sewaSnap.exists) {
          throw new ApiError(404, 'Sewa tidak ditemukan.');
        }

        const sewa = sewaSnap.data() as Sewa;
        const tarifSnap = await tx.get(
          db.collection(COLLECTIONS.tarif).doc(String(sewa.id_tarif))
        );
        const tarif = tarifSnap.exists ? (tarifSnap.data() as Tarif) : undefined;

        const id = await computeNextIdInTx(
          tx,
          counters.data,
          'tagihan',
          COLLECTIONS.tagihan,
          'id_tagihan'
        );

        const today = new Date().toISOString().slice(0, 10);
        const tagihanBaru: Tagihan = {
          id_tagihan: id,
          no_tagihan: `TGH-${today.slice(0, 4)}-${String(id).padStart(2, '0')}`,
          id_sewa: sewa.id_sewa,
          tgl_terbit: today,
          tgl_jatuh_tempo: tglJatuhTempo || today,
          nominal: tarif?.nominal || 500000,
          status_tagihan: 'Terbit',
          sudah_diingatkan: false,
        };

        tx.set(db.collection(COLLECTIONS.tagihan).doc(String(id)), tagihanBaru);
        setCounterInTx(tx, counters.ref, { tagihan: id });

        return tagihanBaru;
      });

      return NextResponse.json({ tagihan: newTagihan }, { status: 201 });
    }

    if (body.action === 'ubah_status') {
      const idTagihan = Number(body.id_tagihan);
      const { status_tagihan, sudah_diingatkan } = body;

      if (!Number.isFinite(idTagihan) || idTagihan <= 0) {
        return NextResponse.json(
          { error: 'ID tagihan tidak valid.' },
          { status: 400 }
        );
      }

      if (
        status_tagihan !== undefined &&
        !VALID_STATUS.includes(status_tagihan as StatusTagihan)
      ) {
        return NextResponse.json(
          { error: 'Status tagihan tidak valid.' },
          { status: 400 }
        );
      }

      const updatedTagihan = await db.runTransaction(async (tx) => {
        const tagihanRef = db.collection(COLLECTIONS.tagihan).doc(String(idTagihan));
        const tagihanSnap = await tx.get(tagihanRef);

        if (!tagihanSnap.exists) {
          throw new ApiError(404, 'Tagihan tidak ditemukan.');
        }

        const current = tagihanSnap.data() as Tagihan;
        const updates: Partial<Tagihan> = {};

        if (status_tagihan !== undefined) {
          updates.status_tagihan = status_tagihan as StatusTagihan;
        }
        if (typeof sudah_diingatkan === 'boolean') {
          updates.sudah_diingatkan = sudah_diingatkan;
        }

        if (Object.keys(updates).length > 0) {
          tx.update(tagihanRef, updates);
        }

        return { ...current, ...updates };
      });

      return NextResponse.json({ ok: true, tagihan: updatedTagihan });
    }

    if (body.action === 'ubah_batas') {
      if (user.peran !== 'Pemilik') {
        return NextResponse.json(
          { error: 'Hanya Pemilik yang dapat mengubah batas hari menunggak.' },
          { status: 403 }
        );
      }

      const batas = Number(body.batas_hari_menunggak);
      if (!Number.isFinite(batas) || batas < 1) {
        return NextResponse.json(
          { error: 'Batas hari menunggak minimal 1 hari.' },
          { status: 400 }
        );
      }

      await db
        .collection(COLLECTIONS.pengaturan)
        .doc('1')
        .set(
          {
            id_pengaturan: 1,
            batas_hari_menunggak: Math.floor(batas),
            id_pengguna: user.id_pengguna,
          },
          { merge: true }
        );

      return NextResponse.json({ ok: true, batas_hari_menunggak: Math.floor(batas) });
    }

    return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });
  } catch (error) {
    return handleRouteError(error, 'Gagal memproses tagihan.');
  }
}
