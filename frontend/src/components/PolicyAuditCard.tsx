import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, CheckCircle2, XCircle, ShieldCheck } from "lucide-react";

export interface PolicyItem {
  policy_ref: string;
  project_name: string;
  allowed_family: string;
  verdict: string;
  detected_license: string;
  copyleft_risk: boolean;
  license_digest_verified: boolean;
  manifest_digest_verified: boolean;
  full_coverage_verified: boolean;
  findings: string[];
  reason: string;
  active: boolean;
  revoked: boolean;
}

const VERDICT_PILLS: Record<string, string> = {
  COMPLIANT: "bg-emerald-50 text-emerald-700 border-emerald-200",
  COPYLEFT_CONFLICT: "bg-rose-50 text-rose-700 border-rose-200",
  LICENSE_MISMATCH: "bg-amber-50 text-amber-700 border-amber-200",
  MISSING_ATTRIBUTION: "bg-orange-50 text-orange-700 border-orange-200",
  PENDING: "bg-blue-50 text-blue-700 border-blue-200",
  AMBIGUOUS: "bg-yellow-50 text-yellow-800 border-yellow-200",
  SOURCE_UNAVAILABLE: "bg-yellow-50 text-yellow-800 border-yellow-200",
  PROVENANCE_MISMATCH: "bg-rose-50 text-rose-700 border-rose-200",
  ANALYSIS_LIMIT_EXCEEDED: "bg-rose-50 text-rose-700 border-rose-200",
};

function GatePill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
        ok ? "border-emerald-200 bg-emerald-50/70 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      <span>{label}</span>
      {ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5 text-slate-400" />}
    </div>
  );
}

export function PolicyAuditCard({ policy }: { policy: PolicyItem }) {
  const [expanded, setExpanded] = useState(false);
  const pillClass = VERDICT_PILLS[policy.verdict] || "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-code text-xs font-bold text-slate-900">{policy.policy_ref}</span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pillClass}`}>
              {policy.verdict}
            </span>
            {policy.verdict === "COMPLIANT" && !policy.revoked && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Cleared
              </span>
            )}
          </div>
          <p className="text-sm font-semibold text-slate-800">{policy.project_name}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>
              Family: <strong className="text-slate-700">{policy.allowed_family}</strong>
            </span>
            <span>•</span>
            <span>
              SPDX: <strong className="font-mono-code text-blue-700">{policy.detected_license}</strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="btn-tactile inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          {expanded ? "Hide Matrix" : "Provenance Matrix"}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>

      {policy.reason && <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{policy.reason}</p>}

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <GatePill ok={policy.license_digest_verified} label="LICENSE SHA-256" />
                <GatePill ok={policy.manifest_digest_verified} label="Manifest SHA-256" />
                <GatePill ok={policy.full_coverage_verified} label="50k Coverage" />
                <GatePill ok={!policy.copyleft_risk} label="Copyleft-Free" />
              </div>
              <p className="font-mono-code text-[11px] text-slate-500 break-all">
                {policy.revoked
                  ? "STATUS: REVOKED"
                  : policy.findings.length > 0
                  ? `Findings: ${policy.findings.join(" | ")}`
                  : "All SPDX & provenance checks satisfied."}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
