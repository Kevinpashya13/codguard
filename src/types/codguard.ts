import { z } from "zod";

export type OrderStatus =
  | "RECEIVED"
  | "INVESTIGATING"
  | "AWAITING_BUYER"
  | "NEEDS_APPROVAL"
  | "APPROVED_DISPATCHED"
  | "PREPAID_OFFERED"
  | "PREPAID_PAID"
  | "REJECTED";

export type RiskLevel = "PENDING" | "LOW" | "MEDIUM" | "HIGH";
export type HitlDecisionType = "APPROVE_COD" | "OFFER_PREPAID" | "REJECT_ORDER";
export type GeoMatchStatus = "UNCHECKED" | "MATCHED" | "PARTIAL" | "MISMATCH";
export type BuyerIntent =
  | "COOPERATIVE_CONFIRMED"
  | "REQUEST_PREPAID"
  | "EVASIVE_UNCERTAIN"
  | "DENIES_ORDER"
  | "UNRESPONSIVE";

export interface OrderItem {
  sku: string;
  name: string;
  qty: number;
  price_idr: number;
}

export interface RiskSignalDetail {
  label: string;
  points: number;
  reason: string;
}

export interface RiskBreakdown {
  base_score: number;
  signal_1_history_velocity: {
    score: number;
    max: number;
    details: RiskSignalDetail[];
  };
  signal_2_address_geo: {
    score: number;
    max: number;
    details: RiskSignalDetail[];
  };
  signal_3_transaction_identity: {
    score: number;
    max: number;
    details: RiskSignalDetail[];
  };
  signal_4_buyer_response: {
    score: number;
    intent?: BuyerIntent;
    reason?: string;
  };
  total_score: number;
  risk_level: RiskLevel;
  recommended_action: HitlDecisionType;
}

export interface AgentRunStep {
  id: string;
  step_number: number;
  thought_summary: string;
  tool_name: string;
  tool_input_json: Record<string, unknown>;
  tool_output_json: Record<string, unknown>;
  duration_ms: number;
  created_at: string;
}

export interface VerificationMessageDTO {
  id: string;
  order_id: string;
  sender: "AGENT" | "BUYER";
  channel: string;
  message_text: string;
  intent_analysis_json: {
    intent: BuyerIntent;
    confidence: number;
    score_delta: number;
    plain_note: string;
  } | null;
  created_at: string;
}

export interface ShipmentDTO {
  id: string;
  order_id: string;
  decision_type: HitlDecisionType;
  courier_name: string | null;
  waybill_number: string | null;
  label_pdf_url: string | null;
  prepaid_payment_url: string | null;
  prepaid_discount_idr: number;
  prepaid_status: "NONE" | "WAITING" | "PAID";
  idempotency_key: string;
  approved_by: string;
  approved_at: string;
}

export interface BuyerProfileDTO {
  phone_number: string;
  display_name_last: string | null;
  total_cod_orders: number;
  cod_success_count: number;
  cod_rto_count: number;
  is_flagged: boolean;
  last_order_at: string | null;
}

export interface OrderDTO {
  id: string;
  external_order_id: string;
  store_name: string;
  customer_name: string;
  phone_number: string;
  address_raw: string;
  district_name: string | null;
  postal_code: string;
  geo_lat: number | null;
  geo_lng: number | null;
  geo_match_status: GeoMatchStatus;
  total_amount_idr: number;
  shipping_cost_est_idr: number;
  items_json: OrderItem[];
  callback_url: string | null;
  risk_score: number;
  risk_level: RiskLevel;
  risk_breakdown_json: RiskBreakdown | Record<string, unknown>;
  status: OrderStatus;
  agent_recommendation: HitlDecisionType | null;
  agent_summary_plain: string | null;
  human_decision_note: string | null;
  order_created_hour: number;
  created_at: string;
  updated_at: string;
  buyer_profile?: BuyerProfileDTO;
  agent_runs?: AgentRunStep[];
  verification_messages?: VerificationMessageDTO[];
  shipment?: ShipmentDTO | null;
}

export interface DashboardKpiSummary {
  orders_today_count: number;
  needs_approval_count: number;
  saved_shipping_cost_idr: number;
  prepaid_rescued_count: number;
  rto_prevention_rate_pct: number;
}

export interface AgentSettingsDTO {
  id: string;
  chat_threshold_score: number;
  new_buyer_cod_limit_idr: number;
  prepaid_discount_idr: number;
  red_zones_json: string[];
  store_webhook_callback_url: string | null;
  updated_at: string;
  webhook_endpoint?: string;
  webhook_secret_masked?: string;
}

// ============================================================================
// Zod Schemas — Single Source of Truth for Webhook, Buyer Reply & HITL Actions
// ============================================================================

export const OrderItemSchema = z.object({
  sku: z.string().min(1).max(64),
  name: z.string().min(1).max(160),
  qty: z.number().int().positive(),
  price_idr: z.number().int().nonnegative(),
});

export const WebhookOrderPayloadSchema = z.object({
  external_order_id: z.string().min(2).max(64),
  store_name: z.string().min(2).max(120),
  customer_name: z.string().min(1).max(120),
  phone_number: z.string().min(8).max(32),
  address_raw: z.string().min(4).max(500),
  district_name: z.string().max(80).optional(),
  postal_code: z.string().min(5).max(16),
  total_amount_idr: z.number().int().positive(),
  shipping_cost_est_idr: z.number().int().positive().default(24000),
  items: z.array(OrderItemSchema).min(1),
  callback_url: z.string().url().optional().or(z.literal("")),
  order_created_hour: z.number().int().min(0).max(23).optional(),
});

export type WebhookOrderPayload = z.infer<typeof WebhookOrderPayloadSchema>;

export const BuyerReplySchema = z.object({
  message_text: z.string().trim().min(1, "Pesan balasan tidak boleh kosong").max(600),
  channel: z.enum(["WEB_SIMULATOR", "TELEGRAM"]).default("WEB_SIMULATOR"),
});

export const HitlDecisionSchema = z.object({
  decision_type: z.enum(["APPROVE_COD", "OFFER_PREPAID", "REJECT_ORDER"]),
  courier_code: z.enum(["jnt", "jne", "sicepat"]).default("jnt"),
  human_decision_note: z.string().max(400).optional(),
  idempotency_key: z.string().min(6).max(80),
  approved_by: z.string().min(2).max(120).optional(),
  prepaid_discount_idr: z.number().int().nonnegative().optional(),
});

export const AgentSettingsPatchSchema = z.object({
  chat_threshold_score: z.number().int().min(15).max(80).optional(),
  new_buyer_cod_limit_idr: z.number().int().min(50000).max(5000000).optional(),
  prepaid_discount_idr: z.number().int().min(0).max(100000).optional(),
  red_zones_json: z.array(z.string().trim().min(2)).max(50).optional(),
  store_webhook_callback_url: z.string().max(300).nullable().optional(),
});
