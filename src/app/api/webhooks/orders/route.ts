import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/integrations/webhookAuth";
import { WebhookOrderPayloadSchema } from "@/types/codguard";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-store-signature");

  // 1. Verifikasi HMAC-SHA256 dari Toko Web Existing
  const sigCheck = verifyWebhookSignature(rawBody, signature);
  if (!sigCheck.valid) {
    return NextResponse.json(
      { ok: false, error: sigCheck.reason || "Signature HMAC tidak valid." },
      { status: 401 }
    );
  }

  // 2. Parse & Validasi Zod Payload
  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Body request harus berupa JSON valid." },
      { status: 400 }
    );
  }

  const parsed = WebhookOrderPayloadSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Payload pesanan COD tidak sesuai kontrak JSON.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // 3. Cegah duplikasi external_order_id (Idempotensi Webhook)
  const existing = await prisma.order.findUnique({
    where: { external_order_id: data.external_order_id },
  });
  if (existing) {
    return NextResponse.json(
      {
        ok: false,
        error: `Order ${data.external_order_id} sudah pernah diterima.`,
        data: { order_id: existing.id, status: existing.status },
      },
      { status: 409 }
    );
  }

  // 4. Upsert profil pembeli di buyer_profiles
  await prisma.buyerProfile.upsert({
    where: { phone_number: data.phone_number },
    update: {
      display_name_last: data.customer_name,
      last_order_at: new Date(),
    },
    create: {
      phone_number: data.phone_number,
      display_name_last: data.customer_name,
      total_cod_orders: 0,
      cod_success_count: 0,
      cod_rto_count: 0,
      last_order_at: new Date(),
    },
  });

  // 5. Simpan pesanan baru dengan status awal RECEIVED
  const wibHour =
    data.order_created_hour ??
    Number.parseInt(
      new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      }).format(new Date()),
      10
    );

  const created = await prisma.order.create({
    data: {
      external_order_id: data.external_order_id,
      store_name: data.store_name,
      customer_name: data.customer_name,
      phone_number: data.phone_number,
      address_raw: data.address_raw,
      district_name: data.district_name ?? null,
      postal_code: data.postal_code,
      total_amount_idr: data.total_amount_idr,
      shipping_cost_est_idr: data.shipping_cost_est_idr,
      items_json: data.items,
      callback_url: data.callback_url || null,
      status: "RECEIVED",
      risk_level: "PENDING",
      risk_score: 0,
      order_created_hour: Number.isNaN(wibHour) ? 12 : wibHour,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      data: {
        order_id: created.id,
        external_order_id: created.external_order_id,
        status: created.status,
        stream_url: `/api/orders/${created.id}/investigate`,
      },
    },
    { status: 201 }
  );
}
