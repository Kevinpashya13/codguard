/**
 * ============================================================================
 * 5 AUTONOMOUS AI TOOLS (Bab 10.2)
 * ============================================================================
 * HANYA 5 tool investigasi & rekomendasi yang didaftarkan ke Gemini AI SDK.
 * 3 Gated Action Tools (cetak resi, link QRIS, tolak order) SECARA ARSITEKTURAL
 * tidak ada di file ini sehingga tidak mungkin dieksekusi oleh AI tanpa klik manusia.
 */

import { tool } from "ai";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { validateAddressGeocoding } from "@/lib/integrations/geocodingClient";
import { computeDeterministicRiskScore } from "@/lib/risk/riskScoringEngine";
import { getOrCreateAgentSettings } from "@/lib/settings";
import { BuyerIntent, GeoMatchStatus, HitlDecisionType, RiskBreakdown } from "@/types/codguard";

export interface ToolStepEventPayload {
  step: number;
  tool: string;
  label: string;
  status: "running" | "done" | "warning";
  summary: string;
  risk_score?: number;
  risk_level?: string;
  channel?: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  duration_ms?: number;
}

export interface AgentToolContext {
  orderId: string;
  stepCounter: { current: number };
  state: {
    history?: {
      total_cod_orders: number;
      cod_success_count: number;
      cod_rto_count: number;
      recent_orders_15m: number;
      is_flagged: boolean;
    };
    geo?: {
      geo_match_status: GeoMatchStatus;
      lat: number;
      lng: number;
      resolved_district: string;
      resolved_city: string;
      is_red_zone: boolean;
      source: string;
      note: string;
    };
    risk?: RiskBreakdown;
    chatSent?: boolean;
    finalized?: boolean;
  };
  onStep?: (event: ToolStepEventPayload) => void;
}

async function recordAgentStep(
  ctx: AgentToolContext,
  params: {
    toolName: string;
    label: string;
    thoughtSummary: string;
    input: Record<string, unknown>;
    output: Record<string, unknown>;
    durationMs: number;
    status?: "done" | "warning";
    extraEvent?: Partial<ToolStepEventPayload>;
  }
) {
  ctx.stepCounter.current += 1;
  const stepNumber = ctx.stepCounter.current;

  await prisma.agentRun.create({
    data: {
      order_id: ctx.orderId,
      step_number: stepNumber,
      thought_summary: params.thoughtSummary,
      tool_name: params.toolName,
      tool_input_json: params.input as object,
      tool_output_json: params.output as object,
      duration_ms: params.durationMs,
    },
  });

  ctx.onStep?.({
    step: stepNumber,
    tool: params.toolName,
    label: params.label,
    status: params.status ?? "done",
    summary: params.thoughtSummary,
    input: params.input,
    output: params.output,
    duration_ms: params.durationMs,
    ...params.extraEvent,
  });
}

// ============================================================================
// Underlying Pure Executors (dipakai oleh Gemini Tool Calling & Fallback Runner)
// ============================================================================

export async function runGetBuyerHistory(
  ctx: AgentToolContext,
  input: { phone_number: string; order_id: string }
) {
  const started = Date.now();
  const profile = await prisma.buyerProfile.findUnique({
    where: { phone_number: input.phone_number },
  });

  const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
  const recentOrdersCount = await prisma.order.count({
    where: {
      phone_number: input.phone_number,
      created_at: { gte: fifteenMinAgo },
      id: { not: ctx.orderId },
    },
  });

  const total = profile?.total_cod_orders ?? 0;
  const success = profile?.cod_success_count ?? 0;
  const rto = profile?.cod_rto_count ?? 0;
  const flagged = profile?.is_flagged ?? false;

  ctx.state.history = {
    total_cod_orders: total,
    cod_success_count: success,
    cod_rto_count: rto,
    recent_orders_15m: recentOrdersCount,
    is_flagged: flagged,
  };

  const summary =
    total === 0
      ? `Pembeli baru (0 transaksi sebelumnya)${recentOrdersCount >= 2 ? `, terdeteksi ${recentOrdersCount} pesan berulang dalam 15 menit!` : ", tidak ada indikasi spam."}`
      : `Riwayat nomor ${input.phone_number}: ${success}x COD sukses, ${rto}x gagal COD${recentOrdersCount >= 2 ? `, plus ${recentOrdersCount} pesanan berulang dalam 15 menit!` : "."}`;

  const output = {
    ...ctx.state.history,
    summary,
  };

  await recordAgentStep(ctx, {
    toolName: "get_buyer_history",
    label: `Memeriksa riwayat COD nomor ${input.phone_number}`,
    thoughtSummary: summary,
    input,
    output,
    durationMs: Math.max(25, Date.now() - started),
    status: rto >= 2 || recentOrdersCount >= 2 ? "warning" : "done",
  });

  return output;
}

export async function runValidateAddressGeo(
  ctx: AgentToolContext,
  input: { address_raw: string; postal_code: string }
) {
  const started = Date.now();
  const settings = await getOrCreateAgentSettings();
  const order = await prisma.order.findUniqueOrThrow({ where: { id: ctx.orderId } });

  const geo = await validateAddressGeocoding({
    address_raw: input.address_raw,
    postal_code: input.postal_code,
    district_name: order.district_name,
    red_zones: settings.red_zones_json,
  });

  ctx.state.geo = {
    geo_match_status: geo.geo_match_status,
    lat: geo.lat,
    lng: geo.lng,
    resolved_district: geo.resolved_district,
    resolved_city: geo.resolved_city,
    is_red_zone: geo.is_red_zone,
    source: geo.source,
    note: geo.note,
  };

  await prisma.order.update({
    where: { id: ctx.orderId },
    data: {
      geo_lat: geo.lat,
      geo_lng: geo.lng,
      geo_match_status: geo.geo_match_status,
      district_name: order.district_name || geo.resolved_district,
    },
  });

  const output = {
    geo_match_status: geo.geo_match_status,
    lat: geo.lat,
    lng: geo.lng,
    resolved_district: geo.resolved_district,
    resolved_city: geo.resolved_city,
    is_red_zone: geo.is_red_zone,
    matched_red_zone: geo.matched_red_zone,
    source: geo.source,
    note: geo.note,
  };

  await recordAgentStep(ctx, {
    toolName: "validate_address_geo",
    label: "Memvalidasi alamat & kode pos via Geocoding",
    thoughtSummary: geo.note,
    input,
    output,
    durationMs: Math.max(35, Date.now() - started),
    status: geo.geo_match_status === "MISMATCH" || geo.is_red_zone ? "warning" : "done",
  });

  return output;
}

export async function runComputeRiskScore(
  ctx: AgentToolContext,
  input: { order_id: string; buyer_intent?: BuyerIntent }
) {
  const started = Date.now();
  const [order, settings] = await Promise.all([
    prisma.order.findUniqueOrThrow({
      where: { id: ctx.orderId },
      include: { buyer_profile: true },
    }),
    getOrCreateAgentSettings(),
  ]);

  const history = ctx.state.history ?? {
    total_cod_orders: order.buyer_profile.total_cod_orders,
    cod_success_count: order.buyer_profile.cod_success_count,
    cod_rto_count: order.buyer_profile.cod_rto_count,
    recent_orders_15m: 0,
    is_flagged: order.buyer_profile.is_flagged,
  };

  const geoStatus =
    ctx.state.geo?.geo_match_status ??
    ((order.geo_match_status as GeoMatchStatus) || "UNCHECKED");

  const breakdown = computeDeterministicRiskScore({
    total_cod_orders: history.total_cod_orders,
    cod_success_count: history.cod_success_count,
    cod_rto_count: history.cod_rto_count,
    recent_orders_15m: history.recent_orders_15m,
    address_raw: order.address_raw,
    district_name: ctx.state.geo?.resolved_district || order.district_name,
    geo_match_status: geoStatus,
    customer_name: order.customer_name,
    total_amount_idr: order.total_amount_idr,
    order_created_hour: order.order_created_hour,
    buyer_intent: input.buyer_intent ?? null,
    chat_threshold_score: settings.chat_threshold_score,
    new_buyer_cod_limit_idr: settings.new_buyer_cod_limit_idr,
    red_zones: settings.red_zones_json,
  });

  ctx.state.risk = breakdown;

  await prisma.order.update({
    where: { id: ctx.orderId },
    data: {
      risk_score: breakdown.total_score,
      risk_level: breakdown.risk_level,
      risk_breakdown_json: breakdown as unknown as object,
      agent_recommendation: breakdown.recommended_action,
    },
  });

  const summary = `Skor Risiko Gagal COD dihitung deterministik: ${breakdown.total_score}/100 (${breakdown.risk_level}). Ambang chat verifikasi: ${settings.chat_threshold_score}.`;
  const output = {
    risk_score: breakdown.total_score,
    risk_level: breakdown.risk_level,
    recommended_action: breakdown.recommended_action,
    chat_threshold_score: settings.chat_threshold_score,
    breakdown,
  };

  await recordAgentStep(ctx, {
    toolName: "compute_risk_score",
    label: "Menghitung skor risiko 4 sinyal deterministik",
    thoughtSummary: summary,
    input,
    output,
    durationMs: Math.max(18, Date.now() - started),
    status: breakdown.risk_level === "HIGH" ? "warning" : "done",
    extraEvent: {
      risk_score: breakdown.total_score,
      risk_level: breakdown.risk_level,
    },
  });

  return output;
}

export async function runSendVerificationChat(
  ctx: AgentToolContext,
  input: { order_id: string; message_text: string }
) {
  const started = Date.now();
  const settings = await getOrCreateAgentSettings();
  const currentScore = ctx.state.risk?.total_score ?? 0;

  if (currentScore < settings.chat_threshold_score) {
    return {
      skipped: true,
      reason: `Skor (${currentScore}) di bawah ambang batas chat (${settings.chat_threshold_score}).`,
    };
  }

  await prisma.verificationMessage.create({
    data: {
      order_id: ctx.orderId,
      sender: "AGENT",
      channel: "WEB_SIMULATOR",
      message_text: input.message_text,
    },
  });

  await prisma.order.update({
    where: { id: ctx.orderId },
    data: {
      status: "AWAITING_BUYER",
      agent_summary_plain: `Skor risiko ${currentScore}/100 (${ctx.state.risk?.risk_level}). Agen telah mengirim pesan konfirmasi alamat & opsi diskon QRIS ke Simulator HP Pembeli. Menunggu balasan pembeli.`,
    },
  });

  ctx.state.chatSent = true;

  const output = {
    sent: true,
    channel: "WEB_SIMULATOR",
    next_status: "AWAITING_BUYER",
  };

  await recordAgentStep(ctx, {
    toolName: "send_verification_chat",
    label: "Mengirim chat konfirmasi patokan ke pembeli",
    thoughtSummary: "Pesan verifikasi sopan berhasil dikirim ke Drawer Simulator HP Pembeli. Agen menunggu balasan.",
    input: { order_id: input.order_id, message_preview: input.message_text.slice(0, 120) },
    output,
    durationMs: Math.max(30, Date.now() - started),
    extraEvent: { channel: "WEB_SIMULATOR" },
  });

  return output;
}

export async function runFinalizeRecommendation(
  ctx: AgentToolContext,
  input: {
    order_id: string;
    recommendation: HitlDecisionType;
    plain_reason: string;
  }
) {
  const started = Date.now();

  await prisma.order.update({
    where: { id: ctx.orderId },
    data: {
      status: "NEEDS_APPROVAL",
      agent_recommendation: input.recommendation,
      agent_summary_plain: input.plain_reason,
    },
  });

  ctx.state.finalized = true;

  const output = {
    locked_status: "NEEDS_APPROVAL",
    recommendation: input.recommendation,
    plain_reason: input.plain_reason,
    hitl_guardrail: "ACTIVE_WAITING_HUMAN_CLICK",
  };

  await recordAgentStep(ctx, {
    toolName: "finalize_recommendation",
    label: "Mengunci rekomendasi di Gerbang Persetujuan Manusia (HITL)",
    thoughtSummary: `Rekomendasi akhir: ${input.recommendation}. ${input.plain_reason}`,
    input,
    output,
    durationMs: Math.max(20, Date.now() - started),
  });

  return output;
}

// ============================================================================
// Vercel AI SDK Tool Definitions (Hanya 5 Autonomous Tools)
// ============================================================================
export function createAutonomousAgentTools(ctx: AgentToolContext) {
  return {
    get_buyer_history: tool({
      description:
        "Memeriksa rekam jejak COD historis nomor HP pembeli (jumlah sukses, gagal COD/RTO) dan deteksi pesan berulang dalam 15 menit terakhir.",
      parameters: z.object({
        phone_number: z.string(),
        order_id: z.string(),
      }),
      execute: async (args) => runGetBuyerHistory(ctx, args),
    }),
    validate_address_geo: tool({
      description:
        "Memvalidasi kecocokan alamat dan kode pos via Geocoding API + cek apakah kecamatan masuk daftar Zona Merah gagal COD.",
      parameters: z.object({
        address_raw: z.string(),
        postal_code: z.string(),
      }),
      execute: async (args) => runValidateAddressGeo(ctx, args),
    }),
    compute_risk_score: tool({
      description:
        "Menghitung skor risiko gagal COD 0–100 secara deterministik berdasarkan 4 sinyal risiko dan menyimpannya ke database.",
      parameters: z.object({
        order_id: z.string(),
      }),
      execute: async (args) => runComputeRiskScore(ctx, args),
    }),
    send_verification_chat: tool({
      description:
        "Hanya dipanggil jika risk_score >= ambang batas chat (default 40). Mengirim pesan konfirmasi Bahasa Indonesia sopan ke Simulator HP Pembeli.",
      parameters: z.object({
        order_id: z.string(),
        message_text: z.string(),
      }),
      execute: async (args) => runSendVerificationChat(ctx, args),
    }),
    finalize_recommendation: tool({
      description:
        "Mengunci rekomendasi akhir (APPROVE_COD, OFFER_PREPAID, atau REJECT_ORDER) beserta penjelasan bahasa awam, lalu menghentikan agen di status NEEDS_APPROVAL.",
      parameters: z.object({
        order_id: z.string(),
        recommendation: z.enum(["APPROVE_COD", "OFFER_PREPAID", "REJECT_ORDER"]),
        plain_reason: z.string(),
      }),
      execute: async (args) => runFinalizeRecommendation(ctx, args),
    }),
  };
}
