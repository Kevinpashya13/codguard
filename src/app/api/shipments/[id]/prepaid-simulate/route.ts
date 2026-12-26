import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { dispatchCourierWaybill } from "@/lib/integrations/courierClient";
import { syncOrderStatusToStore } from "@/lib/integrations/storeCallback";
import { generateWaybillPdfBytes, uploadLabelOrFallbackUrl } from "@/lib/integrations/waybillPdfGenerator";
import { OrderItem } from "@/types/codguard";

/**
 * Mensimulasikan pelunasan Midtrans Sandbox QRIS (QA-04):
 * Status berubah PREPAID_OFFERED -> PREPAID_PAID, resi non-COD otomatis terbit,
 * PDF A6 siap diunduh, dan callback lunas dikirim ke Toko Web Existing.
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const shipment = await prisma.shipment.findUnique({
    where: { id },
    include: { order: true },
  });

  if (!shipment) {
    return NextResponse.json(
      { ok: false, error: "Data tagihan QRIS tidak ditemukan." },
      { status: 404 }
    );
  }

  if (shipment.prepaid_status === "PAID") {
    return NextResponse.json(
      {
        ok: true,
        data: {
          shipment,
          order_status: "PREPAID_PAID",
          note: "Tagihan QRIS ini sudah berstatus LUNAS.",
        },
      },
      { status: 200 }
    );
  }

  if (shipment.decision_type !== "OFFER_PREPAID") {
    return NextResponse.json(
      { ok: false, error: "Pengiriman ini bukan penawaran QRIS." },
      { status: 400 }
    );
  }

  const order = shipment.order;
  const dispatch = await dispatchCourierWaybill({
    order_id: order.id,
    external_order_id: order.external_order_id,
    store_name: order.store_name,
    customer_name: order.customer_name,
    phone_number: order.phone_number,
    address_raw: order.address_raw,
    postal_code: order.postal_code,
    total_amount_idr: Math.max(0, order.total_amount_idr - shipment.prepaid_discount_idr),
    courier_code: "jnt",
    is_cod: false,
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
    is_prepaid_paid: true,
    prepaid_discount_idr: shipment.prepaid_discount_idr,
    items: (order.items_json as unknown as OrderItem[]) || [],
    approved_by: shipment.approved_by,
  });

  const labelPdfUrl = await uploadLabelOrFallbackUrl(
    shipment.id,
    dispatch.waybill_number,
    pdfBytes
  );

  const [updatedShipment] = await prisma.$transaction([
    prisma.shipment.update({
      where: { id: shipment.id },
      data: {
        prepaid_status: "PAID",
        courier_name: dispatch.courier_name,
        waybill_number: dispatch.waybill_number,
        label_pdf_url: labelPdfUrl,
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: { status: "PREPAID_PAID" },
    }),
    prisma.verificationMessage.create({
      data: {
        order_id: order.id,
        sender: "AGENT",
        channel: "WEB_SIMULATOR",
        message_text: `Pembayaran QRIS untuk pesanan ${order.external_order_id} telah LUNAS! Paket segera dikirim tanpa tagihan tunai COD dengan nomor resi ${dispatch.waybill_number} (${dispatch.courier_name}).`,
      },
    }),
  ]);

  const callback = await syncOrderStatusToStore(order.callback_url, {
    external_order_id: order.external_order_id,
    codguard_order_id: order.id,
    event: "PREPAID_PAID",
    waybill_number: dispatch.waybill_number,
    courier_name: dispatch.courier_name,
    label_pdf_url: labelPdfUrl,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    data: {
      shipment: updatedShipment,
      order_status: "PREPAID_PAID",
      store_callback_synced: callback.synced,
      store_callback_note: callback.note,
    },
  });
}
