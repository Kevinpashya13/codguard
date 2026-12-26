"use client";

import React, { useState } from "react";
import {
  ShieldAlert,
  CheckCircle2,
  QrCode,
  XCircle,
  Loader2,
  AlertTriangle,
  FileText,
  Smartphone,
  Lock,
} from "lucide-react";
import { HitlDecisionType, OrderDTO } from "@/types/codguard";
import { formatRupiah, getRecommendationLabel } from "@/lib/format";

interface HitlActionPanelProps {
  order: OrderDTO;
  onDecisionSuccess: () => Promise<void>;
  onOpenPhoneDrawer: () => void;
  onOpenWaybillModal: () => void;
}

export default function HitlActionPanel({
  order,
  onDecisionSuccess,
  onOpenPhoneDrawer,
  onOpenWaybillModal,
}: HitlActionPanelProps) {
  const [courierCode, setCourierCode] = useState<"jnt" | "jne" | "sicepat">("jnt");
  const [note, setNote] = useState("");
  const [pendingConfirm, setPendingConfirm] = useState<HitlDecisionType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canDecide =
    order.status === "NEEDS_APPROVAL" || order.status === "AWAITING_BUYER";
  const isAwaitingBuyer = order.status === "AWAITING_BUYER";
  const recMeta = getRecommendationLabel(order.agent_recommendation);

  const executeDecision = async (decisionType: HitlDecisionType) => {
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    const idempotencyKey = `dec_${order.id.slice(0, 8)}_${Date.now()}`;

    try {
      const res = await fetch(`/api/orders/${order.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision_type: decisionType,
          courier_code: courierCode,
          human_decision_note: note.trim() || undefined,
          idempotency_key: idempotencyKey,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Gagal memproses keputusan HITL.");
      } else {
        setPendingConfirm(null);
        setFeedback(
          decisionType === "APPROVE_COD"
            ? `Resi ${json.data.shipment?.waybill_number} berhasil diterbitkan & disinkronkan ke toko.`
            : decisionType === "OFFER_PREPAID"
              ? "Tautan QRIS Midtrans Sandbox berhasil dikirim ke chat pembeli."
              : `Pesanan ditolak. Ongkir bolak-balik ${formatRupiah(order.shipping_cost_est_idr * 2)} terselamatkan & stok dikembalikan.`
        );
        await onDecisionSuccess();
      }
    } catch {
      setError("Koneksi gagal saat mengeksekusi keputusan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Kartu Rekomendasi AI */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3.5 bg-navy text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-teal-300" />
            <h2 className="text-sm font-bold">Gerbang Persetujuan Manusia (HITL)</h2>
          </div>
          <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-white/15">
            Skor {order.risk_score}/100
          </span>
        </div>

        <div className="p-4 space-y-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Saran Agen AI
            </div>
            <div className={`mt-1.5 inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold ${recMeta.badgeClass}`}>
              {recMeta.title}
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
            {order.agent_summary_plain ||
              "Jalankan investigasi AI terlebih dahulu untuk melihat ringkasan bukti dan saran tindakan."}
          </p>

          {/* Shortcut Buka Drawer Simulator HP Pembeli */}
          <button
            type="button"
            onClick={onOpenPhoneDrawer}
            className="w-full py-2.5 px-3.5 rounded-lg border border-tealop text-tealop bg-tealop-soft/60 hover:bg-tealop-soft font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Smartphone className="w-4 h-4" />
            Buka Simulator HP Pembeli ({order.verification_messages?.length || 0} pesan)
          </button>
        </div>
      </div>

      {/* Panel Eksekusi Aksi Terkunci */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3.5">
        {feedback && (
          <div className="p-3 rounded-lg bg-emeraldop-soft border border-emeraldop/30 text-emeraldop text-xs font-medium">
            {feedback}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-terracotta-soft border border-terracotta/30 text-terracotta text-xs font-medium">
            {error}
          </div>
        )}

        {canDecide ? (
          <>
            {isAwaitingBuyer && (
              <div className="p-3 rounded-lg bg-amberop-soft border border-amberop/30 flex items-start gap-2 text-xs text-amberop">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Menunggu Balasan Pembeli:</strong> Skor belum final. Anda dapat menguji
                  balasan di Simulator HP terlebih dahulu, atau tetap melakukan override sadar di bawah.
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Pilih Kurir Ekspedisi (untuk Cetak Resi)
              </label>
              <select
                value={courierCode}
                onChange={(e) => setCourierCode(e.target.value as "jnt" | "jne" | "sicepat")}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-tealop/40"
              >
                <option value="jnt">J&amp;T Express (Sandbox / Biteship)</option>
                <option value="jne">JNE Regular (Sandbox / Biteship)</option>
                <option value="sicepat">SiCepat REG (Sandbox / Biteship)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Catatan Operator / Alasan Keputusan (Opsional)
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Patokan rumah Blok C4 sudah jelas, lanjut kirim J&T..."
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-tealop/40"
              />
            </div>

            {/* 3 Tombol Aksi Tegas HITL */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPendingConfirm("APPROVE_COD")}
                className="w-full py-2.5 px-4 rounded-lg bg-emeraldop hover:bg-emeraldop-light text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve &amp; Cetak Resi COD
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => executeDecision("OFFER_PREPAID")}
                className="w-full py-2.5 px-4 rounded-lg bg-tealop hover:bg-tealop-light text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                Tawarkan Pindah QRIS (Diskon Ongkir)
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setPendingConfirm("REJECT_ORDER")}
                className="w-full py-2.5 px-4 rounded-lg bg-terracotta hover:bg-terracotta-light text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" />
                Tolak Pesanan &amp; Kembalikan Stok
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <div className="font-bold text-navy">Keputusan Akhir Tercatat</div>
              {order.shipment && (
                <>
                  <div>
                    Aksi: <span className="font-mono-num font-semibold">{order.shipment.decision_type}</span>
                  </div>
                  <div>Disetujui oleh: {order.shipment.approved_by}</div>
                  {order.shipment.waybill_number && (
                    <div>
                      No. Resi:{" "}
                      <span className="font-mono-num font-bold text-navy">
                        {order.shipment.waybill_number}
                      </span>
                    </div>
                  )}
                </>
              )}
              {order.human_decision_note && (
                <div className="italic text-slate-600 pt-1">
                  &ldquo;{order.human_decision_note}&rdquo;
                </div>
              )}
            </div>

            {order.shipment &&
              (order.shipment.waybill_number || order.shipment.prepaid_payment_url) && (
                <button
                  type="button"
                  onClick={onOpenWaybillModal}
                  className="w-full py-2.5 px-4 rounded-lg bg-navy hover:bg-navy-light text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  {order.shipment.waybill_number
                    ? "Pratinjau & Unduh Label Resi PDF"
                    : "Buka Status Tagihan & Simulasi QRIS"}
                </button>
              )}
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Eksplisit Aksi Kritis (Bab 6 - Anti Salah Klik) */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div
              className={`px-5 py-4 text-white flex items-center gap-2.5 ${
                pendingConfirm === "REJECT_ORDER" ? "bg-terracotta" : "bg-emeraldop"
              }`}
            >
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <h3 className="font-bold text-sm">
                {pendingConfirm === "REJECT_ORDER"
                  ? "Konfirmasi Tolak Pesanan COD"
                  : "Konfirmasi Cetak Resi & Kirim COD"}
              </h3>
            </div>

            <div className="p-5 space-y-3 text-sm text-slate-700">
              {pendingConfirm === "REJECT_ORDER" ? (
                <>
                  <p>
                    Anda akan membatalkan pesanan <strong>{order.external_order_id}</strong> atas nama{" "}
                    <strong>{order.customer_name}</strong>.
                  </p>
                  <div className="p-3 rounded-lg bg-terracotta-soft text-terracotta text-xs space-y-1">
                    <div>
                      • Estimasi ongkir bolak-balik terselamatkan:{" "}
                      <strong className="font-mono-num">
                        {formatRupiah(order.shipping_cost_est_idr * 2)}
                      </strong>
                    </div>
                    <div>• Nomor HP akan ditandai di riwayat risiko &amp; stok dikembalikan ke toko.</div>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    Anda akan menerbitkan nomor resi nyata untuk pesanan{" "}
                    <strong>{order.external_order_id}</strong> ({formatRupiah(order.total_amount_idr)}{" "}
                    COD) melalui kurir <strong>{courierCode.toUpperCase()}</strong>.
                  </p>
                  <div className="p-3 rounded-lg bg-emeraldop-soft text-emeraldop text-xs space-y-1">
                    <div>• Label PDF A6 langsung siap unduh &amp; status toko tersinkronisasi.</div>
                    <div>• Dilindungi kunci idempotensi anti cetak resi ganda.</div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPendingConfirm(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => executeDecision(pendingConfirm)}
                  className={`px-4 py-2 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 ${
                    pendingConfirm === "REJECT_ORDER"
                      ? "bg-terracotta hover:bg-terracotta-light"
                      : "bg-emeraldop hover:bg-emeraldop-light"
                  }`}
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Ya, Eksekusi Sekarang
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
