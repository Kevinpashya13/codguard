/**
 * ============================================================================
 * GUARDED HITL ACTION TOOLS (Tools 6, 7, 8)
 * ============================================================================
 * PENTING (Guardrail Arsitektural):
 * Ketiga fungsi di file ini SECARA FISIK TERPISAH dari objek `tools` milik
 * Gemini AI SDK (`src/lib/agent/tools.ts`). AI Agent tidak memiliki referensi
 * maupun akses ke fungsi-fungsi ini.
 *
 * Eksekusi HANYA dapat dipicu oleh endpoint terproteksi manusia:
 * POST /api/orders/[id]/decision & POST /api/shipments/[id]/prepaid-simulate
 */

import { prisma } from "@/lib/db";
import { dispatchCourierWaybill } from "./courierClient";
import { createMidtransQrisLink } from "./midtransClient";
import { syncOrderStatusToStore } from "./storeCallback";
import { generateWaybillPdfBytes, uploadLabelOrFallbackUrl } from "./waybillPdfGenerator";
import { OrderItem } from "@/types/codguard";

export async function executeDispatchWaybill(params: {
  orderId: string;
  courierCode: "jnt" | "jne" | "sicepat";
  idempotencyKey: string;
  approvedBy: string;
  humanNote?: string;
}) {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: params.orderId },
  });

  const dispatch = await dispatchCourierWaybill({
    order_id: order.id,
    external_order_id: order.external_order_id,
    store_name: order.store_name,
    customer_name: order.customer_name,
    phone_number: order.phone_number,
    address_raw: order.address_raw,
    postal_code: order.postal_code,
    total_amount_idr: order.total_amount_idr,
    courier_code: params.courierCode,
    is_cod: true,
  });

  const shipment = await prisma.shipment.create({
    data: {
      order_id: order.id,
      decision_type: "APPROVE_COD",
      courier_name: dispatch.courier_name,
      waybill_number: dispatch.waybill_number,
      prepaid_status: "NONE",
      idempotency_key: params.idempotencyKey,
      approved_by: params.approvedBy,
    },
  });

  const pdfBytes = await generateWaybillPdfBytes({
    waybill_number: dispatch.waybill_number,
    courier_name: dispatch.courier_name,
    external_order_id: order.external_order_id,
    store_name: order.store_name,
    customer_name: order.customer_name,
    phone_number: order.phone_number,
    address_raw: order.address_raw,
    postal_code: order.postal_code,
    total_amount_idr: order.total_amount_idr,
    is_prepaid_paid: false,
    items: (order.items_json as unknown as OrderItem[]) || [],
    approved_by: params.approvedBy,
  });

  const labelPdfUrl = await uploadLabelOrFallbackUrl(
    shipment.id,
    dispatch.waybill_number,
    pdfBytes
  );

  const updatedShipment = await prisma.shipment.update({
    where: { id: shipment.id },
    data: { label_pdf_url: labelPdfUrl },
  });

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "APPROVED_DISPATCHED",
      human_decision_note: params.humanNote ?? null,
    },
  });

  const callback = await syncOrderStatusToStore(order.callback_url, {
    external_order_id: order.external_order_id,
    codguard_order_id: order.id,
    event: "READY_TO_SHIP",
    waybill_number: dispatch.waybill_number,
    courier_name: dispatch.courier_name,
    label_pdf_url: labelPdfUrl,
    timestamp: new Date().toISOString(),
  });

  return {
    shipment: updatedShipment,
    courier_source: dispatch.source,
    store_callback_synced: callback.synced,
    store_callback_note: callback.note,
  };
}

export async function executePrepaidRescue(params: {
  orderId: string;
  discountIdr: number;
  idempotencyKey: string;
  approvedBy: string;
  humanNote?: string;
}) {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: params.orderId },
  });

  const qris = await createMidtransQrisLink({
    order_id: order.id,
    external_order_id: order.external_order_id,
    customer_name: order.customer_name,
    phone_number: order.phone_number,
    original_amount_idr: order.total_amount_idr,
    discount_idr: params.discountIdr,
  });

  const shipment = await prisma.shipment.create({
    data: {
      order_id: order.id,
      decision_type: "OFFER_PREPAID",
      prepaid_payment_url: qris.payment_url,
      prepaid_discount_idr: params.discountIdr,
      prepaid_status: "WAITING",
      idempotency_key: params.idempotencyKey,
      approved_by: params.approvedBy,
    },
  });

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "PREPAID_OFFERED",
      human_decision_note: params.humanNote ?? null,
    },
  });

  // Kirim link QRIS ke Drawer Simulator HP Pembeli
  await prisma.verificationMessage.create({
    data: {
      order_id: order.id,
      sender: "AGENT",
      channel: "WEB_SIMULATOR",
      message_text: `Terima kasih Kak ${order.customer_name}! Berikut tautan pembayaran QRIS Midtrans (sudah dipotong diskon ongkir Rp${params.discountIdr.toLocaleString("id-ID")}, total bayar Rp${qris.net_amount_idr.toLocaleString("id-ID")}): ${qris.payment_url}. Setelah lunas, resi non-COD langsung kami terbitkan otomatis.`,
    },
  });

  const callback = await syncOrderStatusToStore(order.callback_url, {
    external_order_id: order.external_order_id,
    codguard_order_id: order.id,
    event: "PREPAID_OFFERED",
    prepaid_payment_url: qris.payment_url,
    timestamp: new Date().toISOString(),
  });

  return {
    shipment,
    qris_source: qris.source,
    store_callback_synced: callback.synced,
    store_callback_note: callback.note,
  };
}

export async function executeRejectOrder(params: {
  orderId: string;
  reason: string;
  idempotencyKey: string;
  approvedBy: string;
}) {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: params.orderId },
  });

  const shipment = await prisma.shipment.create({
    data: {
      order_id: order.id,
      decision_type: "REJECT_ORDER",
      prepaid_status: "NONE",
      idempotency_key: params.idempotencyKey,
      approved_by: params.approvedBy,
    },
  });

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "REJECTED",
      human_decision_note: params.reason,
    },
  });

  // Tandai nomor HP di buyer_profiles agar terdeteksi di pesanan mendatang
  await prisma.buyerProfile.update({
    where: { phone_number: order.phone_number },
    data: { is_flagged: true },
  });

  const callback = await syncOrderStatusToStore(order.callback_url, {
    external_order_id: order.external_order_id,
    codguard_order_id: order.id,
    event: "REJECTED_RETURN_STOCK",
    reason: params.reason,
    timestamp: new Date().toISOString(),
  });

  return {
    shipment,
    saved_roundtrip_shipping_idr: order.shipping_cost_est_idr * 2,
    store_callback_synced: callback.synced,
    store_callback_note: callback.note,
  };
}
