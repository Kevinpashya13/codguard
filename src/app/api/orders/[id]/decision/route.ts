import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  executeDispatchWaybill,
  executePrepaidRescue,
  executeRejectOrder,
} from "@/lib/integrations/hitlActions";
import { getOrCreateAgentSettings } from "@/lib/settings";
import { HitlDecisionSchema } from "@/types/codguard";

/**
 * GUARDED HITL ENDPOINT (Bab 8.1 & Bab 11.2)
 * Satu-satunya jalur eksekusi aksi nyata (Cetak Resi PDF, Kirim Link QRIS, Tolak Order).
 * Dilindungi oleh:
 * 1. Idempotency key unik (menolak request ganda dengan HTTP 409).
 * 2. Atomic DB Status Lock (WHERE status IN ('NEEDS_APPROVAL', 'AWAITING_BUYER')).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload keputusan HITL harus berupa JSON valid." },
      { status: 400 }
    );
  }

  const parsed = HitlDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Parameter keputusan HITL tidak valid.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // 1. Cek Idempotency Key (Anti Double-Submit QA-07)
  const existingByKey = await prisma.shipment.findUnique({
    where: { idempotency_key: data.idempotency_key },
  });
  if (existingByKey) {
    return NextResponse.json(
      {
        ok: false,
        error: "Permintaan ganda terdeteksi dan ditolak aman (Idempotency Guard).",
        data: { shipment: existingByKey },
      },
      { status: 409 }
    );
  }

  // Ambil status sebelumnya untuk rollback aman jika eksekusi gagal tak terduga
  const currentOrder = await prisma.order.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!currentOrder) {
    return NextResponse.json({ ok: false, error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  // 2. Atomic DB Lock: Hanya order berstatus NEEDS_APPROVAL atau AWAITING_BUYER yang bisa diputuskan
  const locked = await prisma.order.updateMany({
    where: {
      id,
      status: { in: ["NEEDS_APPROVAL", "AWAITING_BUYER"] },
    },
    data: {
      status: "PROCESSING_DECISION",
    },
  });

  if (locked.count === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `Pesanan ini sudah diproses atau tidak berada pada Gerbang HITL (status saat ini: ${currentOrder.status}).`,
      },
      { status: 409 }
    );
  }

  // Ambil identitas operator dari cookie demo jika tersedia
  let approvedBy = data.approved_by || "Admin Demo Seller";
  const sessionCookie = request.cookies.get("codguard_demo_session")?.value;
  if (sessionCookie) {
    try {
      const parsedUser = JSON.parse(decodeURIComponent(sessionCookie));
      if (parsedUser?.name) approvedBy = parsedUser.name;
    } catch {
      // ignore invalid cookie
    }
  }

  try {
    const settings = await getOrCreateAgentSettings();

    if (data.decision_type === "APPROVE_COD") {
      const res = await executeDispatchWaybill({
        orderId: id,
        courierCode: data.courier_code,
        idempotencyKey: data.idempotency_key,
        approvedBy,
        humanNote: data.human_decision_note,
      });

      return NextResponse.json({
        ok: true,
        data: {
          order_id: id,
          status: "APPROVED_DISPATCHED",
          shipment: res.shipment,
          courier_source: res.courier_source,
          store_callback_synced: res.store_callback_synced,
          store_callback_note: res.store_callback_note,
        },
      });
    }

    if (data.decision_type === "OFFER_PREPAID") {
      const discount = data.prepaid_discount_idr ?? settings.prepaid_discount_idr;
      const res = await executePrepaidRescue({
        orderId: id,
        discountIdr: discount,
        idempotencyKey: data.idempotency_key,
        approvedBy,
        humanNote: data.human_decision_note,
      });

      return NextResponse.json({
        ok: true,
        data: {
          order_id: id,
          status: "PREPAID_OFFERED",
          shipment: res.shipment,
          qris_source: res.qris_source,
          store_callback_synced: res.store_callback_synced,
          store_callback_note: res.store_callback_note,
        },
      });
    }

    // REJECT_ORDER
    const res = await executeRejectOrder({
      orderId: id,
      reason:
        data.human_decision_note?.trim() ||
        "Ditolak oleh seller pada Gerbang HITL karena risiko gagal COD tinggi.",
      idempotencyKey: data.idempotency_key,
      approvedBy,
    });

    return NextResponse.json({
      ok: true,
      data: {
        order_id: id,
        status: "REJECTED",
        shipment: res.shipment,
        saved_roundtrip_shipping_idr: res.saved_roundtrip_shipping_idr,
        store_callback_synced: res.store_callback_synced,
        store_callback_note: res.store_callback_note,
      },
    });
  } catch (err) {
    // Kembalikan status agar tidak macet di PROCESSING_DECISION jika terjadi galat sistem
    await prisma.order.update({
      where: { id },
      data: { status: currentOrder.status },
    });

    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal mengeksekusi keputusan HITL.",
      },
      { status: 500 }
    );
  }
}
