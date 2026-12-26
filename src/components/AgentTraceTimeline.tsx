"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Clock,
  Lock,
} from "lucide-react";
import { AgentRunStep } from "@/types/codguard";

const TOOL_LABELS: Record<string, string> = {
  get_buyer_history: "Cek Riwayat Nomor & Pesan Berulang",
  validate_address_geo: "Validasi Alamat, Kode Pos & Zona Merah",
  compute_risk_score: "Hitung Skor Risiko 4 Sinyal Deterministik",
  send_verification_chat: "Kirim Chat Konfirmasi ke Pembeli",
  finalize_recommendation: "Kunci Rekomendasi di Gerbang HITL",
};

interface AgentTraceTimelineProps {
  runs: AgentRunStep[];
  isStreaming?: boolean;
  liveSteps?: Array<{
    step: number;
    tool: string;
    label: string;
    status: "running" | "done" | "warning";
    summary: string;
    duration_ms?: number;
    input?: Record<string, unknown>;
    output?: Record<string, unknown>;
  }>;
  orderStatus: string;
}

export default function AgentTraceTimeline({
  runs,
  isStreaming = false,
  liveSteps = [],
  orderStatus,
}: AgentTraceTimelineProps) {
  const [openJsonIds, setOpenJsonIds] = useState<Record<string, boolean>>({});

  const toggleJson = (key: string) => {
    setOpenJsonIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const normalizedItems =
    isStreaming && liveSteps.length > 0
      ? liveSteps.map((s) => ({
          id: `live-${s.step}-${s.tool}`,
          stepNumber: s.step,
          toolName: s.tool,
          title: TOOL_LABELS[s.tool] || s.label,
          summary: s.summary,
          status: s.status,
          durationMs: s.duration_ms ?? 0,
          inputJson: s.input ?? {},
          outputJson: s.output ?? {},
        }))
      : runs.map((r) => {
          const outStr = JSON.stringify(r.tool_output_json || {});
          const isWarn =
            outStr.includes("MISMATCH") ||
            outStr.includes('"risk_level":"HIGH"') ||
            outStr.includes('"is_red_zone":true');
          return {
            id: r.id,
            stepNumber: r.step_number,
            toolName: r.tool_name,
            title: TOOL_LABELS[r.tool_name] || r.tool_name,
            summary: r.thought_summary,
            status: isWarn ? ("warning" as const) : ("done" as const),
            durationMs: r.duration_ms,
            inputJson: r.tool_input_json,
            outputJson: r.tool_output_json,
          };
        });

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-tealop" />
          <h2 className="text-sm font-bold text-navy">
            Jejak Kerja Agen AI (Live Agent Execution Trace)
          </h2>
        </div>
        {isStreaming ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-tealop bg-tealop-soft px-2.5 py-1 rounded-full">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Menjalankan Tool...
          </span>
        ) : (
          <span className="text-xs font-mono-num text-slate-500">
            {normalizedItems.length} langkah tercatat
          </span>
        )}
      </div>

      <div className="p-4">
        {normalizedItems.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500">
            Belum ada log investigasi. Klik tombol <strong>Jalankan Investigasi AI</strong> untuk memulai.
          </div>
        ) : (
          <ol className="relative border-l-2 border-slate-200 ml-3 space-y-4">
            {normalizedItems.map((item) => {
              const expanded = Boolean(openJsonIds[item.id]);
              return (
                <li key={item.id} className="ml-5">
                  <span
                    className={`absolute -left-[11px] flex items-center justify-center w-5 h-5 rounded-full ring-4 ring-white ${
                      item.status === "warning"
                        ? "bg-terracotta text-white"
                        : item.status === "running"
                          ? "bg-tealop text-white"
                          : "bg-emeraldop text-white"
                    }`}
                  >
                    {item.status === "warning" ? (
                      <AlertTriangle className="w-3 h-3" />
                    ) : item.status === "running" ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                  </span>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-navy/10 text-navy">
                          Step {item.stepNumber}
                        </span>
                        <h3 className="text-sm font-semibold text-navy">{item.title}</h3>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-num">
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[11px]">
                          {item.toolName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.durationMs}ms
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                      {item.summary}
                    </p>

                    <button
                      type="button"
                      onClick={() => toggleJson(item.id)}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-tealop hover:underline"
                    >
                      {expanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      Lihat Detail Teknis (JSON)
                    </button>

                    {expanded && (
                      <div className="mt-2 grid grid-cols-1 gap-2 text-[11px] font-mono">
                        <div className="bg-navy text-slate-100 rounded-md p-2.5 overflow-x-auto">
                          <div className="text-teal-300 font-semibold mb-1">INPUT TOOL:</div>
                          <pre className="whitespace-pre-wrap break-all">
                            {JSON.stringify(item.inputJson, null, 2)}
                          </pre>
                        </div>
                        <div className="bg-slate-900 text-emerald-200 rounded-md p-2.5 overflow-x-auto">
                          <div className="text-amber-300 font-semibold mb-1">OUTPUT TOOL:</div>
                          <pre className="whitespace-pre-wrap break-all">
                            {JSON.stringify(item.outputJson, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {/* Guardrail HITL Status Footer */}
        {(orderStatus === "NEEDS_APPROVAL" || orderStatus === "AWAITING_BUYER") && (
          <div className="mt-4 p-3 rounded-lg bg-navy/5 border border-navy/15 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-terracotta shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 leading-relaxed">
              <strong className="text-navy">Guardrail HITL Aktif:</strong> Agen AI telah berhenti
              total dan tidak memiliki akses cetak resi, link QRIS, maupun pembatalan. Eksekusi
              hanya berjalan setelah klik manusia pada panel kanan.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
