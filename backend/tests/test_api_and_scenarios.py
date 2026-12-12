"""Comprehensive API & 16-scenario verification suite for Grownest AI Voice Agent."""

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Force isolated demo store for deterministic test runs
TEST_DIR = Path(__file__).resolve().parent
BACKEND_DIR = TEST_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

os.environ["DEMO_MODE"] = "true"
os.environ["DEMO_DB_PATH"] = str(TEST_DIR / "test_demo_db.json")
os.environ["AUDIO_STORAGE_DIR"] = str(TEST_DIR / "test_audio")

from app.main import app  # noqa: E402
from app.services.seed_service import TEST_SCENARIOS  # noqa: E402


@pytest.fixture(scope="module")
def client():
    db_file = TEST_DIR / "test_demo_db.json"
    if db_file.exists():
        db_file.unlink()
    with TestClient(app) as c:
        yield c
    if db_file.exists():
        db_file.unlink()


def test_system_status_and_seed_data(client: TestClient):
    res = client.get("/api/system/status")
    assert res.status_code == 200
    data = res.json()
    assert data["demo_mode"] is True
    assert data["supported_languages"] == ["en", "ta"]

    custs = client.get("/api/customers").json()
    assert len(custs) >= 4
    assert any(c.get("lead_tier") == "hot_lead" for c in custs)

    calls = client.get("/api/calls").json()
    assert len(calls) >= 5


def test_settings_persistence_and_reset(client: TestClient):
    s = client.get("/api/settings").json()
    assert s["max_silence_retries"] == 3

    updated = client.patch(
        "/api/settings",
        json={"max_silence_retries": 4, "hot_lead_min_score": 80},
    )
    assert updated.status_code == 200
    assert updated.json()["max_silence_retries"] == 4
    assert updated.json()["hot_lead_min_score"] == 80

    reset = client.post("/api/settings/reset")
    assert reset.status_code == 200
    assert reset.json()["max_silence_retries"] == 3


def test_customer_crud_and_qualification_rule_crud(client: TestClient):
    created = client.post(
        "/api/customers",
        json={
            "name": "Test Buyer",
            "phone": "+91 90001 90001",
            "preferred_language": "en",
            "requirements": "Voice AI integration",
            "budget": 100000,
            "interest_level": "high",
            "preferred_callback_time": "Tomorrow 10 AM",
        },
    )
    assert created.status_code == 201
    cid = created.json()["id"]

    updated = client.patch(f"/api/customers/{cid}", json={"budget": 150000})
    assert updated.status_code == 200
    assert updated.json()["budget"] == 150000

    rule_res = client.post(
        "/api/rules",
        json={
            "name": "Enterprise High Value Rule",
            "description": "Requires >= ₹1L",
            "enabled": True,
            "priority": 3,
            "min_budget": 100000,
            "required_interest_levels": ["high"],
            "min_score_threshold": 70,
        },
    )
    assert rule_res.status_code == 201
    rid = rule_res.json()["id"]

    del_rule = client.delete(f"/api/rules/{rid}")
    assert del_rule.status_code == 200

    del_cust = client.delete(f"/api/customers/{cid}")
    assert del_cust.status_code == 200


def test_audio_consent_enforcement(client: TestClient):
    start = client.post(
        "/api/agent/start",
        json={"language": "en", "audio_consent_permitted": False},
    ).json()
    call_id = start["call"]["id"]

    # Uploading without consent must return 403
    denied = client.post(
        "/api/audio/upload",
        data={"call_id": call_id, "consent_permitted": "false", "language": "en"},
        files={"file": ("clip.wav", b"RIFF0000WAVE", "audio/wav")},
    )
    assert denied.status_code == 403

    # Uploading WITH consent must succeed and appear in audio list
    allowed = client.post(
        "/api/audio/upload",
        data={
            "call_id": call_id,
            "consent_permitted": "true",
            "language": "en",
            "duration_ms": "1200",
            "transcript_excerpt": "Consent granted sample",
        },
        files={"file": ("clip.wav", b"RIFF0000WAVE", "audio/wav")},
    )
    assert allowed.status_code == 200
    sample_id = allowed.json()["id"]

    audio_get = client.get(f"/api/audio/{sample_id}")
    assert audio_get.status_code == 200


def test_all_18_conversation_scenarios(client: TestClient):
    scenarios = client.get("/api/scenarios").json()
    assert len(scenarios) >= 18
    assert len(scenarios) == len(TEST_SCENARIOS)

    run_res = client.post("/api/scenarios/run-all")
    assert run_res.status_code == 200
    results = run_res.json()
    assert len(results) == len(TEST_SCENARIOS)

    failures = [r for r in results if not r["passed"]]
    assert not failures, f"Failed scenarios: {failures}"


def test_analytics_overview(client: TestClient):
    res = client.get("/api/analytics/overview")
    assert res.status_code == 200
    data = res.json()
    assert data["kpis"]["total_calls"] >= 16
    assert data["kpis"]["qualified_leads"] >= 1
    assert data["kpis"]["failed_calls"] >= 1
    assert data["conversation_events"]["interruptions"] >= 1
    assert data["conversation_events"]["language_switches"] >= 2
    assert data["conversation_events"]["recoveries"] >= 1
