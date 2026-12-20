import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FileCheck2,
  Scale,
  Ban,
  Wallet,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import {
  DEFAULT_CONTRACT_ADDRESS,
  EXPLORER_BASE,
  connectBrowserWallet,
  getReadClient,
  isValidRawGithubCommitUrl,
  normalizeMapRecord,
  writeAndWaitAccepted,
} from "./lib/genlayer";
import { Ascii3DCanvas } from "./components/Ascii3DCanvas";
import { LenticularCard, LenticularPolicy } from "./components/LenticularCard";

type TabId = "register" | "audit" | "revoke";

const PREVIEW_POLICY: LenticularPolicy = {
  policy_ref: "sample-sdk-mit-v1",
  project_name: "Preview Card — Click Flip icon or hover to test Lenticular Shift",
  allowed_family: "PERMISSIVE_MIT_APACHE",
  verdict: "COMPLIANT",
  detected_license: "MIT",
  copyleft_risk: false,
  license_digest_verified: true,
  manifest_digest_verified: true,
  full_coverage_verified: true,
  findings: [],
  reason: "Interactive preview: real on-chain policies appear here after register_policy + audit_compliance.",
  active: true,
  revoked: false,
};

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function App() {
  const [contractAddress, setContractAddress] = useState<string>(() => {
    return localStorage.getItem("licenseguard_contract") || DEFAULT_CONTRACT_ADDRESS;
  });
  const [addressInput, setAddressInput] = useState<string>(contractAddress);
  const [wallet, setWallet] = useState<string>("");
  const [activeTab, setActiveTab] = useState<TabId>("register");

  const [totalPolicies, setTotalPolicies] = useState<number>(0);
  const [policies, setPolicies] = useState<LenticularPolicy[]>([]);
  const [syncing, setSyncing] = useState<boolean>(false);

  const [txStatus, setTxStatus] = useState<string>("");
  const [lastTxHash, setLastTxHash] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Form states
  const [policyRef, setPolicyRef] = useState("");
  const [projectName, setProjectName] = useState("");
  const [allowedFamily, setAllowedFamily] = useState("PERMISSIVE_MIT_APACHE");
  const [licenseUrl, setLicenseUrl] = useState("");
  const [licenseDigest, setLicenseDigest] = useState("");
  const [manifestUrl, setManifestUrl] = useState("");
  const [manifestDigest, setManifestDigest] = useState("");

  const [auditRef, setAuditRef] = useState("");
  const [revokeRef, setRevokeRef] = useState("");

  const syncState = useCallback(async () => {
    setSyncing(true);
    setErrorMsg("");
    try {
      const client = getReadClient();
      const rawTotals = await client.readContract({
        address: contractAddress as `0x${string}`,
        functionName: "get_totals",
        args: [],
      });
      const t = normalizeMapRecord<{ policies: number }>(rawTotals);
      setTotalPolicies(Number(t.policies || 0));

      const ids = (await client.readContract({
        address: contractAddress as `0x${string}`,
        functionName: "list_policies",
        args: [],
      })) as string[];

      const loaded = await Promise.all(
        (ids || []).slice(-10).reverse().map(async (id) => {
          const rec = await client.readContract({
            address: contractAddress as `0x${string}`,
            functionName: "get_policy",
            args: [id],
          });
          return normalizeMapRecord<LenticularPolicy>(rec);
        })
      );
      setPolicies(loaded);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to sync contract state");
    } finally {
      setSyncing(false);
    }
  }, [contractAddress]);

  useEffect(() => {
    syncState();
  }, [syncState]);

  const handleConnect = async () => {
    setErrorMsg("");
    try {
      const addr = await connectBrowserWallet();
      setWallet(addr);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Wallet connection failed");
    }
  };

  const handleApplyContract = () => {
    const trimmed = addressInput.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(trimmed)) {
      setErrorMsg("Invalid contract address format (expected 0x + 40 hex chars).");
      return;
    }
    localStorage.setItem("licenseguard_contract", trimmed);
    setContractAddress(trimmed);
  };

  const runWrite = async (fn: string, args: (string | number | boolean)[], label: string) => {
    setErrorMsg("");
    setLastTxHash("");
    if (!wallet) {
      setErrorMsg("Connect your Web3 wallet first.");
      return;
    }
    setTxStatus(`Submitting ${label} to StudioNet...`);
    try {
      const res = await writeAndWaitAccepted(wallet, contractAddress, fn, args);
      setLastTxHash(res.txHash);
      setTxStatus(`Transaction ${res.statusName}. Reading back contract state...`);
      await syncState();
      setTxStatus(`${label} verified on-chain (${res.statusName}).`);
    } catch (err) {
      setTxStatus("");
      setErrorMsg(err instanceof Error ? err.message : `${label} failed`);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidRawGithubCommitUrl(licenseUrl) || !isValidRawGithubCommitUrl(manifestUrl)) {
      setErrorMsg("Both URLs must be commit-pinned https://raw.githubusercontent.com/<owner>/<repo>/<40-hex-sha>/<path>");
      return;
    }
    await runWrite(
      "register_policy",
      [
        policyRef.trim(),
        projectName.trim(),
        allowedFamily,
        licenseUrl.trim(),
        licenseDigest.trim().toLowerCase(),
        manifestUrl.trim(),
        manifestDigest.trim().toLowerCase(),
      ],
      "Register License Policy"
    );
  };

  const handleAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWrite("audit_compliance", [auditRef.trim()], "Validator License Audit");
  };

  const handleRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWrite("revoke_policy", [revokeRef.trim()], "Revoke Policy");
  };

  return (
    <div className="min-h-screen aurora-mesh bg-[#090A0F] text-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b aurora-border bg-[#090A0F]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C6CFFF]/35 bg-[#11131D] shadow-inner">
              <ShieldCheck className="h-5 w-5 text-[#FFE3E8]" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-white">LicenseGuard</h1>
              <p className="text-xs text-slate-400">Open-Source License &amp; Provenance Attestation</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full border border-[#8EB7FF]/35 bg-[#8EB7FF]/10 px-3 py-1 text-xs font-medium text-[#C6CFFF]">
              StudioNet
            </span>
            <a
              href={`${EXPLORER_BASE}/${contractAddress}`}
              target="_blank"
              rel="noreferrer"
              className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg border aurora-border bg-[#11131D] px-3 py-1.5 text-xs font-mono-code text-slate-200 hover:border-[#8EB7FF]/60"
            >
              {contractAddress.slice(0, 8)}...{contractAddress.slice(-6)}
              <ExternalLink className="h-3.5 w-3.5 text-[#8EB7FF]" />
            </a>
            <button
              onClick={handleConnect}
              className="btn-tactile inline-flex cursor-pointer items-center gap-2 rounded-lg aurora-pill-gradient px-3.5 py-1.5 text-xs font-semibold text-[#090A0F] hover:brightness-105"
            >
              <Wallet className="h-3.5 w-3.5" />
              {wallet ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : "Connect Wallet"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-7">
        {/* Hero Stage: 3D ASCII Core + Aurora Controls */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
          className="grid items-stretch gap-5 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between gap-4 rounded-2xl border aurora-border bg-[#11131D]/85 p-5 lg:col-span-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FFE3E8]/30 bg-[#FFE3E8]/10 px-3 py-1 text-[11px] font-medium text-[#FFE3E8]">
                Aurora Blend · SPDX &amp; Copyleft Consensus Gate
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Verify Open-Source Licenses On-Chain Before Integration
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Seal commit-pinned LICENSE and manifest files with SHA-256 digests. GenLayer validators fetch both artifacts, enforce full 50k-char coverage, and adjudicate SPDX compatibility without trusting off-chain badges.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090A0F]/80 p-3.5">
                <div>
                  <p className="text-xs text-slate-400">Registered License Policies</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#C6CFFF]">{totalPolicies}</p>
                </div>
                <button
                  onClick={syncState}
                  disabled={syncing}
                  aria-label="Refresh on-chain state"
                  className="btn-tactile cursor-pointer rounded-lg border border-white/15 p-2 text-slate-300 hover:border-[#8EB7FF]/60 hover:text-white"
                  title="Refresh on-chain state"
                >
                  <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="contract-addr" className="sr-only">
                  StudioNet Contract Address
                </label>
                <input
                  id="contract-addr"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-xs font-mono-code text-slate-200 focus:border-[#8EB7FF] focus:outline-none"
                  placeholder="0x..."
                />
                <button
                  onClick={handleApplyContract}
                  className="btn-tactile cursor-pointer rounded-lg border border-[#C6CFFF]/35 bg-[#1B1F30] px-3.5 py-2 text-xs font-semibold text-[#C6CFFF] hover:border-[#FFE3E8]/50 hover:text-white"
                >
                  Sync
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Ascii3DCanvas />
          </div>
        </motion.section>

        {/* Status / Error Banner */}
        <AnimatePresence>
          {(txStatus || errorMsg) && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className={`rounded-xl border p-3.5 text-sm flex items-center justify-between gap-3 ${
                errorMsg
                  ? "border-rose-400/40 bg-rose-500/10 text-rose-200"
                  : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
              }`}
            >
              <div className="flex items-center gap-2 break-all">
                {errorMsg ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{errorMsg || txStatus}</span>
              </div>
              {lastTxHash && (
                <span className="shrink-0 font-mono-code text-xs text-slate-300">
                  Tx: {lastTxHash.slice(0, 10)}...{lastTxHash.slice(-6)}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stepper */}
        <section className="rounded-2xl border aurora-border bg-[#11131D]/85 p-5">
          <div className="mb-5 flex flex-wrap gap-2 border-b border-white/10 pb-3.5">
            {[
              { id: "register", label: "1. Register Policy", icon: FileCheck2 },
              { id: "audit", label: "2. Run License Audit", icon: Scale },
              { id: "revoke", label: "3. Revoke Policy", icon: Ban },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as TabId)}
                  className={`btn-tactile inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "aurora-pill-gradient text-[#090A0F]"
                      : "bg-[#090A0F]/80 text-slate-300 hover:text-white border border-white/10"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "register" && (
              <motion.form
                key="register"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                onSubmit={handleRegister}
                className="grid gap-4 md:grid-cols-3"
              >
                <label className="space-y-1.5 text-xs text-slate-300">
                  <span>Policy Ref</span>
                  <input
                    required
                    value={policyRef}
                    onChange={(e) => setPolicyRef(e.target.value)}
                    placeholder="e.g. genlayer-sdk-v1"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <label className="space-y-1.5 text-xs text-slate-300">
                  <span>Project Name</span>
                  <input
                    required
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. Example Web3 SDK"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <label className="space-y-1.5 text-xs text-slate-300">
                  <span>Allowed License Family</span>
                  <select
                    value={allowedFamily}
                    onChange={(e) => setAllowedFamily(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm text-white focus:border-[#8EB7FF] focus:outline-none"
                  >
                    <option value="PERMISSIVE_MIT_APACHE">PERMISSIVE_MIT_APACHE</option>
                    <option value="COPYLEFT_GPL">COPYLEFT_GPL</option>
                    <option value="DUAL_LICENSE">DUAL_LICENSE</option>
                  </select>
                </label>
                <label className="space-y-1.5 text-xs text-slate-300 md:col-span-2">
                  <span>Commit-Pinned LICENSE URL</span>
                  <input
                    required
                    value={licenseUrl}
                    onChange={(e) => setLicenseUrl(e.target.value)}
                    placeholder="https://raw.githubusercontent.com/<owner>/<repo>/<40-hex-sha>/LICENSE"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm font-mono-code text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <label className="space-y-1.5 text-xs text-slate-300">
                  <span>LICENSE SHA-256 Digest</span>
                  <input
                    required
                    value={licenseDigest}
                    onChange={(e) => setLicenseDigest(e.target.value)}
                    placeholder="64-char hex SHA-256"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm font-mono-code text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <label className="space-y-1.5 text-xs text-slate-300 md:col-span-2">
                  <span>Commit-Pinned Manifest URL (package.json / Cargo.toml)</span>
                  <input
                    required
                    value={manifestUrl}
                    onChange={(e) => setManifestUrl(e.target.value)}
                    placeholder="https://raw.githubusercontent.com/<owner>/<repo>/<40-hex-sha>/package.json"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm font-mono-code text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <label className="space-y-1.5 text-xs text-slate-300">
                  <span>Manifest SHA-256 Digest</span>
                  <input
                    required
                    value={manifestDigest}
                    onChange={(e) => setManifestDigest(e.target.value)}
                    placeholder="64-char hex SHA-256"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm font-mono-code text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="btn-tactile cursor-pointer md:col-span-3 rounded-lg aurora-pill-gradient px-4 py-2.5 text-sm font-semibold text-[#090A0F] hover:brightness-105"
                >
                  Register License Policy
                </button>
              </motion.form>
            )}

            {activeTab === "audit" && (
              <motion.form
                key="audit"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                onSubmit={handleAudit}
                className="flex flex-col gap-4 sm:flex-row sm:items-end"
              >
                <label className="flex-1 space-y-1.5 text-xs text-slate-300">
                  <span>Policy Ref to Audit</span>
                  <input
                    required
                    value={auditRef}
                    onChange={(e) => setAuditRef(e.target.value)}
                    placeholder="e.g. genlayer-sdk-v1"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="btn-tactile cursor-pointer rounded-lg aurora-pill-gradient px-5 py-2.5 text-sm font-semibold text-[#090A0F] hover:brightness-105"
                >
                  Run Validator License Audit
                </button>
              </motion.form>
            )}

            {activeTab === "revoke" && (
              <motion.form
                key="revoke"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                onSubmit={handleRevoke}
                className="flex flex-col gap-4 sm:flex-row sm:items-end"
              >
                <label className="flex-1 space-y-1.5 text-xs text-slate-300">
                  <span>Policy Ref to Revoke (Maintainer / Owner)</span>
                  <input
                    required
                    value={revokeRef}
                    onChange={(e) => setRevokeRef(e.target.value)}
                    placeholder="e.g. genlayer-sdk-v1"
                    className="w-full rounded-lg border border-white/15 bg-[#090A0F] px-3 py-2 text-sm text-white focus:border-[#8EB7FF] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="btn-tactile cursor-pointer rounded-lg border border-rose-400/50 bg-rose-500/20 px-5 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-500/30"
                >
                  Revoke Policy
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </section>

        {/* Live Attestations */}
        <section className="rounded-2xl border aurora-border bg-[#11131D]/85 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#FFE3E8]">
              Live License Attestations ({policies.length})
            </h2>
            <span className="text-[11px] text-slate-400">Hover &amp; Flip for Provenance Matrix</span>
          </div>
          {policies.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                No on-chain policies yet. Interactive Lenticular Flip preview below:
              </p>
              <LenticularCard policy={PREVIEW_POLICY} />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {policies.map((p) => (
                <LenticularCard key={p.policy_ref} policy={p} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
