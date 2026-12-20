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
import { ProvenanceScanner } from "./components/ProvenanceScanner";
import { PolicyAuditCard, PolicyItem } from "./components/PolicyAuditCard";

type TabId = "register" | "audit" | "revoke";

const SAMPLE_POLICY: PolicyItem = {
  policy_ref: "sample-sdk-mit-v1",
  project_name: "Preview Certificate — Expand Provenance Matrix to inspect gates",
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
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [syncing, setSyncing] = useState<boolean>(false);

  const [txStatus, setTxStatus] = useState<string>("");
  const [lastTxHash, setLastTxHash] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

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
          return normalizeMapRecord<PolicyItem>(rec);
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
    <div className="min-h-screen swiss-dot-grid bg-[#F6F7F9] text-slate-900">
      {/* Masthead */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">LicenseGuard</h1>
              <p className="text-xs text-slate-500">On-Chain SPDX &amp; Software Provenance Attestation</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              StudioNet
            </span>
            <a
              href={`${EXPLORER_BASE}/${contractAddress}`}
              target="_blank"
              rel="noreferrer"
              className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-mono-code text-slate-700 hover:border-slate-300 hover:bg-white"
            >
              {contractAddress.slice(0, 8)}...{contractAddress.slice(-6)}
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
            </a>
            <button
              onClick={handleConnect}
              className="btn-tactile inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Wallet className="h-3.5 w-3.5" />
              {wallet ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : "Connect Wallet"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-7">
        {/* Asymmetric 2-Column Workspace */}
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Column: Pipeline + Registry Stats */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="space-y-5 lg:col-span-5"
          >
            <ProvenanceScanner />

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Registered Policies</p>
                  <p className="text-3xl font-extrabold tabular-nums text-slate-900">{totalPolicies}</p>
                </div>
                <button
                  onClick={syncState}
                  disabled={syncing}
                  aria-label="Refresh on-chain state"
                  className="btn-tactile cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-700 hover:bg-slate-100"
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
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono-code text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  placeholder="0x..."
                />
                <button
                  onClick={handleApplyContract}
                  className="btn-tactile cursor-pointer rounded-lg border border-slate-200 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Sync
                </button>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Action Workbench */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: EASE_OUT_EXPO }}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
          >
            <div className="mb-5">
              <h2 className="text-lg font-bold text-slate-900">Compliance Workbench</h2>
              <p className="text-xs text-slate-500">
                Seal commit-pinned LICENSE &amp; manifest digests, run validator SPDX consensus, or revoke a policy.
              </p>
            </div>

            <div className="mb-5 inline-flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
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
                    className={`btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      active ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? "text-emerald-600" : "text-slate-400"}`} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              {activeTab === "register" && (
                <motion.form
                  key="register"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                  onSubmit={handleRegister}
                  className="grid gap-4 sm:grid-cols-2"
                >
                  <label className="space-y-1 text-xs font-semibold text-slate-700">
                    <span>Policy Ref</span>
                    <input
                      required
                      value={policyRef}
                      onChange={(e) => setPolicyRef(e.target.value)}
                      placeholder="e.g. genlayer-sdk-v1"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-slate-700">
                    <span>Project Name</span>
                    <input
                      required
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="e.g. Example Web3 SDK"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">
                    <span>Allowed License Family</span>
                    <select
                      value={allowedFamily}
                      onChange={(e) => setAllowedFamily(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    >
                      <option value="PERMISSIVE_MIT_APACHE">PERMISSIVE_MIT_APACHE</option>
                      <option value="COPYLEFT_GPL">COPYLEFT_GPL</option>
                      <option value="DUAL_LICENSE">DUAL_LICENSE</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">
                    <span>Commit-Pinned LICENSE URL</span>
                    <input
                      required
                      value={licenseUrl}
                      onChange={(e) => setLicenseUrl(e.target.value)}
                      placeholder="https://raw.githubusercontent.com/<owner>/<repo>/<40-hex-sha>/LICENSE"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono-code font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">
                    <span>LICENSE SHA-256 Digest</span>
                    <input
                      required
                      value={licenseDigest}
                      onChange={(e) => setLicenseDigest(e.target.value)}
                      placeholder="64-character lowercase hex SHA-256"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono-code font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">
                    <span>Commit-Pinned Manifest URL (package.json / Cargo.toml)</span>
                    <input
                      required
                      value={manifestUrl}
                      onChange={(e) => setManifestUrl(e.target.value)}
                      placeholder="https://raw.githubusercontent.com/<owner>/<repo>/<40-hex-sha>/package.json"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono-code font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2">
                    <span>Manifest SHA-256 Digest</span>
                    <input
                      required
                      value={manifestDigest}
                      onChange={(e) => setManifestDigest(e.target.value)}
                      placeholder="64-character lowercase hex SHA-256"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono-code font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="btn-tactile cursor-pointer sm:col-span-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    Register License Policy
                  </button>
                </motion.form>
              )}

              {activeTab === "audit" && (
                <motion.form
                  key="audit"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                  onSubmit={handleAudit}
                  className="space-y-4"
                >
                  <label className="block space-y-1 text-xs font-semibold text-slate-700">
                    <span>Policy Ref to Audit</span>
                    <input
                      required
                      value={auditRef}
                      onChange={(e) => setAuditRef(e.target.value)}
                      placeholder="e.g. genlayer-sdk-v1"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="btn-tactile cursor-pointer w-full rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Run Validator License Audit
                  </button>
                </motion.form>
              )}

              {activeTab === "revoke" && (
                <motion.form
                  key="revoke"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                  onSubmit={handleRevoke}
                  className="space-y-4"
                >
                  <label className="block space-y-1 text-xs font-semibold text-slate-700">
                    <span>Policy Ref to Revoke (Maintainer / Owner)</span>
                    <input
                      required
                      value={revokeRef}
                      onChange={(e) => setRevokeRef(e.target.value)}
                      placeholder="e.g. genlayer-sdk-v1"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-rose-600 focus:bg-white focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="btn-tactile cursor-pointer w-full rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                  >
                    Revoke Policy
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.section>
        </div>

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
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              <div className="flex items-center gap-2 break-all">
                {errorMsg ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{errorMsg || txStatus}</span>
              </div>
              {lastTxHash && (
                <span className="shrink-0 font-mono-code text-xs text-slate-600">
                  Tx: {lastTxHash.slice(0, 10)}...{lastTxHash.slice(-6)}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Attestations */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              On-Chain License Attestations ({policies.length})
            </h2>
            <span className="text-xs text-slate-500">Click Provenance Matrix to inspect gates</span>
          </div>
          {policies.length === 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-500">
                No on-chain policies yet. Interactive Provenance Certificate preview below:
              </p>
              <PolicyAuditCard policy={SAMPLE_POLICY} />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {policies.map((p) => (
                <PolicyAuditCard key={p.policy_ref} policy={p} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
