import { google } from "@ai-sdk/google";
import { generateObject, generateText } from "ai";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getOrCreateAgentSettings } from "@/lib/settings";
import { BuyerIntent, HitlDecisionType, OrderItem } from "@/types/codguard";
import { CODGUARD_SYSTEM_PROMPT } from "./systemPrompt";
import {
  AgentToolContext,
  ToolStepEventPayload,
  createAutonomousAgentTools,
  runComputeRiskScore,
  runFinalizeRecommendation,
  runGetBuyerHistory,
  runSendVerificationChat,
  runValidateAddressGeo,
} from "./tools";

function hasGeminiApiKey(): boolean {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  return Boolean(key && key.length > 10 && !key.includes("..."));
}

function buildDefaultVerificationMessage(params: {
  customerName: string;
  storeName: string;
  itemsSummary: string;
  totalAmountIdr: number;
  addressRaw: string;
  prepaidDiscountIdr: number;
}): string {
  return `Halo Kak ${params.customerName}, kami dari tim verifikasi ${params.storeName}. Mohon konfirmasi pesanan COD ${params.itemsSummary} senilai Rp${params.totalAmountIdr.toLocaleString("id-ID")} ke alamat "${params.addressRaw}". Boleh dibantu patokan nomor rumah/warna pagar agar kurir mudah menemukan lokasi? Jika Kakak ingin pindah ke pembayaran QRIS, ada diskon ongkir Rp${params.prepaidDiscountIdr.toLocaleString("id-ID")} ya Kak.`;
}

function buildPlainReason(params: {
  riskScore: number;
  riskLevel: string;
  recommendation: HitlDecisionType;
  signals: string[];
}): string {
  const highlight =
    params.signals.length > 0
      ? `Faktor utama: ${params.signals.slice(0, 3).join("; ")}.`
      : "Seluruh sinyal riwayat nomor, alamat, dan transaksi terpantau normal.";

  if (params.recommendation === "APPROVE_COD") {
    return `Pesanan aman dikirim COD (Skor ${params.riskScore}/100 - ${params.riskLevel}). ${highlight}`;
  }
  if (params.recommendation === "OFFER_PREPAID") {
    return `Disarankan menawarkan pindah ke QRIS berdiskon ongkir (Skor ${params.riskScore}/100 - ${params.riskLevel}). ${highlight}`;
  }
  return `Risiko gagal COD tinggi (Skor ${params.riskScore}/100 - ${params.riskLevel}). Disarankan tolak pesanan untuk melindungi ongkir & stok. ${highlight}`;
}

/**
 * Menjalankan Investigasi Otonom Agen AI (Tool 1 s.d. Tool 5) dengan dukungan SSE streaming.
 * Menggunakan Gemini 2.5 Flash (Vercel AI SDK) jika API Key tersedia, dan secara otomatis
 * beralih ke orkestrator deterministik yang memanggil 5 tool yang sama apabila key kosong/timeout.
 */
export async function runOrderInvestigation(
  orderId: string,
  onStep?: (event: ToolStepEventPayload) => void
) {
  const [order, settings] = await Promise.all([
    prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { buyer_profile: true },
    }),
    getOrCreateAgentSettings(),
  ]);

  // Transisi ke status INVESTIGATING
  await prisma.order.update({
    where: { id: orderId },
    data: { status: "INVESTIGATING" },
  });

  // Reset trace sebelumnya jika order baru diinvestigasi ulang dari awal
  await prisma.agentRun.deleteMany({ where: { order_id: orderId } });

  const ctx: AgentToolContext = {
    orderId,
    stepCounter: { current: 0 },
    state: {},
    onStep,
  };

  const items = (order.items_json as unknown as OrderItem[]) || [];
  const itemsSummary = items.map((i) => `${i.qty}x ${i.name}`).join(", ") || "Pesanan COD";

  // 1. Jalur Gemini 2.5 Flash Multi-Step Tool Calling
  let usedGemini = false;
  if (hasGeminiApiKey()) {
    try {
      const tools = createAutonomousAgentTools(ctx);
      await generateText({
        model: google("gemini-2.5-flash"),
        system: CODGUARD_SYSTEM_PROMPT,
        tools,
        maxSteps: 6,
        prompt: `Investigasi pesanan COD baru berikut:
- order_id: ${order.id}
- external_order_id: ${order.external_order_id}
- toko: ${order.store_name}
- nama_penerima: ${order.customer_name}
- phone_number: ${order.phone_number}
- address_raw: ${order.address_raw}
- postal_code: ${order.postal_code}
- barang: ${itemsSummary}
- total_cod_idr: Rp${order.total_amount_idr.toLocaleString("id-ID")}
- ambang_chat_verifikasi: ${settings.chat_threshold_score}
- diskon_qris_idr: Rp${settings.prepaid_discount_idr.toLocaleString("id-ID")}

Jalankan Tool 1 (get_buyer_history), Tool 2 (validate_address_geo), lalu Tool 3 (compute_risk_score).
Setelah mendapat risk_score:
- Jika risk_score < ${settings.chat_threshold_score}, panggil finalize_recommendation dengan APPROVE_COD.
- Jika risk_score >= ${settings.chat_threshold_score}, panggil send_verification_chat dengan pesan sopan Bahasa Indonesia, lalu BERHENTI.`,
      });
      usedGemini = true;
    } catch (err) {
      console.warn("[CODGuard] Gemini API fallback ke orkestrator deterministik:", err);
    }
  }

  // 2. Pastikan seluruh langkah wajib lengkap (baik saat tanpa API key maupun jika LLM berhenti lebih awal)
  if (!ctx.state.history) {
    await runGetBuyerHistory(ctx, {
      phone_number: order.phone_number,
      order_id: order.id,
    });
  }

  if (!ctx.state.geo) {
    await runValidateAddressGeo(ctx, {
      address_raw: order.address_raw,
      postal_code: order.postal_code,
    });
  }

  if (!ctx.state.risk) {
    await runComputeRiskScore(ctx, { order_id: order.id });
  }

  const risk = ctx.state.risk!;
  const allReasons = [
    ...risk.signal_1_history_velocity.details.map((d) => d.label),
    ...risk.signal_2_address_geo.details.map((d) => d.label),
    ...risk.signal_3_transaction_identity.details.map((d) => d.label),
  ];

  if (risk.total_score >= settings.chat_threshold_score) {
    if (!ctx.state.chatSent) {
      const chatText = buildDefaultVerificationMessage({
        customerName: order.customer_name,
        storeName: order.store_name,
        itemsSummary,
        totalAmountIdr: order.total_amount_idr,
        addressRaw: order.address_raw,
        prepaidDiscountIdr: settings.prepaid_discount_idr,
      });
      await runSendVerificationChat(ctx, {
        order_id: order.id,
        message_text: chatText,
      });
    }
  } else if (!ctx.state.finalized) {
    await runFinalizeRecommendation(ctx, {
      order_id: order.id,
      recommendation: "APPROVE_COD",
      plain_reason: buildPlainReason({
        riskScore: risk.total_score,
        riskLevel: risk.risk_level,
        recommendation: "APPROVE_COD",
        signals: allReasons,
      }),
    });
  }

  const updatedOrder = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
  });

  return {
    order_id: updatedOrder.id,
    status: updatedOrder.status,
    risk_score: updatedOrder.risk_score,
    risk_level: updatedOrder.risk_level,
    agent_recommendation: updatedOrder.agent_recommendation,
    mode: usedGemini ? "gemini_2_5_flash" : "deterministic_fallback",
  };
}

// ============================================================================
// Analisis Balasan Chat Pembeli (Bahasa Indonesia / Slang -> Intent + Recalc)
// ============================================================================

const IntentSchema = z.object({
  intent: z.enum([
    "COOPERATIVE_CONFIRMED",
    "REQUEST_PREPAID",
    "EVASIVE_UNCERTAIN",
    "DENIES_ORDER",
  ]),
  confidence: z.number().min(0.5).max(1),
  plain_note: z.string(),
});

function classifyIndonesianReplyDeterministic(text: string): z.infer<typeof IntentSchema> {
  const lower = text.toLowerCase();

  // 1. Cek penolakan / salah sambung
  if (
    /(tidak\s*(merasa|pernah)?\s*(pesan|order|beli)|gak\s*(pesan|order|beli|jadi)|ga\s*(pesan|jadi)|bukan\s*saya|salah\s*sambung|batal|cancel|jangan\s*kirim|gak\s*tau|nggak\s*pesan)/i.test(
      lower
    )
  ) {
    return {
      intent: "DENIES_ORDER",
      confidence: 0.95,
      plain_note:
        "Pembeli menyatakan tidak merasa memesan, salah sambung, atau meminta batal. Risiko fiktif sangat tinggi.",
    };
  }

  // 2. Cek kesediaan pindah QRIS / transfer
  if (/(qris|transfer|tf|bayar\s*duluan|prepaid|link\s*bayar|diskon\s*ongkir|gopay|ovo|dana)/i.test(lower)) {
    return {
      intent: "REQUEST_PREPAID",
      confidence: 0.94,
      plain_note:
        "Pembeli kooperatif dan bersedia berpindah ke pembayaran QRIS untuk mendapatkan diskon ongkir.",
    };
  }

  // 3. Cek jawaban ragu-ragu / menghindar
  if (
    /(liat\s*nanti|lihat\s*nanti|gatau|gak\s*tau|belum\s*pasti|mungkin|terserah|nanti\s*aja|ribet|males)/i.test(
      lower
    )
  ) {
    return {
      intent: "EVASIVE_UNCERTAIN",
      confidence: 0.87,
      plain_note:
        "Jawaban pembeli terkesan ragu-ragu atau menghindar saat diminta konfirmasi alamat.",
    };
  }

  // 4. Cek konfirmasi kooperatif & patokan rumah
  if (
    /(iya|betul|benar|oke|ok|siap|pagar|rumah|blok|no\.?|nomor|rt|rw|samping|depan|sebelah|cat|warna|tunai|cash|ada\s*orang)/i.test(
      lower
    )
  ) {
    return {
      intent: "COOPERATIVE_CONFIRMED",
      confidence: 0.92,
      plain_note:
        "Pembeli mengonfirmasi pesanan dengan jelas dan memberikan patokan alamat/kesiapan bayar.",
    };
  }

  return {
    intent: "EVASIVE_UNCERTAIN",
    confidence: 0.72,
    plain_note:
      "Balasan pembeli belum mencantumkan konfirmasi patokan rumah yang jelas.",
  };
}

export async function analyzeBuyerReplyAndFinalize(params: {
  orderId: string;
  messageText: string;
  channel: "WEB_SIMULATOR" | "TELEGRAM";
}) {
  const started = Date.now();
  const [order, settings] = await Promise.all([
    prisma.order.findUniqueOrThrow({
      where: { id: params.orderId },
      include: { buyer_profile: true, agent_runs: true },
    }),
    getOrCreateAgentSettings(),
  ]);

  // 1. Analisis Intent Pembeli (Gemini 2.5 Flash jika tersedia, fallback deterministik jika tidak)
  let analysis = classifyIndonesianReplyDeterministic(params.messageText);
  let analysisMode: "gemini_2_5_flash" | "deterministic_fallback" = "deterministic_fallback";

  if (hasGeminiApiKey()) {
    try {
      const { object } = await generateObject({
        model: google("gemini-2.5-flash"),
        schema: IntentSchema,
        prompt: `Analisis balasan pembeli COD di Indonesia terhadap pesan verifikasi alamat:
Pesanan: ${order.external_order_id} (${order.customer_name}, Rp${order.total_amount_idr.toLocaleString("id-ID")})
Balasan pembeli: "${params.messageText}"

Klasifikasikan ke salah satu intent:
- COOPERATIVE_CONFIRMED: Pembeli mengonfirmasi pesanan & memberi patokan rumah/kesiapan tunai.
- REQUEST_PREPAID: Pembeli tertarik / bersedia pindah ke pembayaran QRIS / transfer.
- EVASIVE_UNCERTAIN: Pembeli ragu-ragu, menghindar, atau tidak memberi kejelasan alamat.
- DENIES_ORDER: Pembeli merasa tidak memesan, salah sambung, atau membatalkan pesanan.

Berikan plain_note singkat dalam Bahasa Indonesia awam (1-2 kalimat).`,
      });
      analysis = object;
      analysisMode = "gemini_2_5_flash";
    } catch {
      // Gunakan hasil klasifikasi deterministik yang sudah siap
    }
  }

  // 2. Hitung ulang skor risiko secara deterministik (Sinyal 1-4)
  const existingStepsCount = order.agent_runs.length;
  const ctx: AgentToolContext = {
    orderId: order.id,
    stepCounter: { current: existingStepsCount },
    state: {},
  };

  const scoreRes = await runComputeRiskScore(ctx, {
    order_id: order.id,
    buyer_intent: analysis.intent as BuyerIntent,
  });

  const delta = scoreRes.breakdown.signal_4_buyer_response.score;

  // 3. Simpan pesan pembeli + hasil analisis intent ke verification_messages
  await prisma.verificationMessage.create({
    data: {
      order_id: order.id,
      sender: "BUYER",
      channel: params.channel,
      message_text: params.messageText,
      intent_analysis_json: {
        intent: analysis.intent,
        confidence: analysis.confidence,
        score_delta: delta,
        plain_note: analysis.plain_note,
        mode: analysisMode,
      },
    },
  });

  // 4. Kunci status di NEEDS_APPROVAL melalui Tool 5 (finalize_recommendation)
  const recommendation = scoreRes.recommended_action;
  const plainSummary =
    recommendation === "OFFER_PREPAID"
      ? `${analysis.plain_note} Disarankan kirim link QRIS diskon ongkir Rp${settings.prepaid_discount_idr.toLocaleString("id-ID")}.`
      : recommendation === "REJECT_ORDER"
        ? `${analysis.plain_note} Disarankan tolak pesanan untuk menghemat ongkir bolak-balik Rp${(order.shipping_cost_est_idr * 2).toLocaleString("id-ID")}.`
        : `${analysis.plain_note} Skor risiko turun ke ${scoreRes.risk_score}/100 (${scoreRes.risk_level}) — aman lanjut cetak resi COD.`;

  await runFinalizeRecommendation(ctx, {
    order_id: order.id,
    recommendation,
    plain_reason: plainSummary,
  });

  return {
    status: "NEEDS_APPROVAL" as const,
    intent: analysis.intent,
    confidence: analysis.confidence,
    score_delta: delta,
    updated_risk_score: scoreRes.risk_score,
    risk_level: scoreRes.risk_level,
    agent_recommendation: recommendation,
    agent_summary_plain: plainSummary,
    duration_ms: Date.now() - started,
    mode: analysisMode,
  };
}
