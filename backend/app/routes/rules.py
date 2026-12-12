"""Configurable lead qualification rules routes."""

import uuid
from typing import List
from fastapi import APIRouter, HTTPException

from ..database import db_manager
from ..models.schemas import (
    ExtractedCallState,
    QualificationResult,
    QualificationRule,
    QualificationRuleCreate,
    QualificationRuleUpdate,
    utc_now,
)
from ..services.qualification_service import evaluate_lead

router = APIRouter(prefix="/api/rules", tags=["Qualification Rules"])


@router.get("", response_model=List[QualificationRule])
async def list_rules():
    docs = await db_manager.collection("qualification_rules").find({}).sort("priority", 1).to_list(100)
    return [QualificationRule(**d) for d in docs]


@router.post("", response_model=QualificationRule, status_code=201)
async def create_rule(payload: QualificationRuleCreate):
    rule_id = f"rule_{uuid.uuid4().hex[:8]}"
    rule = QualificationRule(
        id=rule_id,
        **payload.model_dump(),
        updated_at=utc_now(),
    )
    doc = rule.model_dump(mode="json")
    doc["_id"] = rule_id
    await db_manager.collection("qualification_rules").insert_one(doc)
    return rule


@router.patch("/{rule_id}", response_model=QualificationRule)
async def update_rule(rule_id: str, payload: QualificationRuleUpdate):
    col = db_manager.collection("qualification_rules")
    existing = await col.find_one({"id": rule_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Qualification rule not found")

    updates = {k: v for k, v in payload.model_dump(mode="json").items() if v is not None}
    updates["updated_at"] = utc_now().isoformat()
    await col.update_one({"id": rule_id}, {"$set": updates})
    updated = await col.find_one({"id": rule_id})
    return QualificationRule(**updated)


@router.delete("/{rule_id}")
async def delete_rule(rule_id: str):
    res = await db_manager.collection("qualification_rules").delete_one({"id": rule_id})
    if res.get("deleted_count", 0) == 0:
        raise HTTPException(status_code=404, detail="Qualification rule not found")
    return {"deleted": True, "id": rule_id}


@router.post("/evaluate", response_model=QualificationResult)
async def test_evaluate_lead(state: ExtractedCallState):
    docs = await db_manager.collection("qualification_rules").find({}).to_list(100)
    rules = [QualificationRule(**d) for d in docs]
    return evaluate_lead(state, rules)
