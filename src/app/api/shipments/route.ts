import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const shipments = await prisma.shipment.findMany({
    include: {
      order: {
        select: {
          id: true,
          external_order_id: true,
          store_name: true,
          customer_name: true,
          phone_number: true,
          address_raw: true,
          district_name: true,
          postal_code: true,
          total_amount_idr: true,
          shipping_cost_est_idr: true,
          items_json: true,
          status: true,
          risk_score: true,
          risk_level: true,
        },
      },
    },
    orderBy: { approved_at: "desc" },
  });

  return NextResponse.json({
    ok: true,
    data: shipments,
  });
}
