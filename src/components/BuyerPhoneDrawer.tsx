"use client";

import React, { useState } from "react";
import { X, Send, Smartphone, Loader2, Sparkles, CheckCheck } from "lucide-react";
import { VerificationMessageDTO } from "@/types/codguard";
import { formatDateTimeWib } from "@/lib/format";

interface BuyerPhoneDrawerProps {
  open: boolean;
  onClose: () => void;
  orderId: string;
  customerName: string;
  phoneNumber: string;
  storeName: string;
  messages: VerificationMessageDTO[];
  isFinalized: boolean;
  onReplyAnalyzed: () => Promise<void>;
}

const QUICK_REPLIES = [
  {
    label: "Kooperatif (Pagar Biru)",
    text: "Iya betul kak, saya pesan. Rumah pagar biru Blok C4 No. 12, uang tunai sudah siap di rumah.",
  },
  {
    label: "Mau Pindah QRIS",
    text: "Iya betul kak, tapi kalau bisa pindah bayar QRIS dapat diskon ongkir boleh deh kirim linknya.",
  },
  {
    label: "Tidak Merasa Pesan",
    text: "Salah sambung, saya tidak pernah merasa pesan barang apa-apa!",
  },
];

export default function BuyerPhoneDrawer({
  open,
  onClose,
  orderId,
  customerName,
  phoneNumber,
  storeName,
  messages,
  isFinalized,
  onReplyAnalyzed,
}: BuyerPhoneDrawerProps) {
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const sendMessage = async (text: string) => {
    if (!text.trim() || sending || isFinalized) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/buyer-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message_text: text.trim(),
          channel: "WEB_SIMULATOR",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Gagal mengirim balasan.");
      } else {
        setInputText("");
        await onReplyAnalyzed();
      }
    } catch {
      setError("Koneksi terputus saat mengirim balasan.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy/45 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200">
        {/* Drawer Header */}
        <div className="px-4 py-3.5 bg-navy text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-tealop flex items-center justify-center">
              <Smartphone className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">Simulator HP Pembeli</div>
              <div className="text-[11px] text-slate-300 font-mono-num">
                {customerName} • {phoneNumber}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200"
            aria-label="Tutup Simulator"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simulated WhatsApp-style Phone Screen */}
        <div className="flex-1 overflow-y-auto bg-[#ECE5DD] p-4 space-y-3">
          <div className="text-center">
            <span className="inline-block text-[11px] bg-white/85 text-slate-600 px-3 py-1 rounded-full shadow-sm">
              Simulasi Chat Resmi • {storeName} (Tanpa Login WA)
            </span>
          </div>

          {messages.length === 0 ? (
            <div className="bg-white/90 rounded-lg p-4 text-center text-xs text-slate-600 shadow-sm">
              Belum ada pesan verifikasi dari Agen AI. Pesan otomatis muncul untuk pesanan berisiko
              sedang–tinggi (skor &ge; 40).
            </div>
          ) : (
            messages.map((msg) => {
              const isBuyer = msg.sender === "BUYER";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isBuyer ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
                      isBuyer
                        ? "bg-[#DCF8C6] text-slate-900 rounded-br-sm"
                        : "bg-white text-slate-800 rounded-bl-sm"
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wide mb-1 text-slate-500">
                      {isBuyer ? `Pembeli (${customerName})` : "Agen AI CODGuard"}
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed break-words">
                      {msg.message_text}
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-slate-500 font-mono-num">
                      <span>{formatDateTimeWib(msg.created_at)}</span>
                      {isBuyer && <CheckCheck className="w-3 h-3 text-tealop" />}
                    </div>
                  </div>

                  {msg.intent_analysis_json && (
                    <div className="mt-1.5 max-w-[85%] bg-navy text-white text-[11px] px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow">
                      <Sparkles className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                      <span>
                        <strong>Analisis AI:</strong> {msg.intent_analysis_json.intent} (Delta{" "}
                        <span className="font-mono-num">
                          {msg.intent_analysis_json.score_delta > 0 ? "+" : ""}
                          {msg.intent_analysis_json.score_delta}
                        </span>{" "}
                        poin)
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2 bg-white/95 border border-tealop/30 text-tealop px-3.5 py-2.5 rounded-xl text-xs font-medium shadow-sm">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>Agen Menganalisis Balasan & Menghitung Ulang Skor Risiko...</span>
            </div>
          )}
        </div>

        {/* Quick Replies & Input */}
        <div className="p-3 bg-white border-t border-slate-200 space-y-2.5">
          {error && (
            <div className="text-xs text-terracotta bg-terracotta-soft px-3 py-2 rounded-lg">
              {error}
            </div>
          )}

          {isFinalized ? (
            <div className="text-xs text-slate-500 bg-slate-100 px-3 py-2.5 rounded-lg text-center">
              Pesanan sudah diputuskan oleh seller. Simulator chat dalam mode baca saja.
            </div>
          ) : (
            <>
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                  Balasan Cepat Uji Demo (Klik 1x):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REPLIES.map((qr) => (
                    <button
                      key={qr.label}
                      type="button"
                      disabled={sending}
                      onClick={() => sendMessage(qr.text)}
                      className="text-xs px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-tealop-soft hover:text-tealop border border-slate-200 transition-colors disabled:opacity-50"
                    >
                      {qr.label}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(inputText);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Ketik balasan bebas sebagai pembeli..."
                  disabled={sending}
                  className="flex-1 text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-tealop/40 focus:border-tealop"
                />
                <button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  className="px-3.5 py-2 rounded-lg bg-tealop text-white hover:bg-tealop-light disabled:opacity-50 inline-flex items-center gap-1.5 text-sm font-semibold"
                >
                  <Send className="w-4 h-4" />
                  Kirim
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
