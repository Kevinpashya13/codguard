"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Lock,
  Loader2,
  Mail,
} from "lucide-react";

export default function DemoEntryPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState("owner@nusantarastreetwear.id");

  const handleEnterDemo = async (customEmail?: string) => {
    setLoading(true);
    try {
      await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(customEmail ? { email: customEmail } : {}),
      });
      router.push("/dashboard");
    } catch {
      router.push("/dashboard");
    }
  };

  return (
    <div className="min-h-screen bg-alabaster flex flex-col">
      {/* Top Navbar */}
      <header className="bg-navy text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-tealop flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-base tracking-tight leading-none">CODGuard</div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Agentic COD Risk Investigation &amp; Dispatch Desk
              </div>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs bg-white/10 text-teal-200 px-3 py-1 rounded-full border border-white/15">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            MVP Live Demo • Tanpa Registrasi / OTP
          </span>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Hero Pitch */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-tealop-soft text-tealop text-xs font-semibold border border-tealop/20">
              <Cpu className="w-3.5 h-3.5" />
              Hybrid Neuro-Symbolic AI + Human-in-the-Loop Dispatch Gate
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-navy tracking-tight leading-tight">
              Cegah Paket COD Ditolak di Tempat{" "}
              <span className="text-tealop">Sebelum Resi Sempat Dicetak.</span>
            </h1>

            <p className="text-base text-slate-600 leading-relaxed">
              CODGuard menginvestigasi setiap pesanan COD dari toko web Anda secara otomatis
              dalam <strong>&lt; 45 detik</strong>—memeriksa riwayat nomor, kecocokan alamat &amp;
              zona merah, anomali transaksi, serta mengirim chat verifikasi adaptif. Sebelum resi
              dicetak atau pesanan ditolak, agen berhenti di{" "}
              <strong>Gerbang Persetujuan Manusia (HITL)</strong>.
            </p>

            {/* Primary 1-Click Demo CTA */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleEnterDemo()}
                  className="px-6 py-3.5 rounded-xl bg-tealop hover:bg-tealop-light text-white font-bold text-sm sm:text-base inline-flex items-center gap-2.5 shadow-lg shadow-tealop/20 transition-all disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <span>Masuk Demo Seller (1-Klik)</span>
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowEmailLogin((v) => !v)}
                  className="px-4 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-navy font-semibold text-sm inline-flex items-center gap-2"
                >
                  <Mail className="w-4 h-4 text-slate-500" />
                  Login Email Toko
                </button>
              </div>

              {showEmailLogin && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleEnterDemo(email);
                  }}
                  className="flex items-center gap-2 max-w-md bg-white p-2 rounded-xl border border-slate-200 shadow-sm"
                >
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@tokoanda.id"
                    className="flex-1 text-sm px-3 py-2 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-navy-light"
                  >
                    Masuk
                  </button>
                </form>
              )}

              <p className="text-xs text-slate-500">
                Langsung memuat 30 pesanan sintetis siap uji (Order Aman, Target Rescue QRIS, &amp;
                Order Fiktif) lengkap dengan Simulator HP Pembeli.
              </p>
            </div>

            {/* 3 Highlight Metrics */}
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200">
              <div>
                <div className="font-mono-num text-xl font-extrabold text-navy">4 Sinyal</div>
                <div className="text-xs text-slate-500">Skor 0–100 Deterministik</div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-extrabold text-tealop">5 + 3</div>
                <div className="text-xs text-slate-500">Tool Otonom + HITL Lock</div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-extrabold text-emeraldop">Rp4,8 Jt+</div>
                <div className="text-xs text-slate-500">Est. Ongkir Selamat/Bln</div>
              </div>
            </div>
          </div>

          {/* Right Side: Comparison Card "Order Aman vs Order Fiktif" (Bab 5.2 Layar 1) */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 bg-navy text-white flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider">
                  Simulasi Perbandingan Investigasi Agen AI
                </span>
                <span className="text-[11px] font-mono-num text-teal-200">
                  Anti-Halusinasi Skor
                </span>
              </div>

              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Order Aman */}
                <div className="rounded-xl border border-emeraldop/30 bg-emeraldop-soft/40 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-num font-bold text-navy">#ORD-901</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emeraldop text-white">
                      <CheckCircle2 className="w-3 h-3" />
                      Skor 5/100
                    </span>
                  </div>
                  <div className="text-sm font-bold text-navy">Rina Kusuma (Order Aman)</div>
                  <ul className="text-xs text-slate-700 space-y-1.5">
                    <li>• 4x COD sukses, 0x gagal (-15 poin)</li>
                    <li>• Jl. Melati No. 14 RT 02 Depok (Cocok)</li>
                    <li>• Rp165.000 pukul 13:15 WIB</li>
                    <li>• Lewati chat verifikasi otomatis</li>
                  </ul>
                  <div className="pt-2 border-t border-emeraldop/20 text-xs font-bold text-emeraldop">
                    Saran AI: Approve &amp; Cetak Resi COD
                  </div>
                </div>

                {/* Order Fiktif */}
                <div className="rounded-xl border border-terracotta/35 bg-terracotta-soft/45 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono-num font-bold text-navy">#ORD-904</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-terracotta text-white">
                      <AlertTriangle className="w-3 h-3" />
                      Skor 100/100
                    </span>
                  </div>
                  <div className="text-sm font-bold text-navy">Xyz Bos (Order Fiktif)</div>
                  <ul className="text-xs text-slate-700 space-y-1.5">
                    <li>• 2x gagal COD sebelumnya (+35 poin)</li>
                    <li>• Alamat &amp; Kode Pos Tidak Cocok (+35)</li>
                    <li>• Rp540.000 pukul 02:40 WIB (+25)</li>
                    <li>• Chat: &ldquo;Salah sambung, gak pesan!&rdquo;</li>
                  </ul>
                  <div className="pt-2 border-t border-terracotta/25 text-xs font-bold text-terracotta">
                    Saran AI: Tolak (Hemat Ongkir Rp48.000)
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-600">
                <Lock className="w-4 h-4 text-navy shrink-0" />
                <span>
                  <strong>100% Terkendali Seller:</strong> AI hanya menyelidiki &amp; memberi saran;
                  keputusan cetak resi, QRIS, atau tolak hanya aktif saat diklik manusia.
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
