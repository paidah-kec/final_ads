'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import FormDialog from '@/components/FormDialog';
import { formatDateId, formatRupiah } from '@/lib/format';
import { Copy, Check, Plus, MessageSquare, Save } from 'lucide-react';

interface TagihanView {
  id_tagihan: number;
  no_tagihan: string;
  id_sewa: number;
  tgl_terbit: string;
  tgl_jatuh_tempo: string;
  nominal: number;
  status_tagihan: 'Terbit' | 'JatuhTempo' | 'Lunas' | 'Menunggak';
  sudah_diingatkan?: boolean;
  nama_penyewa: string;
  no_hp: string;
  no_kamar: string;
  teks_pengingat: string;
}

export default function TagihanPage() {
  const [list, setList] = useState<TagihanView[]>([]);
  const [sewaAktif, setSewaAktif] = useState<Array<{ id_sewa: number; nama_penyewa: string; no_kamar: string; nominal: number }>>([]);
  const [batasHari, setBatasHari] = useState(7);
  const [filter, setFilter] = useState<'Semua' | 'Terbit' | 'JatuhTempo' | 'Lunas' | 'Menunggak'>('Semua');
  const [selectedTeks, setSelectedTeks] = useState('');
  const [copied, setCopied] = useState(false);

  const [showTerbit, setShowTerbit] = useState(false);
  const [idSewa, setIdSewa] = useState('');
  const [tglJatuhTempo, setTglJatuhTempo] = useState(new Date().toISOString().slice(0, 10));

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const res = await fetch('/api/tagihan');
    if (res.ok) {
      const json = await res.json();
      setList(json.tagihan);
      setBatasHari(json.batas_hari_menunggak);
      setSewaAktif(json.sewaAktif);
      if (json.tagihan.length > 0 && !selectedTeks) {
        const target = json.tagihan.find((t: TagihanView) => t.status_tagihan !== 'Lunas') || json.tagihan[0];
        setSelectedTeks(target.teks_pengingat);
      }
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCopy = async () => {
    if (!selectedTeks) return;
    await navigator.clipboard.writeText(selectedTeks);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTerbitkan = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/tagihan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'terbitkan', id_sewa: idSewa, tgl_jatuh_tempo: tglJatuhTempo }),
    });
    const json = await res.json();
    if (!res.ok) return setErr(json.error);
    setMsg(`Tagihan ${json.tagihan.no_tagihan} berhasil diterbitkan.`);
    setShowTerbit(false);
    load();
  };

  const handleStatusChange = async (id_tagihan: number, status_tagihan: string) => {
    setMsg('');
    setErr('');
    const res = await fetch('/api/tagihan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ubah_status', id_tagihan, status_tagihan }),
    });
    if (res.ok) {
      setMsg('Status tagihan diperbarui.');
      load();
    }
  };

  const handleSimpanBatas = async () => {
    setMsg('');
    setErr('');
    const res = await fetch('/api/tagihan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ubah_batas', batas_hari_menunggak: batasHari }),
    });
    const json = await res.json();
    if (!res.ok) return setErr(json.error);
    setMsg('Batas hari menunggak berhasil disimpan.');
  };

  const filtered = list.filter((t) => filter === 'Semua' || t.status_tagihan === filter);

  const badgeClass = (st: string) => {
    if (st === 'Lunas') return 'bg-emerald-50 text-emerald-700';
    if (st === 'JatuhTempo') return 'bg-amber-50 text-amber-700';
    if (st === 'Menunggak') return 'bg-red-50 text-red-700';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <AppShell
      title="Pengelolaan Tagihan"
      subtitle="Terbitkan tagihan, pantau status, siapkan teks pengingat WhatsApp, dan atur batas hari menunggak"
    >
      {msg && <div role="status" className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{msg}</div>}
      {err && <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['Semua', 'Terbit', 'JatuhTempo', 'Lunas', 'Menunggak'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                filter === st ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st === 'JatuhTempo' ? 'Jatuh Tempo' : st}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowTerbit(!showTerbit)}
          className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Terbitkan Tagihan</span>
        </button>
      </div>

      {showTerbit && (
        <FormDialog label="Terbitkan tagihan" error={err} onDismiss={() => setShowTerbit(false)}><h2 className="font-bold text-forest mb-4">Terbitkan tagihan</h2>
        <form onSubmit={handleTerbitkan} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Sewa Aktif</label>
            <select value={idSewa} onChange={(e) => setIdSewa(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required>
              <option value="">-- Pilih Sewa --</option>
              {sewaAktif.map((s) => (
                <option key={s.id_sewa} value={s.id_sewa}>{s.no_kamar} — {s.nama_penyewa} ({formatRupiah(s.nominal)})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Jatuh Tempo</label>
            <input type="date" value={tglJatuhTempo} onChange={(e) => setTglJatuhTempo(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" required />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white">Terbitkan</button>
            <button type="button" onClick={() => setShowTerbit(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300">Batal</button>
          </div>
        </form></FormDialog>
      )}

      {/* Daftar Tagihan */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4">No. Tagihan</th>
                <th className="py-3 px-4">Nama Penyewa</th>
                <th className="py-3 px-4">Kamar</th>
                <th className="py-3 px-4">Nominal</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((t) => (
                <tr key={t.id_tagihan} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900">{t.no_tagihan}</td>
                  <td className="py-3 px-4 text-slate-700">{t.nama_penyewa}</td>
                  <td className="py-3 px-4 font-semibold text-slate-700">{t.no_kamar}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900">{formatRupiah(t.nominal)}</td>
                  <td className="py-3 px-4 text-slate-600">{formatDateId(t.tgl_jatuh_tempo)}</td>
                  <td className="py-3 px-4">
                    <select
                      value={t.status_tagihan}
                      onChange={(e) => handleStatusChange(t.id_tagihan, e.target.value)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold border border-slate-200 ${badgeClass(t.status_tagihan)}`}
                    >
                      <option value="Terbit">Terbit</option>
                      <option value="JatuhTempo">Jatuh Tempo</option>
                      <option value="Menunggak">Menunggak</option>
                      <option value="Lunas">Lunas</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedTeks(t.teks_pengingat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>Siapkan Pengingat</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pengingat WhatsApp & Batas Hari Menunggak */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Kotak Teks Pengingat WhatsApp</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">Pengelola</span>
          </div>
          <textarea
            rows={4}
            value={selectedTeks}
            onChange={(e) => setSelectedTeks(e.target.value)}
            className="w-full p-3 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-800 mb-3"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              Sistem hanya menyiapkan teks pengingat WhatsApp. Pengiriman dilakukan manual oleh pengelola.
            </span>
            <button
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin!' : 'Salin Teks'}</span>
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Batas Hari Menunggak</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-900 text-white">Khusus Pemilik</span>
          </div>
          <p className="text-xs text-slate-600 mb-3">
            Tagihan berstatus Jatuh Tempo ditandai Menunggak setelah melewati batas hari ini dan penyewa sudah diingatkan. Tidak ada denda otomatis.
          </p>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={1}
              value={batasHari}
              onChange={(e) => setBatasHari(Number(e.target.value))}
              className="w-24 px-3 py-2 text-sm font-semibold border border-slate-300 rounded-lg"
            />
            <span className="text-xs text-slate-600">hari setelah jatuh tempo</span>
          </div>
          <button
            onClick={handleSimpanBatas}
            className="mt-4 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
}
