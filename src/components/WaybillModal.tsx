"use client";

import React, { useState } from "react";
import { X, Download, QrCode, CheckCircle2, Loader2, ExternalLink } from "lucide-react";
import { OrderItem, ShipmentDTO } from "@/types/codguard";
import { formatRupiah } from "@/lib/format";

interface WaybillModalProps {
  open: boolean;
  onClose: () => void;
  shipment: ShipmentDTO;
  orderInfo: {
    external_order_id: string;
    store_name: string;
    customer_name: string;
    phone_number: string;
    address_raw: string;
    postal_code: string;
    total_amount_idr: number;
    items_json: OrderItem[];
  };
  onSimulatedPaid?: () => Promise<void>;
}

export default function WaybillModal({
  open,
  onClose,
  shipment,
  orderInfo,
  onSimulatedPaid,
}: WaybillModalProps) {
  const [simulating, setSimulating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!open) return null;

  const isPrepaidWaiting =
    shipment.decision_type === "OFFER_PREPAID" && shipment.prepaid_status === "WAITING";
  const isPrepaidPaid = shipment.prepaid_status === "PAID";
  const netQrisAmount = Math.max(0, orderInfo.total_amount_idr - shipment.prepaid_discount_idr);

  const handleSimulateQrisPay = async () => {
    setSimulating(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/shipments/${shipment.id}/prepaid-simulate`, {
        method: "POST",
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setMessage("Pembayaran QRIS LUNAS! Nomor resi non-COD & PDF Label A6 otomatis terbit.");
        if (onSimulatedPaid) await onSimulatedPaid();
      } else {
        setMessage(json.error || "Gagal simulasi pelunasan QRIS.");
      }
    } catch {
      setMessage("Terjadi kendala koneksi saat simulasi bayar QRIS.");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy/55 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-navy text-white flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">
              {shipment.waybill_number
                ? "Pratinjau Label Pengiriman A6 (PDF)"
                : "Tagihan Penyelamatan QRIS Sandbox"}
            </h3>
            <p className="text-xs text-slate-300 font-mono-num">
              {orderInfo.external_order_id} • {orderInfo.customer_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {message && (
            <div className="p-3 rounded-lg bg-emeraldop-soft border border-emeraldop/30 text-emeraldop text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {/* Visual Pratinjau Label Resi A6 */}
          {shipment.waybill_number ? (
            <div className="border-2 border-navy rounded-xl overflow-hidden bg-white shadow-sm">
              <div className="bg-navy text-white px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="text-xs font-extrabold tracking-wider">CODGUARD VERIFIED LABEL</div>
                  <div className="text-[11px] text-teal-200">
                    {shipment.courier_name || "J&T Express (Sandbox)"}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                    isPrepaidPaid ? "bg-emeraldop text-white" : "bg-terracotta text-white"
                  }`}
                >
                  {isPrepaidPaid ? "LUNAS QRIS" : "COD TUNAI"}
                </span>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Nomor Resi</div>
                  <div className="text-lg font-mono-num font-extrabold text-navy">
                    {shipment.waybill_number}
                  </div>
                  {/* Visual Barcode */}
                  <div className="mt-1.5 flex items-end gap-[2px] h-9 overflow-hidden">
                    {shipment.waybill_number.split("").map((ch, idx) => {
                      const code = ch.charCodeAt(0);
                      return (
                        <React.Fragment key={idx}>
                          <span
                            className="bg-navy inline-block h-full"
                            style={{ width: code % 2 === 0 ? "3px" : "1.5px" }}
                          />
                          <span
                            className="bg-navy inline-block h-full"
                            style={{ width: code % 3 === 0 ? "2px" : "4px" }}
                          />
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                <div
                  className={`p-2.5 rounded-lg text-xs font-bold font-mono-num border ${
                    isPrepaidPaid
                      ? "bg-emeraldop-soft border-emeraldop/30 text-emeraldop"
                      : "bg-terracotta-soft border-terracotta/30 text-terracotta"
                  }`}
                >
                  {isPrepaidPaid
                    ? "TAGIHAN KURIR: Rp0 (SUDAH LUNAS VIA QRIS)"
                    : `TAGIHAN COD TUNAI: ${formatRupiah(orderInfo.total_amount_idr)}`}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-200">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-tealop">Penerima</div>
                    <div className="font-bold text-navy mt-0.5">{orderInfo.customer_name}</div>
                    <div className="font-mono-num text-slate-600">
                      {orderInfo.phone_number} • {orderInfo.postal_code}
                    </div>
                    <div className="text-slate-600 mt-0.5 leading-snug">{orderInfo.address_raw}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-tealop">Pengirim &amp; Isi</div>
                    <div className="font-bold text-navy mt-0.5">{orderInfo.store_name}</div>
                    <ul className="mt-1 space-y-0.5 text-slate-600">
                      {orderInfo.items_json.map((it, i) => (
                        <li key={i}>
                          {it.qty}x {it.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span>Disetujui Manusia (HITL): {shipment.approved_by}</span>
                  <span>Format A6 (pdf-lib)</span>
                </div>
              </div>
            </div>
          ) : (
            /* Kartu Tagihan QRIS Sandbox Menunggu Bayar */
            <div className="rounded-xl border border-tealop/30 bg-tealop-soft/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-tealop font-bold text-sm">
                  <QrCode className="w-5 h-5" />
                  <span>Menunggu Pelunasan QRIS Midtrans</span>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amberop-soft text-amberop">
                  MENUNGGU BAYAR
                </span>
              </div>

              <div className="bg-white rounded-lg p-3 border border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Nominal Pesanan Awal</span>
                  <span className="font-mono-num line-through text-slate-400">
                    {formatRupiah(orderInfo.total_amount_idr)}
                  </span>
                </div>
                <div className="flex justify-between text-emeraldop">
                  <span>Diskon Ongkir Rescue QRIS</span>
                  <span className="font-mono-num font-semibold">
                    -{formatRupiah(shipment.prepaid_discount_idr)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-navy pt-1.5 border-t border-slate-200">
                  <span>Total Bayar QRIS</span>
                  <span className="font-mono-num">{formatRupiah(netQrisAmount)}</span>
                </div>
              </div>

              {shipment.prepaid_payment_url && (
                <a
                  href={shipment.prepaid_payment_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-tealop hover:underline inline-flex items-center gap-1 break-all"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  {shipment.prepaid_payment_url}
                </a>
              )}
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
          {isPrepaidWaiting && (
            <button
              type="button"
              disabled={simulating}
              onClick={handleSimulateQrisPay}
              className="px-4 py-2 rounded-lg bg-tealop hover:bg-tealop-light text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {simulating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              Simulasikan Bayar QRIS (Sandbox)
            </button>
          )}

          {shipment.waybill_number && (
            <a
              href={shipment.label_pdf_url || `/api/shipments/${shipment.id}/label`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-lg bg-emeraldop hover:bg-emeraldop-light text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Unduh PDF Resi A6
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
