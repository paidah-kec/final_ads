'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BedDouble,
  Users,
  FileText,
  Receipt,
  CreditCard,
  BarChart3,
  Wrench,
  LogOut,
  Menu,
  X,
  Building2,
} from 'lucide-react';
import { SessionUser } from '@/lib/types';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles: Array<'Pemilik' | 'Pengelola' | 'Penyewa'>;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard & Hak Akses', icon: <LayoutDashboard className="w-4 h-4" />, roles: ['Pemilik', 'Pengelola'] },
  { href: '/kamar', label: 'Pengelolaan Kamar', icon: <BedDouble className="w-4 h-4" />, roles: ['Pemilik', 'Pengelola'] },
  { href: '/penyewa', label: 'Data Penyewa', icon: <Users className="w-4 h-4" />, roles: ['Pemilik', 'Pengelola'] },
  { href: '/penyewaan', label: 'Pengelolaan Penyewaan', icon: <FileText className="w-4 h-4" />, roles: ['Pemilik', 'Pengelola'] },
  { href: '/tagihan', label: 'Pengelolaan Tagihan', icon: <Receipt className="w-4 h-4" />, roles: ['Pemilik', 'Pengelola'] },
  { href: '/pembayaran', label: 'Pencatatan Pembayaran', icon: <CreditCard className="w-4 h-4" />, roles: ['Pemilik', 'Pengelola'] },
  { href: '/laporan', label: 'Laporan Keuangan', icon: <BarChart3 className="w-4 h-4" />, roles: ['Pemilik'] },
  { href: '/tagihan-saya', label: 'Tagihan & Riwayat', icon: <Receipt className="w-4 h-4" />, roles: ['Penyewa'] },
  { href: '/kendala', label: 'Kendala Fasilitas', icon: <Wrench className="w-4 h-4" />, roles: ['Penyewa', 'Pengelola', 'Pemilik'] },
];

export default function AppShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('Unauthorized');
        return res.json();
      })
      .then((data) => {
        setUser(data.user);
        setLoading(false);
      })
      .catch(() => {
        router.replace('/login');
      });
  }, [router]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm text-slate-500">Memuat sistem Kos Nabila...</div>
      </div>
    );
  }

  if (!user) return null;

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.peran));

  const initials = user.nama_lengkap.split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const sidebar = (mobile: boolean) => (
    <aside className={`bg-forest text-white flex flex-col h-full ${mobile ? 'drawer-enter relative w-72 max-w-[85vw] z-50 shadow-xl' : 'fixed inset-y-0 left-0 w-64 hidden md:flex'}`}>
      <div className="flex items-center gap-3 px-5 py-7 border-b border-white/10">
        <div className="w-11 h-11 bg-sage text-forest rounded-lg flex items-center justify-center shrink-0"><Building2 className="w-6 h-6" /></div>
        <div><p className="text-lg font-bold tracking-tight">Kos Nabila</p><p className="text-xs text-sage">Sistem Penyewaan</p></div>
        {mobile && <button type="button" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} className="ml-auto p-2"><X className="w-5 h-5"/></button>}
      </div>
      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {visibleNav.map(item => {
          const active = pathname === item.href;
          return <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} onClick={() => setMobileOpen(false)}
            className={`relative flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium ${active ? 'bg-jade text-white' : 'text-sage hover:bg-white/10 hover:text-white'}`}>
            {active && <span className="absolute left-0 w-1 h-6 rounded-r bg-gold"/>}
            <span className="shrink-0">{item.icon}</span><span>{item.label}</span>
          </Link>;
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="flex gap-3 items-center px-2 pb-4">
          <span className="w-10 h-10 shrink-0 rounded-full bg-sage text-forest flex items-center justify-center font-bold text-sm">{initials}</span>
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{user.nama_lengkap}</p><p className="text-xs text-sage">{user.peran}</p></div>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2.5 text-sm w-full rounded-lg hover:bg-white/10 text-white"><LogOut className="w-4 h-4"/>Keluar</button>
      </div>
    </aside>
  );
  return (
    <div className="min-h-screen bg-ivory">
      {sidebar(false)}
      {mobileOpen && <div className="md:hidden fixed inset-0 z-50 flex"><button aria-label="Tutup navigasi" className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)}/>{sidebar(true)}</div>}
      <main className="md:pl-64 min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 border-b border-slate-200">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-9 py-4 flex items-center gap-3 justify-between">
            <button type="button" aria-label="Buka menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} className="md:hidden p-2 border rounded-lg border-slate-200 text-forest"><Menu className="w-5 h-5"/></button>
            <div className="flex-1 min-w-0"><h1 className="text-lg sm:text-xl font-bold text-forest leading-tight">{title}</h1>
              {subtitle && <p className="hidden sm:block text-sm text-slate-500 mt-1">{subtitle}</p>}</div>
            <div className="flex items-center gap-3 shrink-0"><div className="hidden lg:block text-right"><p className="text-sm font-semibold text-forest">{user.nama_lengkap}</p><p className="text-xs text-slate-500">{user.peran}</p></div><span className="flex items-center justify-center w-9 h-9 rounded-full bg-sage text-forest text-xs font-bold">{initials}</span></div>
          </div>
        </header>
        <div key={pathname} className="app-content page-enter p-4 sm:p-6 lg:p-9 max-w-[1440px] mx-auto">{children}</div>
      </main>
    </div>
  );
}
