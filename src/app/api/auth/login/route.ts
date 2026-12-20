import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { COLLECTIONS, getCollectionDocs } from '@/lib/db';
import {
  encodeSession,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';
import type { Pengguna, Penyewa } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { username, kataSandi } = await req.json();
    if (!username || !kataSandi) {
      return NextResponse.json(
        { error: 'Username dan kata sandi wajib diisi.' },
        { status: 400 }
      );
    }

    const normalizedUsername = String(username).trim().toLowerCase();
    const users = await getCollectionDocs<Pengguna>(COLLECTIONS.users, 'id_pengguna');
    const user = users.find((u) => u.username.toLowerCase() === normalizedUsername);

    if (!user || !user.aktif) {
      return NextResponse.json(
        {
          error:
            'Username atau kata sandi tidak sesuai. Periksa kembali kredensial Anda dan coba lagi.',
        },
        { status: 401 }
      );
    }

    const valid = bcrypt.compareSync(String(kataSandi), user.kata_sandi_hash);
    if (!valid) {
      return NextResponse.json(
        {
          error:
            'Username atau kata sandi tidak sesuai. Periksa kembali kredensial Anda dan coba lagi.',
        },
        { status: 401 }
      );
    }

    const db = getAdminDb();
    const penyewaSnap = await db
      .collection(COLLECTIONS.penyewa)
      .where('id_pengguna', '==', user.id_pengguna)
      .limit(1)
      .get();
    const penyewa = penyewaSnap.empty
      ? null
      : (penyewaSnap.docs[0].data() as Penyewa);

    const sessionUser = {
      id_pengguna: user.id_pengguna,
      username: user.username,
      nama_lengkap: user.nama_lengkap,
      peran: user.peran,
      id_penyewa: penyewa ? penyewa.id_penyewa : null,
    };

    const token = encodeSession(sessionUser);
    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(60 * 60 * 24 * 7)
    );
    return res;
  } catch (error) {
    console.error('[API Error] Login gagal:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat login.' },
      { status: 500 }
    );
  }
}
