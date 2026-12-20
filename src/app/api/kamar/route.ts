import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, nextId } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  try {
    await requireRole(['Pemilik', 'Pengelola']);
    const db = readDb();
    return NextResponse.json({
      kamar: db.kamar,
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
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { no_kamar, ukuran, fasilitas, status_kamar } = body;

    if (!no_kamar || !ukuran || !fasilitas) {
      return NextResponse.json({ error: 'Nomor kamar, ukuran, dan fasilitas wajib diisi.' }, { status: 400 });
    }

    const db = readDb();
    if (db.kamar.some((k) => k.no_kamar.toLowerCase() === String(no_kamar).trim().toLowerCase())) {
      return NextResponse.json({ error: 'Nomor kamar sudah terdaftar.' }, { status: 400 });
    }

    const newKamar = {
      id_kamar: nextId(db.kamar, 'id_kamar'),
      no_kamar: String(no_kamar).trim(),
      ukuran: String(ukuran).trim(),
      fasilitas: String(fasilitas).trim(),
      status_kamar: status_kamar === 'Terisi' ? ('Terisi' as const) : ('Kosong' as const),
    };

    db.kamar.push(newKamar);
    writeDb(db);
    return NextResponse.json({ kamar: newKamar }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal menambah kamar.' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { id_kamar, no_kamar, ukuran, fasilitas, status_kamar } = body;

    const db = readDb();
    const kamar = db.kamar.find((k) => k.id_kamar === Number(id_kamar));
    if (!kamar) {
      return NextResponse.json({ error: 'Kamar tidak ditemukan.' }, { status: 404 });
    }

    if (no_kamar) kamar.no_kamar = String(no_kamar).trim();
    if (ukuran) kamar.ukuran = String(ukuran).trim();
    if (fasilitas) kamar.fasilitas = String(fasilitas).trim();
    if (status_kamar === 'Kosong' || status_kamar === 'Terisi') {
      kamar.status_kamar = status_kamar;
    }

    writeDb(db);
    return NextResponse.json({ kamar });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal memperbarui kamar.' }, { status: 500 });
  }
}
