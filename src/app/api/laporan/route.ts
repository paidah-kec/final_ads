import { NextRequest, NextResponse } from 'next/server';
import { readDb } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    await requireRole(['Pemilik']);
    const { searchParams } = new URL(req.url);
    const bulan = searchParams.get('bulan') || String(new Date().getMonth() + 1).padStart(2, '0');
    const tahun = searchParams.get('tahun') || String(new Date().getFullYear());
    const prefix = `${tahun}-${bulan.padStart(2, '0')}`;

    const db = readDb();

    const pendapatanList = db.pembayaran
      .filter((p) => p.tgl_bayar.startsWith(prefix))
      .map((p) => {
        const tagihan = db.tagihan.find((t) => t.id_tagihan === p.id_tagihan);
        const sewa = tagihan ? db.sewa.find((s) => s.id_sewa === tagihan.id_sewa) : undefined;
        const penyewa = sewa ? db.penyewa.find((py) => py.id_penyewa === sewa.id_penyewa) : undefined;
        const kamar = sewa ? db.kamar.find((k) => k.id_kamar === sewa.id_kamar) : undefined;
        const tarif = sewa ? db.tarif.find((tr) => tr.id_tarif === sewa.id_tarif) : undefined;

        return {
          ...p,
          nama_penyewa: penyewa?.nama || '-',
          no_kamar: kamar?.no_kamar || '-',
          periode: tarif?.periode || 'Bulan',
        };
      });

    const totalPendapatan = pendapatanList.reduce((acc, p) => acc + p.jumlah_bayar, 0);

    const daftarTunggakan = db.tagihan
      .filter((t) => t.status_tagihan !== 'Lunas')
      .map((t) => {
        const sewa = db.sewa.find((s) => s.id_sewa === t.id_sewa);
        const penyewa = sewa ? db.penyewa.find((py) => py.id_penyewa === sewa.id_penyewa) : undefined;
        const kamar = sewa ? db.kamar.find((k) => k.id_kamar === sewa.id_kamar) : undefined;
        return {
          ...t,
          nama_penyewa: penyewa?.nama || '-',
          no_kamar: kamar?.no_kamar || '-',
        };
      });

    const totalTunggakan = daftarTunggakan.reduce((acc, t) => acc + t.nominal, 0);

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
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Halaman laporan hanya dapat diakses oleh Pemilik.' }, { status: 403 });
    return NextResponse.json({ error: 'Gagal memuat laporan.' }, { status: 500 });
  }
}
