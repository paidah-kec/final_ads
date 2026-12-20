'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatDateId, formatRupiah } from '@/lib/format';
import { TrendingUp, AlertCircle, Filter } from 'lucide-react';

interface LaporanData {
  bulan: string;
  tahun: string;
  totalPendapatan: number;
  jumlahTransaksi: number;
  pendapatanList: Array<{
    id_pembayaran: number;
    tgl_bayar: string;
    nama_penyewa: string;
    no_kamar: string;
    periode: string;
    metode: string;
    jumlah_bayar: number;
  }>;
  totalTunggakan: number;
  jumlahTunggakan: number;
  daftarTunggakan: Array<{
    id_tagihan: number;
    no_tagihan: string;
    nama_penyewa: string;
    no_kamar: string;
    tgl_jatuh_tempo: string;
    nominal: number;
    status_tagihan: string;
  }>;
}

export default function LaporanPage() {
  const [bulan, setBulan] = useState('12');
  const [tahun, setTahun] = useState('2026');
  const [data, setData] = useState<LaporanData | null>(null);
  const [err, setErr] = useState('');

  const load = async () => {
    setErr('');
    try {
      const res = await fetch(`/api/laporan?bulan=${bulan}&tahun=${tahun}`, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memuat laporan (HTTP ${res.status}).`);
        return;
      }
      setData(json);
    } catch {
      setErr('Gagal terhubung ke server saat memuat laporan.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <AppShell
      title="Laporan Pendapatan dan Tunggakan"
      subtitle="Halaman ini hanya dapat diakses oleh Pemilik Kos Nabila"
    >
      {err && <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Bulan</label>
          <select value={bulan} onChange={(e) => setBulan(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-lg">
            {[
              ['01', 'Januari'], ['02', 'Februari'], ['03', 'Maret'], ['04', 'April'],
              ['05', 'Mei'], ['06', 'Juni'], ['07', 'Juli'], ['08', 'Agustus'],
              ['09', 'September'], ['10', 'Oktober'], ['11', 'November'], ['12', 'Desember'],
            ].map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun</label>
          <input
            type="number"
            value={tahun}
            onChange={(e) => setTahun(e.target.value)}
            className="w-24 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <button
          onClick={load}
          className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Terapkan Filter</span>
        </button>
      </div>

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Ringkasan Pendapatan Bulanan ({data.bulan}/{data.tahun})
                </p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">{formatRupiah(data.totalPendapatan)}</p>
                <p className="text-xs text-slate-500 mt-0.5">{data.jumlahTransaksi} pembayaran terverifikasi</p>
              </div>
              <TrendingUp className="w-8 h-8 text-emerald-600" />
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Ringkasan Total Tunggakan</p>
                <p className="text-2xl font-bold text-red-700 mt-1">{formatRupiah(data.totalTunggakan)}</p>
                <p className="text-xs text-slate-500 mt-0.5">{data.jumlahTunggakan} tagihan belum lunas</p>
              </div>
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-bold text-forest mb-1">Pendapatan menurut metode pembayaran</h2>
            <p className="text-xs text-slate-500 mb-5">Periode {data.bulan}/{data.tahun}</p>
            {data.totalPendapatan === 0 ? <p className="text-sm text-slate-500">Belum ada transaksi pada periode ini.</p> : Array.from(new Set(data.pendapatanList.map(p => p.metode))).map(metode => {
              const total = data.pendapatanList.filter(p => p.metode === metode).reduce((sum,p) => sum + p.jumlah_bayar,0);
              const persen = Math.max(0, Math.min(100,total / Math.max(1,data.totalPendapatan)*100));
              return <div key={metode} className="mb-4"><div className="flex justify-between gap-2 text-sm mb-2"><span>{metode}</span><strong>{formatRupiah(total)}</strong></div><div className="h-3 rounded-full bg-slate-100 overflow-hidden" role="img" aria-label={`${metode}: ${Math.round(persen)} persen`}><div className={`h-full rounded-full bar-grow ${metode === 'Tunai' ? 'bg-gold' : 'bg-jade'}`} style={{width:`${persen}%`}}/></div></div>;
            })}
          </section>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h2 className="text-xs font-bold text-slate-700 uppercase">Tabel Pendapatan dari Pembayaran Sewa</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Tanggal Bayar</th>
                    <th className="py-2.5 px-4">Nama Penyewa</th>
                    <th className="py-2.5 px-4">No. Kamar</th>
                    <th className="py-2.5 px-4">Periode</th>
                    <th className="py-2.5 px-4">Metode</th>
                    <th className="py-2.5 px-4 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.pendapatanList.length === 0 ? (
                    <tr><td colSpan={6} className="py-4 px-4 text-center text-slate-500">Tidak ada transaksi pada periode ini.</td></tr>
                  ) : (
                    data.pendapatanList.map((p) => (
                      <tr key={p.id_pembayaran}>
                        <td className="py-2.5 px-4 text-slate-600">{formatDateId(p.tgl_bayar)}</td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{p.nama_penyewa}</td>
                        <td className="py-2.5 px-4">{p.no_kamar}</td>
                        <td className="py-2.5 px-4">{p.periode}</td>
                        <td className="py-2.5 px-4">{p.metode}</td>
                        <td className="py-2.5 px-4 text-right font-semibold text-emerald-700">{formatRupiah(p.jumlah_bayar)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h2 className="text-xs font-bold text-slate-700 uppercase">Tabel Daftar Tunggakan (Belum Lunas)</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">No. Tagihan</th>
                    <th className="py-2.5 px-4">Nama Penyewa</th>
                    <th className="py-2.5 px-4">No. Kamar</th>
                    <th className="py-2.5 px-4">Jatuh Tempo</th>
                    <th className="py-2.5 px-4">Nominal</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.daftarTunggakan.map((t) => (
                    <tr key={t.id_tagihan}>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-800">{t.no_tagihan}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{t.nama_penyewa}</td>
                      <td className="py-2.5 px-4">{t.no_kamar}</td>
                      <td className="py-2.5 px-4 text-slate-600">{formatDateId(t.tgl_jatuh_tempo)}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{formatRupiah(t.nominal)}</td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                          {t.status_tagihan}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
