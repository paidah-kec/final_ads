'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { formatDateId } from '@/lib/format';
import { Peran } from '@/lib/types';
import { Send } from 'lucide-react';

interface KendalaItem {
  id_kendala: number;
  judul: string;
  kategori_fasilitas: string;
  deskripsi: string;
  tgl_lapor: string;
  status_penanganan: 'Baru' | 'Diproses' | 'Selesai';
  nama_penyewa: string;
  no_kamar: string;
}

export default function KendalaPage() {
  const [list, setList] = useState<KendalaItem[]>([]);
  const [peran, setPeran] = useState<Peran>('Penyewa');

  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState('WC umum');
  const [deskripsi, setDeskripsi] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (meRes.ok) {
        const me = await meRes.json();
        setPeran(me.user.peran);
      }
      const res = await fetch('/api/kendala', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memuat laporan kendala (HTTP ${res.status}).`);
        return;
      }
      setList(json?.kendala || []);
    } catch {
      setErr('Gagal terhubung ke server saat memuat laporan kendala.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/kendala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ judul, kategori_fasilitas: kategori, deskripsi }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal mengirim laporan kendala (HTTP ${res.status}).`);
        return;
      }
      setMsg('Laporan kendala fasilitas berhasil dikirim dengan status Baru.');
      setJudul('');
      setDeskripsi('');
      await load();
    } catch {
      setErr('Gagal terhubung ke server saat mengirim laporan kendala.');
    }
  };

  const handleUpdateStatus = async (id_kendala: number, status_penanganan: string) => {
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/kendala', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ id_kendala, status_penanganan }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memperbarui status kendala (HTTP ${res.status}).`);
        await load();
        return;
      }
      setMsg('Status penanganan kendala diperbarui.');
      await load();
    } catch {
      setErr('Gagal terhubung ke server saat memperbarui status kendala.');
    }
  };

  const badgeClass = (st: string) => {
    if (st === 'Selesai') return 'bg-emerald-50 text-emerald-700';
    if (st === 'Diproses') return 'bg-amber-50 text-amber-700';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <AppShell
      title="Kendala Fasilitas"
      subtitle="Pelaporan kendala fasilitas umum oleh Penyewa dan pembaruan status penanganan oleh Pengelola"
    >
      {msg && <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{msg}</div>}
      {err && <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
        {(['Baru','Diproses','Selesai'] as const).map(status => <div key={status} className="bg-white rounded-xl border border-slate-200 p-3 sm:p-5"><p className="text-xs sm:text-sm text-slate-600">{status}</p><p className="text-3xl font-bold text-forest mt-1">{list.filter(k => k.status_penanganan === status).length}</p><div className={`h-1 w-10 rounded-full mt-3 ${status === 'Baru' ? 'bg-sage' : status === 'Diproses' ? 'bg-gold' : 'bg-jade'}`}/></div>)}
      </div>
      {peran === 'Penyewa' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">Formulir Laporan Kendala Fasilitas Umum</h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
              Khusus Penyewa
            </span>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Kendala</label>
              <input
                type="text"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Kran air WC umum lantai 1 bocor"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fasilitas Umum Terkait</label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              >
                <option value="WC umum">WC umum</option>
                <option value="Teras">Teras</option>
                <option value="Parkir & Listrik">Parkir & Listrik</option>
                <option value="Air PDAM">Air PDAM</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi Kendala</label>
              <textarea
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Jelaskan kondisi kendala dan lokasi tepatnya agar segera ditindaklanjuti oleh Pengelola..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim Laporan</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-700 uppercase">Daftar Laporan Kendala</h2>
          <span className="text-[11px] text-slate-500">
            {peran === 'Penyewa' ? 'Hanya laporan milik Anda' : 'Semua laporan penyewa'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-4">Judul & Deskripsi</th>
                <th className="py-2.5 px-4">Pelapor</th>
                <th className="py-2.5 px-4">Status Penanganan</th>
                {peran !== 'Penyewa' && <th className="py-2.5 px-4 text-right">Perbarui Status</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((k) => (
                <tr key={k.id_kendala}>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{formatDateId(k.tgl_lapor)}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{k.judul}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Fasilitas: {k.kategori_fasilitas} — {k.deskripsi}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{k.nama_penyewa} ({k.no_kamar})</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeClass(k.status_penanganan)}`}>
                      {k.status_penanganan}
                    </span>
                  </td>
                  {peran !== 'Penyewa' && (
                    <td className="py-3 px-4 text-right">
                      <select
                        value={k.status_penanganan}
                        onChange={(e) => handleUpdateStatus(k.id_kendala, e.target.value)}
                        className="px-2 py-1 text-xs border border-slate-300 rounded-md"
                      >
                        <option value="Baru">Baru</option>
                        <option value="Diproses">Diproses</option>
                        <option value="Selesai">Selesai</option>
                      </select>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
