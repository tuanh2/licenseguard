import hashlib
import json

import pytest
from tests.harness import MockWebResponse, gl_mock

from contracts.LicenseGuard import LicenseGuard, _canonicalize_audit


SHA_A = "a" * 40
LICENSE_URL = f"https://raw.githubusercontent.com/org/repo/{SHA_A}/LICENSE"
MANIFEST_URL = f"https://raw.githubusercontent.com/org/repo/{SHA_A}/package.json"

MIT_TEXT = "MIT License\n\nCopyright (c) 2026 Example Org\nPermission is hereby granted, free of charge..."
PKG_MIT = '{"name": "example-sdk", "license": "MIT", "dependencies": {"viem": "^2.0.0"}}'
PKG_GPL = '{"name": "example-sdk", "license": "GPL-3.0-only", "dependencies": {"gpl-lib": "^1.0.0"}}'


def sha256_hex(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def make_resp(body: str, status: int = 200):
    return MockWebResponse(status=status, body=body.encode("utf-8"))


def test_canonicalize_cross_field_gates():
    # COMPLIANT + copyleft_risk=True -> AMBIGUOUS
    c1 = _canonicalize_audit("COMPLIANT", "MIT", True, [], "ok", True, True, True)
    assert c1["verdict"] == "AMBIGUOUS"

    # COMPLIANT + benign finding -> findings cleared to []
    c2 = _canonicalize_audit("COMPLIANT", "MIT", False, ["No issues found"], "ok", True, True, True)
    assert c2["verdict"] == "COMPLIANT"
    assert c2["findings"] == []

    # Non-compliant + empty findings -> AMBIGUOUS
    c3 = _canonicalize_audit("COPYLEFT_CONFLICT", "GPL-3.0", True, [], "conflict", True, True, True)
    assert c3["verdict"] == "AMBIGUOUS"


def test_register_and_compliant_audit():
    contract = LicenseGuard()
    lic_hash = sha256_hex(MIT_TEXT)
    man_hash = sha256_hex(PKG_MIT)

    contract.register_policy(
        "sdk-v1",
        "Example SDK",
        "PERMISSIVE_MIT_APACHE",
        LICENSE_URL,
        lic_hash,
        MANIFEST_URL,
        man_hash,
    )
    rec = contract.get_policy("sdk-v1")
    assert rec["verdict"] == "PENDING"
    assert contract.get_totals()["policies"] == 1

    gl_mock.nondet.web.routes = {
        LICENSE_URL: make_resp(MIT_TEXT),
        MANIFEST_URL: make_resp(PKG_MIT),
    }
    gl_mock.nondet.mock_response = json.dumps(
        {
            "verdict": "COMPLIANT",
            "detected_license": "MIT",
            "copyleft_risk": False,
            "findings": ["Benign note"],
            "reason": "MIT license and manifest match PERMISSIVE_MIT_APACHE.",
        }
    )

    verdict = contract.audit_compliance("sdk-v1")
    assert verdict == "COMPLIANT"
    assert contract.is_license_cleared("sdk-v1", rec["commitment"]) is True
    assert contract.is_license_cleared("sdk-v1", "0" * 64) is False


def test_copyleft_conflict_and_revoke():
    contract = LicenseGuard()
    lic_hash = sha256_hex(MIT_TEXT)
    man_hash = sha256_hex(PKG_GPL)

    contract.register_policy(
        "sdk-gpl",
        "GPL Risk SDK",
        "PERMISSIVE_MIT_APACHE",
        LICENSE_URL,
        lic_hash,
        MANIFEST_URL,
        man_hash,
    )
    rec = contract.get_policy("sdk-gpl")

    gl_mock.nondet.web.routes = {
        LICENSE_URL: make_resp(MIT_TEXT),
        MANIFEST_URL: make_resp(PKG_GPL),
    }
    gl_mock.nondet.mock_response = json.dumps(
        {
            "verdict": "COPYLEFT_CONFLICT",
            "detected_license": "GPL-3.0-only",
            "copyleft_risk": True,
            "findings": ["package.json declares GPL-3.0-only"],
            "reason": "Copyleft dependency conflicts with PERMISSIVE_MIT_APACHE.",
        }
    )

    assert contract.audit_compliance("sdk-gpl") == "COPYLEFT_CONFLICT"
    assert contract.is_license_cleared("sdk-gpl", rec["commitment"]) is False

    contract.revoke_policy("sdk-gpl")
    with pytest.raises(Exception):
        contract.audit_compliance("sdk-gpl")


def test_provenance_mismatch_and_50k_limit_fail_closed():
    contract = LicenseGuard()
    contract.register_policy(
        "mismatch-1",
        "Mismatch Repo",
        "PERMISSIVE_MIT_APACHE",
        LICENSE_URL,
        sha256_hex(MIT_TEXT),
        MANIFEST_URL,
        sha256_hex(PKG_MIT),
    )
    rec1 = contract.get_policy("mismatch-1")

    gl_mock.nondet.web.routes = {
        LICENSE_URL: make_resp("TAMPERED"),
        MANIFEST_URL: make_resp(PKG_MIT),
    }
    assert contract.audit_compliance("mismatch-1") == "PROVENANCE_MISMATCH"
    assert contract.is_license_cleared("mismatch-1", rec1["commitment"]) is False

    # 50,001 char artifact with GPL clause after char 50,000 -> must fail closed
    huge_manifest = (" " * 50_001) + '"license": "GPL-3.0"'
    contract.register_policy(
        "huge-1",
        "Huge Manifest",
        "PERMISSIVE_MIT_APACHE",
        LICENSE_URL,
        sha256_hex(MIT_TEXT),
        MANIFEST_URL,
        sha256_hex(huge_manifest),
    )
    rec2 = contract.get_policy("huge-1")
    gl_mock.nondet.web.routes = {
        LICENSE_URL: make_resp(MIT_TEXT),
        MANIFEST_URL: make_resp(huge_manifest),
    }
    assert contract.audit_compliance("huge-1") == "ANALYSIS_LIMIT_EXCEEDED"
    assert contract.get_policy("huge-1")["full_coverage_verified"] is False
    assert contract.is_license_cleared("huge-1", rec2["commitment"]) is False
