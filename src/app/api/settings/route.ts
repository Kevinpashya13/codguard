import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getMaskedWebhookSecret } from "@/lib/integrations/webhookAuth";
import { getOrCreateAgentSettings } from "@/lib/settings";
import { AgentSettingsPatchSchema } from "@/types/codguard";

export async function GET(request: NextRequest) {
  const settings = await getOrCreateAgentSettings();
  const origin = new URL(request.url).origin;

  return NextResponse.json({
    ok: true,
    data: {
      ...settings,
      webhook_endpoint: `${origin}/api/webhooks/orders`,
      webhook_secret_masked: getMaskedWebhookSecret(),
    },
  });
}

export async function PATCH(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload pengaturan harus berupa JSON valid." },
      { status: 400 }
    );
  }

  const parsed = AgentSettingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Nilai kebijakan agen tidak valid.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  await getOrCreateAgentSettings();

  const updated = await prisma.agentSetting.update({
    where: { id: "default" },
    data: {
      ...(parsed.data.chat_threshold_score !== undefined
        ? { chat_threshold_score: parsed.data.chat_threshold_score }
        : {}),
      ...(parsed.data.new_buyer_cod_limit_idr !== undefined
        ? { new_buyer_cod_limit_idr: parsed.data.new_buyer_cod_limit_idr }
        : {}),
      ...(parsed.data.prepaid_discount_idr !== undefined
        ? { prepaid_discount_idr: parsed.data.prepaid_discount_idr }
        : {}),
      ...(parsed.data.red_zones_json !== undefined
        ? { red_zones_json: parsed.data.red_zones_json }
        : {}),
      ...(parsed.data.store_webhook_callback_url !== undefined
        ? { store_webhook_callback_url: parsed.data.store_webhook_callback_url }
        : {}),
    },
  });

  const origin = new URL(request.url).origin;
  return NextResponse.json({
    ok: true,
    data: {
      id: updated.id,
      chat_threshold_score: updated.chat_threshold_score,
      new_buyer_cod_limit_idr: updated.new_buyer_cod_limit_idr,
      prepaid_discount_idr: updated.prepaid_discount_idr,
      red_zones_json: updated.red_zones_json,
      store_webhook_callback_url: updated.store_webhook_callback_url,
      updated_at: updated.updated_at.toISOString(),
      webhook_endpoint: `${origin}/api/webhooks/orders`,
      webhook_secret_masked: getMaskedWebhookSecret(),
    },
  });
}
