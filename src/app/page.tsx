'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { formatRupiah } from '@/lib/format';
import Link from 'next/link';
import { BedDouble, CheckCircle2, DoorOpen, Shield, Database, Save } from 'lucide-react';
import { Pengaturan, Tarif, Peran } from '@/lib/types';

interface DashboardData {
  ringkasan: {
    totalKamar: number;
    kamarTerisi: number;
    kamarKosong: number;
    tagihanLunas: number;
    tagihanMenungguCount: number;
    totalTertagihMenunggu: number;
  };
  tarif: Tarif[];
  pengaturan: Pengaturan;
  pengguna: Array<{
    id_pengguna: number;
    username: string;
    nama_lengkap: string;
    peran: Peran;
    aktif: boolean;
  }>;
  backups: string[];
  lastBackupDate?: string;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [peran, setPeran] = useState<Peran>('Pengelola');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const router = useRouter();

  const loadData = async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.user.peran === 'Penyewa') {
          router.replace('/tagihan-saya');
          return;
        }
        setPeran(meData.user.peran);
      }

      const res = await fetch('/api/hak-akses', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErr(json?.error || `Gagal memuat data dashboard (HTTP ${res.status}).`);
        return;
      }
      setData(json);
    } catch {
      setErr('Gagal terhubung ke server saat memuat dashboard.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveHakAkses = async () => {
    if (!data) return;
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/hak-akses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({
          action: 'update_hak_akses',
          ...data.pengaturan,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) setErr(json?.error || `Gagal menyimpan hak akses (HTTP ${res.status}).`);
      else {
        setMsg('Pengaturan hak akses berhasil disimpan.');
        await loadData();
      }
    } catch {
      setErr('Gagal terhubung ke server saat menyimpan hak akses.');
    }
  };

  const handleBackup = async () => {
    setMsg('');
    setErr('');
    try {
      const res = await fetch('/api/hak-akses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ action: 'backup_now' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) setErr(json?.error || `Gagal membuat cadangan data (HTTP ${res.status}).`);
      else {
        setMsg(`Cadangan data berhasil dibuat di Firestore: ${json.filename}`);
        await loadData();
      }
    } catch {
      setErr('Gagal terhubung ke server saat mencadangkan data.');
    }
  };

  return (
    <AppShell
      title="Dashboard dan Hak Akses"
      subtitle="Ringkasan ketersediaan kamar, tagihan, tarif, dan kontrol peran sistem"
    >
      {msg && (
        <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {err}
        </div>
      )}

      {!data ? (
        <div className="text-sm text-slate-500">Memuat ringkasan...</div>
      ) : (
        <div className="space-y-6">
          {/* Ringkasan Kamar */}
          <section className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-5">
            <div className="rounded-xl bg-forest text-white p-6 sm:p-7 flex flex-col sm:flex-row gap-6 items-center justify-between">
              <div className="flex-1 w-full">
                <p className="text-sm text-sage font-medium">Tingkat hunian</p>
                <p className="text-5xl font-bold tracking-tight mt-2 tabular-nums">{Math.round(data.ringkasan.kamarTerisi / Math.max(1, data.ringkasan.totalKamar) * 100)}<span className="text-3xl">%</span></p>
                <p className="mt-2 text-sm text-sage">{data.ringkasan.kamarTerisi} dari {data.ringkasan.totalKamar} kamar terisi</p>
                <Link href="/kamar" className="inline-flex mt-5 text-sm font-semibold text-forest bg-sage hover:bg-white rounded-lg px-4 py-2">Lihat kamar <span aria-hidden="true" className="ml-2">→</span></Link>
              </div>
              <div className="w-32 h-32 shrink-0 rounded-full grid place-items-center" role="img" aria-label={`${data.ringkasan.kamarTerisi} kamar terisi, ${data.ringkasan.kamarKosong} kamar kosong`} style={{background: `conic-gradient(#D4B483 0% ${data.ringkasan.kamarTerisi / Math.max(1,data.ringkasan.totalKamar)*100}%, #347A65 0)`}}>
                <div className="w-[104px] h-[104px] bg-forest rounded-full grid place-items-center"><BedDouble className="w-9 h-9 text-sage"/></div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                {label:'Total kamar', value:data.ringkasan.totalKamar, icon:BedDouble, bg:'bg-white'},
                {label:'Kamar kosong', value:data.ringkasan.kamarKosong, icon:DoorOpen, bg:'bg-sage'},
                {label:'Tagihan lunas', value:data.ringkasan.tagihanLunas, icon:CheckCircle2, bg:'bg-white'},
                {label:'Belum lunas', value:data.ringkasan.tagihanMenungguCount, icon:Shield, bg:'bg-white'},
              ].map(item => <div key={item.label} className={`rounded-xl border border-slate-200 p-4 flex flex-col gap-2 ${item.bg}`}>
                <item.icon className="w-5 h-5 text-forest"/><p className="text-sm text-slate-700">{item.label}</p><p className="text-3xl text-forest font-bold tabular-nums">{item.value}</p>
              </div>)}
            </div>
          </section>

          {/* Tarif & Tagihan + Hak Akses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-wrap gap-2 items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900">Ringkasan Tagihan & Skema Tarif</h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                  Tanpa Deposit
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                {data.tarif.map((t) => (
                  <div key={t.id_tarif} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Tarif {t.periode}</p>
                    <p className="text-sm font-bold text-slate-900 mt-1">{formatRupiah(t.nominal)}</p>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap justify-between gap-2">
                <span>
                  Status Tagihan: <strong>{data.ringkasan.tagihanLunas} Lunas</strong> ·{' '}
                  <strong>{data.ringkasan.tagihanMenungguCount} Menunggu Pembayaran</strong>
                </span>
                <span className="font-semibold text-slate-900">
                  Total Tertagih: {formatRupiah(data.ringkasan.totalTertagihMenunggu)}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-wrap gap-2 items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-900">Hak Akses Pemilik</h2>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-900 text-white font-medium">
                  Khusus Pemilik
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-700">Izinkan Pengelola ubah tarif sewa</span>
                  <input
                    type="checkbox"
                    disabled={peran !== 'Pemilik'}
                    checked={Boolean(data.pengaturan.izinkan_pengelola_ubah_tarif)}
                    onChange={(e) =>
                      setData({
                        ...data,
                        pengaturan: { ...data.pengaturan, izinkan_pengelola_ubah_tarif: e.target.checked },
                      })
                    }
                    className="w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-700">Izinkan Pengelola tambah data penyewa</span>
                  <input
                    type="checkbox"
                    disabled={peran !== 'Pemilik'}
                    checked={Boolean(data.pengaturan.izinkan_pengelola_tambah_penyewa)}
                    onChange={(e) =>
                      setData({
                        ...data,
                        pengaturan: { ...data.pengaturan, izinkan_pengelola_tambah_penyewa: e.target.checked },
                      })
                    }
                    className="w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200">
                  <span className="text-xs text-slate-700">Batasi penghapusan data tagihan</span>
                  <input
                    type="checkbox"
                    disabled={peran !== 'Pemilik'}
                    checked={Boolean(data.pengaturan.batasi_penghapusan_tagihan)}
                    onChange={(e) =>
                      setData({
                        ...data,
                        pengaturan: { ...data.pengaturan, batasi_penghapusan_tagihan: e.target.checked },
                      })
                    }
                    className="w-4 h-4"
                  />
                </label>
              </div>

              {peran === 'Pemilik' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={saveHakAkses}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Hak Akses</span>
                  </button>
                  <button
                    onClick={handleBackup}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>Cadangkan Data Sekarang</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Daftar Pengguna */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Daftar Akun Pengguna Sistem</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Username</th>
                    <th className="py-2 pr-4">Nama Lengkap</th>
                    <th className="py-2 pr-4">Peran</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.pengguna.map((u) => (
                    <tr key={u.id_pengguna}>
                      <td className="py-2.5 pr-4 font-mono text-slate-700">{u.username}</td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{u.nama_lengkap}</td>
                      <td className="py-2.5 pr-4">{u.peran}</td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                          {u.aktif ? 'Aktif' : 'Nonaktif'}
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
