import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { readDb } from '@/lib/db';
import { encodeSession, SESSION_COOKIE_NAME } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, kataSandi } = await req.json();
    if (!username || !kataSandi) {
      return NextResponse.json(
        { error: 'Username dan kata sandi wajib diisi.' },
        { status: 400 }
      );
    }

    const db = readDb();
    const user = db.pengguna.find(
      (u) => u.username.toLowerCase() === String(username).trim().toLowerCase()
    );

    if (!user || !user.aktif) {
      return NextResponse.json(
        { error: 'Username atau kata sandi tidak sesuai. Periksa kembali kredensial Anda dan coba lagi.' },
        { status: 401 }
      );
    }

    const valid = bcrypt.compareSync(String(kataSandi), user.kata_sandi_hash);
    if (!valid) {
      return NextResponse.json(
        { error: 'Username atau kata sandi tidak sesuai. Periksa kembali kredensial Anda dan coba lagi.' },
        { status: 401 }
      );
    }

    const penyewa = db.penyewa.find((p) => p.id_pengguna === user.id_pengguna);
    const sessionUser = {
      id_pengguna: user.id_pengguna,
      username: user.username,
      nama_lengkap: user.nama_lengkap,
      peran: user.peran,
      id_penyewa: penyewa ? penyewa.id_penyewa : null,
    };

    const token = encodeSession(sessionUser);
    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Terjadi kesalahan saat login.' }, { status: 500 });
  }
}
