import crypto from 'crypto';
import { cookies } from 'next/headers';
import { Peran, SessionUser } from './types';

const COOKIE_NAME = 'kos_nabila_session';
const SECRET = process.env.SESSION_SECRET || 'kos-nabila-samata-2026-secret-key';

function sign(payload: string): string {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('hex');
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
  if (sign(data) !== sig) return null;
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

export const SESSION_COOKIE_NAME = COOKIE_NAME;
