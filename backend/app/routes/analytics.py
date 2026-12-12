"""Dashboard and deep analytics routes."""

from collections import Counter, defaultdict
from datetime import datetime
from fastapi import APIRouter

from ..database import db_manager
from ..models.schemas import CallRecord, CustomerDocument

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview")
async def get_analytics_overview():
    call_docs = await db_manager.collection("calls").find({}).sort("started_at", -1).to_list(1000)
    cust_docs = await db_manager.collection("customers").find({}).to_list(1000)

    calls = [CallRecord(**d) for d in call_docs]
    customers = [CustomerDocument(**d) for d in cust_docs]

    total_calls = len(calls)
    successful_calls = sum(1 for c in calls if c.status.value == "completed")
    failed_calls = sum(1 for c in calls if c.status.value in ("failed", "dropped"))
    in_progress_calls = sum(1 for c in calls if c.status.value == "in_progress")

    completed_durations = [c.duration_seconds for c in calls if c.duration_seconds > 0]
    total_duration = sum(completed_durations)
    avg_duration = round(total_duration / len(completed_durations), 1) if completed_durations else 0

    qualified_leads = sum(
        1 for c in customers if c.qualification_status.value == "qualified"
    )
    qualified_calls = sum(
        1 for c in calls if c.qualification_result.status.value == "qualified"
    )

    outcome_counts = Counter(c.outcome.value for c in calls)
    language_counts = Counter(c.language.value for c in calls)
    qual_counts = Counter(c.qualification_status.value for c in customers)
    lead_tier_counts = Counter(c.lead_tier.value for c in customers)
    interest_counts = Counter(c.interest_level.value for c in customers)
    failure_reason_counts = Counter(
        c.failure_reason or "No Failure"
        for c in calls
        if c.status.value in ("failed", "dropped") or c.failure_reason
    )

    # Reliability & conversation recovery metrics
    total_interruptions = sum(c.interruption_count for c in calls)
    total_silences = sum(c.silence_count for c in calls)
    total_recoveries = sum(c.recovery_count for c in calls)
    total_lang_switches = sum(len(c.language_switches) for c in calls)
    total_contradictions = sum(len(c.extracted_data.contradictions) for c in calls)
    total_req_changes = sum(len(c.extracted_data.requirements_history) for c in calls)
    permitted_audio_count = sum(len(c.permitted_audio_samples) for c in calls)

    # Group calls by day for trend chart (including average duration)
    daily_map = defaultdict(
        lambda: {
            "date": "",
            "total": 0,
            "successful": 0,
            "failed": 0,
            "qualified": 0,
            "duration_sum": 0,
            "avg_duration": 0,
        }
    )
    for c in calls:
        dt = c.started_at
        if isinstance(dt, str):
            dt = datetime.fromisoformat(dt.replace("Z", "+00:00"))
        day_key = dt.strftime("%Y-%m-%d")
        daily_map[day_key]["date"] = day_key
        daily_map[day_key]["total"] += 1
        daily_map[day_key]["duration_sum"] += c.duration_seconds
        if c.status.value == "completed":
            daily_map[day_key]["successful"] += 1
        elif c.status.value in ("failed", "dropped"):
            daily_map[day_key]["failed"] += 1
        if c.qualification_result.status.value == "qualified":
            daily_map[day_key]["qualified"] += 1

    for row in daily_map.values():
        row["avg_duration"] = round(row["duration_sum"] / row["total"], 1) if row["total"] else 0

    daily_trends = sorted(daily_map.values(), key=lambda x: x["date"])[-14:]

    budgets = [c.budget for c in customers if c.budget is not None]
    avg_budget = round(sum(budgets) / len(budgets), 0) if budgets else 0

    sorted_customers = sorted(
        customers,
        key=lambda c: str(c.last_call_at or c.updated_at or ""),
        reverse=True,
    )

    return {
        "kpis": {
            "total_calls": total_calls,
            "successful_calls": successful_calls,
            "failed_calls": failed_calls,
            "in_progress_calls": in_progress_calls,
            "total_duration_seconds": total_duration,
            "avg_duration_seconds": avg_duration,
            "qualified_leads": qualified_leads,
            "qualified_calls": qualified_calls,
            "hot_leads": lead_tier_counts.get("hot_lead", 0),
            "warm_leads": lead_tier_counts.get("warm_lead", 0),
            "cold_leads": lead_tier_counts.get("cold_lead", 0),
            "total_customers": len(customers),
            "conversion_rate": round((qualified_calls / total_calls) * 100, 1) if total_calls else 0,
            "avg_budget": avg_budget,
        },
        "conversation_events": {
            "interruptions": total_interruptions,
            "silences": total_silences,
            "recoveries": total_recoveries,
            "language_switches": total_lang_switches,
            "contradictions": total_contradictions,
            "requirement_changes": total_req_changes,
            "permitted_audio_samples": permitted_audio_count,
        },
        "outcome_distribution": [
            {"name": k.replace("_", " ").title(), "key": k, "value": v}
            for k, v in outcome_counts.items()
        ],
        "language_distribution": [
            {"name": "English" if k == "en" else "Tamil (தமிழ்)", "key": k, "value": v}
            for k, v in language_counts.items()
        ],
        "qualification_distribution": [
            {"name": k.replace("_", " ").title(), "key": k, "value": v}
            for k, v in qual_counts.items()
        ],
        "lead_tier_distribution": [
            {"name": "Hot Lead", "key": "hot_lead", "value": lead_tier_counts.get("hot_lead", 0)},
            {"name": "Warm Lead", "key": "warm_lead", "value": lead_tier_counts.get("warm_lead", 0)},
            {"name": "Cold Lead", "key": "cold_lead", "value": lead_tier_counts.get("cold_lead", 0)},
        ],
        "failure_reasons": [
            {"name": k, "value": v} for k, v in failure_reason_counts.items()
        ],
        "interest_distribution": [
            {"name": k.title(), "key": k, "value": v}
            for k, v in interest_counts.items()
        ],
        "daily_trends": daily_trends,
        "recent_calls": [c.model_dump(mode="json") for c in calls[:6]],
        "recent_customers": [c.model_dump(mode="json") for c in sorted_customers[:5]],
    }
