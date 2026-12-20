import { useState } from "react";
import { RotateCw, CheckCircle2, XCircle, ShieldCheck } from "lucide-react";

export interface LenticularPolicy {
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

const VERDICT_BADGES: Record<string, string> = {
  COMPLIANT: "bg-emerald-500/15 text-emerald-200 border-emerald-400/40",
  COPYLEFT_CONFLICT: "bg-rose-500/15 text-rose-200 border-rose-400/40",
  LICENSE_MISMATCH: "bg-orange-500/15 text-orange-200 border-orange-400/40",
  MISSING_ATTRIBUTION: "bg-amber-500/15 text-amber-200 border-amber-400/40",
  PENDING: "bg-[#E7D6FF]/15 text-[#E7D6FF] border-[#E7D6FF]/40",
  AMBIGUOUS: "bg-yellow-500/15 text-yellow-200 border-yellow-400/40",
  SOURCE_UNAVAILABLE: "bg-yellow-500/15 text-yellow-200 border-yellow-400/40",
  PROVENANCE_MISMATCH: "bg-rose-500/15 text-rose-200 border-rose-400/40",
  ANALYSIS_LIMIT_EXCEEDED: "bg-rose-500/15 text-rose-200 border-rose-400/40",
};

function GateStatus({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px]">
      <span className="text-slate-300">{label}</span>
      {ok ? (
        <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> Pass
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 font-medium text-slate-400">
          <XCircle className="h-3.5 w-3.5" /> No
        </span>
      )}
    </div>
  );
}

export function LenticularCard({ policy }: { policy: LenticularPolicy }) {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; glareX: number }>({
    rx: 0,
    ry: 0,
    glareX: 50,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 14,
      glareX: Math.round(px * 100),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, glareX: 50 });
  };

  const badgeStyle = VERDICT_BADGES[policy.verdict] || "bg-slate-800 text-slate-300 border-slate-700";

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: "900px" }}
      className="group relative"
    >
      <div
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry + (flipped ? 180 : 0)}deg)`,
          transformStyle: "preserve-3d",
          transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="relative rounded-xl border aurora-border bg-[#11131D]/90 p-4 shadow-lg"
      >
        <div aria-hidden="true" className="lenticular-ridges pointer-events-none absolute inset-0 rounded-xl opacity-55" />
        <div
          aria-hidden="true"
          style={{
            background: `linear-gradient(105deg, transparent ${Math.max(0, tilt.glareX - 24)}%, rgba(255,227,232,0.11) ${tilt.glareX}%, rgba(142,183,255,0.12) ${Math.min(100, tilt.glareX + 12)}%, transparent ${Math.min(100, tilt.glareX + 30)}%)`,
          }}
          className="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-200"
        />

        {/* Front Face */}
        <div className={flipped ? "hidden" : "relative z-10 space-y-2 text-xs"}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-display font-semibold text-white">{policy.policy_ref}</span>
            <div className="flex items-center gap-1.5">
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badgeStyle}`}>
                {policy.verdict}
              </span>
              <button
                type="button"
                onClick={() => setFlipped(true)}
                aria-label={`Flip ${policy.policy_ref} to provenance matrix`}
                className="btn-tactile cursor-pointer rounded-md border border-white/15 bg-white/5 p-1 text-[#C6CFFF] hover:border-[#FFE3E8]/50 hover:text-[#FFE3E8]"
                title="Lenticular flip: view provenance matrix"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="text-sm font-medium text-slate-100">{policy.project_name}</p>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span>Family: <strong className="text-[#C6CFFF]">{policy.allowed_family}</strong></span>
            <span>•</span>
            <span>SPDX: <strong className="text-[#FFE3E8]">{policy.detected_license}</strong></span>
            {policy.verdict === "COMPLIANT" && !policy.revoked && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> Cleared
                </span>
              </>
            )}
          </div>

          {policy.reason && <p className="text-slate-300/90 leading-relaxed">{policy.reason}</p>}
        </div>

        {/* Back Face */}
        <div
          style={{ transform: "rotateY(180deg)" }}
          className={flipped ? "relative z-10 space-y-2.5 text-xs" : "hidden"}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display font-semibold text-[#FFE3E8]">
              Provenance Matrix · {policy.policy_ref}
            </span>
            <button
              type="button"
              onClick={() => setFlipped(false)}
              aria-label={`Flip ${policy.policy_ref} back to summary`}
              className="btn-tactile cursor-pointer rounded-md border border-white/15 bg-white/5 p-1 text-[#C6CFFF] hover:border-[#FFE3E8]/50 hover:text-[#FFE3E8]"
              title="Flip back to summary"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <GateStatus ok={policy.license_digest_verified} label="LICENSE SHA-256" />
            <GateStatus ok={policy.manifest_digest_verified} label="Manifest SHA-256" />
            <GateStatus ok={policy.full_coverage_verified} label="50k Full Coverage" />
            <GateStatus ok={!policy.copyleft_risk} label="Copyleft-Free" />
          </div>

          <p className="font-mono-code text-[11px] text-slate-400 break-all">
            {policy.revoked
              ? "STATUS: REVOKED"
              : policy.findings.length > 0
              ? `Findings: ${policy.findings.join(" | ")}`
              : "No copyleft or attribution conflicts detected"}
          </p>
        </div>
      </div>
    </div>
  );
}
