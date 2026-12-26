import { HitlDecisionType, OrderStatus, RiskLevel } from "@/types/codguard";

export function formatRupiah(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

export function formatDateTimeWib(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getRiskBadgeStyle(level: RiskLevel | string): {
  label: string;
  className: string;
} {
  switch (level) {
    case "LOW":
      return {
        label: "Risiko Rendah",
        className: "bg-emeraldop-soft text-emeraldop border border-emeraldop/25",
      };
    case "MEDIUM":
      return {
        label: "Risiko Sedang",
        className: "bg-amberop-soft text-amberop border border-amberop/30",
      };
    case "HIGH":
      return {
        label: "Risiko Tinggi",
        className: "bg-terracotta-soft text-terracotta border border-terracotta/30",
      };
    default:
      return {
        label: "Menunggu Analisis",
        className: "bg-slate-100 text-slate-600 border border-slate-200",
      };
  }
}

export function getStatusBadgeStyle(status: OrderStatus | string): {
  label: string;
  className: string;
} {
  switch (status) {
    case "RECEIVED":
      return {
        label: "Order Baru Masuk",
        className: "bg-slate-100 text-slate-700 border border-slate-200",
      };
    case "INVESTIGATING":
      return {
        label: "AI Sedang Menginvestigasi...",
        className: "bg-tealop-soft text-tealop border border-tealop/30 animate-pulse",
      };
    case "AWAITING_BUYER":
      return {
        label: "Menunggu Balasan Pembeli",
        className: "bg-amberop-soft text-amberop border border-amberop/30",
      };
    case "NEEDS_APPROVAL":
      return {
        label: "Menunggu Persetujuan (HITL)",
        className: "bg-terracotta-soft text-terracotta border border-terracotta/30 font-semibold",
      };
    case "APPROVED_DISPATCHED":
      return {
        label: "Resi COD Terbit",
        className: "bg-emeraldop-soft text-emeraldop border border-emeraldop/25",
      };
    case "PREPAID_OFFERED":
      return {
        label: "Link QRIS Terkirim",
        className: "bg-tealop-soft text-tealop border border-tealop/30",
      };
    case "PREPAID_PAID":
      return {
        label: "LUNAS QRIS - RESI SIAP",
        className: "bg-emeraldop text-white border border-emeraldop font-semibold",
      };
    case "REJECTED":
      return {
        label: "Ditolak (Stok Aman)",
        className: "bg-slate-200 text-slate-700 border border-slate-300",
      };
    default:
      return {
        label: status,
        className: "bg-slate-100 text-slate-700 border border-slate-200",
      };
  }
}

export function getRecommendationLabel(rec: HitlDecisionType | string | null | undefined): {
  title: string;
  badgeClass: string;
} {
  switch (rec) {
    case "APPROVE_COD":
      return {
        title: "Setujui & Cetak Resi COD",
        badgeClass: "bg-emeraldop-soft text-emeraldop border border-emeraldop/30",
      };
    case "OFFER_PREPAID":
      return {
        title: "Tawarkan Pindah QRIS Diskon",
        badgeClass: "bg-tealop-soft text-tealop border border-tealop/30",
      };
    case "REJECT_ORDER":
      return {
        title: "Tolak Pesanan (Lindungi Ongkir)",
        badgeClass: "bg-terracotta-soft text-terracotta border border-terracotta/30",
      };
    default:
      return {
        title: "Menunggu Evaluasi Agen",
        badgeClass: "bg-slate-100 text-slate-600 border border-slate-200",
      };
  }
}
