import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateWaybillPdfBytes } from "@/lib/integrations/waybillPdfGenerator";
import { OrderItem } from "@/types/codguard";

export const runtime = "nodejs";

/**
 * Merender dan mengalirkan file PDF Label Resi A6 nyata (pdf-lib) langsung dari server.
 * Mendukung preview inline (`?inline=1`) maupun download langsung.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const inline = new URL(request.url).searchParams.get("inline") === "1";

  const shipment = await prisma.shipment.findUnique({
    where: { id },
    include: { order: true },
  });

  if (!shipment || !shipment.waybill_number) {
    return NextResponse.json(
      { ok: false, error: "Label resi belum diterbitkan untuk pengiriman ini." },
      { status: 404 }
    );
  }

  const pdfBytes = await generateWaybillPdfBytes({
    waybill_number: shipment.waybill_number,
    courier_name: shipment.courier_name || "J&T Express (Sandbox)",
    external_order_id: shipment.order.external_order_id,
    store_name: shipment.order.store_name,
    customer_name: shipment.order.customer_name,
    phone_number: shipment.order.phone_number,
    address_raw: shipment.order.address_raw,
    postal_code: shipment.order.postal_code,
    total_amount_idr: shipment.order.total_amount_idr,
    is_prepaid_paid: shipment.prepaid_status === "PAID",
    prepaid_discount_idr: shipment.prepaid_discount_idr,
    items: (shipment.order.items_json as unknown as OrderItem[]) || [],
    approved_by: shipment.approved_by,
  });

  const filename = `Resi-${shipment.waybill_number}.pdf`;
  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
