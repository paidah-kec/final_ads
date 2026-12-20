import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { Peran, SessionUser } from './types';

const COOKIE_NAME = 'kos_nabila_session';
const DEV_FALLBACK_SECRET = 'kos-nabila-samata-2026-secret-key';

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.trim().length > 0) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    console.warn(
      '[auth] SESSION_SECRET belum dikonfigurasi di environment produksi. Segera atur SESSION_SECRET di Vercel.'
    );
  }
  return DEV_FALLBACK_SECRET;
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

export function encodeSession(user: SessionUser): string {
  const data = Buffer.from(JSON.stringify(user), 'utf-8').toString('base64url');
  const sig = sign(data);
  return `${data}.${sig}`;
}

export function decodeSession(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!safeEqualHex(sign(data), sig)) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as SessionUser;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return decodeSession(token);
}

export async function requireRole(allowed: Peran[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
  if (!allowed.includes(user.peran)) {
    throw new Error('FORBIDDEN');
  }
  return user;
}

export function getSessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function handleRouteError(
  error: unknown,
  fallbackMessage: string,
  forbiddenMessage = 'Akses ditolak.'
) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const msg = error instanceof Error ? error.message : '';
  if (msg === 'UNAUTHORIZED') {
    return NextResponse.json({ error: 'Silakan login terlebih dahulu.' }, { status: 401 });
  }
  if (msg === 'FORBIDDEN') {
    return NextResponse.json({ error: forbiddenMessage }, { status: 403 });
  }
  console.error(`[API Error] ${fallbackMessage}`, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
