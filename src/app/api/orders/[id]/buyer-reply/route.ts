import { NextRequest, NextResponse } from "next/server";
import { analyzeBuyerReplyAndFinalize } from "@/lib/agent/orchestrator";
import { prisma } from "@/lib/db";
import { BuyerReplySchema } from "@/types/codguard";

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
      { ok: false, error: "Body request harus berupa JSON valid." },
      { status: 400 }
    );
  }

  const parsed = BuyerReplySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Pesan balasan tidak valid.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json({ ok: false, error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  if (
    order.status === "APPROVED_DISPATCHED" ||
    order.status === "PREPAID_PAID" ||
    order.status === "REJECTED"
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "Pesanan ini sudah memiliki keputusan akhir dari seller.",
      },
      { status: 409 }
    );
  }

  const result = await analyzeBuyerReplyAndFinalize({
    orderId: id,
    messageText: parsed.data.message_text,
    channel: parsed.data.channel,
  });

  return NextResponse.json({
    ok: true,
    data: result,
  });
}
