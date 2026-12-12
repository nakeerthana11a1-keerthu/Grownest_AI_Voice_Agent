"""Configurable lead qualification evaluation service."""

from __future__ import annotations

from typing import List
from ..models.schemas import (
    ExtractedCallState,
    InterestLevel,
    LeadTier,
    QualificationResult,
    QualificationRule,
    QualificationStatus,
)


def classify_lead_tier(
    score: int,
    status: QualificationStatus,
    interest_level: InterestLevel,
    hot_min: int = 75,
    warm_min: int = 45,
) -> LeadTier:
    if status == QualificationStatus.DISQUALIFIED or interest_level == InterestLevel.LOW:
        return LeadTier.COLD_LEAD
    if status == QualificationStatus.QUALIFIED and score >= hot_min:
        return LeadTier.HOT_LEAD
    if score >= warm_min or status in (QualificationStatus.QUALIFIED, QualificationStatus.WARM):
        return LeadTier.WARM_LEAD
    return LeadTier.COLD_LEAD


def evaluate_lead(
    state: ExtractedCallState,
    rules: List[QualificationRule],
    hot_min_score: int = 75,
    warm_min_score: int = 45,
) -> QualificationResult:
    """Evaluate collected customer data against enabled qualification rules."""
    active_rules = sorted([r for r in rules if r.enabled], key=lambda r: r.priority)
    if not active_rules:
        active_rules = [
            QualificationRule(
                id="default-fallback",
                name="Default B2B Qualification Rule",
                description="Standard budget, interest, and completeness check",
            )
        ]

    best_result: QualificationResult | None = None

    for rule in active_rules:
        reasons: List[str] = []
        missing: List[str] = []
        weights = rule.weights
        total_possible = (
            weights.budget_weight
            + weights.interest_weight
            + weights.completeness_weight
            + weights.callback_weight
        ) or 100

        earned = 0.0

        # 1. Budget score
        if state.budget is not None:
            if state.budget >= rule.min_budget:
                earned += weights.budget_weight
                reasons.append(
                    f"Budget ₹{state.budget:,.0f} meets minimum threshold ₹{rule.min_budget:,.0f}"
                )
            elif state.budget >= rule.min_budget * 0.6:
                earned += weights.budget_weight * 0.5
                reasons.append(
                    f"Budget ₹{state.budget:,.0f} is slightly below target ₹{rule.min_budget:,.0f}"
                )
            else:
                reasons.append(
                    f"Budget ₹{state.budget:,.0f} is below minimum ₹{rule.min_budget:,.0f}"
                )
        else:
            missing.append("budget")

        # 2. Interest level score
        if state.interest_level in rule.required_interest_levels:
            factor = 1.0 if state.interest_level == InterestLevel.HIGH else 0.75
            earned += weights.interest_weight * factor
            reasons.append(f"Interest level '{state.interest_level.value}' matches rule target")
        elif state.interest_level == InterestLevel.LOW:
            reasons.append("Interest level is low")
        else:
            missing.append("interest_level")

        # 3. Completeness score (name, phone, requirements)
        required_slots = []
        if rule.require_name:
            required_slots.append(("name", bool(state.name)))
        if rule.require_phone:
            required_slots.append(("phone", bool(state.phone)))
        if rule.require_requirements:
            required_slots.append(("requirements", bool(state.requirements)))

        if required_slots:
            filled_count = sum(1 for _, ok in required_slots if ok)
            earned += weights.completeness_weight * (filled_count / len(required_slots))
            for slot_name, ok in required_slots:
                if not ok:
                    missing.append(slot_name)
        else:
            earned += weights.completeness_weight

        # 4. Callback preference score
        if state.preferred_callback_time:
            earned += weights.callback_weight
            reasons.append(f"Preferred callback scheduled: {state.preferred_callback_time}")
        elif rule.require_callback_time:
            missing.append("preferred_callback_time")

        # Penalize unresolved contradictions slightly
        unresolved_contradictions = [c for c in state.contradictions if not c.resolved]
        if unresolved_contradictions:
            earned = max(0.0, earned - 10 * len(unresolved_contradictions))
            reasons.append(f"{len(unresolved_contradictions)} unresolved contradiction(s) flagged")

        score = int(round((earned / total_possible) * 100))
        score = max(0, min(100, score))

        # Determine status
        if state.interest_level == InterestLevel.LOW and (
            state.budget is not None and state.budget < rule.min_budget * 0.5
        ):
            status = QualificationStatus.DISQUALIFIED
        elif state.interest_level == InterestLevel.LOW:
            status = QualificationStatus.DISQUALIFIED
        elif (
            score >= rule.min_score_threshold
            and not unresolved_contradictions
            and state.interest_level in rule.required_interest_levels
            and (not rule.require_phone or bool(state.phone))
            and (not rule.require_name or bool(state.name))
        ):
            status = QualificationStatus.QUALIFIED
        elif score >= max(40, rule.min_score_threshold - 20):
            status = QualificationStatus.WARM
        elif state.budget is not None and state.budget < rule.min_budget * 0.4:
            status = QualificationStatus.DISQUALIFIED
        else:
            status = QualificationStatus.NEEDS_FOLLOW_UP

        lead_tier = classify_lead_tier(
            score=score,
            status=status,
            interest_level=state.interest_level,
            hot_min=hot_min_score,
            warm_min=warm_min_score,
        )

        result = QualificationResult(
            status=status,
            lead_tier=lead_tier,
            score=score,
            matched_rule_id=rule.id,
            matched_rule_name=rule.name,
            reasons=reasons,
            missing_fields=list(dict.fromkeys(missing)),
        )

        if best_result is None or result.score > best_result.score:
            best_result = result
        if result.status == QualificationStatus.QUALIFIED:
            return result

    return best_result or QualificationResult()
