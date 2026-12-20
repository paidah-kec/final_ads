import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, nextId } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  try {
    const user = await requireRole(['Penyewa', 'Pengelola', 'Pemilik']);
    const db = readDb();

    let list = db.kendala_fasilitas;
    if (user.peran === 'Penyewa') {
      list = list.filter((k) => k.id_penyewa === user.id_penyewa);
    }

    const enriched = list.map((k) => {
      const penyewa = db.penyewa.find((p) => p.id_penyewa === k.id_penyewa);
      const sewaAktif = db.sewa.find((s) => s.id_penyewa === k.id_penyewa && s.status_sewa === 'Aktif');
      const kamar = sewaAktif ? db.kamar.find((km) => km.id_kamar === sewaAktif.id_kamar) : undefined;
      return {
        ...k,
        nama_penyewa: penyewa?.nama || '-',
        no_kamar: kamar?.no_kamar || '-',
      };
    });

    return NextResponse.json({ kendala: enriched });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(['Penyewa']);
    const body = await req.json();
    const { judul, kategori_fasilitas, deskripsi } = body;

    if (!judul || !deskripsi) {
      return NextResponse.json({ error: 'Judul dan deskripsi kendala wajib diisi.' }, { status: 400 });
    }
    if (!user.id_penyewa) {
      return NextResponse.json({ error: 'Akun penyewa tidak terhubung dengan data penyewa.' }, { status: 400 });
    }

    const db = readDb();
    const newKendala = {
      id_kendala: nextId(db.kendala_fasilitas, 'id_kendala'),
      id_penyewa: user.id_penyewa,
      judul: String(judul).trim(),
      kategori_fasilitas: kategori_fasilitas || 'WC umum',
      deskripsi: String(deskripsi).trim(),
      tgl_lapor: new Date().toISOString().slice(0, 10),
      status_penanganan: 'Baru' as const,
    };

    db.kendala_fasilitas.push(newKendala);
    writeDb(db);
    return NextResponse.json({ kendala: newKendala }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    if (msg === 'FORBIDDEN') return NextResponse.json({ error: 'Hanya Penyewa yang dapat mengirim laporan kendala.' }, { status: 403 });
    return NextResponse.json({ error: 'Gagal mengirim laporan kendala.' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { id_kendala, status_penanganan } = body;

    const db = readDb();
    const kendala = db.kendala_fasilitas.find((k) => k.id_kendala === Number(id_kendala));
    if (!kendala) {
      return NextResponse.json({ error: 'Laporan kendala tidak ditemukan.' }, { status: 404 });
    }

    if (['Baru', 'Diproses', 'Selesai'].includes(status_penanganan)) {
      kendala.status_penanganan = status_penanganan;
    }

    writeDb(db);
    return NextResponse.json({ ok: true, kendala });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal memperbarui status kendala.' }, { status: 500 });
  }
}
