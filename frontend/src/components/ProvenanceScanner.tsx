import { useState } from "react";
import { motion } from "framer-motion";
import { FileText, Hash, Scale, ShieldCheck } from "lucide-react";

const STAGES = [
  {
    id: "fetch",
    label: "1. Commit-Pinned Fetch",
    detail: "Validators fetch LICENSE & manifest directly from raw.githubusercontent.com/<40-hex-sha>.",
    icon: FileText,
    color: "#2563EB",
  },
  {
    id: "sha",
    label: "2. SHA-256 & 50k Gate",
    detail: "Exact digest verification + strict 50,000-char limit (no silent truncation).",
    icon: Hash,
    color: "#0D9488",
  },
  {
    id: "consensus",
    label: "3. SPDX Consensus",
    detail: "Independent validators judge SPDX family & copyleft risk via prompt_comparative.",
    icon: Scale,
    color: "#7C3AED",
  },
  {
    id: "gate",
    label: "4. Clearance Gate",
    detail: "is_license_cleared() returns true only when all 4 provenance & SPDX gates pass.",
    icon: ShieldCheck,
    color: "#059669",
  },
];

export function ProvenanceScanner() {
  const [activeStage, setActiveStage] = useState(0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Live Verification Pipeline
          </span>
          <h3 className="text-base font-bold text-slate-900">On-Chain SPDX Provenance Flow</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Deterministic + AI
        </span>
      </div>

      {/* Animated SVG Pipeline */}
      <div className="relative mb-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-3 py-5">
        <svg viewBox="0 0 420 76" className="w-full h-auto" aria-label="LicenseGuard verification pipeline diagram">
          {/* Base connecting lines */}
          <line x1="52" y1="38" x2="156" y2="38" stroke="#CBD5E1" strokeWidth="2.5" strokeDasharray="5 4" />
          <line x1="156" y1="38" x2="262" y2="38" stroke="#CBD5E1" strokeWidth="2.5" strokeDasharray="5 4" />
          <line x1="262" y1="38" x2="368" y2="38" stroke="#CBD5E1" strokeWidth="2.5" strokeDasharray="5 4" />

          {/* Animated pulse traveling across the pipeline */}
          <motion.circle
            r="4.5"
            cy="38"
            fill="#059669"
            initial={{ cx: 52, opacity: 0.9 }}
            animate={{ cx: [52, 156, 262, 368], opacity: [0.4, 1, 1, 0.4] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          />

          {STAGES.map((stage, idx) => {
            const cx = 52 + idx * 105;
            const selected = activeStage === idx;
            return (
              <g
                key={stage.id}
                onClick={() => setActiveStage(idx)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy="38"
                  r={selected ? 21 : 17}
                  fill={selected ? stage.color : "#FFFFFF"}
                  stroke={stage.color}
                  strokeWidth={selected ? "3" : "2"}
                />
                <text
                  x={cx}
                  y="42"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={selected ? "#FFFFFF" : "#0F172A"}
                >
                  0{idx + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Stage selector pills */}
      <div className="grid grid-cols-2 gap-2">
        {STAGES.map((s, idx) => {
          const Icon = s.icon;
          const active = activeStage === idx;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveStage(idx)}
              className={`btn-tactile flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-emerald-400" : "text-slate-500"}`} />
              <span className="truncate">{s.label}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
        {STAGES[activeStage].detail}
      </p>
    </div>
  );
}
