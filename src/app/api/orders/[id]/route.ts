import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        buyer_profile: true,
        agent_runs: {
          orderBy: { step_number: "asc" },
        },
        verification_messages: {
          orderBy: { created_at: "asc" },
        },
        shipment: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { ok: false, error: "Pesanan tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: order,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format ID pesanan tidak valid." },
      { status: 400 }
    );
  }
}
