"""Customer management and memory routes."""

import uuid
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from ..database import db_manager
from ..models.schemas import CustomerCreate, CustomerDocument, CustomerUpdate, utc_now

router = APIRouter(prefix="/api/customers", tags=["Customers"])


@router.get("", response_model=List[CustomerDocument])
async def list_customers(
    search: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    language: Optional[str] = Query(default=None),
):
    query = {}
    if status and status != "all":
        query["qualification_status"] = status
    if language and language != "all":
        query["preferred_language"] = language
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
            {"requirements": {"$regex": search, "$options": "i"}},
            {"company": {"$regex": search, "$options": "i"}},
        ]
    docs = await db_manager.collection("customers").find(query).sort("updated_at", -1).to_list(500)
    return [CustomerDocument(**d) for d in docs]


@router.post("", response_model=CustomerDocument, status_code=201)
async def create_customer(payload: CustomerCreate):
    cust_id = f"cust_{uuid.uuid4().hex[:10]}"
    now = utc_now()
    customer = CustomerDocument(
        id=cust_id,
        **payload.model_dump(),
        created_at=now,
        updated_at=now,
    )
    doc = customer.model_dump(mode="json")
    doc["_id"] = cust_id
    await db_manager.collection("customers").insert_one(doc)
    return customer


@router.get("/{customer_id}", response_model=CustomerDocument)
async def get_customer(customer_id: str):
    doc = await db_manager.collection("customers").find_one({"id": customer_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Customer not found")
    return CustomerDocument(**doc)


@router.get("/{customer_id}/calls")
async def get_customer_calls(customer_id: str):
    docs = (
        await db_manager.collection("calls")
        .find({"customer_id": customer_id})
        .sort("started_at", -1)
        .to_list(100)
    )
    return docs


@router.patch("/{customer_id}", response_model=CustomerDocument)
async def update_customer(customer_id: str, payload: CustomerUpdate):
    col = db_manager.collection("customers")
    existing = await col.find_one({"id": customer_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Customer not found")

    updates = {k: v for k, v in payload.model_dump(mode="json").items() if v is not None}
    updates["updated_at"] = utc_now().isoformat()
    await col.update_one({"id": customer_id}, {"$set": updates})
    updated = await col.find_one({"id": customer_id})
    return CustomerDocument(**updated)


@router.delete("/{customer_id}")
async def delete_customer(customer_id: str):
    res = await db_manager.collection("customers").delete_one({"id": customer_id})
    if res.get("deleted_count", 0) == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"deleted": True, "id": customer_id}
