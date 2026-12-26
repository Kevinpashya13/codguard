"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileCheck2,
  SlidersHorizontal,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  Store,
} from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Antrean Risiko COD",
    shortLabel: "Antrean",
    icon: LayoutDashboard,
  },
  {
    href: "/shipments",
    label: "Resi & Penyelamatan QRIS",
    shortLabel: "Resi & QRIS",
    icon: FileCheck2,
  },
  {
    href: "/settings",
    label: "Kebijakan Agen & Webhook",
    shortLabel: "Pengaturan",
    icon: SlidersHorizontal,
  },
];

export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-alabaster text-navy">
      {/* Desktop Sidebar (Deep Slate Navy #0F2942) */}
      <aside
        className={`hidden lg:flex flex-col bg-navy text-white transition-all duration-200 shrink-0 sticky top-0 h-screen ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-tealop flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="leading-tight truncate">
                <div className="font-bold tracking-tight text-base">CODGuard</div>
                <div className="text-[11px] text-slate-300">Dispatch Control Desk</div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10"
            title={collapsed ? "Buka Sidebar" : "Tutup Sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Store Connection Pill */}
        {!collapsed && (
          <div className="mx-3 mt-4 p-3 rounded-lg bg-navy-light/80 border border-white/10">
            <div className="flex items-center gap-2 text-xs text-teal-200 font-medium">
              <Store className="w-3.5 h-3.5" />
              <span>Toko Terhubung (Webhook)</span>
            </div>
            <div className="text-sm font-semibold text-white mt-1 truncate">
              Nusantara Streetwear
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>HMAC-SHA256 Aktif</span>
            </div>
          </div>
        )}

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === "/dashboard" && pathname.startsWith("/orders/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-tealop text-white shadow-sm"
                    : "text-slate-200 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-white/10"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Kembali ke Pintu Masuk</span>}
          </Link>
        </div>
      </aside>

      {/* Mobile Topbar + Drawer */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-14 bg-navy text-white px-4 flex items-center justify-between sticky top-0 z-30">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-tealop flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm">CODGuard</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="p-2 rounded-md hover:bg-white/10"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileOpen && (
          <div className="lg:hidden bg-navy-dark text-white px-4 py-3 space-y-1 border-b border-white/10">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href === "/dashboard" && pathname.startsWith("/orders/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active ? "bg-tealop text-white" : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/10"
            >
              <LogOut className="w-4 h-4" />
              <span>Pintu Masuk Demo</span>
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
