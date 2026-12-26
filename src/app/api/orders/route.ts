import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { DashboardKpiSummary } from "@/types/codguard";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status");
  const riskFilter = searchParams.get("risk_level");
  const search = searchParams.get("search")?.trim();

  const where: Record<string, unknown> = {};

  if (statusFilter && statusFilter !== "ALL") {
    if (statusFilter === "ACTION_REQUIRED") {
      where.status = { in: ["NEEDS_APPROVAL", "AWAITING_BUYER", "RECEIVED", "INVESTIGATING"] };
    } else {
      where.status = statusFilter;
    }
  }

  if (riskFilter && riskFilter !== "ALL") {
    where.risk_level = riskFilter;
  }

  if (search) {
    where.OR = [
      { external_order_id: { contains: search, mode: "insensitive" } },
      { customer_name: { contains: search, mode: "insensitive" } },
      { phone_number: { contains: search, mode: "insensitive" } },
      { district_name: { contains: search, mode: "insensitive" } },
    ];
  }

  const [orders, allOrdersForKpi] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        buyer_profile: true,
        shipment: true,
        _count: {
          select: {
            agent_runs: true,
            verification_messages: true,
          },
        },
      },
      orderBy: [{ created_at: "desc" }],
    }),
    prisma.order.findMany({
      select: {
        status: true,
        risk_level: true,
        shipping_cost_est_idr: true,
        created_at: true,
      },
    }),
  ]);

  const needsApprovalCount = allOrdersForKpi.filter(
    (o) => o.status === "NEEDS_APPROVAL" || o.status === "AWAITING_BUYER"
  ).length;

  const rejectedOrders = allOrdersForKpi.filter((o) => o.status === "REJECTED");
  const prepaidPaidOrders = allOrdersForKpi.filter((o) => o.status === "PREPAID_PAID");
  const highOrMediumRiskCount = allOrdersForKpi.filter(
    (o) => o.risk_level === "HIGH" || o.risk_level === "MEDIUM"
  ).length;

  // Ongkir bolak-balik terselamatkan = 2x ongkir untuk order ditolak + 1x potensi retur order yang diselamatkan ke QRIS
  const savedShippingCostIdr =
    rejectedOrders.reduce((acc, o) => acc + o.shipping_cost_est_idr * 2, 0) +
    prepaidPaidOrders.reduce((acc, o) => acc + o.shipping_cost_est_idr * 2, 0);

  const preventedCount = rejectedOrders.length + prepaidPaidOrders.length;
  const rtoPreventionRatePct =
    highOrMediumRiskCount > 0
      ? Math.min(100, Math.round((preventedCount / highOrMediumRiskCount) * 100))
      : 0;

  const kpi: DashboardKpiSummary = {
    orders_today_count: allOrdersForKpi.length,
    needs_approval_count: needsApprovalCount,
    saved_shipping_cost_idr: savedShippingCostIdr,
    prepaid_rescued_count: prepaidPaidOrders.length,
    rto_prevention_rate_pct: rtoPreventionRatePct,
  };

  return NextResponse.json({
    ok: true,
    data: {
      orders,
      kpi,
    },
  });
}
