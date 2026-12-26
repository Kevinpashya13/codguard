"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  Clock,
  Wallet,
  QrCode,
  Search,
  Zap,
  Loader2,
  ArrowRight,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { DashboardKpiSummary, OrderDTO } from "@/types/codguard";
import {
  formatDateTimeWib,
  formatRupiah,
  getRiskBadgeStyle,
  getStatusBadgeStyle,
} from "@/lib/format";

type TabKey =
  | "ALL"
  | "ACTION_REQUIRED"
  | "NEEDS_APPROVAL"
  | "AWAITING_BUYER"
  | "APPROVED_DISPATCHED"
  | "PREPAID_PAID"
  | "REJECTED";

const STATUS_TABS: { key: TabKey; label: string }[] = [
  { key: "ACTION_REQUIRED", label: "Perlu Tindakan" },
  { key: "ALL", label: "Semua Pesanan" },
  { key: "NEEDS_APPROVAL", label: "Menunggu Persetujuan" },
  { key: "AWAITING_BUYER", label: "Menunggu Balasan" },
  { key: "APPROVED_DISPATCHED", label: "Resi COD Terbit" },
  { key: "PREPAID_PAID", label: "Lunas QRIS" },
  { key: "REJECTED", label: "Ditolak" },
];

export default function DashboardPage() {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [kpi, setKpi] = useState<DashboardKpiSummary>({
    orders_today_count: 0,
    needs_approval_count: 0,
    saved_shipping_cost_idr: 0,
    prepaid_rescued_count: 0,
    rto_prevention_rate_pct: 0,
  });
  const [activeTab, setActiveTab] = useState<TabKey>("ACTION_REQUIRED");
  const [riskFilter, setRiskFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [simulatingScenario, setSimulatingScenario] = useState<string | null>(null);
  const [liveStatusBanner, setLiveStatusBanner] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (activeTab !== "ALL") params.set("status", activeTab);
    if (riskFilter !== "ALL") params.set("risk_level", riskFilter);
    if (search.trim()) params.set("search", search.trim());

    try {
      const res = await fetch(`/api/orders?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (json.ok) {
        setOrders(json.data.orders || []);
        setKpi(json.data.kpi);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab, riskFilter, search]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  /**
   * Tombol Uji Webhook Cepat / Simulasi Order Masuk (Bab 5.2 & QA-02):
   * 1. Menembak webhook HMAC-SHA256 -> menyimpan order baru (status RECEIVED).
   * 2. Langsung memunculkan baris dengan animasi highlight & status 'AI Sedang Menginvestigasi...'
   * 3. Menjalankan SSE stream /api/orders/[id]/investigate secara real-time.
   */
  const handleSimulateWebhook = async (scenario: "SAFE" | "MEDIUM_RESCUE" | "HIGH_FRAUD") => {
    setSimulatingScenario(scenario);
    setLiveStatusBanner("Menerima webhook bertanda tangan HMAC-SHA256 dari Toko Web Existing...");

    try {
      const res = await fetch("/api/webhooks/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setLiveStatusBanner(json.error || "Gagal simulasi webhook.");
        setSimulatingScenario(null);
        return;
      }

      const newOrderId = json.data.order_id as string;
      const extId = json.data.external_order_id as string;
      setHighlightedId(newOrderId);
      setActiveTab("ACTION_REQUIRED");
      await fetchOrders();

      setLiveStatusBanner(
        `Order ${extId} masuk! AI sedang menjalankan investigasi 4 sinyal via SSE...`
      );

      // Stream investigasi SSE real-time
      const sseRes = await fetch(`/api/orders/${newOrderId}/investigate`, {
        method: "POST",
      });

      if (sseRes.body) {
        const reader = sseRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";

          for (const part of parts) {
            const dataLine = part
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (dataLine) {
              try {
                const payload = JSON.parse(dataLine.slice(6));
                if (payload.label) {
                  setLiveStatusBanner(
                    `[${extId}] Step ${payload.step}: ${payload.label} — ${payload.summary || ""}`
                  );
                } else if (payload.status) {
                  setLiveStatusBanner(
                    `[${extId}] Investigasi selesai! Skor ${payload.risk_score}/100 (${payload.risk_level}) → Status: ${payload.status}. Klik baris untuk membuka Meja HITL.`
                  );
                }
              } catch {
                // ignore malformed chunk
              }
            }
          }
        }
      }

      await fetchOrders();
    } catch {
      setLiveStatusBanner("Terjadi kendala saat menjalankan simulasi webhook.");
    } finally {
      setSimulatingScenario(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Quick Webhook Simulation Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-navy tracking-tight">
            Dashboard &amp; Antrean Risiko COD
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pantau kesehatan pesanan COD hari ini dan fokus periksa pesanan berisiko di Gerbang HITL.
          </p>
        </div>

        {/* Uji Webhook Cepat (3 Skenario) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(simulatingScenario)}
            onClick={() => handleSimulateWebhook("MEDIUM_RESCUE")}
            className="px-3.5 py-2 rounded-lg bg-tealop hover:bg-tealop-light text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            {simulatingScenario === "MEDIUM_RESCUE" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
            Simulasi Order Abu-abu (QRIS)
          </button>

          <button
            type="button"
            disabled={Boolean(simulatingScenario)}
            onClick={() => handleSimulateWebhook("HIGH_FRAUD")}
            className="px-3.5 py-2 rounded-lg bg-terracotta hover:bg-terracotta-light text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            {simulatingScenario === "HIGH_FRAUD" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5" />
            )}
            Simulasi Order Fiktif
          </button>

          <button
            type="button"
            disabled={Boolean(simulatingScenario)}
            onClick={() => handleSimulateWebhook("SAFE")}
            className="px-3.5 py-2 rounded-lg bg-emeraldop hover:bg-emeraldop-light text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            {simulatingScenario === "SAFE" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            Simulasi Order Aman
          </button>
        </div>
      </div>

      {/* Live SSE Investigation Progress Banner */}
      {liveStatusBanner && (
        <div className="p-3.5 rounded-xl bg-navy text-white flex items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            {simulatingScenario ? (
              <Loader2 className="w-4 h-4 text-teal-300 animate-spin shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
            )}
            <span>{liveStatusBanner}</span>
          </div>
          {highlightedId && !simulatingScenario && (
            <Link
              href={`/orders/${highlightedId}`}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-tealop hover:bg-tealop-light text-white text-xs font-bold inline-flex items-center gap-1"
            >
              Buka Meja HITL
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}

      {/* 4 Kartu KPI Utama (Bab 5.2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Order COD Masuk</span>
            <Package className="w-4 h-4 text-navy" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-navy">
            {kpi.orders_today_count}
          </div>
          <div className="text-xs text-slate-500 mt-1">Tersinkron otomatis via Webhook</div>
        </div>

        <div className="bg-white rounded-xl border border-terracotta/30 p-4 shadow-sm">
          <div className="flex items-center justify-between text-terracotta text-xs font-semibold">
            <span>Menunggu Persetujuan (HITL)</span>
            <Clock className="w-4 h-4 text-terracotta" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-terracotta">
            {kpi.needs_approval_count}
          </div>
          <div className="text-xs text-slate-500 mt-1">Butuh keputusan sebelum pickup kurir</div>
        </div>

        <div className="bg-white rounded-xl border border-emeraldop/30 p-4 shadow-sm">
          <div className="flex items-center justify-between text-emeraldop text-xs font-semibold">
            <span>Ongkir Terselamatkan</span>
            <Wallet className="w-4 h-4 text-emeraldop" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-emeraldop">
            {formatRupiah(kpi.saved_shipping_cost_idr)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Estimasi ongkir bolak-balik RTO tercegah
          </div>
        </div>

        <div className="bg-white rounded-xl border border-tealop/30 p-4 shadow-sm">
          <div className="flex items-center justify-between text-tealop text-xs font-semibold">
            <span>Penyelamatan QRIS</span>
            <QrCode className="w-4 h-4 text-tealop" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-tealop">
            {kpi.prepaid_rescued_count}{" "}
            <span className="text-sm font-semibold text-slate-500">
              ({kpi.rto_prevention_rate_pct}% dicegah)
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1">Order abu-abu berhasil pindah bayar lunas</div>
        </div>
      </div>

      {/* Filter Bar & Table Container */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Status Tabs */}
        <div className="px-4 pt-3 border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-2 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? "border-tealop text-tealop"
                    : "border-transparent text-slate-500 hover:text-navy"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search & Risk Filter */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 border-b border-slate-200">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID Order, nama pembeli, nomor HP, atau kecamatan..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-tealop/40"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="text-xs sm:text-sm px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-tealop/40"
            >
              <option value="ALL">Semua Tingkat Risiko</option>
              <option value="HIGH">Risiko Tinggi (70–100)</option>
              <option value="MEDIUM">Risiko Sedang (40–69)</option>
              <option value="LOW">Risiko Rendah (0–39)</option>
            </select>

            <button
              type="button"
              onClick={() => fetchOrders()}
              className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-600"
              title="Muat ulang antrean"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4 font-semibold">Order &amp; Pembeli</th>
                <th className="py-3 px-4 font-semibold">Alamat &amp; Kode Pos</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal COD</th>
                <th className="py-3 px-4 font-semibold text-center">Skor Risiko Gagal COD</th>
                <th className="py-3 px-4 font-semibold">Status Alur</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-tealop" />
                    Memuat antrean risiko COD...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                    Tidak ada pesanan yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const riskBadge = getRiskBadgeStyle(order.risk_level);
                  const statusBadge = getStatusBadgeStyle(order.status);
                  const isNew = order.id === highlightedId;

                  return (
                    <tr
                      key={order.id}
                      className={`hover:bg-slate-50/90 transition-colors ${
                        isNew ? "animate-new-order" : ""
                      }`}
                    >
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-navy">
                            {order.external_order_id}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTimeWib(order.created_at)}
                          </span>
                        </div>
                        <div className="font-semibold text-navy mt-0.5">{order.customer_name}</div>
                        <div className="text-xs font-mono-num text-slate-500">
                          {order.phone_number}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top max-w-xs">
                        <div className="text-xs text-slate-700 line-clamp-2">
                          {order.address_raw}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                          <span>{order.district_name || "-"}</span>
                          <span className="font-mono-num bg-slate-100 px-1.5 py-0.5 rounded">
                            {order.postal_code}
                          </span>
                          {order.geo_match_status === "MISMATCH" && (
                            <span className="text-terracotta font-semibold">
                              • Alamat &amp; Kode Pos Tidak Cocok
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="font-mono-num font-bold text-navy">
                          {formatRupiah(order.total_amount_idr)}
                        </div>
                        <div className="font-mono-num text-[11px] text-slate-500">
                          Ongkir ±{formatRupiah(order.shipping_cost_est_idr)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-center whitespace-nowrap">
                        <div className="inline-flex flex-col items-center gap-1">
                          <span className="font-mono-num text-base font-extrabold text-navy">
                            {order.risk_score}
                            <span className="text-xs font-normal text-slate-400">/100</span>
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${riskBadge.className}`}
                          >
                            {riskBadge.label}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center text-[11px] px-2.5 py-1 rounded-full ${statusBadge.className}`}
                        >
                          {statusBadge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <Link
                          href={`/orders/${order.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold transition-colors"
                        >
                          Periksa
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
