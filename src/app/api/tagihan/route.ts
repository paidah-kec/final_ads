import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, nextId } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { formatDateId, formatRupiah } from '@/lib/format';

export async function GET() {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const db = readDb();

    const tagihanLengkap = db.tagihan.map((t) => {
      const sewa = db.sewa.find((s) => s.id_sewa === t.id_sewa);
      const penyewa = sewa ? db.penyewa.find((p) => p.id_penyewa === sewa.id_penyewa) : undefined;
      const kamar = sewa ? db.kamar.find((k) => k.id_kamar === sewa.id_kamar) : undefined;
      const tarif = sewa ? db.tarif.find((tr) => tr.id_tarif === sewa.id_tarif) : undefined;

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

    const pengaturan = db.pengaturan[0] || { id_pengaturan: 1, batas_hari_menunggak: 7, id_pengguna: 1 };

    return NextResponse.json({
      tagihan: tagihanLengkap,
      batas_hari_menunggak: pengaturan.batas_hari_menunggak,
      sewaAktif: db.sewa
        .filter((s) => s.status_sewa === 'Aktif')
        .map((s) => ({
          id_sewa: s.id_sewa,
          nama_penyewa: db.penyewa.find((p) => p.id_penyewa === s.id_penyewa)?.nama || '-',
          no_kamar: db.kamar.find((k) => k.id_kamar === s.id_kamar)?.no_kamar || '-',
          nominal: db.tarif.find((tr) => tr.id_tarif === s.id_tarif)?.nominal || 500000,
        })),
    });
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
    const db = readDb();

    if (body.action === 'terbitkan') {
      const { id_sewa, tgl_jatuh_tempo } = body;
      const sewa = db.sewa.find((s) => s.id_sewa === Number(id_sewa));
      if (!sewa) return NextResponse.json({ error: 'Sewa tidak ditemukan.' }, { status: 404 });
      const tarif = db.tarif.find((tr) => tr.id_tarif === sewa.id_tarif);
      const id = nextId(db.tagihan, 'id_tagihan');
      const today = new Date().toISOString().slice(0, 10);

      const newTagihan = {
        id_tagihan: id,
        no_tagihan: `TGH-${today.slice(0, 4)}-${String(id).padStart(2, '0')}`,
        id_sewa: sewa.id_sewa,
        tgl_terbit: today,
        tgl_jatuh_tempo: tgl_jatuh_tempo || today,
        nominal: tarif?.nominal || 500000,
        status_tagihan: 'Terbit' as const,
        sudah_diingatkan: false,
      };
      db.tagihan.push(newTagihan);
      writeDb(db);
      return NextResponse.json({ tagihan: newTagihan }, { status: 201 });
    }

    if (body.action === 'ubah_status') {
      const { id_tagihan, status_tagihan, sudah_diingatkan } = body;
      const tagihan = db.tagihan.find((t) => t.id_tagihan === Number(id_tagihan));
      if (!tagihan) return NextResponse.json({ error: 'Tagihan tidak ditemukan.' }, { status: 404 });
      if (status_tagihan) tagihan.status_tagihan = status_tagihan;
      if (typeof sudah_diingatkan === 'boolean') tagihan.sudah_diingatkan = sudah_diingatkan;
      writeDb(db);
      return NextResponse.json({ ok: true, tagihan });
    }

    if (body.action === 'ubah_batas') {
      if (user.peran !== 'Pemilik') {
        return NextResponse.json({ error: 'Hanya Pemilik yang dapat mengubah batas hari menunggak.' }, { status: 403 });
      }
      const batas = Number(body.batas_hari_menunggak);
      if (isNaN(batas) || batas < 1) {
        return NextResponse.json({ error: 'Batas hari menunggak minimal 1 hari.' }, { status: 400 });
      }
      if (db.pengaturan[0]) {
        db.pengaturan[0].batas_hari_menunggak = batas;
        db.pengaturan[0].id_pengguna = user.id_pengguna;
      }
      writeDb(db);
      return NextResponse.json({ ok: true, batas_hari_menunggak: batas });
    }

    return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal memproses tagihan.' }, { status: 500 });
  }
}
