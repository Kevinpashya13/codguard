import { prisma } from "@/lib/db";
import { DEFAULT_RED_ZONE_DISTRICTS } from "@/lib/risk/redZones";
import { AgentSettingsDTO } from "@/types/codguard";

export async function getOrCreateAgentSettings(): Promise<AgentSettingsDTO> {
  const existing = await prisma.agentSetting.findUnique({
    where: { id: "default" },
  });

  if (existing) {
    return {
      id: existing.id,
      chat_threshold_score: existing.chat_threshold_score,
      new_buyer_cod_limit_idr: existing.new_buyer_cod_limit_idr,
      prepaid_discount_idr: existing.prepaid_discount_idr,
      red_zones_json: Array.isArray(existing.red_zones_json)
        ? (existing.red_zones_json as string[])
        : DEFAULT_RED_ZONE_DISTRICTS,
      store_webhook_callback_url: existing.store_webhook_callback_url,
      updated_at: existing.updated_at.toISOString(),
    };
  }

  const created = await prisma.agentSetting.create({
    data: {
      id: "default",
      chat_threshold_score: 40,
      new_buyer_cod_limit_idr: 300000,
      prepaid_discount_idr: 10000,
      red_zones_json: DEFAULT_RED_ZONE_DISTRICTS,
      store_webhook_callback_url: "https://toko-nusantara-demo.vercel.app/api/codguard-callback",
    },
  });

  return {
    id: created.id,
    chat_threshold_score: created.chat_threshold_score,
    new_buyer_cod_limit_idr: created.new_buyer_cod_limit_idr,
    prepaid_discount_idr: created.prepaid_discount_idr,
    red_zones_json: created.red_zones_json as string[],
    store_webhook_callback_url: created.store_webhook_callback_url,
    updated_at: created.updated_at.toISOString(),
  };
}
