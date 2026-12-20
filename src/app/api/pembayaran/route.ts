import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, nextId } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  try {
    const user = await requireRole(['Pengelola', 'Pemilik', 'Penyewa']);
    const db = readDb();

    if (user.peran === 'Penyewa') {
      // KNF-02 & KF-11: Penyewa hanya dapat melihat tagihan dan riwayat miliknya sendiri
      const mySewaIds = db.sewa
        .filter((s) => s.id_penyewa === user.id_penyewa)
        .map((s) => s.id_sewa);

      const myTagihan = db.tagihan
        .filter((t) => mySewaIds.includes(t.id_sewa))
        .map((t) => {
          const sewa = db.sewa.find((s) => s.id_sewa === t.id_sewa);
          const kamar = sewa ? db.kamar.find((k) => k.id_kamar === sewa.id_kamar) : undefined;
          const tarif = sewa ? db.tarif.find((tr) => tr.id_tarif === sewa.id_tarif) : undefined;
          return {
            ...t,
            no_kamar: kamar?.no_kamar || '-',
            periode: tarif?.periode || 'Bulan',
          };
        });

      const myTagihanIds = myTagihan.map((t) => t.id_tagihan);
      const myPembayaran = db.pembayaran
        .filter((p) => myTagihanIds.includes(p.id_tagihan))
        .map((p) => {
          const t = myTagihan.find((tg) => tg.id_tagihan === p.id_tagihan);
          return {
            ...p,
            no_tagihan: t?.no_tagihan || '-',
          };
        });

      return NextResponse.json({
        tagihan: myTagihan,
        pembayaran: myPembayaran,
      });
    }

    // Pengelola & Pemilik
    const tagihan = db.tagihan.map((t) => {
      const sewa = db.sewa.find((s) => s.id_sewa === t.id_sewa);
      const penyewa = sewa ? db.penyewa.find((p) => p.id_penyewa === sewa.id_penyewa) : undefined;
      const kamar = sewa ? db.kamar.find((k) => k.id_kamar === sewa.id_kamar) : undefined;
      return {
        ...t,
        nama_penyewa: penyewa?.nama || '-',
        no_kamar: kamar?.no_kamar || '-',
      };
    });

    const pembayaran = db.pembayaran.map((p) => {
      const t = tagihan.find((tg) => tg.id_tagihan === p.id_tagihan);
      return {
        ...p,
        no_tagihan: t?.no_tagihan || '-',
        nama_penyewa: t?.nama_penyewa || '-',
        no_kamar: t?.no_kamar || '-',
      };
    });

    return NextResponse.json({ tagihan, pembayaran });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { id_tagihan, tgl_bayar, jumlah_bayar, metode, bukti_bayar } = body;

    if (!id_tagihan || !tgl_bayar || !jumlah_bayar || !metode) {
      return NextResponse.json({ error: 'Tagihan, tanggal bayar, jumlah, dan metode wajib diisi.' }, { status: 400 });
    }

    const db = readDb();
    const tagihan = db.tagihan.find((t) => t.id_tagihan === Number(id_tagihan));
    if (!tagihan) {
      return NextResponse.json({ error: 'Tagihan tidak ditemukan.' }, { status: 404 });
    }

    // UC-11 3a: Cegah pembayaran ganda pada tagihan yang sudah Lunas
    if (tagihan.status_tagihan === 'Lunas') {
      return NextResponse.json({ error: 'Tagihan ini sudah berstatus Lunas dan tidak dapat dicatat ulang.' }, { status: 400 });
    }

    if (metode === 'Transfer' && (!bukti_bayar || String(bukti_bayar).trim() === '')) {
      return NextResponse.json({ error: 'Bukti pembayaran wajib dilampirkan untuk metode Transfer.' }, { status: 400 });
    }

    const jumlah = Number(jumlah_bayar);
    const newPembayaran = {
      id_pembayaran: nextId(db.pembayaran, 'id_pembayaran'),
      id_tagihan: tagihan.id_tagihan,
      id_pengguna: user.id_pengguna,
      tgl_bayar,
      jumlah_bayar: jumlah,
      metode: metode === 'Transfer' ? ('Transfer' as const) : ('Tunai' as const),
      bukti_bayar: bukti_bayar ? String(bukti_bayar).trim() : null,
    };

    db.pembayaran.push(newPembayaran);

    // UC-11 6a: Jika jumlah kurang dari nominal, status tidak berubah menjadi Lunas
    let isLunas = false;
    if (jumlah >= tagihan.nominal) {
      tagihan.status_tagihan = 'Lunas';
      isLunas = true;
    }

    writeDb(db);
    return NextResponse.json({
      ok: true,
      isLunas,
      pembayaran: newPembayaran,
      status_tagihan: tagihan.status_tagihan,
    }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal mencatat pembayaran.' }, { status: 500 });
  }
}
