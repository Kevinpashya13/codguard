import { NextRequest } from "next/server";
import { runOrderInvestigation } from "@/lib/agent/orchestrator";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const existing = await prisma.order.findUnique({ where: { id } });
  if (!existing) {
    return new Response(JSON.stringify({ ok: false, error: "Order tidak ditemukan." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (eventName: string, payload: unknown) => {
        const chunk = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
        controller.enqueue(encoder.encode(chunk));
      };

      try {
        const result = await runOrderInvestigation(id, (stepEvent) => {
          sendEvent("tool_step", stepEvent);
        });

        sendEvent("ready_state", result);
      } catch (err) {
        sendEvent("error", {
          message: err instanceof Error ? err.message : "Investigasi agen gagal.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
