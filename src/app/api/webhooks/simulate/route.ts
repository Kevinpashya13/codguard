import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { computeWebhookSignature, verifyWebhookSignature } from "@/lib/integrations/webhookAuth";
import { WebhookOrderPayload } from "@/types/codguard";

type ScenarioKey = "SAFE" | "MEDIUM_RESCUE" | "HIGH_FRAUD";

function buildSimulatedOrder(scenario: ScenarioKey): {
  payload: WebhookOrderPayload;
  seedProfile?: { total: number; success: number; rto: number; flagged: boolean };
} {
  const suffix = Math.floor(1000 + Math.random() * 9000);

  if (scenario === "SAFE") {
    return {
      payload: {
        external_order_id: `TOKO-AMAN-${suffix}`,
        store_name: "Nusantara Streetwear",
        customer_name: "Rina Kusuma",
        phone_number: "081200001001",
        address_raw: "Jl. Melati No. 14 RT 02 RW 05, Beji, Depok",
        district_name: "Beji",
        postal_code: "16421",
        total_amount_idr: 175000,
        shipping_cost_est_idr: 20000,
        items: [{ sku: "KAOS-OVS-L", name: "Kaos Oversize Heavyweight L", qty: 1, price_idr: 175000 }],
        callback_url: "https://toko-nusantara-demo.vercel.app/api/codguard-callback",
        order_created_hour: 13,
      },
      seedProfile: { total: 4, success: 4, rto: 0, flagged: false },
    };
  }

  if (scenario === "HIGH_FRAUD") {
    return {
      payload: {
        external_order_id: `TOKO-FIKTIF-${suffix}`,
        store_name: "Nusantara Streetwear",
        customer_name: "Xyz Bos",
        phone_number: "081200009001",
        address_raw: "Desa Sukamaju dekat warung pinggir jalan",
        district_name: "Sukamaju",
        postal_code: "40111",
        total_amount_idr: 540000,
        shipping_cost_est_idr: 26000,
        items: [{ sku: "BUNDLE-JKT-2", name: "Paket 2x Jaket Parka Waterproof", qty: 1, price_idr: 540000 }],
        callback_url: "https://toko-nusantara-demo.vercel.app/api/codguard-callback",
        order_created_hour: 2,
      },
      seedProfile: { total: 2, success: 0, rto: 2, flagged: true },
    };
  }

  // Default: MEDIUM_RESCUE (Budi Santoso scenario from Blueprint Page 21)
  return {
    payload: {
      external_order_id: `TOKO-2027-${suffix}`,
      store_name: "Nusantara Streetwear",
      customer_name: "Budi Santoso",
      phone_number: `08120000${suffix}`,
      address_raw: "Perum Griya Indah dekat masjid, Kec. Cibinong",
      district_name: "Cibinong",
      postal_code: "16911",
      total_amount_idr: 425000,
      shipping_cost_est_idr: 24000,
      items: [{ sku: "JK-BLK-L", name: "Jaket Parasut Hitam L", qty: 1, price_idr: 425000 }],
      callback_url: "https://toko-nusantara-demo.vercel.app/api/codguard-callback",
      order_created_hour: 14,
    },
  };
}

/**
 * Endpoint simulasi webhook cepat untuk tombol 'Simulasi Order Masuk' di Dashboard.
 * Tetap menandatangani & memverifikasi HMAC-SHA256 secara nyata sebelum menyimpan order.
 */
export async function POST(request: NextRequest) {
  let scenario: ScenarioKey = "MEDIUM_RESCUE";
  try {
    const body = await request.json();
    if (body?.scenario === "SAFE" || body?.scenario === "MEDIUM_RESCUE" || body?.scenario === "HIGH_FRAUD") {
      scenario = body.scenario;
    }
  } catch {
    // Use default MEDIUM_RESCUE
  }

  const { payload, seedProfile } = buildSimulatedOrder(scenario);
  const rawBody = JSON.stringify(payload);
  const signature = computeWebhookSignature(rawBody);
  const verified = verifyWebhookSignature(rawBody, signature);

  if (!verified.valid) {
    return NextResponse.json({ ok: false, error: "Gagal verifikasi HMAC internal." }, { status: 500 });
  }

  await prisma.buyerProfile.upsert({
    where: { phone_number: payload.phone_number },
    update: {
      display_name_last: payload.customer_name,
      last_order_at: new Date(),
    },
    create: {
      phone_number: payload.phone_number,
      display_name_last: payload.customer_name,
      total_cod_orders: seedProfile?.total ?? 0,
      cod_success_count: seedProfile?.success ?? 0,
      cod_rto_count: seedProfile?.rto ?? 0,
      is_flagged: seedProfile?.flagged ?? false,
      last_order_at: new Date(),
    },
  });

  const order = await prisma.order.create({
    data: {
      external_order_id: payload.external_order_id,
      store_name: payload.store_name,
      customer_name: payload.customer_name,
      phone_number: payload.phone_number,
      address_raw: payload.address_raw,
      district_name: payload.district_name ?? null,
      postal_code: payload.postal_code,
      total_amount_idr: payload.total_amount_idr,
      shipping_cost_est_idr: payload.shipping_cost_est_idr,
      items_json: payload.items,
      callback_url: payload.callback_url || null,
      status: "RECEIVED",
      risk_level: "PENDING",
      risk_score: 0,
      order_created_hour: payload.order_created_hour ?? 14,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      data: {
        order_id: order.id,
        external_order_id: order.external_order_id,
        scenario,
        hmac_signature_verified: true,
        status: order.status,
        stream_url: `/api/orders/${order.id}/investigate`,
      },
    },
    { status: 201 }
  );
}
