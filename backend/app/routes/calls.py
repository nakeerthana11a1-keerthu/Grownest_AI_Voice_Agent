"""Call history routes."""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from ..database import db_manager
from ..models.schemas import CallRecord

router = APIRouter(prefix="/api/calls", tags=["Calls"])


@router.get("", response_model=List[CallRecord])
async def list_calls(
    status: Optional[str] = Query(default=None),
    outcome: Optional[str] = Query(default=None),
    language: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
):
    query = {}
    if status and status != "all":
        query["status"] = status
    if outcome and outcome != "all":
        query["outcome"] = outcome
    if language and language != "all":
        query["language"] = language
    if search:
        query["$or"] = [
            {"customer_name": {"$regex": search, "$options": "i"}},
            {"customer_phone": {"$regex": search, "$options": "i"}},
            {"summary": {"$regex": search, "$options": "i"}},
        ]
    docs = (
        await db_manager.collection("calls")
        .find(query)
        .sort("started_at", -1)
        .limit(limit)
        .to_list(limit)
    )
    return [CallRecord(**d) for d in docs]


@router.get("/{call_id}", response_model=CallRecord)
async def get_call(call_id: str):
    doc = await db_manager.collection("calls").find_one({"id": call_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Call record not found")
    return CallRecord(**doc)


@router.delete("/{call_id}")
async def delete_call(call_id: str):
    res = await db_manager.collection("calls").delete_one({"id": call_id})
    if res.get("deleted_count", 0) == 0:
        raise HTTPException(status_code=404, detail="Call record not found")
    return {"deleted": True, "id": call_id}
