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
import { addPeriodToDate, diffDays } from '@/lib/format';
import type {
  Kamar,
  Penyewa,
  PindahKamar,
  Sewa,
  Tagihan,
  Tarif,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireRole(['Pengelola', 'Pemilik']);

    const [sewaList, penyewaList, kamarList, tarifList, pindahList, tagihanList] =
      await Promise.all([
        getCollectionDocs<Sewa>(COLLECTIONS.sewa, 'id_sewa'),
        getCollectionDocs<Penyewa>(COLLECTIONS.penyewa, 'id_penyewa'),
        getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
        getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif'),
        getCollectionDocs<PindahKamar>(COLLECTIONS.pindahKamar, 'id_pindah'),
        getCollectionDocs<Tagihan>(COLLECTIONS.tagihan, 'id_tagihan'),
      ]);

    const penyewaMap = new Map(penyewaList.map((p) => [p.id_penyewa, p]));
    const kamarMap = new Map(kamarList.map((k) => [k.id_kamar, k]));
    const tarifMap = new Map(tarifList.map((t) => [t.id_tarif, t]));

    const sewaLengkap = sewaList.map((s) => {
      const penyewa = penyewaMap.get(s.id_penyewa);
      const kamar = kamarMap.get(s.id_kamar);
      const tarif = tarifMap.get(s.id_tarif);
      const riwayatPindah = pindahList
        .filter((pk) => pk.id_sewa === s.id_sewa)
        .map((pk) => ({
          ...pk,
          no_kamar_asal: kamarMap.get(pk.id_kamar_asal)?.no_kamar || '-',
          no_kamar_tujuan: kamarMap.get(pk.id_kamar_tujuan)?.no_kamar || '-',
        }));
      const tagihanBelumLunas = tagihanList.filter(
        (t) => t.id_sewa === s.id_sewa && t.status_tagihan !== 'Lunas'
      ).length;

      return {
        ...s,
        nama_penyewa: penyewa?.nama || '-',
        no_hp: penyewa?.no_hp || '-',
        no_kamar: kamar?.no_kamar || '-',
        periode: tarif?.periode || 'Bulan',
        nominal_tarif: tarif?.nominal || 0,
        riwayat_pindah: riwayatPindah,
        tagihan_belum_lunas: tagihanBelumLunas,
      };
    });

    return NextResponse.json({
      sewa: sewaLengkap,
      kamarKosong: kamarList.filter((k) => k.status_kamar === 'Kosong'),
      penyewa: penyewaList,
      tarif: tarifList,
    });
  } catch (error) {
    return handleRouteError(error, 'Gagal memuat data penyewaan.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const db = getAdminDb();

    if (body.action === 'catat_sewa') {
      const { id_penyewa, id_kamar, id_tarif, tgl_mulai } = body;
      if (!id_penyewa || !id_kamar || !id_tarif || !tgl_mulai) {
        return NextResponse.json(
          { error: 'Semua data sewa wajib diisi.' },
          { status: 400 }
        );
      }

      const idPenyewaNum = Number(id_penyewa);
      const idKamarNum = Number(id_kamar);
      const idTarifNum = Number(id_tarif);
      const tglMulaiStr = String(tgl_mulai);

      const result = await db.runTransaction(async (tx) => {
        const kamarRef = db.collection(COLLECTIONS.kamar).doc(String(idKamarNum));
        const tarifRef = db.collection(COLLECTIONS.tarif).doc(String(idTarifNum));
        const penyewaRef = db.collection(COLLECTIONS.penyewa).doc(String(idPenyewaNum));

        const [kamarSnap, tarifSnap, penyewaSnap, counters] = await Promise.all([
          tx.get(kamarRef),
          tx.get(tarifRef),
          tx.get(penyewaRef),
          readCountersInTx(tx),
        ]);

        if (!penyewaSnap.exists) {
          throw new ApiError(404, 'Penyewa tidak ditemukan.');
        }

        const kamar = kamarSnap.exists ? (kamarSnap.data() as Kamar) : null;
        if (!kamar || kamar.status_kamar !== 'Kosong') {
          throw new ApiError(
            400,
            'Kamar sudah terisi atau tidak ditemukan. Pilih kamar lain yang kosong.'
          );
        }

        if (!tarifSnap.exists) {
          throw new ApiError(404, 'Tarif tidak ditemukan.');
        }
        const tarif = tarifSnap.data() as Tarif;

        const newSewaId = await computeNextIdInTx(
          tx,
          counters.data,
          'sewa',
          COLLECTIONS.sewa,
          'id_sewa'
        );
        const newTagihanId = await computeNextIdInTx(
          tx,
          counters.data,
          'tagihan',
          COLLECTIONS.tagihan,
          'id_tagihan'
        );

        const tgl_berakhir = addPeriodToDate(tglMulaiStr, tarif.periode);
        const newSewa: Sewa = {
          id_sewa: newSewaId,
          id_penyewa: idPenyewaNum,
          id_kamar: idKamarNum,
          id_tarif: idTarifNum,
          tgl_mulai: tglMulaiStr,
          tgl_berakhir,
          status_sewa: 'Aktif',
          tgl_keluar: null,
          keputusan_sisa_sewa: null,
          catatan_keputusan: null,
        };

        // UC-08: Auto-publish tagihan with status Terbit
        const jatuhTempoDate = new Date(tglMulaiStr + 'T00:00:00');
        jatuhTempoDate.setDate(jatuhTempoDate.getDate() + 7);
        const newTagihan: Tagihan = {
          id_tagihan: newTagihanId,
          no_tagihan: `TGH-${tglMulaiStr.slice(0, 4)}-${String(newTagihanId).padStart(2, '0')}`,
          id_sewa: newSewaId,
          tgl_terbit: tglMulaiStr,
          tgl_jatuh_tempo: jatuhTempoDate.toISOString().slice(0, 10),
          nominal: tarif.nominal,
          status_tagihan: 'Terbit',
          sudah_diingatkan: false,
        };

        tx.update(kamarRef, { status_kamar: 'Terisi' });
        tx.set(db.collection(COLLECTIONS.sewa).doc(String(newSewaId)), newSewa);
        tx.set(
          db.collection(COLLECTIONS.tagihan).doc(String(newTagihanId)),
          newTagihan
        );
        setCounterInTx(tx, counters.ref, {
          sewa: newSewaId,
          tagihan: newTagihanId,
        });

        return { sewa: newSewa, tagihan: newTagihan };
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (body.action === 'pindah_kamar') {
      const idSewaNum = Number(body.id_sewa);
      const idKamarTujuanNum = Number(body.id_kamar_tujuan);
      const tglPindahStr = body.tgl_pindah
        ? String(body.tgl_pindah)
        : new Date().toISOString().slice(0, 10);

      const pindah = await db.runTransaction(async (tx) => {
        const sewaRef = db.collection(COLLECTIONS.sewa).doc(String(idSewaNum));
        const kamarTujuanRef = db
          .collection(COLLECTIONS.kamar)
          .doc(String(idKamarTujuanNum));

        const [sewaSnap, kamarTujuanSnap, counters] = await Promise.all([
          tx.get(sewaRef),
          tx.get(kamarTujuanRef),
          readCountersInTx(tx),
        ]);

        const sewa = sewaSnap.exists ? (sewaSnap.data() as Sewa) : null;
        if (!sewa || sewa.status_sewa !== 'Aktif') {
          throw new ApiError(404, 'Sewa aktif tidak ditemukan.');
        }

        const kamarTujuan = kamarTujuanSnap.exists
          ? (kamarTujuanSnap.data() as Kamar)
          : null;
        if (!kamarTujuan || kamarTujuan.status_kamar !== 'Kosong') {
          throw new ApiError(
            400,
            'Kamar tujuan harus berstatus Kosong (AB-06).'
          );
        }

        const kamarAsalRef = db
          .collection(COLLECTIONS.kamar)
          .doc(String(sewa.id_kamar));
        const kamarAsalSnap = await tx.get(kamarAsalRef);

        const idPindah = await computeNextIdInTx(
          tx,
          counters.data,
          'pindah_kamar',
          COLLECTIONS.pindahKamar,
          'id_pindah'
        );

        const pindahBaru: PindahKamar = {
          id_pindah: idPindah,
          id_sewa: sewa.id_sewa,
          id_kamar_asal: sewa.id_kamar,
          id_kamar_tujuan: kamarTujuan.id_kamar,
          id_pengguna: user.id_pengguna,
          tgl_pindah: tglPindahStr,
        };

        if (kamarAsalSnap.exists) {
          tx.update(kamarAsalRef, { status_kamar: 'Kosong' });
        }
        tx.update(kamarTujuanRef, { status_kamar: 'Terisi' });
        tx.update(sewaRef, { id_kamar: kamarTujuan.id_kamar });
        tx.set(
          db.collection(COLLECTIONS.pindahKamar).doc(String(idPindah)),
          pindahBaru
        );
        setCounterInTx(tx, counters.ref, { pindah_kamar: idPindah });

        return pindahBaru;
      });

      return NextResponse.json({ ok: true, pindah });
    }

    if (body.action === 'akhiri_sewa') {
      const idSewaNum = Number(body.id_sewa);
      const { tgl_keluar, keputusan_sisa_sewa, catatan_keputusan } = body;

      if (!tgl_keluar) {
        return NextResponse.json(
          { error: 'Tanggal keluar wajib diisi.' },
          { status: 400 }
        );
      }

      const result = await db.runTransaction(async (tx) => {
        const sewaRef = db.collection(COLLECTIONS.sewa).doc(String(idSewaNum));
        const sewaSnap = await tx.get(sewaRef);

        const sewa = sewaSnap.exists ? (sewaSnap.data() as Sewa) : null;
        if (!sewa || sewa.status_sewa !== 'Aktif') {
          throw new ApiError(404, 'Sewa aktif tidak ditemukan.');
        }

        const kamarRef = db.collection(COLLECTIONS.kamar).doc(String(sewa.id_kamar));
        const kamarSnap = await tx.get(kamarRef);

        const tglKeluarStr = String(tgl_keluar);
        const sisaHari = Math.max(0, diffDays(tglKeluarStr, sewa.tgl_berakhir));
        const updates: Partial<Sewa> = {
          tgl_keluar: tglKeluarStr,
          status_sewa: 'BerakhirLebihAwal',
          keputusan_sisa_sewa:
            keputusan_sisa_sewa || 'Tidak Ada Pengembalian (AB-07)',
          catatan_keputusan: catatan_keputusan || '',
        };

        tx.update(sewaRef, updates);
        if (kamarSnap.exists) {
          tx.update(kamarRef, { status_kamar: 'Kosong' });
        }

        return { sisaHari, sewa: { ...sewa, ...updates } };
      });

      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });
  } catch (error) {
    return handleRouteError(error, 'Gagal memproses data sewa.');
  }
}
