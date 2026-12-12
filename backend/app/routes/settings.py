"""Agent and lead qualification settings routes."""

from fastapi import APIRouter
from ..config import get_settings as get_env_settings
from ..database import db_manager
from ..models.schemas import AgentSettings, AgentSettingsUpdate, utc_now

router = APIRouter(prefix="/api/settings", tags=["Settings"])


async def get_persisted_settings() -> AgentSettings:
    doc = await db_manager.collection("settings").find_one({"id": "global_settings"})
    if doc:
        return AgentSettings(**doc)
    env = get_env_settings()
    default = AgentSettings(
        max_silence_retries=env.max_silence_retries,
        silence_timeout_seconds=env.silence_timeout_seconds,
    )
    payload = default.model_dump(mode="json")
    payload["_id"] = "global_settings"
    await db_manager.collection("settings").insert_one(payload)
    return default


@router.get("", response_model=AgentSettings)
async def get_agent_settings():
    return await get_persisted_settings()


@router.patch("", response_model=AgentSettings)
async def update_agent_settings(payload: AgentSettingsUpdate):
    current = await get_persisted_settings()
    updates = {k: v for k, v in payload.model_dump(mode="json").items() if v is not None}
    updates["updated_at"] = utc_now().isoformat()
    merged = {**current.model_dump(mode="json"), **updates, "id": "global_settings"}
    merged["_id"] = "global_settings"
    await db_manager.collection("settings").update_one(
        {"id": "global_settings"}, {"$set": merged}, upsert=True
    )
    return AgentSettings(**merged)


@router.post("/reset", response_model=AgentSettings)
async def reset_agent_settings():
    env = get_env_settings()
    default = AgentSettings(
        max_silence_retries=env.max_silence_retries,
        silence_timeout_seconds=env.silence_timeout_seconds,
    )
    doc = default.model_dump(mode="json")
    doc["_id"] = "global_settings"
    await db_manager.collection("settings").update_one(
        {"id": "global_settings"}, {"$set": doc}, upsert=True
    )
    return default
