import {
  BuyerIntent,
  GeoMatchStatus,
  HitlDecisionType,
  RiskBreakdown,
  RiskLevel,
  RiskSignalDetail,
} from "@/types/codguard";
import { DEFAULT_RED_ZONE_DISTRICTS, isRedZoneDistrict } from "./redZones";

export interface RiskScoringInput {
  // Signal 1: Buyer History & Velocity
  total_cod_orders: number;
  cod_success_count: number;
  cod_rto_count: number;
  recent_orders_15m: number;

  // Signal 2: Address & Geocoding
  address_raw: string;
  district_name?: string | null;
  geo_match_status: GeoMatchStatus;

  // Signal 3: Transaction & Identity
  customer_name: string;
  total_amount_idr: number;
  order_created_hour: number;

  // Signal 4: Buyer Interactive Chat Response (optional)
  buyer_intent?: BuyerIntent | null;

  // Configurable seller policies (from /settings)
  chat_threshold_score?: number;
  new_buyer_cod_limit_idr?: number;
  red_zones?: string[];
}

const DUMMY_NAME_TOKENS = [
  "asdf",
  "qwer",
  "zxcv",
  "xyz",
  "test",
  "testing",
  "bos ku",
  "bosku",
  "pembeli",
  "anonim",
  "fiktif",
  "dummy",
  "aaa",
  "xxx",
];

export function isSuspiciousRecipientName(name: string): boolean {
  const cleaned = name.trim();
  const lettersOnly = cleaned.replace(/[^a-zA-Z]/g, "");
  if (lettersOnly.length < 3) return true;
  if (!/[aiueoAIUEO]/.test(lettersOnly)) return true;
  if (/(.)\1{2,}/i.test(lettersOnly)) return true;

  const lower = cleaned.toLowerCase();
  return DUMMY_NAME_TOKENS.some((token) => lower.includes(token));
}

export function hasConcreteHouseLandmark(addressRaw: string): boolean {
  // Memeriksa keberadaan nomor rumah, RT/RW, Blok, Kavling, atau patokan alamat spesifik
  const hasSpecificMarker =
    /(no\.?\s*\d|rt\.?\s*\d|rw\.?\s*\d|blok\s*[a-z0-9]|kav\.?\s*\d|gang\s*\d|gg\.?\s*\d)/i.test(
      addressRaw
    );
  const hasStreetPrefix = /(jl\.?|jalan|gg\.?|gang|perum|komplek|kp\.?|kampung)/i.test(
    addressRaw
  );
  return addressRaw.trim().length >= 20 && hasSpecificMarker && hasStreetPrefix;
}

export function getIntentScoreDelta(intent?: BuyerIntent | null): {
  delta: number;
  reason: string;
} {
  switch (intent) {
    case "COOPERATIVE_CONFIRMED":
      return {
        delta: -25,
        reason: "Pembeli kooperatif mengonfirmasi pesanan dan memberikan patokan rumah jelas.",
      };
    case "REQUEST_PREPAID":
      return {
        delta: -20,
        reason: "Pembeli bersedia pindah ke pembayaran QRIS (menghilangkan risiko gagal COD).",
      };
    case "EVASIVE_UNCERTAIN":
      return {
        delta: 15,
        reason: "Jawaban pembeli ragu-ragu atau menghindar saat diminta patokan alamat.",
      };
    case "DENIES_ORDER":
      return {
        delta: 35,
        reason: "Pembeli mengaku tidak pernah memesan atau salah sambung (indikasi order fiktif).",
      };
    case "UNRESPONSIVE":
      return {
        delta: 35,
        reason: "Pembeli tidak merespons konfirmasi pesanan berisiko tinggi.",
      };
    default:
      return { delta: 0, reason: "Belum ada balasan chat verifikasi." };
  }
}

export function classifyRiskLevel(score: number, chatThreshold = 40): RiskLevel {
  if (score >= 70) return "HIGH";
  if (score >= chatThreshold) return "MEDIUM";
  return "LOW";
}

export function determineRecommendation(
  score: number,
  buyerIntent?: BuyerIntent | null,
  chatThreshold = 40
): HitlDecisionType {
  if (buyerIntent === "DENIES_ORDER") return "REJECT_ORDER";
  if (buyerIntent === "REQUEST_PREPAID") return "OFFER_PREPAID";
  if (score >= 70) return "REJECT_ORDER";
  if (score >= chatThreshold) return "OFFER_PREPAID";
  return "APPROVE_COD";
}

/**
 * Mesin Penilaian Risiko COD 4 Sinyal Deterministik (Anti-Halusinasi).
 * Seluruh pembobotan angka 0–100 dihitung murni oleh TypeScript agar dapat diaudit.
 */
export function computeDeterministicRiskScore(input: RiskScoringInput): RiskBreakdown {
  const baseScore = 20;
  const chatThreshold = input.chat_threshold_score ?? 40;
  const newBuyerLimit = input.new_buyer_cod_limit_idr ?? 300000;
  const redZones = input.red_zones ?? DEFAULT_RED_ZONE_DISTRICTS;

  // =========================================================================
  // Sinyal 1 — Riwayat Nomor & Velocity (Maks. 40 poin, diskon loyal -15)
  // =========================================================================
  const s1Details: RiskSignalDetail[] = [];
  let s1Raw = 0;

  const rtoRate =
    input.total_cod_orders > 0 ? input.cod_rto_count / input.total_cod_orders : 0;

  if (input.cod_rto_count >= 2 || (input.total_cod_orders > 0 && rtoRate > 0.4)) {
    s1Raw += 35;
    s1Details.push({
      label: "Riwayat Gagal COD Berulang",
      points: 35,
      reason: `Nomor ini memiliki ${input.cod_rto_count}x gagal COD dari ${input.total_cod_orders} pesanan (rasio ${Math.round(rtoRate * 100)}%).`,
    });
  } else if (input.cod_rto_count === 1) {
    s1Raw += 15;
    s1Details.push({
      label: "Pernah Gagal COD 1x",
      points: 15,
      reason: "Nomor ini pernah tercatat 1x paket COD dikembalikan.",
    });
  }

  if (input.recent_orders_15m >= 2) {
    s1Raw += 20;
    s1Details.push({
      label: "Pesan Berulang Mencurigakan",
      points: 20,
      reason: `Terdeteksi ${input.recent_orders_15m} pesanan dari nomor yang sama dalam 15 menit terakhir.`,
    });
  }

  if (input.cod_success_count >= 3 && input.cod_rto_count === 0) {
    s1Raw -= 15;
    s1Details.push({
      label: "Pelanggan Loyal Terpercaya",
      points: -15,
      reason: `${input.cod_success_count}x transaksi COD sukses tanpa pernah gagal bayar.`,
    });
  }

  const s1Score = Math.max(-15, Math.min(40, s1Raw));

  // =========================================================================
  // Sinyal 2 — Validitas Alamat & Zona Merah (Maks. 35 poin)
  // =========================================================================
  const s2Details: RiskSignalDetail[] = [];
  let s2Raw = 0;

  if (input.geo_match_status === "MISMATCH") {
    s2Raw += 25;
    s2Details.push({
      label: "Alamat & Kode Pos Tidak Cocok",
      points: 25,
      reason: "Hasil validasi lokasi menunjukkan alamat tidak sesuai dengan wilayah kode pos.",
    });
  } else if (input.geo_match_status === "PARTIAL") {
    s2Raw += 5;
    s2Details.push({
      label: "Kecocokan Alamat Parsial",
      points: 5,
      reason: "Kode pos sesuai kecamatan, tetapi titik rumah spesifik belum terverifikasi.",
    });
  }

  if (!hasConcreteHouseLandmark(input.address_raw)) {
    s2Raw += 15;
    s2Details.push({
      label: "Patokan Rumah Belum Lengkap",
      points: 15,
      reason: "Alamat terlalu singkat atau belum mencantumkan nomor rumah, Blok, maupun RT/RW.",
    });
  }

  const redZoneCheck = isRedZoneDistrict(input.address_raw, input.district_name, redZones);
  if (redZoneCheck.isRedZone) {
    s2Raw += 15;
    s2Details.push({
      label: "Wilayah Zona Merah Gagal COD",
      points: 15,
      reason: `Kecamatan "${redZoneCheck.matchedZone}" masuk daftar wilayah berisiko retur tinggi (>30%).`,
    });
  }

  const s2Score = Math.max(0, Math.min(35, s2Raw));

  // =========================================================================
  // Sinyal 3 — Anomali Transaksi & Identitas (Maks. 25 poin)
  // =========================================================================
  const s3Details: RiskSignalDetail[] = [];
  let s3Raw = 0;

  if (input.total_cod_orders === 0 && input.total_amount_idr > newBuyerLimit) {
    s3Raw += 15;
    s3Details.push({
      label: "Nominal COD Tinggi (Pembeli Baru)",
      points: 15,
      reason: `Pembeli baru dengan nilai COD Rp${input.total_amount_idr.toLocaleString("id-ID")} (di atas batas aman Rp${newBuyerLimit.toLocaleString("id-ID")}).`,
    });
  }

  if (input.order_created_hour >= 1 && input.order_created_hour <= 4) {
    s3Raw += 10;
    s3Details.push({
      label: "Transaksi Dini Hari",
      points: 10,
      reason: `Pesanan dibuat pukul 0${input.order_created_hour}:00 WIB (jam rawan pesanan impulsif/iseng).`,
    });
  }

  if (isSuspiciousRecipientName(input.customer_name)) {
    s3Raw += 15;
    s3Details.push({
      label: "Nama Penerima Tidak Wajar",
      points: 15,
      reason: `Nama penerima "${input.customer_name}" terdeteksi acak atau tidak menyerupai nama asli.`,
    });
  }

  const s3Score = Math.max(0, Math.min(25, s3Raw));

  // =========================================================================
  // Sinyal 4 — Analisis Respons Interaktif (Delta -25 s.d. +35)
  // =========================================================================
  const intentEval = getIntentScoreDelta(input.buyer_intent);
  const s4Score = intentEval.delta;

  const rawTotal = baseScore + s1Score + s2Score + s3Score + s4Score;
  const totalScore = Math.max(0, Math.min(100, rawTotal));
  const riskLevel = classifyRiskLevel(totalScore, chatThreshold);
  const recommendedAction = determineRecommendation(
    totalScore,
    input.buyer_intent,
    chatThreshold
  );

  return {
    base_score: baseScore,
    signal_1_history_velocity: {
      score: s1Score,
      max: 40,
      details: s1Details,
    },
    signal_2_address_geo: {
      score: s2Score,
      max: 35,
      details: s2Details,
    },
    signal_3_transaction_identity: {
      score: s3Score,
      max: 25,
      details: s3Details,
    },
    signal_4_buyer_response: {
      score: s4Score,
      ...(input.buyer_intent ? { intent: input.buyer_intent, reason: intentEval.reason } : {}),
    },
    total_score: totalScore,
    risk_level: riskLevel,
    recommended_action: recommendedAction,
  };
}
