"""Interactive voice agent session routes."""

from fastapi import APIRouter
from ..models.schemas import AgentTurnRequest, EndCallRequest, StartCallRequest
from ..services.conversation_engine import ConversationEngine

router = APIRouter(prefix="/api/agent", tags=["Voice Agent"])


@router.post("/start")
async def start_voice_call(payload: StartCallRequest):
    engine = ConversationEngine()
    call = await engine.start_call(
        customer_id=payload.customer_id,
        customer_phone=payload.customer_phone,
        language=payload.language,
        call_direction=payload.call_direction,
        channel=payload.channel,
        audio_consent_permitted=payload.audio_consent_permitted,
        scenario_id=payload.scenario_id,
    )
    return {"call": call, "greeting_turn": call.transcript[0]}


@router.post("/turn")
async def submit_agent_turn(payload: AgentTurnRequest):
    engine = ConversationEngine()
    return await engine.process_turn(
        call_id=payload.call_id,
        user_text=payload.user_text,
        event_type=payload.event_type,
        requested_language=payload.requested_language,
        simulate_api_error=payload.simulate_api_error,
    )


@router.post("/end")
async def end_voice_call(payload: EndCallRequest):
    engine = ConversationEngine()
    call = await engine.end_call(
        call_id=payload.call_id,
        duration_seconds=payload.duration_seconds,
        reason=payload.reason,
    )
    return {"call": call}
