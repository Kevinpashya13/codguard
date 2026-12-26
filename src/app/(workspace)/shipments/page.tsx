"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Download,
  QrCode,
  CheckCircle2,
  XCircle,
  Loader2,
  Eye,
  RefreshCw,
} from "lucide-react";
import WaybillModal from "@/components/WaybillModal";
import { OrderItem, ShipmentDTO } from "@/types/codguard";
import { formatDateTimeWib, formatRupiah } from "@/lib/format";

interface ShipmentWithOrder extends ShipmentDTO {
  order: {
    id: string;
    external_order_id: string;
    store_name: string;
    customer_name: string;
    phone_number: string;
    address_raw: string;
    district_name: string | null;
    postal_code: string;
    total_amount_idr: number;
    shipping_cost_est_idr: number;
    items_json: OrderItem[];
    status: string;
    risk_score: number;
    risk_level: string;
  };
}

export default function ShipmentsPage() {
  const [shipments, setShipments] = useState<ShipmentWithOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "APPROVE_COD" | "OFFER_PREPAID" | "REJECT_ORDER">(
    "ALL"
  );
  const [selected, setSelected] = useState<ShipmentWithOrder | null>(null);
  const [simulatingId, setSimulatingId] = useState<string | null>(null);

  const fetchShipments = useCallback(async () => {
    try {
      const res = await fetch("/api/shipments", { cache: "no-store" });
      const json = await res.json();
      if (json.ok) {
        const list = (json.data || []) as ShipmentWithOrder[];
        setShipments(list);
        // Update active modal data seamlessly without reload
        setSelected((curr) => (curr ? list.find((item) => item.id === curr.id) || curr : null));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  const handleQuickSimulateQris = async (shipmentId: string) => {
    setSimulatingId(shipmentId);
    try {
      const res = await fetch(`/api/shipments/${shipmentId}/prepaid-simulate`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchShipments();
      }
    } finally {
      setSimulatingId(null);
    }
  };

  const filtered =
    filter === "ALL" ? shipments : shipments.filter((s) => s.decision_type === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-navy tracking-tight">
            Riwayat Resi &amp; Penyelamatan QRIS
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Unduh label pengiriman PDF A6 resmi, pantau pelunasan QRIS Sandbox, dan audit riwayat keputusan HITL.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchShipments}
          className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-navy inline-flex items-center gap-1.5 self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Muat Ulang
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "ALL", label: `Semua (${shipments.length})` },
          {
            key: "APPROVE_COD",
            label: `Resi COD Terbit (${shipments.filter((s) => s.decision_type === "APPROVE_COD").length})`,
          },
          {
            key: "OFFER_PREPAID",
            label: `Penyelamatan QRIS (${shipments.filter((s) => s.decision_type === "OFFER_PREPAID").length})`,
          },
          {
            key: "REJECT_ORDER",
            label: `Ditolak / Ongkir Selamat (${shipments.filter((s) => s.decision_type === "REJECT_ORDER").length})`,
          },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key as typeof filter)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              filter === t.key
                ? "bg-navy text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4 font-semibold">Order &amp; Pembeli</th>
                <th className="py-3 px-4 font-semibold">Keputusan HITL</th>
                <th className="py-3 px-4 font-semibold">Kurir &amp; Nomor Resi</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold">Status Pembayaran / Label</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-tealop" />
                    Memuat riwayat resi &amp; QRIS...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Belum ada data pengiriman pada kategori ini.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const isWaitingQris =
                    s.decision_type === "OFFER_PREPAID" && s.prepaid_status === "WAITING";
                  const isPaidQris = s.prepaid_status === "PAID";
                  const isRejected = s.decision_type === "REJECT_ORDER";

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-4 align-top">
                        <Link
                          href={`/orders/${s.order.id}`}
                          className="font-mono-num text-xs font-bold text-tealop hover:underline"
                        >
                          {s.order.external_order_id}
                        </Link>
                        <div className="font-semibold text-navy">{s.order.customer_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {formatDateTimeWib(s.approved_at)} • {s.approved_by}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {s.decision_type === "APPROVE_COD" && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emeraldop-soft text-emeraldop">
                            <FileText className="w-3.5 h-3.5" />
                            Approve COD
                          </span>
                        )}
                        {s.decision_type === "OFFER_PREPAID" && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-tealop-soft text-tealop">
                            <QrCode className="w-3.5 h-3.5" />
                            Rescue QRIS
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-200 text-slate-700">
                            <XCircle className="w-3.5 h-3.5" />
                            Tolak Order
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {s.waybill_number ? (
                          <>
                            <div className="font-mono-num text-xs font-bold text-navy">
                              {s.waybill_number}
                            </div>
                            <div className="text-[11px] text-slate-500">{s.courier_name}</div>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">Belum ada resi</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="font-mono-num font-bold text-navy">
                          {formatRupiah(s.order.total_amount_idr)}
                        </div>
                        {s.prepaid_discount_idr > 0 && (
                          <div className="font-mono-num text-[11px] text-emeraldop">
                            Diskon -{formatRupiah(s.prepaid_discount_idr)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {isPaidQris ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emeraldop text-white">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            LUNAS QRIS - RESI SIAP
                          </span>
                        ) : isWaitingQris ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amberop-soft text-amberop">
                            Menunggu Bayar QRIS
                          </span>
                        ) : isRejected ? (
                          <span className="text-xs font-mono-num text-emeraldop font-semibold">
                            Hemat Ongkir {formatRupiah(s.order.shipping_cost_est_idr * 2)}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-emeraldop">
                            Siap Cetak COD
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isWaitingQris && (
                            <button
                              type="button"
                              disabled={simulatingId === s.id}
                              onClick={() => handleQuickSimulateQris(s.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-tealop hover:bg-tealop-light text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              {simulatingId === s.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <QrCode className="w-3.5 h-3.5" />
                              )}
                              Simulasikan Bayar QRIS
                            </button>
                          )}

                          {!isRejected && (
                            <button
                              type="button"
                              onClick={() => setSelected(s)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-navy text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Pratinjau
                            </button>
                          )}

                          {s.waybill_number && (
                            <a
                              href={s.label_pdf_url || `/api/shipments/${s.id}/label`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              PDF
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Pratinjau Visual Resi A6 & QRIS */}
      {selected && (
        <WaybillModal
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          shipment={selected}
          orderInfo={{
            external_order_id: selected.order.external_order_id,
            store_name: selected.order.store_name,
            customer_name: selected.order.customer_name,
            phone_number: selected.order.phone_number,
            address_raw: selected.order.address_raw,
            postal_code: selected.order.postal_code,
            total_amount_idr: selected.order.total_amount_idr,
            items_json: selected.order.items_json || [],
          }}
          onSimulatedPaid={fetchShipments}
        />
      )}
    </div>
  );
}
