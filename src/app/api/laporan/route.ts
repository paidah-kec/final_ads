import { NextRequest, NextResponse } from 'next/server';
import { COLLECTIONS, getCollectionDocs } from '@/lib/db';
import { handleRouteError, requireRole } from '@/lib/auth';
import type { Kamar, Pembayaran, Penyewa, Sewa, Tagihan, Tarif } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await requireRole(['Pemilik']);
    const { searchParams } = new URL(req.url);
    const bulan =
      searchParams.get('bulan') || String(new Date().getMonth() + 1).padStart(2, '0');
    const tahun = searchParams.get('tahun') || String(new Date().getFullYear());
    const prefix = `${tahun}-${bulan.padStart(2, '0')}`;

    const [pembayaranList, tagihanList, sewaList, penyewaList, kamarList, tarifList] =
      await Promise.all([
        getCollectionDocs<Pembayaran>(COLLECTIONS.pembayaran, 'id_pembayaran'),
        getCollectionDocs<Tagihan>(COLLECTIONS.tagihan, 'id_tagihan'),
        getCollectionDocs<Sewa>(COLLECTIONS.sewa, 'id_sewa'),
        getCollectionDocs<Penyewa>(COLLECTIONS.penyewa, 'id_penyewa'),
        getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
        getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif'),
      ]);

    const tagihanMap = new Map(tagihanList.map((t) => [t.id_tagihan, t]));
    const sewaMap = new Map(sewaList.map((s) => [s.id_sewa, s]));
    const penyewaMap = new Map(penyewaList.map((p) => [p.id_penyewa, p]));
    const kamarMap = new Map(kamarList.map((k) => [k.id_kamar, k]));
    const tarifMap = new Map(tarifList.map((tr) => [tr.id_tarif, tr]));

    const pendapatanList = pembayaranList
      .filter((p) => p.tgl_bayar.startsWith(prefix))
      .map((p) => {
        const tagihan = tagihanMap.get(p.id_tagihan);
        const sewa = tagihan ? sewaMap.get(tagihan.id_sewa) : undefined;
        const penyewa = sewa ? penyewaMap.get(sewa.id_penyewa) : undefined;
        const kamar = sewa ? kamarMap.get(sewa.id_kamar) : undefined;
        const tarif = sewa ? tarifMap.get(sewa.id_tarif) : undefined;

        return {
          ...p,
          nama_penyewa: penyewa?.nama || '-',
          no_kamar: kamar?.no_kamar || '-',
          periode: tarif?.periode || 'Bulan',
        };
      });

    const totalPendapatan = pendapatanList.reduce(
      (acc, p) => acc + p.jumlah_bayar,
      0
    );

    const daftarTunggakan = tagihanList
      .filter((t) => t.status_tagihan !== 'Lunas')
      .map((t) => {
        const sewa = sewaMap.get(t.id_sewa);
        const penyewa = sewa ? penyewaMap.get(sewa.id_penyewa) : undefined;
        const kamar = sewa ? kamarMap.get(sewa.id_kamar) : undefined;
        return {
          ...t,
          nama_penyewa: penyewa?.nama || '-',
          no_kamar: kamar?.no_kamar || '-',
        };
      });

    const totalTunggakan = daftarTunggakan.reduce(
      (acc, t) => acc + t.nominal,
      0
    );

    return NextResponse.json({
      bulan,
      tahun,
      totalPendapatan,
      jumlahTransaksi: pendapatanList.length,
      pendapatanList,
      totalTunggakan,
      jumlahTunggakan: daftarTunggakan.length,
      daftarTunggakan,
    });
  } catch (error) {
    return handleRouteError(
      error,
      'Gagal memuat laporan.',
      'Halaman laporan hanya dapat diakses oleh Pemilik.'
    );
  }
}
