# LicenseGuard

**Open-source license compatibility and software provenance attestation protocol powered by SHA-256 commit-pinned proofs and GenLayer validator consensus.**

| Field | Value |
| :--- | :--- |
| **Network** | `GenLayer StudioNet` (Chain ID `61999`) |
| **Contract Address** | `0xf215E986d00117e64041801981EaA69eb203263B` |
| **Explorer** | https://explorer-studio.genlayer.com/address/0xf215E986d00117e64041801981EaA69eb203263B |
| **Deployer** | `0x6A6916cFe543A8eCA9fC62981C407d4eB997D775` |
| **Deploy Tx Hash** | `0xb07b82da9252c47a97314eef481d9c6fa75db3712c403329d907633f0703834f` (`FINALIZED_ACCEPTED`) |
| **Live App (Vercel)** | https://licenseguard-project.vercel.app |

---

## Why This Needs GenLayer

Open-source license compliance in Web3 SDKs, DAO tooling, and grant deliverables cannot be verified by deterministic Solidity alone:
1. A contract must fetch unstructured `LICENSE` text and dependency manifests (`package.json`, `Cargo.toml`, `pyproject.toml`) directly from commit-pinned `raw.githubusercontent.com` URLs.
2. It must evaluate legal/SPDX clauses in natural language to detect copyleft contamination (e.g., `GPL-3.0` / `AGPL` inside a declared `PERMISSIVE_MIT_APACHE` policy) or missing attribution.

**LicenseGuard** performs both inside the Intelligent Contract via `gl.nondet.web.get`, SHA-256 provenance verification, `gl.nondet.exec_prompt`, and `gl.eq_principle.prompt_comparative` validator consensus.

---

## Lifecycle & Fail-Closed Guarantees

```
register_policy (maintainer) ──► PENDING ──► audit_compliance()
                                                  │
        ┌─────────────────────────────────────────┼─────────────────────────────────────────┐
        ▼                                         ▼                                         ▼
    COMPLIANT                         COPYLEFT_CONFLICT /                         SOURCE_UNAVAILABLE /
  (SPDX + Manifest OK)                LICENSE_MISMATCH /                          PROVENANCE_MISMATCH /
        │                             MISSING_ATTRIBUTION /                       ANALYSIS_LIMIT_EXCEEDED
        │                             AMBIGUOUS                                   (fail-closed)
        ▼                                         │
is_license_cleared() == True                      └──► revoke_policy() ──► REVOKED
```

### Core Security Invariants
- **Commit-Pinned Provenance + SHA-256 Verification:** Both `license_url` and `manifest_url` must be commit-pinned `raw.githubusercontent.com` URLs with a 40-hex commit SHA. Validators verify SHA-256 digests of both fetched files and fail closed to `PROVENANCE_MISMATCH` on any mismatch.
- **No Silent Truncation:** Both files are bounded to `50,000` characters (`MAX_ANALYSIS_CHARS`). Exceeding the limit fails closed to `ANALYSIS_LIMIT_EXCEEDED` with `full_coverage_verified = False`.
- **Pre-Consensus Cross-Field Canonicalization:** `_canonicalize_audit()` runs **inside `evaluate()`** before `gl.eq_principle.prompt_comparative()` compares validator outputs (and is re-applied post-consensus). Contradictory outputs (e.g., `COMPLIANT` with `copyleft_risk=True` or `detected_license="UNKNOWN"`) are downgraded to `AMBIGUOUS`.
- **Positive-Result Safety Gate:** `is_license_cleared(policy_ref, expected_commitment)` returns `True` **only** when `active`, `not revoked`, `verdict == "COMPLIANT"`, `license_digest_verified`, `manifest_digest_verified`, `full_coverage_verified`, `not copyleft_risk`, and `commitment == expected_commitment`.

---

## Contract Interface (`contracts/LicenseGuard.py`)

### Write Methods
| Method | Caller | Description |
| :--- | :--- | :--- |
| `register_policy(policy_ref, project_name, allowed_family, license_url, license_digest, manifest_url, manifest_digest)` | Maintainer | Seals commit-pinned `LICENSE` + manifest URLs, SHA-256 digests, and allowed license family. |
| `audit_compliance(policy_ref)` | Anyone | Triggers validator consensus audit across both fetched artifacts. |
| `revoke_policy(policy_ref)` | Maintainer / Owner | Revokes a policy, permanently failing `is_license_cleared()`. |

### View Methods
- `is_license_cleared(policy_ref, expected_commitment) -> bool`
- `get_policy(policy_ref) -> dict`
- `list_policies() -> list[str]`
- `get_totals() -> dict`
- `get_owner() -> str`

---

## Frontend (`frontend/`)

Built with **React 18 + TypeScript + Vite + Tailwind CSS + Framer Motion + `genlayer-js`**:
- **StudioNet Integration:** Direct `genlayer-js` contract reads and MetaMask wallet writes waiting for `ACCEPTED` + authoritative state readback.
- **3D ASCII Consensus Core (`Ascii3DCanvas.tsx`):** Interactive real-time 3D ASCII geometry renderer (`torus`, `cube`, `helix`) with pointer tilt, Play/Pause, and `prefers-reduced-motion` support.
- **Aurora Blend & Lenticular Flip (`LenticularCard.tsx`):** Obsidian surface with Aurora Blend accents (`#FFE3E8`, `#E7D6FF`, `#C6CFFF`, `#8EB7FF`) and pointer-reactive lenticular flip cards revealing the 4-gate Provenance Matrix.

---

## Repository Structure

```text
├── assets/
│   └── licenseguard-logo.png      # 512x512 PNG project icon
├── contracts/
│   └── LicenseGuard.py            # GenLayer Intelligent Contract (8 methods)
├── deployments/
│   └── studionet.json             # StudioNet deployment metadata & tx hash
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Ascii3DCanvas.tsx  # 3D ASCII consensus core visualizer
│   │   │   └── LenticularCard.tsx # Lenticular flip provenance card
│   │   ├── lib/genlayer.ts        # StudioNet genlayer-js client & tx helper
│   │   ├── App.tsx                # 3-step Register -> Audit -> Revoke UI
│   │   └── index.css              # Aurora Blend theme & tactile motion tokens
│   └── package.json
├── tests/
│   ├── harness.py
│   └── test_license_guard.py      # Direct-mode pytest suite (4 tests)
├── .env.example
├── pyproject.toml
├── requirements.txt
└── vercel.json
```

---

## Local Verification

```powershell
# 1. Contract lint & unit tests
$env:PYTHONUTF8=1
genvm-lint check contracts/LicenseGuard.py
pytest tests -v

# 2. Frontend type-check & production build
cd frontend
npm ci
npm run lint
npm run build
```
