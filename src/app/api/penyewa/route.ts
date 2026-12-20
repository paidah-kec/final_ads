import { NextRequest, NextResponse } from 'next/server';
import { readDb, writeDb, nextId } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const db = readDb();
    return NextResponse.json({ penyewa: db.penyewa });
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
    const { nama, no_hp, identitas, alamat_asal, kontak_darurat } = body;

    if (!nama || !no_hp || !identitas) {
      return NextResponse.json({ error: 'Nama, nomor HP, dan nomor identitas (NIK/SIM) wajib diisi.' }, { status: 400 });
    }

    const db = readDb();
    const newPenyewa = {
      id_penyewa: nextId(db.penyewa, 'id_penyewa'),
      id_pengguna: null,
      nama: String(nama).trim(),
      no_hp: String(no_hp).trim(),
      identitas: String(identitas).trim(),
      alamat_asal: alamat_asal ? String(alamat_asal).trim() : '',
      kontak_darurat: kontak_darurat ? String(kontak_darurat).trim() : '',
    };

    db.penyewa.push(newPenyewa);
    writeDb(db);
    return NextResponse.json({ penyewa: newPenyewa }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal menambah penyewa.' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireRole(['Pengelola', 'Pemilik']);
    const body = await req.json();
    const { id_penyewa, nama, no_hp, identitas, alamat_asal, kontak_darurat } = body;

    const db = readDb();
    const penyewa = db.penyewa.find((p) => p.id_penyewa === Number(id_penyewa));
    if (!penyewa) {
      return NextResponse.json({ error: 'Penyewa tidak ditemukan.' }, { status: 404 });
    }

    if (nama) penyewa.nama = String(nama).trim();
    if (no_hp) penyewa.no_hp = String(no_hp).trim();
    if (identitas) penyewa.identitas = String(identitas).trim();
    if (alamat_asal !== undefined) penyewa.alamat_asal = String(alamat_asal).trim();
    if (kontak_darurat !== undefined) penyewa.kontak_darurat = String(kontak_darurat).trim();

    writeDb(db);
    return NextResponse.json({ penyewa });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'UNAUTHORIZED') return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
    return NextResponse.json({ error: 'Gagal memperbarui penyewa.' }, { status: 500 });
  }
}
