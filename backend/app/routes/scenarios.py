"""Test conversation scenario library and automated scenario runner (16 scenarios)."""

from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException

from ..models.schemas import CallRecord, ScenarioDefinition, ScenarioRunResult, TurnEventType
from ..services.conversation_engine import ConversationEngine
from ..services.seed_service import TEST_SCENARIOS

router = APIRouter(prefix="/api/scenarios", tags=["Test Scenarios"])


def _evaluate_scenario_assertions(scenario: ScenarioDefinition, call: CallRecord) -> List[Dict[str, Any]]:
    sid = scenario.id
    checks: List[Dict[str, Any]] = []

    def add(name: str, ok: bool, detail: str) -> None:
        checks.append({"assertion": name, "passed": bool(ok), "detail": detail})

    if sid == "scen_01":
        add("Call completed", call.status.value == "completed", f"status={call.status.value}")
        add("Qualified lead", call.qualification_result.status.value == "qualified", f"qual={call.qualification_result.status.value}")
        add("All 6 customer slots extracted", all([
            call.extracted_data.name,
            call.extracted_data.phone,
            call.extracted_data.requirements,
            call.extracted_data.budget,
            call.extracted_data.interest_level.value != "unknown",
            call.extracted_data.preferred_callback_time,
        ]), f"name={call.extracted_data.name}, budget={call.extracted_data.budget}")
    elif sid == "scen_02":
        add("Language is Tamil (ta)", call.language.value == "ta", f"lang={call.language.value}")
        add("Qualified lead", call.qualification_result.status.value == "qualified", f"qual={call.qualification_result.status.value}")
    elif sid == "scen_03":
        add("Language switched EN->TA", len(call.language_switches) >= 1 and call.language.value == "ta", f"switches={call.language_switches}")
        add("Qualified lead", call.qualification_result.status.value == "qualified", f"qual={call.qualification_result.status.value}")
    elif sid == "scen_04":
        add("Language switched TA->EN", len(call.language_switches) >= 1 and call.language.value == "en", f"switches={call.language_switches}")
        add("Call completed", call.status.value == "completed", f"status={call.status.value}")
    elif sid == "scen_05":
        add("Interruption captured", call.interruption_count >= 1, f"interruptions={call.interruption_count}")
        add("Call completed", call.status.value == "completed", f"status={call.status.value}")
    elif sid == "scen_06":
        add("Silences detected", call.silence_count >= 2, f"silences={call.silence_count}")
        add("Conversation recovered", call.recovery_count >= 1, f"recoveries={call.recovery_count}")
        add("Call completed", call.status.value == "completed", f"status={call.status.value}")
    elif sid == "scen_07":
        add("Max silences reached", call.silence_count >= 3, f"silences={call.silence_count}")
        add("Call failed due to silence", call.status.value == "failed" and call.outcome.value == "failed_silence", f"status={call.status.value}, outcome={call.outcome.value}")
    elif sid == "scen_08":
        add("Customer memory recalled", len(call.memory_used) >= 1, f"memory={call.memory_used}")
        add("Qualified lead", call.qualification_result.status.value == "qualified", f"qual={call.qualification_result.status.value}")
    elif sid == "scen_09":
        add("Requirement change logged", len(call.extracted_data.requirements_history) >= 1, f"history={len(call.extracted_data.requirements_history)}")
        add("Final requirement updated to mobile app", "mobile app" in (call.extracted_data.requirements or "").lower(), f"req={call.extracted_data.requirements}")
    elif sid == "scen_10":
        add("Budget revised upward", call.extracted_data.budget == 110000, f"budget={call.extracted_data.budget}")
        add("Qualified lead", call.qualification_result.status.value == "qualified", f"qual={call.qualification_result.status.value}")
    elif sid == "scen_11":
        add("Contradiction flagged", len(call.extracted_data.contradictions) >= 1, f"contradictions={len(call.extracted_data.contradictions)}")
        add("Clarification resolved", any(c.resolved for c in call.extracted_data.contradictions), "Resolved after customer update")
    elif sid == "scen_12":
        add("Interest contradiction flagged", len(call.extracted_data.contradictions) >= 1, f"contradictions={len(call.extracted_data.contradictions)}")
        add("Outcome reflects disinterest", call.outcome.value == "not_interested", f"outcome={call.outcome.value}")
    elif sid == "scen_13":
        off_topic_turns = [t for t in call.transcript if t.event_type == TurnEventType.OFF_TOPIC]
        add("Off-topic turns handled", len(off_topic_turns) >= 2, f"off_topic={len(off_topic_turns)}")
        add("Steered back to completion", call.status.value == "completed", f"status={call.status.value}")
    elif sid == "scen_14":
        clar_turns = [t for t in call.transcript if t.event_type == TurnEventType.CLARIFICATION]
        add("Invalid phone caught", len(clar_turns) >= 1, f"clarifications={len(clar_turns)}")
        add("Valid phone captured", call.extracted_data.phone == "9840998877", f"phone={call.extracted_data.phone}")
    elif sid == "scen_15":
        add("Lead disqualified per rules", call.qualification_result.status.value == "disqualified", f"qual={call.qualification_result.status.value}")
        add("Outcome not_interested", call.outcome.value == "not_interested", f"outcome={call.outcome.value}")
    elif sid == "scen_16":
        add("Interruption + Switch + Recovery", call.interruption_count >= 1 and len(call.language_switches) >= 1 and call.recovery_count >= 1, f"int={call.interruption_count}, sw={len(call.language_switches)}, rec={call.recovery_count}")
        add("Call completed in Tamil", call.status.value == "completed" and call.language.value == "ta", f"status={call.status.value}, lang={call.language.value}")
    elif sid == "scen_17":
        api_err_turns = [t for t in call.transcript if t.event_type == TurnEventType.API_ERROR]
        add("API error detected & logged", len(api_err_turns) >= 1 and bool(call.failure_reason), f"failure_reason={call.failure_reason}")
        add("Context preserved & recovered", call.recovery_count >= 1 and call.extracted_data.name == "Arjun Rao" and call.status.value == "completed", f"name={call.extracted_data.name}, rec={call.recovery_count}")
    elif sid == "scen_18":
        rep_turns = [t for t in call.transcript if t.event_type == TurnEventType.REPEATED_QUESTION]
        add("Repeated question detected", len(rep_turns) >= 1, f"repeated_turns={len(rep_turns)}")
        add("Call completed cleanly", call.status.value == "completed" and call.qualification_result.status.value == "qualified", f"status={call.status.value}, qual={call.qualification_result.status.value}")

    return checks


@router.get("", response_model=List[ScenarioDefinition])
async def list_scenarios():
    return TEST_SCENARIOS


async def _execute_scenario(scenario: ScenarioDefinition) -> ScenarioRunResult:
    engine = ConversationEngine()
    call = await engine.start_call(
        customer_phone=scenario.returning_customer_phone,
        language=scenario.language,
        audio_consent_permitted=False,
        scenario_id=scenario.id,
    )

    ended = False
    for step in scenario.steps:
        if ended:
            break
        res = await engine.process_turn(
            call_id=call.id,
            user_text=step.user_text,
            event_type=step.event_type,
            requested_language=step.requested_language,
            simulate_api_error=step.simulate_api_error,
        )
        call = res["call"]
        ended = bool(res.get("call_ended"))

    if not ended:
        call = await engine.end_call(call.id)

    checks = _evaluate_scenario_assertions(scenario, call)
    passed = all(c["passed"] for c in checks)
    return ScenarioRunResult(
        scenario_id=scenario.id,
        title=scenario.title,
        call_id=call.id,
        passed=passed,
        checks=checks,
        call=call,
    )


@router.post("/run-all", response_model=List[ScenarioRunResult])
async def run_all_scenarios():
    results: List[ScenarioRunResult] = []
    for scenario in TEST_SCENARIOS:
        results.append(await _execute_scenario(scenario))
    return results


@router.post("/{scenario_id}/run", response_model=ScenarioRunResult)
async def run_single_scenario(scenario_id: str):
    scenario = next((s for s in TEST_SCENARIOS if s.id == scenario_id), None)
    if not scenario:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return await _execute_scenario(scenario)
