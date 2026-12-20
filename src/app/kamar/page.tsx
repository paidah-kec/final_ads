'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import FormDialog from '@/components/FormDialog';
import { Kamar, Tarif } from '@/lib/types';
import { formatRupiah } from '@/lib/format';
import { Plus, Search, Edit2, X, LayoutGrid, List, DoorOpen } from 'lucide-react';

export default function KamarPage() {
  const [kamarList, setKamarList] = useState<Kamar[]>([]);
  const [tarifList, setTarifList] = useState<Tarif[]>([]);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [filter, setFilter] = useState<'Semua' | 'Kosong' | 'Terisi'>('Semua');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Kamar | null>(null);

  const [noKamar, setNoKamar] = useState('');
  const [ukuran, setUkuran] = useState('3 x 5 meter');
  const [fasilitas, setFasilitas] = useState('Jendela, WC umum luar, parkir, air PDAM, listrik gratis');
  const [statusKamar, setStatusKamar] = useState<'Kosong' | 'Terisi'>('Kosong');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const res = await fetch('/api/kamar', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memuat data kamar (HTTP ${res.status}).`);
        return;
      }
      setKamarList(json?.kamar || []);
      setTarifList(json?.tarif || []);
    } catch {
      setErr('Gagal terhubung ke server saat memuat data kamar.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setNoKamar('');
    setUkuran('3 x 5 meter');
    setFasilitas('Jendela, WC umum luar, parkir, air PDAM, listrik gratis');
    setStatusKamar('Kosong');
    setShowForm(true);
    setErr('');
  };

  const openEdit = (k: Kamar) => {
    setEditing(k);
    setNoKamar(k.no_kamar);
    setUkuran(k.ukuran);
    setFasilitas(k.fasilitas);
    setStatusKamar(k.status_kamar);
    setShowForm(true);
    setErr('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const method = editing ? 'PUT' : 'POST';
    const payload = editing
      ? { id_kamar: editing.id_kamar, no_kamar: noKamar, ukuran, fasilitas, status_kamar: statusKamar }
      : { no_kamar: noKamar, ukuran, fasilitas, status_kamar: statusKamar };

    const res = await fetch('/api/kamar', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Gagal menyimpan data kamar.');
      return;
    }
    setMsg(editing ? 'Data kamar berhasil diperbarui.' : 'Kamar baru berhasil ditambahkan.');
    setShowForm(false);
    load();
  };

  const filtered = kamarList.filter((k) => {
    const matchStatus = filter === 'Semua' || k.status_kamar === filter;
    const matchSearch = k.no_kamar.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const countKosong = kamarList.filter((k) => k.status_kamar === 'Kosong').length;
  const countTerisi = kamarList.filter((k) => k.status_kamar === 'Terisi').length;
  const tarifText = tarifList.map((t) => `${formatRupiah(t.nominal)}/${t.periode.toLowerCase()}`).join(' · ');

  return (
    <AppShell
      title="Pengelolaan Kamar"
      subtitle="Kelola data kamar, ukuran, fasilitas, dan status ketersediaan Kos Nabila"
    >
      {msg && <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{msg}</div>}
      {err && <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor kamar (mis. K-01)..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['Semua', 'Kosong', 'Terisi'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                filter === st ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st} ({st === 'Semua' ? kamarList.length : st === 'Kosong' ? countKosong : countTerisi})
            </button>
          ))}
          <button
            onClick={openAdd}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Kamar</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
        <p className="text-sm text-slate-600">{filtered.length} kamar ditampilkan</p>
        <div className="flex bg-white rounded-lg border border-slate-200 p-1 gap-1" aria-label="Tampilan kamar">
          <button aria-label="Tampilan kartu" aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={`px-3 rounded-md flex gap-2 items-center text-sm ${view === 'grid' ? 'bg-forest text-white' : 'text-slate-600'}`}><LayoutGrid className="w-4 h-4"/>Grid</button>
          <button aria-label="Tampilan tabel" aria-pressed={view === 'list'} onClick={() => setView('list')} className={`px-3 rounded-md flex gap-2 items-center text-sm ${view === 'list' ? 'bg-forest text-white' : 'text-slate-600'}`}><List className="w-4 h-4"/>Tabel</button>
        </div>
      </div>
      {/* Form Modal / Panel */}
      {showForm && (
        <FormDialog label="Data kamar" error={err} onDismiss={() => setShowForm(false)}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">
              {editing ? `Edit Kamar ${editing.no_kamar}` : 'Tambah Kamar Baru'}
            </h2>
            <button onClick={() => setShowForm(false)} aria-label="Tutup formulir" className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Kamar</label>
              <input
                type="text"
                value={noKamar}
                onChange={(e) => setNoKamar(e.target.value)}
                placeholder="K-13"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ukuran Kamar</label>
              <input
                type="text"
                value={ukuran}
                onChange={(e) => setUkuran(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Ketersediaan</label>
              <select
                value={statusKamar}
                onChange={(e) => setStatusKamar(e.target.value as 'Kosong' | 'Terisi')}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              >
                <option value="Kosong">Kosong</option>
                <option value="Terisi">Terisi</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fasilitas</label>
              <input
                type="text"
                value={fasilitas}
                onChange={(e) => setFasilitas(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white"
              >
                Simpan Data Kamar
              </button>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Table / Cards */}
      {filtered.length === 0 ? <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-slate-600">Tidak ada kamar yang sesuai dengan pencarian.</div> : view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(k => <article key={k.id_kamar} className="room-card bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex justify-between items-start gap-3"><div className={`p-3 rounded-lg ${k.status_kamar === 'Kosong' ? 'bg-sage text-forest' : 'bg-slate-100 text-slate-600'}`}><DoorOpen className="w-6 h-6"/></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${k.status_kamar === 'Kosong' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>{k.status_kamar}</span></div>
            <h2 className="mt-4 text-xl font-bold text-forest">{k.no_kamar}</h2>
            <p className="text-sm text-slate-600">{k.ukuran}</p><p className="mt-2 text-xs text-slate-600 leading-relaxed">{k.fasilitas}</p>
            <div className="border-t border-slate-200 mt-4 pt-3 flex justify-between items-end gap-2"><div className="space-y-1">{tarifList.map(t => <p key={t.id_tarif} className="text-xs text-slate-600">{t.periode} <strong className="text-forest">{formatRupiah(t.nominal)}</strong></p>)}</div><button onClick={() => openEdit(k)} className="flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-sm"><Edit2 className="w-4 h-4"/>Edit</button></div>
          </article>)}
        </div>
      ) : <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4">No. Kamar</th>
                <th className="py-3 px-4">Ukuran</th>
                <th className="py-3 px-4">Fasilitas</th>
                <th className="py-3 px-4">Tarif (Bln / Smt / Thn)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((k) => (
                <tr key={k.id_kamar} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{k.no_kamar}</td>
                  <td className="py-3 px-4 text-slate-600">{k.ukuran}</td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs">{k.fasilitas}</td>
                  <td className="py-3 px-4 text-slate-600">{tarifText}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        k.status_kamar === 'Kosong'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {k.status_kamar}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => openEdit(k)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>}
    </AppShell>
  );
}
