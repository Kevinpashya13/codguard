"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  User,
  Phone,
  Package,
  Play,
  Loader2,
  ShieldAlert,
  CheckCircle2,
  History,
  Smartphone,
} from "lucide-react";
import AgentTraceTimeline from "@/components/AgentTraceTimeline";
import BuyerPhoneDrawer from "@/components/BuyerPhoneDrawer";
import HitlActionPanel from "@/components/HitlActionPanel";
import WaybillModal from "@/components/WaybillModal";
import { OrderDTO, RiskBreakdown } from "@/types/codguard";
import {
  formatDateTimeWib,
  formatRupiah,
  getRiskBadgeStyle,
  getStatusBadgeStyle,
} from "@/lib/format";

const GeoMiniMap = dynamic(() => import("@/components/GeoMiniMap"), {
  ssr: false,
  loading: () => (
    <div className="h-44 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-500">
      Memuat peta lokasi...
    </div>
  ),
});

export default function OrderInvestigationPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id;

  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Live SSE State
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveSteps, setLiveSteps] = useState<
    Array<{
      step: number;
      tool: string;
      label: string;
      status: "running" | "done" | "warning";
      summary: string;
      duration_ms?: number;
      input?: Record<string, unknown>;
      output?: Record<string, unknown>;
    }>
  >([]);

  // Drawers & Modals
  const [phoneDrawerOpen, setPhoneDrawerOpen] = useState(false);
  const [waybillModalOpen, setWaybillModalOpen] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNotFound(true);
      } else {
        setOrder(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleRunInvestigationSSE = async () => {
    if (!orderId || isStreaming) return;
    setIsStreaming(true);
    setLiveSteps([]);

    try {
      const res = await fetch(`/api/orders/${orderId}/investigate`, {
        method: "POST",
      });
      if (res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";

          for (const chunk of chunks) {
            const eventLine = chunk.split("\n").find((l) => l.startsWith("event: "));
            const dataLine = chunk.split("\n").find((l) => l.startsWith("data: "));
            if (eventLine?.includes("tool_step") && dataLine) {
              try {
                const stepPayload = JSON.parse(dataLine.slice(6));
                setLiveSteps((prev) => [...prev, stepPayload]);
              } catch {
                // skip
              }
            }
          }
        }
      }
      await loadOrder();
    } finally {
      setIsStreaming(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-tealop" />
        Membuka Meja Investigasi HITL...
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-navy font-bold">Pesanan tidak ditemukan.</p>
        <Link href="/dashboard" className="text-sm text-tealop hover:underline">
          Kembali ke Antrean Risiko COD
        </Link>
      </div>
    );
  }

  const riskBadge = getRiskBadgeStyle(order.risk_level);
  const statusBadge = getStatusBadgeStyle(order.status);
  const breakdown = order.risk_breakdown_json as RiskBreakdown | undefined;
  const isFinalized =
    order.status === "APPROVED_DISPATCHED" ||
    order.status === "PREPAID_PAID" ||
    order.status === "REJECTED";
  const canInvestigate =
    order.status === "RECEIVED" ||
    order.status === "AWAITING_BUYER" ||
    order.status === "NEEDS_APPROVAL";

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Antrean Risiko
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold text-navy font-mono-num">
              {order.external_order_id}
            </h1>
            <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${riskBadge.className}`}>
              {riskBadge.label} ({order.risk_score}/100)
            </span>
            <span className={`text-xs px-2.5 py-0.5 rounded-full ${statusBadge.className}`}>
              {statusBadge.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPhoneDrawerOpen(true)}
            className="px-3.5 py-2 rounded-lg border border-tealop bg-white text-tealop hover:bg-tealop-soft text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Smartphone className="w-4 h-4" />
            Simulator HP Pembeli
          </button>

          {canInvestigate && (
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleRunInvestigationSSE}
              className="px-3.5 py-2 rounded-lg bg-tealop hover:bg-tealop-light text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {isStreaming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              {order.agent_runs && order.agent_runs.length > 0
                ? "Jalankan Ulang Investigasi SSE"
                : "Jalankan Investigasi AI"}
            </button>
          )}
        </div>
      </div>

      {/* Layout 3 Kolom Meja Investigasi & Gerbang HITL (Bab 5.2 Layar 3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* KOLOM KIRI (4 cols): Detail Order Toko + Kartu Riwayat HP + Peta Mini Geocoding */}
        <div className="lg:col-span-4 space-y-4">
          {/* Detail Order Toko */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-navy" />
                <h2 className="text-xs font-bold uppercase tracking-wide text-navy">
                  Detail Pesanan Toko
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">{order.store_name}</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2">
                <User className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="font-bold text-navy text-sm">{order.customer_name}</div>
                  <div className="text-slate-500">
                    Masuk {formatDateTimeWib(order.created_at)} (Jam {String(order.order_created_hour).padStart(2, "0")}:00 WIB)
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-mono-num font-semibold text-navy">{order.phone_number}</span>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed">
                {order.address_raw}
                <div className="mt-1 font-mono-num text-[11px] text-slate-500">
                  Kec. {order.district_name || "-"} • Kode Pos {order.postal_code}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {(order.items_json || []).map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span className="text-slate-700">
                      {item.qty}x {item.name}
                    </span>
                    <span className="font-mono-num font-semibold text-navy shrink-0">
                      {formatRupiah(item.price_idr)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-1.5 border-t border-slate-100 font-bold text-sm text-navy">
                  <span>Total COD Tunai</span>
                  <span className="font-mono-num">{formatRupiah(order.total_amount_idr)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Estimasi Risiko Ongkir Bolak-Balik</span>
                  <span className="font-mono-num text-terracotta font-semibold">
                    {formatRupiah(order.shipping_cost_est_idr * 2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Kartu Riwayat Nomor HP */}
          {order.buyer_profile && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-tealop" />
                  <h3 className="text-xs font-bold uppercase tracking-wide text-navy">
                    Riwayat Nomor Pembeli
                  </h3>
                </div>
                {order.buyer_profile.is_flagged ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-terracotta-soft text-terracotta">
                    <ShieldAlert className="w-3 h-3" /> Ditandai Berisiko
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emeraldop-soft text-emeraldop">
                    <CheckCircle2 className="w-3 h-3" /> Bersih
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="font-mono-num text-lg font-extrabold text-navy">
                    {order.buyer_profile.total_cod_orders}
                  </div>
                  <div className="text-[11px] text-slate-500">Total COD</div>
                </div>
                <div className="p-2.5 rounded-lg bg-emeraldop-soft/60 border border-emeraldop/20">
                  <div className="font-mono-num text-lg font-extrabold text-emeraldop">
                    {order.buyer_profile.cod_success_count}
                  </div>
                  <div className="text-[11px] text-emeraldop">Sukses</div>
                </div>
                <div className="p-2.5 rounded-lg bg-terracotta-soft/60 border border-terracotta/20">
                  <div className="font-mono-num text-lg font-extrabold text-terracotta">
                    {order.buyer_profile.cod_rto_count}
                  </div>
                  <div className="text-[11px] text-terracotta">Gagal COD</div>
                </div>
              </div>
            </div>
          )}

          {/* Peta Mini Geocoding Leaflet */}
          <GeoMiniMap
            lat={order.geo_lat}
            lng={order.geo_lng}
            addressRaw={order.address_raw}
            postalCode={order.postal_code}
            districtName={order.district_name}
            geoMatchStatus={order.geo_match_status}
          />
        </div>

        {/* KOLOM TENGAH (5 cols): Live Agent Execution Trace + Rincian 4 Sinyal */}
        <div className="lg:col-span-5 space-y-4">
          {/* Rincian 4 Sinyal Deterministik */}
          {breakdown && typeof breakdown.total_score === "number" && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-navy">
                  Rincian Skor Risiko 4 Sinyal (Deterministik)
                </h2>
                <span className="font-mono-num text-sm font-extrabold text-navy">
                  Total: {breakdown.total_score}/100
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Sinyal 1: Riwayat &amp; Velocity</div>
                  <div className="font-mono-num font-bold text-navy mt-0.5">
                    {breakdown.signal_1_history_velocity.score > 0 ? "+" : ""}
                    {breakdown.signal_1_history_velocity.score} poin
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Sinyal 2: Alamat &amp; Zona Merah</div>
                  <div className="font-mono-num font-bold text-navy mt-0.5">
                    +{breakdown.signal_2_address_geo.score} poin
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Sinyal 3: Anomali Transaksi</div>
                  <div className="font-mono-num font-bold text-navy mt-0.5">
                    +{breakdown.signal_3_transaction_identity.score} poin
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Sinyal 4: Balasan Chat</div>
                  <div className="font-mono-num font-bold text-navy mt-0.5">
                    {breakdown.signal_4_buyer_response.score > 0 ? "+" : ""}
                    {breakdown.signal_4_buyer_response.score} poin
                  </div>
                </div>
              </div>

              {/* Detail Alasan Bebas Jargon */}
              <ul className="space-y-1.5 text-xs text-slate-700 pt-1">
                {[
                  ...(breakdown.signal_1_history_velocity.details || []),
                  ...(breakdown.signal_2_address_geo.details || []),
                  ...(breakdown.signal_3_transaction_identity.details || []),
                ].map((d, idx) => (
                  <li key={idx} className="flex items-start justify-between gap-2">
                    <span>
                      <strong>{d.label}:</strong> {d.reason}
                    </span>
                    <span
                      className={`font-mono-num font-bold shrink-0 ${
                        d.points > 0 ? "text-terracotta" : "text-emeraldop"
                      }`}
                    >
                      {d.points > 0 ? `+${d.points}` : d.points}
                    </span>
                  </li>
                ))}
                {breakdown.signal_4_buyer_response.reason && (
                  <li className="flex items-start justify-between gap-2 pt-1 border-t border-slate-100">
                    <span>
                      <strong>Respons Pembeli:</strong> {breakdown.signal_4_buyer_response.reason}
                    </span>
                    <span
                      className={`font-mono-num font-bold shrink-0 ${
                        breakdown.signal_4_buyer_response.score > 0
                          ? "text-terracotta"
                          : "text-emeraldop"
                      }`}
                    >
                      {breakdown.signal_4_buyer_response.score > 0
                        ? `+${breakdown.signal_4_buyer_response.score}`
                        : breakdown.signal_4_buyer_response.score}
                    </span>
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Live Agent Execution Trace */}
          <AgentTraceTimeline
            runs={order.agent_runs || []}
            isStreaming={isStreaming}
            liveSteps={liveSteps}
            orderStatus={order.status}
          />
        </div>

        {/* KOLOM KANAN (3 cols): Kartu Rekomendasi AI + 3 Tombol Aksi HITL */}
        <div className="lg:col-span-3">
          <HitlActionPanel
            order={order}
            onDecisionSuccess={loadOrder}
            onOpenPhoneDrawer={() => setPhoneDrawerOpen(true)}
            onOpenWaybillModal={() => setWaybillModalOpen(true)}
          />
        </div>
      </div>

      {/* Layar 4: Slide-Over Drawer Simulator HP Pembeli */}
      <BuyerPhoneDrawer
        open={phoneDrawerOpen}
        onClose={() => setPhoneDrawerOpen(false)}
        orderId={order.id}
        customerName={order.customer_name}
        phoneNumber={order.phone_number}
        storeName={order.store_name}
        messages={order.verification_messages || []}
        isFinalized={isFinalized}
        onReplyAnalyzed={loadOrder}
      />

      {/* Modal Pratinjau Label Resi PDF & QRIS */}
      {order.shipment && (
        <WaybillModal
          open={waybillModalOpen}
          onClose={() => setWaybillModalOpen(false)}
          shipment={order.shipment}
          orderInfo={{
            external_order_id: order.external_order_id,
            store_name: order.store_name,
            customer_name: order.customer_name,
            phone_number: order.phone_number,
            address_raw: order.address_raw,
            postal_code: order.postal_code,
            total_amount_idr: order.total_amount_idr,
            items_json: order.items_json || [],
          }}
          onSimulatedPaid={loadOrder}
        />
      )}
    </div>
  );
}
