'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatDateId, formatRupiah } from '@/lib/format';
import { Receipt, CheckCircle2 } from 'lucide-react';

interface MyTagihan {
  id_tagihan: number;
  no_tagihan: string;
  no_kamar: string;
  periode: string;
  nominal: number;
  tgl_jatuh_tempo: string;
  status_tagihan: string;
}

interface MyPembayaran {
  id_pembayaran: number;
  no_tagihan: string;
  tgl_bayar: string;
  jumlah_bayar: number;
  metode: string;
  bukti_bayar: string | null;
}

export default function TagihanSayaPage() {
  const [tagihan, setTagihan] = useState<MyTagihan[]>([]);
  const [pembayaran, setPembayaran] = useState<MyPembayaran[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch('/api/pembayaran', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error || `Gagal memuat tagihan (HTTP ${res.status}).`);
        }
        return json;
      })
      .then((json) => {
        setTagihan(json?.tagihan || []);
        setPembayaran(json?.pembayaran || []);
      })
      .catch((error: unknown) => {
        setErr(error instanceof Error ? error.message : 'Gagal memuat data tagihan.');
      });
  }, []);

  return (
    <AppShell
      title="Tagihan dan Riwayat Pembayaran"
      subtitle="Menampilkan tagihan dan riwayat pembayaran milik akun Anda sendiri"
    >
      {err && <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}
      <div className="space-y-6">
        <section>
          <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Receipt className="w-4 h-4" />
            <span>Tagihan Anda</span>
          </h2>
          {tagihan.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs text-slate-500">
              Belum ada tagihan tercatat.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {tagihan.map((t) => (
                <div key={t.id_tagihan} className="bg-white border border-slate-200 border-l-4 border-l-jade rounded-xl p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-bold text-slate-700">{t.no_tagihan}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      t.status_tagihan === 'Lunas' ? 'bg-emerald-50 text-emerald-700' : t.status_tagihan === 'Menunggak' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                    }`}>
                      Status: {t.status_tagihan}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900">{formatRupiah(t.nominal)}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Kamar {t.no_kamar} · Periode {t.periode} · Jatuh Tempo: {formatDateId(t.tgl_jatuh_tempo)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Tanpa denda otomatis. Lakukan pembayaran Tunai atau Transfer dan konfirmasi ke Pengelola.
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Riwayat Pembayaran Pribadi</span>
            </h2>
            <span className="text-[11px] text-slate-500">{pembayaran.length} transaksi tercatat</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Tanggal Bayar</th>
                  <th className="py-2.5 px-4">No. Tagihan</th>
                  <th className="py-2.5 px-4">Nominal</th>
                  <th className="py-2.5 px-4">Metode</th>
                  <th className="py-2.5 px-4">Bukti Pembayaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pembayaran.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-500">Belum ada riwayat pembayaran.</td></tr>}
                {pembayaran.map((p) => (
                  <tr key={p.id_pembayaran}>
                    <td className="py-2.5 px-4 text-slate-600">{formatDateId(p.tgl_bayar)}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-800">{p.no_tagihan}</td>
                    <td className="py-2.5 px-4 font-semibold text-emerald-700">{formatRupiah(p.jumlah_bayar)}</td>
                    <td className="py-2.5 px-4">{p.metode}</td>
                    <td className="py-2.5 px-4 text-slate-500">{p.bukti_bayar || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
