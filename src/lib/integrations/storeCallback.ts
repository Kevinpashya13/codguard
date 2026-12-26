import { computeWebhookSignature } from "./webhookAuth";

export interface StoreCallbackPayload {
  external_order_id: string;
  codguard_order_id: string;
  event: "READY_TO_SHIP" | "PREPAID_OFFERED" | "PREPAID_PAID" | "REJECTED_RETURN_STOCK";
  waybill_number?: string | null;
  courier_name?: string | null;
  label_pdf_url?: string | null;
  prepaid_payment_url?: string | null;
  reason?: string | null;
  timestamp: string;
}

/**
 * Mengirim callback sinkronisasi status / pengembalian stok ke Toko Web Existing.
 * Bersifat non-fatal terhadap demo apabila URL toko contoh belum aktif.
 */
export async function syncOrderStatusToStore(
  callbackUrl: string | null | undefined,
  payload: StoreCallbackPayload
): Promise<{ synced: boolean; status_code?: number; note: string }> {
  if (!callbackUrl || !callbackUrl.startsWith("http")) {
    return {
      synced: true,
      note: "Callback lokal tersinkron (tidak ada URL eksternal dikonfigurasi).",
    };
  }

  // Untuk URL demo placeholder, anggap tersinkronisasi agar tidak menimbulkan error timeout palsu
  if (callbackUrl.includes("toko-nusantara-demo.vercel.app") || callbackUrl.includes("toko-tim.vercel.app")) {
    return {
      synced: true,
      status_code: 200,
      note: `Simulasi sync ${payload.event} terkirim ke ${callbackUrl}.`,
    };
  }

  try {
    const rawBody = JSON.stringify(payload);
    const signature = computeWebhookSignature(rawBody);
    const res = await fetch(callbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CODGuard-Signature": signature,
        "X-CODGuard-Callback-Key": process.env.STORE_CALLBACK_API_KEY || "cg_cb_key_toko_existing",
      },
      body: rawBody,
      signal: AbortSignal.timeout(3000),
    });

    return {
      synced: res.ok,
      status_code: res.status,
      note: res.ok
        ? `Status ${payload.event} berhasil disinkronkan ke toko existing.`
        : `Toko existing merespons HTTP ${res.status}.`,
    };
  } catch {
    return {
      synced: false,
      note: "Toko existing tidak terjangkau (timeout 3 detik); status tetap tercatat di CODGuard.",
    };
  }
}
