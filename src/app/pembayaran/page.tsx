'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatDateId, formatRupiah } from '@/lib/format';
import { AlertTriangle, CheckCircle2, CreditCard } from 'lucide-react';

interface TagihanItem {
  id_tagihan: number;
  no_tagihan: string;
  nominal: number;
  status_tagihan: string;
  nama_penyewa: string;
  no_kamar: string;
}

interface PembayaranItem {
  id_pembayaran: number;
  no_tagihan: string;
  nama_penyewa: string;
  no_kamar: string;
  tgl_bayar: string;
  jumlah_bayar: number;
  metode: string;
  bukti_bayar: string | null;
}

export default function PembayaranPage() {
  const [tagihanList, setTagihanList] = useState<TagihanItem[]>([]);
  const [pembayaranList, setPembayaranList] = useState<PembayaranItem[]>([]);

  const [idTagihan, setIdTagihan] = useState('');
  const [jumlahBayar, setJumlahBayar] = useState('');
  const [metode, setMetode] = useState<'Tunai' | 'Transfer'>('Tunai');
  const [tglBayar, setTglBayar] = useState(new Date().toISOString().slice(0, 10));
  const [buktiBayar, setBuktiBayar] = useState('');

  const [msg, setMsg] = useState('');
  const [warn, setWarn] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const res = await fetch('/api/pembayaran', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memuat data pembayaran (HTTP ${res.status}).`);
        return;
      }
      setTagihanList(json?.tagihan || []);
      setPembayaranList(json?.pembayaran || []);
    } catch {
      setErr('Gagal terhubung ke server saat memuat data pembayaran.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectedTagihan = tagihanList.find((t) => String(t.id_tagihan) === idTagihan);
  const belumLunas = tagihanList.filter((t) => t.status_tagihan !== 'Lunas');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setWarn('');
    setErr('');

    const res = await fetch('/api/pembayaran', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id_tagihan: idTagihan,
        tgl_bayar: tglBayar,
        jumlah_bayar: Number(jumlahBayar),
        metode,
        bukti_bayar: buktiBayar,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Gagal mencatat pembayaran.');
      return;
    }

    if (json.isLunas) {
      setMsg(`Pembayaran penuh untuk tagihan ${selectedTagihan?.no_tagihan} berhasil disimpan. Status tagihan diperbarui menjadi Lunas.`);
    } else {
      setWarn(`Pembayaran (${formatRupiah(Number(jumlahBayar))}) kurang dari nominal tagihan (${formatRupiah(selectedTagihan?.nominal || 0)}). Status tagihan belum berubah menjadi Lunas.`);
    }

    setIdTagihan('');
    setJumlahBayar('');
    setBuktiBayar('');
    load();
  };

  return (
    <AppShell
      title="Pencatatan Pembayaran"
      subtitle="Catat pembayaran sewa dalam maksimal 5 langkah"
    >
      {msg && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{msg}</span>
        </div>
      )}
      {warn && (
        <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{warn}</span>
        </div>
      )}
      {err && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4" />
            <span>Formulir Pencatatan Pembayaran Sewa</span>
          </h2>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
            Maks. 5 Langkah · Target ≤ 2 Menit
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Langkah 1 */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Langkah 1 — Pilih Tagihan yang Akan Dibayar
            </label>
            <select
              value={idTagihan}
              onChange={(e) => {
                setIdTagihan(e.target.value);
                const found = belumLunas.find((t) => String(t.id_tagihan) === e.target.value);
                if (found) setJumlahBayar(String(found.nominal));
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              required
            >
              <option value="">-- Pilih Tagihan Belum Lunas --</option>
              {belumLunas.map((t) => (
                <option key={t.id_tagihan} value={t.id_tagihan}>
                  {t.no_tagihan} — {t.nama_penyewa} ({t.no_kamar}) — {formatRupiah(t.nominal)} [{t.status_tagihan}]
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Pencegahan ganda: tagihan berstatus Lunas dinonaktifkan dari pilihan.
            </p>
          </div>

          {/* Langkah 2 */}
          {selectedTagihan && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-500">Nama Penyewa:</span>
                <p className="font-bold text-slate-900">{selectedTagihan.nama_penyewa}</p>
              </div>
              <div>
                <span className="text-slate-500">Nomor Kamar:</span>
                <p className="font-bold text-slate-900">{selectedTagihan.no_kamar}</p>
              </div>
              <div>
                <span className="text-slate-500">Nominal Tagihan:</span>
                <p className="font-bold text-emerald-700">{formatRupiah(selectedTagihan.nominal)}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Langkah 2 — Jumlah Pembayaran (Rp)
              </label>
              <input
                type="number"
                min={1}
                value={jumlahBayar}
                onChange={(e) => setJumlahBayar(e.target.value)}
                placeholder="500000"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Langkah 3 — Pilih Metode Pembayaran
              </label>
              <div className="flex gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="radio"
                    name="metode"
                    checked={metode === 'Tunai'}
                    onChange={() => setMetode('Tunai')}
                  />
                  <span>Tunai (bukti opsional)</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="radio"
                    name="metode"
                    checked={metode === 'Transfer'}
                    onChange={() => setMetode('Transfer')}
                  />
                  <span>Transfer (bukti wajib)</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Langkah 4 — Tanggal Pembayaran
              </label>
              <input
                type="date"
                value={tglBayar}
                onChange={(e) => setTglBayar(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor Referensi / Nama File Bukti {metode === 'Transfer' ? '(Wajib)' : '(Opsional)'}
              </label>
              <input
                type="text"
                value={buktiBayar}
                onChange={(e) => setBuktiBayar(e.target.value)}
                placeholder="Contoh: bukti_trf_k05_des2026.jpg"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required={metode === 'Transfer'}
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-200">
            <span className="text-[11px] text-slate-500">
              Langkah 5 — Periksa kembali nominal, tanggal, dan bukti sebelum menyimpan.
            </span>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
            >
              Simpan Pembayaran
            </button>
          </div>
        </form>
      </div>

      {/* Riwayat Pembayaran Terbaru */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-bold text-slate-700 uppercase">Riwayat Pembayaran Tercatat</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-4">No. Tagihan</th>
                <th className="py-2.5 px-4">Penyewa (Kamar)</th>
                <th className="py-2.5 px-4">Metode</th>
                <th className="py-2.5 px-4">Jumlah</th>
                <th className="py-2.5 px-4">Bukti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pembayaranList.map((p) => (
                <tr key={p.id_pembayaran}>
                  <td className="py-2.5 px-4 text-slate-600">{formatDateId(p.tgl_bayar)}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-800">{p.no_tagihan}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{p.nama_penyewa} ({p.no_kamar})</td>
                  <td className="py-2.5 px-4">{p.metode}</td>
                  <td className="py-2.5 px-4 font-semibold text-emerald-700">{formatRupiah(p.jumlah_bayar)}</td>
                  <td className="py-2.5 px-4 text-slate-500">{p.bukti_bayar || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
