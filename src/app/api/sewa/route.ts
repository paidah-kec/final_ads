import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, nextId } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { addPeriodToDate, diffDays } from '@/lib/format';

export async function GET() {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const db = readDb();

    const sewaLengkap = db.sewa.map((s) => {
      const penyewa = db.penyewa.find((p) => p.id_penyewa === s.id_penyewa);
      const kamar = db.kamar.find((k) => k.id_kamar === s.id_kamar);
      const tarif = db.tarif.find((t) => t.id_tarif === s.id_tarif);
      const riwayatPindah = db.pindah_kamar
        .filter((pk) => pk.id_sewa === s.id_sewa)
        .map((pk) => ({
          ...pk,
          no_kamar_asal: db.kamar.find((k) => k.id_kamar === pk.id_kamar_asal)?.no_kamar || '-',
          no_kamar_tujuan: db.kamar.find((k) => k.id_kamar === pk.id_kamar_tujuan)?.no_kamar || '-',
        }));
      const tagihanBelumLunas = db.tagihan.filter(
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
      kamarKosong: db.kamar.filter((k) => k.status_kamar === 'Kosong'),
      penyewa: db.penyewa,
      tarif: db.tarif,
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

    if (body.action === 'catat_sewa') {
      const { id_penyewa, id_kamar, id_tarif, tgl_mulai } = body;
      if (!id_penyewa || !id_kamar || !id_tarif || !tgl_mulai) {
        return NextResponse.json({ error: 'Semua data sewa wajib diisi.' }, { status: 400 });
      }

      const kamar = db.kamar.find((k) => k.id_kamar === Number(id_kamar));
      if (!kamar || kamar.status_kamar !== 'Kosong') {
        return NextResponse.json({ error: 'Kamar sudah terisi atau tidak ditemukan. Pilih kamar lain yang kosong.' }, { status: 400 });
      }

      const tarif = db.tarif.find((t) => t.id_tarif === Number(id_tarif));
      if (!tarif) {
        return NextResponse.json({ error: 'Tarif tidak ditemukan.' }, { status: 404 });
      }

      const tgl_berakhir = addPeriodToDate(tgl_mulai, tarif.periode);
      const newSewaId = nextId(db.sewa, 'id_sewa');
      const newSewa = {
        id_sewa: newSewaId,
        id_penyewa: Number(id_penyewa),
        id_kamar: Number(id_kamar),
        id_tarif: Number(id_tarif),
        tgl_mulai,
        tgl_berakhir,
        status_sewa: 'Aktif' as const,
        tgl_keluar: null,
        keputusan_sisa_sewa: null,
        catatan_keputusan: null,
      };

      // Update room status to Terisi
      kamar.status_kamar = 'Terisi';
      db.sewa.push(newSewa);

      // UC-08: Auto-publish tagihan with status Terbit
      const newTagihanId = nextId(db.tagihan, 'id_tagihan');
      const jatuhTempoDate = new Date(tgl_mulai + 'T00:00:00');
      jatuhTempoDate.setDate(jatuhTempoDate.getDate() + 7);
      const newTagihan = {
        id_tagihan: newTagihanId,
        no_tagihan: `TGH-${tgl_mulai.slice(0, 4)}-${String(newTagihanId).padStart(2, '0')}`,
        id_sewa: newSewaId,
        tgl_terbit: tgl_mulai,
        tgl_jatuh_tempo: jatuhTempoDate.toISOString().slice(0, 10),
        nominal: tarif.nominal,
        status_tagihan: 'Terbit' as const,
        sudah_diingatkan: false,
      };
      db.tagihan.push(newTagihan);

      writeDb(db);
      return NextResponse.json({ sewa: newSewa, tagihan: newTagihan }, { status: 201 });
    }

    if (body.action === 'pindah_kamar') {
      const { id_sewa, id_kamar_tujuan, tgl_pindah } = body;
      const sewa = db.sewa.find((s) => s.id_sewa === Number(id_sewa) && s.status_sewa === 'Aktif');
      if (!sewa) {
        return NextResponse.json({ error: 'Sewa aktif tidak ditemukan.' }, { status: 404 });
      }

      const kamarAsal = db.kamar.find((k) => k.id_kamar === sewa.id_kamar);
      const kamarTujuan = db.kamar.find((k) => k.id_kamar === Number(id_kamar_tujuan));
      if (!kamarTujuan || kamarTujuan.status_kamar !== 'Kosong') {
        return NextResponse.json({ error: 'Kamar tujuan harus berstatus Kosong (AB-06).' }, { status: 400 });
      }

      const pindah = {
        id_pindah: nextId(db.pindah_kamar, 'id_pindah'),
        id_sewa: sewa.id_sewa,
        id_kamar_asal: sewa.id_kamar,
        id_kamar_tujuan: kamarTujuan.id_kamar,
        id_pengguna: user.id_pengguna,
        tgl_pindah: tgl_pindah || new Date().toISOString().slice(0, 10),
      };

      if (kamarAsal) kamarAsal.status_kamar = 'Kosong';
      kamarTujuan.status_kamar = 'Terisi';
      sewa.id_kamar = kamarTujuan.id_kamar;
      db.pindah_kamar.push(pindah);

      writeDb(db);
      return NextResponse.json({ ok: true, pindah });
    }

    if (body.action === 'akhiri_sewa') {
      const { id_sewa, tgl_keluar, keputusan_sisa_sewa, catatan_keputusan } = body;
      const sewa = db.sewa.find((s) => s.id_sewa === Number(id_sewa) && s.status_sewa === 'Aktif');
      if (!sewa) {
        return NextResponse.json({ error: 'Sewa aktif tidak ditemukan.' }, { status: 404 });
      }
      if (!tgl_keluar) {
        return NextResponse.json({ error: 'Tanggal keluar wajib diisi.' }, { status: 400 });
      }

      const sisaHari = Math.max(0, diffDays(tgl_keluar, sewa.tgl_berakhir));
      sewa.tgl_keluar = tgl_keluar;
      sewa.status_sewa = 'BerakhirLebihAwal';
      sewa.keputusan_sisa_sewa = keputusan_sisa_sewa || 'Tidak Ada Pengembalian (AB-07)';
      sewa.catatan_keputusan = catatan_keputusan || '';

      const kamar = db.kamar.find((k) => k.id_kamar === sewa.id_kamar);
      if (kamar) kamar.status_kamar = 'Kosong';

      writeDb(db);
      return NextResponse.json({ ok: true, sisaHari, sewa });
    }

    return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal memproses data sewa.' }, { status: 500 });
  }
}
