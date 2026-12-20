'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import FormDialog from '@/components/FormDialog';
import { Penyewa } from '@/lib/types';
import { Plus, Search, Edit2, X } from 'lucide-react';

export default function PenyewaPage() {
  const [list, setList] = useState<Penyewa[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Penyewa | null>(null);

  const [nama, setNama] = useState('');
  const [noHp, setNoHp] = useState('');
  const [identitas, setIdentitas] = useState('');
  const [alamatAsal, setAlamatAsal] = useState('');
  const [kontakDarurat, setKontakDarurat] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const res = await fetch('/api/penyewa', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memuat data penyewa (HTTP ${res.status}).`);
        return;
      }
      setList(json?.penyewa || []);
    } catch {
      setErr('Gagal terhubung ke server saat memuat data penyewa.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setNama('');
    setNoHp('');
    setIdentitas('');
    setAlamatAsal('');
    setKontakDarurat('');
    setShowForm(true);
    setErr('');
  };

  const openEdit = (p: Penyewa) => {
    setEditing(p);
    setNama(p.nama);
    setNoHp(p.no_hp);
    setIdentitas(p.identitas);
    setAlamatAsal(p.alamat_asal || '');
    setKontakDarurat(p.kontak_darurat || '');
    setShowForm(true);
    setErr('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const method = editing ? 'PUT' : 'POST';
    const payload = editing
      ? { id_penyewa: editing.id_penyewa, nama, no_hp: noHp, identitas, alamat_asal: alamatAsal, kontak_darurat: kontakDarurat }
      : { nama, no_hp: noHp, identitas, alamat_asal: alamatAsal, kontak_darurat: kontakDarurat };

    const res = await fetch('/api/penyewa', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Gagal menyimpan data penyewa.');
      return;
    }
    setMsg(editing ? 'Data penyewa berhasil diperbarui.' : 'Penyewa baru berhasil ditambahkan.');
    setShowForm(false);
    load();
  };

  const filtered = list.filter(
    (p) =>
      p.nama.toLowerCase().includes(search.toLowerCase()) ||
      p.no_hp.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell
      title="Pengelolaan Penyewa"
      subtitle="Mencatat, melihat, dan memperbarui identitas penyewa Kos Nabila"
    >
      {msg && <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{msg}</div>}
      {err && <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama penyewa atau nomor kontak..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <button
          onClick={openAdd}
          className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Penyewa</span>
        </button>
      </div>

      {showForm && (
        <FormDialog label="Data penyewa" error={err} onDismiss={() => setShowForm(false)}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">
              {editing ? `Edit Identitas: ${editing.nama}` : 'Formulir Identitas Penyewa Baru'}
            </h2>
            <button onClick={() => setShowForm(false)} aria-label="Tutup formulir" className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap (sesuai KTP)</label>
              <input
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Kontak (WhatsApp/HP)</label>
              <input
                type="text"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="0812-3456-7890"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Identitas (NIK / SIM)</label>
              <input
                type="text"
                value={identitas}
                onChange={(e) => setIdentitas(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kontak Darurat</label>
              <input
                type="text"
                value={kontakDarurat}
                onChange={(e) => setKontakDarurat(e.target.value)}
                placeholder="Nama & nomor telepon keluarga"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Asal</label>
              <input
                type="text"
                value={alamatAsal}
                onChange={(e) => setAlamatAsal(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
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
                Simpan
              </button>
            </div>
          </form>
        </FormDialog>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4">Nama Penyewa</th>
                <th className="py-3 px-4">Nomor Kontak</th>
                <th className="py-3 px-4">NIK / Identitas</th>
                <th className="py-3 px-4">Alamat Asal</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id_penyewa} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-900">{p.nama}</td>
                  <td className="py-3 px-4 text-slate-600">{p.no_hp}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{p.identitas ? '•••• ' + p.identitas.slice(-4) : '-'}</td>
                  <td className="py-3 px-4 text-slate-600">{p.alamat_asal || '-'}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => openEdit(p)}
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
      </div>
    </AppShell>
  );
}
