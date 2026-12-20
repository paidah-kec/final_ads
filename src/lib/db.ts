import type { DocumentReference, Transaction } from 'firebase-admin/firestore';
import { getAdminDb } from './firebaseAdmin';
import type {
  Kamar,
  KendalaFasilitas,
  Pembayaran,
  Pengaturan,
  Pengguna,
  Penyewa,
  PindahKamar,
  Sewa,
  Tagihan,
  Tarif,
} from './types';

export const COLLECTIONS = {
  users: 'users',
  kamar: 'kamar',
  penyewa: 'penyewa',
  tarif: 'tarif',
  pengaturan: 'pengaturan',
  sewa: 'sewa',
  pindahKamar: 'pindah_kamar',
  tagihan: 'tagihan',
  pembayaran: 'pembayaran',
  kendala: 'kendala',
  backups: 'backups',
  meta: '_meta',
} as const;

export type CounterKey =
  | 'users'
  | 'kamar'
  | 'penyewa'
  | 'tarif'
  | 'pengaturan'
  | 'sewa'
  | 'pindah_kamar'
  | 'tagihan'
  | 'pembayaran'
  | 'kendala';

export const DEFAULT_PENGATURAN: Pengaturan = {
  id_pengaturan: 1,
  batas_hari_menunggak: 7,
  id_pengguna: 1,
  izinkan_pengelola_ubah_tarif: false,
  izinkan_pengelola_tambah_penyewa: true,
  batasi_penghapusan_tagihan: true,
};

export function toNumericId(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export async function getCollectionDocs<T>(
  collectionName: string,
  sortKey?: keyof T
): Promise<T[]> {
  const db = getAdminDb();
  const snap = await db.collection(collectionName).get();
  const items = snap.docs.map((doc) => doc.data() as T);
  if (sortKey) {
    items.sort((a, b) => Number(a[sortKey] ?? 0) - Number(b[sortKey] ?? 0));
  }
  return items;
}

export async function getPengaturan(): Promise<Pengaturan> {
  const db = getAdminDb();
  const doc = await db.collection(COLLECTIONS.pengaturan).doc('1').get();
  if (!doc.exists) {
    return { ...DEFAULT_PENGATURAN };
  }
  return {
    ...DEFAULT_PENGATURAN,
    ...(doc.data() as Partial<Pengaturan>),
  };
}

/**
 * Mengambil snapshot counter saat ini di dalam transaksi Firestore.
 * Semua pembacaan transaksi (tx.get) harus dilakukan sebelum penulisan (tx.set/tx.update).
 */
export async function readCountersInTx(
  tx: Transaction
): Promise<{
  ref: DocumentReference;
  data: Partial<Record<CounterKey, number>>;
}> {
  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.meta).doc('counters');
  const snap = await tx.get(ref);
  return {
    ref,
    data: snap.exists ? (snap.data() as Partial<Record<CounterKey, number>>) : {},
  };
}

/**
 * Menentukan ID numerik berikutnya di dalam transaksi Firestore.
 * Jika counter belum tersedia (mis. data diimpor manual), akan memakai max(existingDocs) + 1.
 */
export async function computeNextIdInTx(
  tx: Transaction,
  counterData: Partial<Record<CounterKey, number>>,
  counterKey: CounterKey,
  collectionName: string,
  idField: string
): Promise<number> {
  const stored = counterData[counterKey];
  if (typeof stored === 'number' && Number.isFinite(stored) && stored >= 0) {
    return stored + 1;
  }

  const db = getAdminDb();
  const snap = await tx.get(db.collection(collectionName));
  let maxId = 0;
  for (const doc of snap.docs) {
    const val = Number(doc.data()[idField] ?? doc.id);
    if (Number.isFinite(val) && val > maxId) {
      maxId = val;
    }
  }
  return maxId + 1;
}

export function setCounterInTx(
  tx: Transaction,
  counterRef: DocumentReference,
  updates: Partial<Record<CounterKey, number>>
): void {
  tx.set(counterRef, updates, { merge: true });
}

export async function createFirestoreBackup(createdByUserId: number): Promise<{
  filename: string;
  createdAt: string;
}> {
  const db = getAdminDb();
  const [
    pengguna,
    kamar,
    penyewa,
    tarif,
    pengaturan,
    sewa,
    pindah_kamar,
    tagihan,
    pembayaran,
    kendala_fasilitas,
  ] = await Promise.all([
    getCollectionDocs<Pengguna>(COLLECTIONS.users, 'id_pengguna'),
    getCollectionDocs<Kamar>(COLLECTIONS.kamar, 'id_kamar'),
    getCollectionDocs<Penyewa>(COLLECTIONS.penyewa, 'id_penyewa'),
    getCollectionDocs<Tarif>(COLLECTIONS.tarif, 'id_tarif'),
    getCollectionDocs<Pengaturan>(COLLECTIONS.pengaturan, 'id_pengaturan'),
    getCollectionDocs<Sewa>(COLLECTIONS.sewa, 'id_sewa'),
    getCollectionDocs<PindahKamar>(COLLECTIONS.pindahKamar, 'id_pindah'),
    getCollectionDocs<Tagihan>(COLLECTIONS.tagihan, 'id_tagihan'),
    getCollectionDocs<Pembayaran>(COLLECTIONS.pembayaran, 'id_pembayaran'),
    getCollectionDocs<KendalaFasilitas>(COLLECTIONS.kendala, 'id_kendala'),
  ]);

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const today = now.toISOString().slice(0, 10);
  const filename = `kos-nabila-firestore-${stamp}`;

  const batch = db.batch();
  batch.set(db.collection(COLLECTIONS.backups).doc(filename), {
    filename,
    created_at: now.toISOString(),
    date: today,
    created_by: createdByUserId,
    counts: {
      users: pengguna.length,
      kamar: kamar.length,
      penyewa: penyewa.length,
      tarif: tarif.length,
      pengaturan: pengaturan.length,
      sewa: sewa.length,
      pindah_kamar: pindah_kamar.length,
      tagihan: tagihan.length,
      pembayaran: pembayaran.length,
      kendala: kendala_fasilitas.length,
    },
    snapshot: {
      pengguna,
      kamar,
      penyewa,
      tarif,
      pengaturan,
      sewa,
      pindah_kamar,
      tagihan,
      pembayaran,
      kendala_fasilitas,
    },
  });
  batch.set(
    db.collection(COLLECTIONS.meta).doc('backup'),
    {
      last_backup_date: today,
      last_backup_filename: filename,
      updated_at: now.toISOString(),
    },
    { merge: true }
  );
  await batch.commit();

  return { filename, createdAt: now.toISOString() };
}

export async function listFirestoreBackups(limitCount = 5): Promise<{
  backups: string[];
  lastBackupDate?: string;
}> {
  const db = getAdminDb();
  const [listSnap, metaSnap] = await Promise.all([
    db
      .collection(COLLECTIONS.backups)
      .orderBy('created_at', 'desc')
      .limit(limitCount)
      .get(),
    db.collection(COLLECTIONS.meta).doc('backup').get(),
  ]);

  const backups = listSnap.docs.map((doc) => {
    const data = doc.data();
    return typeof data.filename === 'string' ? data.filename : doc.id;
  });

  const lastBackupDate = metaSnap.exists
    ? (metaSnap.data()?.last_backup_date as string | undefined)
    : undefined;

  return { backups, lastBackupDate };
}
