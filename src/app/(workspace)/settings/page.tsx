"use client";

import React, { useEffect, useState } from "react";
import {
  SlidersHorizontal,
  Save,
  Plus,
  X,
  Webhook,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
} from "lucide-react";
import { AgentSettingsDTO } from "@/types/codguard";
import { formatRupiah } from "@/lib/format";

export default function SettingsPage() {
  const [settings, setSettings] = useState<AgentSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newZone, setNewZone] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.ok) setSettings(json.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_threshold_score: settings.chat_threshold_score,
          new_buyer_cod_limit_idr: settings.new_buyer_cod_limit_idr,
          prepaid_discount_idr: settings.prepaid_discount_idr,
          red_zones_json: settings.red_zones_json,
          store_webhook_callback_url: settings.store_webhook_callback_url,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setSettings(json.data);
        setToast(
          "Kebijakan Agen berhasil disimpan ke database dan langsung berlaku untuk investigasi pesanan berikutnya."
        );
        setTimeout(() => setToast(null), 5000);
      }
    } finally {
      setSaving(false);
    }
  };

  const addRedZone = () => {
    if (!settings || !newZone.trim()) return;
    const val = newZone.trim();
    if (!settings.red_zones_json.includes(val)) {
      setSettings({
        ...settings,
        red_zones_json: [...settings.red_zones_json, val],
      });
    }
    setNewZone("");
  };

  const removeRedZone = (zone: string) => {
    if (!settings) return;
    setSettings({
      ...settings,
      red_zones_json: settings.red_zones_json.filter((z) => z !== zone),
    });
  };

  const copyEndpoint = () => {
    if (!settings?.webhook_endpoint) return;
    navigator.clipboard.writeText(settings.webhook_endpoint);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  if (loading || !settings) {
    return (
      <div className="py-16 text-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-tealop" />
        Memuat kebijakan agen &amp; konfigurasi webhook...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-navy tracking-tight">
          Kebijakan Agen AI &amp; Integrasi Webhook
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Atur sensitivitas skor risiko COD, daftar kecamatan Zona Merah, diskon penyelamatan QRIS,
          serta kredensial webhook untuk Toko Web Existing Anda.
        </p>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emeraldop text-white text-sm font-medium flex items-center gap-2.5 shadow-md">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* Card 1: Ambang Batas & Aturan Risiko */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <SlidersHorizontal className="w-4 h-4 text-tealop" />
            <h2 className="text-sm font-bold text-navy">Sensitivitas Mesin Risiko 4 Sinyal</h2>
          </div>

          {/* Slider Ambang Batas Chat Verifikasi */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-navy">
                Ambang Batas Skor Kirim Chat Verifikasi
              </label>
              <span className="font-mono-num text-sm font-extrabold px-2.5 py-0.5 rounded bg-tealop-soft text-tealop">
                &ge; {settings.chat_threshold_score} / 100
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={75}
              step={5}
              value={settings.chat_threshold_score}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  chat_threshold_score: Number(e.target.value),
                })
              }
              className="w-full accent-tealop cursor-pointer"
            />
            <p className="text-xs text-slate-500">
              Pesanan dengan skor di bawah <strong>{settings.chat_threshold_score}</strong> akan
              langsung melewati tahap chat dan masuk Gerbang HITL dengan saran <em>Approve COD</em>.
            </p>
          </div>

          {/* Batas Nominal COD & Diskon Rescue QRIS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                Batas Nominal COD Aman (Pembeli Baru)
              </label>
              <input
                type="number"
                min={50000}
                step={25000}
                value={settings.new_buyer_cod_limit_idr}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    new_buyer_cod_limit_idr: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-tealop/40"
              />
              <p className="text-xs text-slate-500 mt-1">
                Saat ini: {formatRupiah(settings.new_buyer_cod_limit_idr)} (+15 poin jika pembeli baru melebihi batas ini)
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1">
                Nominal Diskon Ongkir Rescue QRIS
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={settings.prepaid_discount_idr}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    prepaid_discount_idr: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-tealop/40"
              />
              <p className="text-xs text-slate-500 mt-1">
                Potongan otomatis saat seller klik &ldquo;Tawarkan Pindah QRIS&rdquo; ({formatRupiah(settings.prepaid_discount_idr)}).
              </p>
            </div>
          </div>

          {/* Daftar Kecamatan Zona Merah */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="block text-sm font-semibold text-navy">
              Daftar Kecamatan Zona Merah Gagal COD (+15 Poin Risiko)
            </label>

            <div className="flex flex-wrap gap-2">
              {settings.red_zones_json.map((zone) => (
                <span
                  key={zone}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-terracotta-soft text-terracotta text-xs font-semibold border border-terracotta/25"
                >
                  {zone}
                  <button
                    type="button"
                    onClick={() => removeRedZone(zone)}
                    className="hover:bg-terracotta/15 rounded-full p-0.5"
                    aria-label={`Hapus ${zone}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 max-w-md">
              <input
                type="text"
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRedZone();
                  }
                }}
                placeholder="Tambah nama kecamatan zona merah..."
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-tealop/40"
              />
              <button
                type="button"
                onClick={addRedZone}
                className="px-3.5 py-2 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Integrasi Webhook Toko Web Existing */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Webhook className="w-4 h-4 text-tealop" />
            <h2 className="text-sm font-bold text-navy">
              Integrasi Webhook Toko Web Existing (HMAC-SHA256)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Endpoint Penerima Order CODGuard (POST)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={settings.webhook_endpoint || "/api/webhooks/orders"}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono-num text-xs text-navy"
                />
                <button
                  type="button"
                  onClick={copyEndpoint}
                  className="p-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-navy"
                  title="Salin Endpoint"
                >
                  {copiedUrl ? <Check className="w-4 h-4 text-emeraldop" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Webhook Secret Key (Header: X-Store-Signature)
              </label>
              <input
                type="text"
                readOnly
                value={settings.webhook_secret_masked || "cg_whsec_••••••••"}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono-num text-xs text-navy"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              URL Callback Sinkronisasi Status ke Toko Existing
            </label>
            <input
              type="url"
              value={settings.store_webhook_callback_url || ""}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  store_webhook_callback_url: e.target.value,
                })
              }
              placeholder="https://toko-anda.vercel.app/api/codguard-callback"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono-num text-xs focus:outline-none focus:ring-2 focus:ring-tealop/40"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-tealop hover:bg-tealop-light text-white font-bold text-sm inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan Kebijakan Agen
          </button>
        </div>
      </form>
    </div>
  );
}
