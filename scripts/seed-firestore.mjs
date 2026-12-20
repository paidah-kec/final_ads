import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Muat .env.local terlebih dahulu (standar Next.js), lalu .env sebagai cadangan
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const isDryRun = process.argv.includes('--dry-run');
const shouldMerge = !process.argv.includes('--overwrite');

function cleanEnvValue(value) {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function getMaxId(items, idField) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  return items.reduce((max, item) => {
    const val = Number(item?.[idField] ?? 0);
    return Number.isFinite(val) && val > max ? val : max;
  }, 0);
}

async function commitInChunks(db, operations, chunkSize = 400) {
  for (let i = 0; i < operations.length; i += chunkSize) {
    const chunk = operations.slice(i, i + chunkSize);
    const batch = db.batch();
    for (const op of chunk) {
      batch.set(op.ref, op.data, { merge: shouldMerge });
    }
    await batch.commit();
  }
}

async function main() {
  const dataPath = path.resolve(process.cwd(), 'data', 'kos-nabila.json');
  if (!fs.existsSync(dataPath)) {
    throw new Error(`File seed tidak ditemukan: ${dataPath}`);
  }

  const raw = fs.readFileSync(dataPath, 'utf-8');
  const seed = JSON.parse(raw);

  const mappings = [
    { sourceKey: 'pengguna', collection: 'users', idField: 'id_pengguna' },
    { sourceKey: 'kamar', collection: 'kamar', idField: 'id_kamar' },
    { sourceKey: 'penyewa', collection: 'penyewa', idField: 'id_penyewa' },
    { sourceKey: 'tarif', collection: 'tarif', idField: 'id_tarif' },
    { sourceKey: 'pengaturan', collection: 'pengaturan', idField: 'id_pengaturan' },
    { sourceKey: 'sewa', collection: 'sewa', idField: 'id_sewa' },
    { sourceKey: 'pindah_kamar', collection: 'pindah_kamar', idField: 'id_pindah' },
    { sourceKey: 'tagihan', collection: 'tagihan', idField: 'id_tagihan' },
    { sourceKey: 'pembayaran', collection: 'pembayaran', idField: 'id_pembayaran' },
    { sourceKey: 'kendala_fasilitas', collection: 'kendala', idField: 'id_kendala' },
  ];

  const counters = {};
  let totalDocs = 0;

  console.log('=== Seed Firestore Kos Nabila ===');
  console.log(`Mode: ${isDryRun ? 'DRY RUN (tidak menulis ke Firestore)' : shouldMerge ? 'MERGE (aman diulang)' : 'OVERWRITE'}`);

  for (const m of mappings) {
    const items = Array.isArray(seed[m.sourceKey]) ? seed[m.sourceKey] : [];
    counters[m.collection] = getMaxId(items, m.idField);
    totalDocs += items.length;
    console.log(`- ${m.sourceKey} -> koleksi "${m.collection}": ${items.length} dokumen (counter=${counters[m.collection]})`);
  }

  if (isDryRun) {
    console.log(`\nDry run selesai. Total ${totalDocs} dokumen siap diimpor.`);
    return;
  }

  const projectId = cleanEnvValue(process.env.FIREBASE_PROJECT_ID);
  const clientEmail = cleanEnvValue(process.env.FIREBASE_CLIENT_EMAIL);
  const privateKey = cleanEnvValue(process.env.FIREBASE_PRIVATE_KEY).replace(/\\n/g, '\n');

  const missing = [];
  if (!projectId) missing.push('FIREBASE_PROJECT_ID');
  if (!clientEmail) missing.push('FIREBASE_CLIENT_EMAIL');
  if (!privateKey) missing.push('FIREBASE_PRIVATE_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Env vars belum lengkap: ${missing.join(', ')}. Isi di .env.local atau environment shell sebelum menjalankan seed.`
    );
  }

  const app =
    getApps()[0] ||
    initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });

  const db = getFirestore(app);
  const operations = [];

  for (const m of mappings) {
    const items = Array.isArray(seed[m.sourceKey]) ? seed[m.sourceKey] : [];
    for (const item of items) {
      const id = String(item[m.idField]);
      if (!id || id === 'undefined' || id === 'null') {
        throw new Error(`Dokumen pada "${m.sourceKey}" tidak memiliki field "${m.idField}" yang valid.`);
      }
      operations.push({
        ref: db.collection(m.collection).doc(id),
        data: item,
      });
    }
  }

  operations.push({
    ref: db.collection('_meta').doc('counters'),
    data: counters,
  });

  if (seed.last_backup_date) {
    operations.push({
      ref: db.collection('_meta').doc('backup'),
      data: {
        last_backup_date: seed.last_backup_date,
        seeded_at: new Date().toISOString(),
      },
    });
  }

  console.log(`\nMengimpor ${operations.length} dokumen (termasuk metadata counter)...`);
  await commitInChunks(db, operations);
  console.log('Seed Firestore selesai dengan sukses!');
}

main().catch((err) => {
  console.error('\n[SEED ERROR]', err instanceof Error ? err.message : err);
  process.exit(1);
});
