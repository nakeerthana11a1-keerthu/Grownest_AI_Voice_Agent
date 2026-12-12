"""MongoDB connection manager with automatic JSON-persisted Demo Fallback."""

from __future__ import annotations

import copy
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from motor.motor_asyncio import AsyncIOMotorClient

from .config import get_settings


def _serialize_doc(obj: Any) -> Any:
    if isinstance(obj, datetime):
        return obj.isoformat()
    if isinstance(obj, dict):
        return {k: _serialize_doc(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_serialize_doc(v) for v in obj]
    return obj


def _matches_filter(doc: Dict[str, Any], query: Optional[Dict[str, Any]]) -> bool:
    if not query:
        return True
    for key, condition in query.items():
        if key == "$or":
            if not any(_matches_filter(doc, sub) for sub in condition):
                return False
            continue
        if key == "$and":
            if not all(_matches_filter(doc, sub) for sub in condition):
                return False
            continue

        value = doc.get(key)
        if isinstance(condition, dict):
            for op, target in condition.items():
                if op == "$regex":
                    flags = re.IGNORECASE if "i" in condition.get("$options", "") else 0
                    if value is None or not re.search(target, str(value), flags):
                        return False
                elif op == "$options":
                    continue
                elif op == "$in":
                    if value not in target:
                        return False
                elif op == "$gte":
                    if value is None or value < target:
                        return False
                elif op == "$lte":
                    if value is None or value > target:
                        return False
                elif op == "$ne":
                    if value == target:
                        return False
        else:
            if value != condition:
                return False
    return True


class DemoCursor:
    def __init__(self, docs: List[Dict[str, Any]]):
        self._docs = docs

    def sort(self, key: str, direction: int = 1) -> "DemoCursor":
        reverse = direction < 0
        self._docs.sort(key=lambda d: str(d.get(key) or ""), reverse=reverse)
        return self

    def skip(self, count: int) -> "DemoCursor":
        self._docs = self._docs[count:]
        return self

    def limit(self, count: int) -> "DemoCursor":
        if count > 0:
            self._docs = self._docs[:count]
        return self

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        if length is not None and length > 0:
            return copy.deepcopy(self._docs[:length])
        return copy.deepcopy(self._docs)


class DemoCollection:
    def __init__(self, name: str, store: "DemoDatabase"):
        self.name = name
        self._store = store

    def _rows(self) -> List[Dict[str, Any]]:
        return self._store._data.setdefault(self.name, [])

    async def find_one(self, query: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        for doc in self._rows():
            if _matches_filter(doc, query):
                return copy.deepcopy(doc)
        return None

    def find(self, query: Optional[Dict[str, Any]] = None) -> DemoCursor:
        matched = [copy.deepcopy(d) for d in self._rows() if _matches_filter(d, query)]
        return DemoCursor(matched)

    async def count_documents(self, query: Optional[Dict[str, Any]] = None) -> int:
        return sum(1 for d in self._rows() if _matches_filter(d, query))

    async def insert_one(self, document: Dict[str, Any]) -> Any:
        doc = _serialize_doc(copy.deepcopy(document))
        if "_id" not in doc and "id" in doc:
            doc["_id"] = doc["id"]
        self._rows().append(doc)
        self._store.save()
        return {"inserted_id": doc.get("_id")}

    async def update_one(
        self, query: Dict[str, Any], update: Dict[str, Any], upsert: bool = False
    ) -> Dict[str, int]:
        rows = self._rows()
        for idx, doc in enumerate(rows):
            if _matches_filter(doc, query):
                if "$set" in update:
                    for k, v in _serialize_doc(update["$set"]).items():
                        doc[k] = v
                if "$inc" in update:
                    for k, v in update["$inc"].items():
                        doc[k] = (doc.get(k) or 0) + v
                if "$push" in update:
                    for k, v in _serialize_doc(update["$push"]).items():
                        doc.setdefault(k, []).append(v)
                rows[idx] = doc
                self._store.save()
                return {"matched_count": 1, "modified_count": 1}

        if upsert:
            new_doc = _serialize_doc(copy.deepcopy(query))
            if "$set" in update:
                new_doc.update(_serialize_doc(update["$set"]))
            rows.append(new_doc)
            self._store.save()
            return {"matched_count": 0, "modified_count": 1}
        return {"matched_count": 0, "modified_count": 0}

    async def delete_one(self, query: Dict[str, Any]) -> Dict[str, int]:
        rows = self._rows()
        for idx, doc in enumerate(rows):
            if _matches_filter(doc, query):
                rows.pop(idx)
                self._store.save()
                return {"deleted_count": 1}
        return {"deleted_count": 0}

    async def delete_many(self, query: Dict[str, Any]) -> Dict[str, int]:
        rows = self._rows()
        kept = [d for d in rows if not _matches_filter(d, query)]
        deleted = len(rows) - len(kept)
        self._store._data[self.name] = kept
        if deleted:
            self._store.save()
        return {"deleted_count": deleted}

    async def create_index(self, *args: Any, **kwargs: Any) -> None:
        return None


class DemoDatabase:
    def __init__(self, path: str):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._data: Dict[str, List[Dict[str, Any]]] = {
            "customers": [],
            "calls": [],
            "qualification_rules": [],
            "audio_samples": [],
            "settings": [],
        }
        self.load()

    def load(self) -> None:
        if self.path.exists():
            try:
                raw = json.loads(self.path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    for key in ["customers", "calls", "qualification_rules", "audio_samples", "settings"]:
                        self._data[key] = raw.get(key, [])
            except Exception:
                pass

    def save(self) -> None:
        self.path.write_text(json.dumps(self._data, indent=2, default=str), encoding="utf-8")

    def __getitem__(self, name: str) -> DemoCollection:
        return DemoCollection(name, self)


class DatabaseManager:
    def __init__(self) -> None:
        self.client: Optional[AsyncIOMotorClient] = None
        self.db: Any = None
        self.mode: str = "demo_fallback"
        self.connection_detail: str = "Not initialized"

    async def connect(self) -> None:
        settings = get_settings()
        if not settings.demo_mode and settings.mongodb_uri:
            try:
                client = AsyncIOMotorClient(
                    settings.mongodb_uri,
                    serverSelectionTimeoutMS=1500,
                    connectTimeoutMS=1500,
                )
                await client.admin.command("ping")
                self.client = client
                self.db = client[settings.mongodb_db_name]
                self.mode = "mongodb"
                self.connection_detail = f"Connected to MongoDB ({settings.mongodb_db_name})"
                await self._ensure_indexes()
                return
            except Exception as exc:
                self.connection_detail = (
                    f"MongoDB unreachable ({type(exc).__name__}); using local JSON-persisted Demo Store"
                )
        else:
            self.connection_detail = "DEMO_MODE enabled; using local JSON-persisted Demo Store"

        self.mode = "demo_fallback"
        self.db = DemoDatabase(settings.demo_db_path)

    async def _ensure_indexes(self) -> None:
        if self.mode != "mongodb" or self.db is None:
            return
        await self.db["customers"].create_index("phone")
        await self.db["calls"].create_index("customer_id")
        await self.db["calls"].create_index("started_at")
        await self.db["audio_samples"].create_index("call_id")

    async def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None

    def collection(self, name: str) -> Any:
        if self.db is None:
            raise RuntimeError("Database has not been initialized")
        return self.db[name]


db_manager = DatabaseManager()
