'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import FormDialog from '@/components/FormDialog';
import { Kamar, Penyewa, Tarif } from '@/lib/types';
import { formatDateId, formatRupiah, diffDays } from '@/lib/format';
import { Plus, ArrowRightLeft, LogOut as ExitIcon, X } from 'lucide-react';

interface SewaView {
  id_sewa: number;
  id_penyewa: number;
  id_kamar: number;
  id_tarif: number;
  tgl_mulai: string;
  tgl_berakhir: string;
  status_sewa: string;
  tgl_keluar: string | null;
  keputusan_sisa_sewa: string | null;
  catatan_keputusan: string | null;
  nama_penyewa: string;
  no_kamar: string;
  periode: string;
  nominal_tarif: number;
  tagihan_belum_lunas: number;
}

export default function PenyewaanPage() {
  const [sewaList, setSewaList] = useState<SewaView[]>([]);
  const [kamarKosong, setKamarKosong] = useState<Kamar[]>([]);
  const [penyewaList, setPenyewaList] = useState<Penyewa[]>([]);
  const [tarifList, setTarifList] = useState<Tarif[]>([]);
  const [filterPeriode, setFilterPeriode] = useState<'Semua' | 'Bulan' | 'Semester' | 'Tahun'>('Semua');

  const [mode, setMode] = useState<'none' | 'baru' | 'pindah' | 'akhiri'>('none');
  const [selectedSewa, setSelectedSewa] = useState<SewaView | null>(null);

  // Form Sewa Baru
  const [idPenyewa, setIdPenyewa] = useState('');
  const [idKamar, setIdKamar] = useState('');
  const [idTarif, setIdTarif] = useState('');
  const [tglMulai, setTglMulai] = useState(new Date().toISOString().slice(0, 10));

  // Form Pindah Kamar
  const [idKamarTujuan, setIdKamarTujuan] = useState('');
  const [tglPindah, setTglPindah] = useState(new Date().toISOString().slice(0, 10));

  // Form Akhiri Sewa
  const [tglKeluar, setTglKeluar] = useState(new Date().toISOString().slice(0, 10));
  const [keputusan, setKeputusan] = useState('Tidak Ada Pengembalian (AB-07)');
  const [catatan, setCatatan] = useState('');

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const res = await fetch('/api/sewa', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memuat data penyewaan (HTTP ${res.status}).`);
        return;
      }
      setSewaList(json?.sewa || []);
      setKamarKosong(json?.kamarKosong || []);
      setPenyewaList(json?.penyewa || []);
      setTarifList(json?.tarif || []);
      if (json?.tarif?.length > 0 && !idTarif) setIdTarif(String(json.tarif[0].id_tarif));
    } catch {
      setErr('Gagal terhubung ke server saat memuat data penyewaan.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCatatSewa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/sewa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'catat_sewa',
        id_penyewa: idPenyewa,
        id_kamar: idKamar,
        id_tarif: idTarif,
        tgl_mulai: tglMulai,
      }),
    });
    const json = await res.json();
    if (!res.ok) return setErr(json.error);
    setMsg(`Sewa berhasil dicatat dan tagihan ${json.tagihan.no_tagihan} otomatis diterbitkan.`);
    setMode('none');
    load();
  };

  const handlePindahKamar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSewa) return;
    setMsg('');
    setErr('');
    const res = await fetch('/api/sewa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'pindah_kamar',
        id_sewa: selectedSewa.id_sewa,
        id_kamar_tujuan: idKamarTujuan,
        tgl_pindah: tglPindah,
      }),
    });
    const json = await res.json();
    if (!res.ok) return setErr(json.error);
    setMsg(`Perpindahan kamar untuk ${selectedSewa.nama_penyewa} berhasil dicatat tanpa tagihan baru.`);
    setMode('none');
    load();
  };

  const handleAkhiriSewa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSewa) return;
    setMsg('');
    setErr('');
    const res = await fetch('/api/sewa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'akhiri_sewa',
        id_sewa: selectedSewa.id_sewa,
        tgl_keluar: tglKeluar,
        keputusan_sisa_sewa: keputusan,
        catatan_keputusan: catatan,
      }),
    });
    const json = await res.json();
    if (!res.ok) return setErr(json.error);
    setMsg(`Sewa ${selectedSewa.nama_penyewa} telah diakhiri (sisa ${json.sisaHari} hari). Kamar kembali berstatus Kosong.`);
    setMode('none');
    load();
  };

  const filtered = sewaList.filter(
    (s) => filterPeriode === 'Semua' || s.periode === filterPeriode
  );

  const sisaHariPreview = selectedSewa
    ? Math.max(0, diffDays(tglKeluar, selectedSewa.tgl_berakhir))
    : 0;

  return (
    <AppShell
      title="Pengelolaan Penyewaan"
      subtitle="Catat sewa baru, perpindahan kamar tanpa tagihan baru, dan pengakhiran sewa lebih awal"
    >
      {msg && <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{msg}</div>}
      {err && <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['Semua', 'Bulan', 'Semester', 'Tahun'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setFilterPeriode(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                filterPeriode === p ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {p === 'Semua' ? 'Semua Periode' : p}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            setMode('baru');
            setErr('');
          }}
          className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Catat Sewa Baru</span>
        </button>
      </div>

      {/* Form Sewa Baru */}
      {mode === 'baru' && (
        <FormDialog label="Sewa baru" error={err} onDismiss={() => setMode('none')}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">Formulir Sewa Baru (Otomatis Terbitkan Tagihan)</h2>
            <button onClick={() => setMode('none')} aria-label="Tutup formulir" className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
          </div>
          <form onSubmit={handleCatatSewa} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Penyewa</label>
              <select value={idPenyewa} onChange={(e) => setIdPenyewa(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required>
                <option value="">-- Pilih Penyewa --</option>
                {penyewaList.map((p) => (
                  <option key={p.id_penyewa} value={p.id_penyewa}>{p.nama} ({p.no_hp})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kamar Kosong</label>
              <select value={idKamar} onChange={(e) => setIdKamar(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required>
                <option value="">-- Pilih Kamar Kosong --</option>
                {kamarKosong.map((k) => (
                  <option key={k.id_kamar} value={k.id_kamar}>{k.no_kamar} ({k.ukuran})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Periode & Tarif Sewa</label>
              <select value={idTarif} onChange={(e) => setIdTarif(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required>
                {tarifList.map((t) => (
                  <option key={t.id_tarif} value={t.id_tarif}>{t.periode} — {formatRupiah(t.nominal)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Mulai Sewa</label>
              <input type="date" value={tglMulai} onChange={(e) => setTglMulai(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button type="button" onClick={() => setMode('none')} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300">Batal</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white">Simpan Sewa & Terbitkan Tagihan</button>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Form Pindah Kamar */}
      {mode === 'pindah' && selectedSewa && (
        <FormDialog label="Perpindahan kamar" error={err} onDismiss={() => setMode('none')}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Perpindahan Kamar — {selectedSewa.nama_penyewa} ({selectedSewa.no_kamar})</h2>
            <button onClick={() => setMode('none')} aria-label="Tutup formulir" className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
          </div>
          <p className="text-xs text-slate-500 mb-4">Perpindahan ke kamar kosong dilakukan tanpa penerbitan tagihan baru selama masa sewa berjalan.</p>
          <form onSubmit={handlePindahKamar} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Kamar Tujuan (Hanya Kamar Kosong)</label>
              <select value={idKamarTujuan} onChange={(e) => setIdKamarTujuan(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required>
                <option value="">-- Pilih Kamar Kosong --</option>
                {kamarKosong.map((k) => (
                  <option key={k.id_kamar} value={k.id_kamar}>{k.no_kamar} ({k.ukuran})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Efektif Pindah</label>
              <input type="date" value={tglPindah} onChange={(e) => setTglPindah(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button type="button" onClick={() => setMode('none')} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300">Batal</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white">Simpan Perpindahan</button>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Form Akhiri Sewa Lebih Awal */}
      {mode === 'akhiri' && selectedSewa && (
        <FormDialog label="Pengakhiran sewa" error={err} onDismiss={() => setMode('none')}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Pengakhiran Sewa Lebih Awal — {selectedSewa.nama_penyewa} ({selectedSewa.no_kamar})</h2>
            <button onClick={() => setMode('none')} aria-label="Tutup formulir" className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
          </div>
          {selectedSewa.tagihan_belum_lunas > 0 && (
            <div className="mb-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Peringatan: Penyewa ini masih memiliki {selectedSewa.tagihan_belum_lunas} tagihan belum lunas.
            </div>
          )}
          <form onSubmit={handleAkhiriSewa} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Keluar Penyewa</label>
              <input type="date" value={tglKeluar} onChange={(e) => setTglKeluar(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sisa Masa Sewa (Otomatis)</label>
              <div className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900">
                {sisaHariPreview} Hari (Berakhir: {formatDateId(selectedSewa.tgl_berakhir)})
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Keputusan Pemilik</label>
              <select value={keputusan} onChange={(e) => setKeputusan(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg">
                <option value="Tidak Ada Pengembalian (AB-07)">Tidak Ada Pengembalian</option>
                <option value="Pertimbangan Khusus Pemilik">Pertimbangan Khusus Pemilik</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Keputusan Pemilik</label>
              <input type="text" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Alasan atau kesepakatan khusus..." className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div className="sm:col-span-2 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">Tidak ada pengembalian yang dihitung otomatis oleh sistem.</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setMode('none')} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300">Batal</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white">Konfirmasi Akhiri Sewa</button>
              </div>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Daftar Sewa */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4">Nama Penyewa</th>
                <th className="py-3 px-4">Kamar</th>
                <th className="py-3 px-4">Periode Sewa</th>
                <th className="py-3 px-4">Mulai – Berakhir</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.id_sewa} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-900">{s.nama_penyewa}</td>
                  <td className="py-3 px-4 font-bold text-slate-700">{s.no_kamar}</td>
                  <td className="py-3 px-4 text-slate-600">{s.periode} ({formatRupiah(s.nominal_tarif)})</td>
                  <td className="py-3 px-4 text-slate-600">{formatDateId(s.tgl_mulai)} – {formatDateId(s.tgl_berakhir)}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      s.status_sewa === 'Aktif' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {s.status_sewa}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {s.status_sewa === 'Aktif' ? (
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => { setSelectedSewa(s); setMode('pindah'); setErr(''); }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium"
                        >
                          <ArrowRightLeft className="w-3 h-3" />
                          <span>Pindah</span>
                        </button>
                        <button
                          onClick={() => { setSelectedSewa(s); setMode('akhiri'); setErr(''); }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-red-200 hover:bg-red-50 text-red-700 font-medium"
                        >
                          <ExitIcon className="w-3 h-3" />
                          <span>Akhiri</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400">{s.keputusan_sisa_sewa || '-'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
