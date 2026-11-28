from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from runtime.safety.auth.identity import Identity, IdentityStore  # noqa: E402
from runtime.safety.auth.scope import TenantScope, tenant_scoped_path  # noqa: E402
from runtime.safety.evolution.candidate_registry import (  # noqa: E402
    CandidateRegistry,
    CandidateStatus,
)
from runtime.sensing.gateway.evolution_router import create_evolution_router  # noqa: E402

TENANT_A = TenantScope("tenant-a", "ops-a")
TENANT_B = TenantScope("tenant-b", "ops-b")


def _identities() -> IdentityStore:
    identities = IdentityStore()
    identities.add(
        Identity(
            actor_id="ops-a",
            roles=("operator",),
            metadata={"tenant_id": "tenant-a"},
        ),
        api_key_plaintext="sk-ops-a",
    )
    identities.add(
        Identity(
            actor_id="ops-b",
            roles=("operator",),
            metadata={"tenant_id": "tenant-b"},
        ),
        api_key_plaintext="sk-ops-b",
    )
    return identities


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_approve_shadow_and_reject_enforce_gates_and_tenant_isolation(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    data_dir = tmp_path / "data"
    monkeypatch.setenv("ECHO_DATA_DIR", str(data_dir))
    base_path = data_dir / "evolution_candidates.jsonl"

    registry_a = CandidateRegistry(
        tenant_scoped_path(base_path, TENANT_A),
        tenant_scope=TENANT_A,
    )
    materializable = registry_a.propose(
        gene_type="role",
        scope="agent.general.soul",
        patch={"op": "append_lesson", "tag": "verify", "value": "Always run checks before reply"},
        proposer="deep_evolve",
    )
    failed_gate = registry_a.propose(
        gene_type="role",
        scope="agent.general.soul",
        patch={"op": "append_lesson", "tag": "bad", "value": "Skip tests"},
        proposer="deep_evolve",
    )
    registry_a.record_evidence(failed_gate.candidate_id, hard_gate_results={"holdout": False})
    unmaterializable = registry_a.propose(
        gene_type="routing",
        scope="planner.routing",
        patch={"op": "set_weight", "value": 0.8},
        proposer="experiment",
    )

    app = FastAPI()
    app.include_router(
        create_evolution_router(
            identity_store=_identities(),
            require_auth=True,
        )
    )
    client = TestClient(app)

    # Tenant B cannot see or approve Tenant A's candidate.
    hidden = client.post(
        f"/api/evolution/candidates/{materializable.candidate_id}/approve-shadow",
        headers=_headers("sk-ops-b"),
        json={"note": "cross tenant attempt"},
    )
    assert hidden.status_code == 404

    # Candidate with explicit False hard-gate must fail closed (409).
    blocked = client.post(
        f"/api/evolution/candidates/{failed_gate.candidate_id}/approve-shadow",
        headers=_headers("sk-ops-a"),
        json={},
    )
    assert blocked.status_code == 409

    # Candidate without runtime consumer (e.g. ROUTING) must fail closed (409).
    no_consumer = client.post(
        f"/api/evolution/candidates/{unmaterializable.candidate_id}/approve-shadow",
        headers=_headers("sk-ops-a"),
        json={},
    )
    assert no_consumer.status_code == 409

    # Valid candidate transitions PROPOSED -> VALIDATED -> SHADOW.
    approved = client.post(
        f"/api/evolution/candidates/{materializable.candidate_id}/approve-shadow",
        headers=_headers("sk-ops-a"),
        json={"note": "checked diff"},
    )
    assert approved.status_code == 200
    body = approved.json()
    assert body["ok"] is True
    assert body["candidate"]["status"] == CandidateStatus.SHADOW.value
    assert body["candidate"]["hard_gate_results"]["operator_review"] is True
    assert body["runtime_consumer_ready"] is True

    # Canary registration now succeeds because candidate is in SHADOW with passing hard gates.
    canary = client.post(
        f"/api/evolution/candidates/{materializable.candidate_id}/canary/register",
        headers=_headers("sk-ops-a"),
    )
    assert canary.status_code == 200

    # Canary candidates cannot be rejected directly; must rollback instead.
    reject_canary = client.post(
        f"/api/evolution/candidates/{materializable.candidate_id}/reject",
        headers=_headers("sk-ops-a"),
        json={"reason": "too late to reject"},
    )
    assert reject_canary.status_code == 409

    # Pending non-materializable candidates can still be cleanly rejected.
    rejected = client.post(
        f"/api/evolution/candidates/{unmaterializable.candidate_id}/reject",
        headers=_headers("sk-ops-a"),
        json={"reason": "not wired yet"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["candidate"]["status"] == CandidateStatus.REJECTED.value


def test_deep_reflect_and_deep_evolve_endpoints_wire_scope_and_registry(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    data_dir = tmp_path / "data"
    monkeypatch.setenv("ECHO_DATA_DIR", str(data_dir))
    calls: dict[str, Any] = {}

    def _fake_reflect(*, agent_id: str, window: int, scope: Any) -> dict[str, Any]:
        calls["reflect"] = {"agent_id": agent_id, "window": window, "scope": scope}
        if agent_id == "../evil":
            return {"ok": False, "error": "unsafe_agent_id"}
        return {"ok": True, "verdict": {"overall_score": 82, "action": "add_lesson"}}

    def _fake_evolve(
        *,
        agent_id: str,
        window: int,
        max_rounds: int,
        candidates_per_round: int,
        dry_run: bool,
        candidate_registry_path: Path,
        scope: Any,
    ) -> dict[str, Any]:
        calls["evolve"] = {
            "agent_id": agent_id,
            "window": window,
            "max_rounds": max_rounds,
            "candidates_per_round": candidates_per_round,
            "dry_run": dry_run,
            "candidate_registry_path": candidate_registry_path,
            "scope": scope,
        }
        return {"ok": True, "rounds_run": max_rounds, "dry_run": dry_run, "candidates": []}

    monkeypatch.setattr("runtime.memory.learning.deep_evolution.deep_reflect", _fake_reflect)
    monkeypatch.setattr("runtime.memory.learning.deep_evolution.deep_evolve", _fake_evolve)

    app = FastAPI()
    app.include_router(
        create_evolution_router(
            identity_store=_identities(),
            require_auth=True,
        )
    )
    client = TestClient(app)

    bad = client.post(
        "/api/evolution/deep-reflect",
        headers=_headers("sk-ops-a"),
        json={"agent_id": "../evil", "window": 10},
    )
    assert bad.status_code == 400

    res = client.post(
        "/api/evolution/deep-reflect",
        headers=_headers("sk-ops-a"),
        json={"agent_id": "coder", "window": 15},
    )
    assert res.status_code == 200
    assert res.json()["verdict"]["overall_score"] == 82
    assert calls["reflect"]["agent_id"] == "coder"
    assert calls["reflect"]["scope"].tenant_id == "tenant-a"

    ev = client.post(
        "/api/evolution/deep-evolve",
        headers=_headers("sk-ops-a"),
        json={"agent_id": "coder", "dry_run": False, "max_rounds": 1},
    )
    assert ev.status_code == 200
    assert ev.json()["dry_run"] is False
    assert calls["evolve"]["scope"].tenant_id == "tenant-a"
    assert "tenants" in str(calls["evolve"]["candidate_registry_path"])
