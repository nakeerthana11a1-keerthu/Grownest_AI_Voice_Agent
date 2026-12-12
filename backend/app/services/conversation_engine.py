"""Stateful bilingual conversational voice agent engine."""

from __future__ import annotations

import uuid
from typing import Any, Dict, List, Optional, Tuple
from fastapi import HTTPException

from ..config import get_settings
from ..database import db_manager
from ..models.schemas import (
    AgentSettings,
    CallDirection,
    CallOutcome,
    CallRecord,
    CallStatus,
    ChangeLogEntry,
    ChannelType,
    ContradictionEntry,
    CustomerDocument,
    ExtractedCallState,
    InterestLevel,
    Language,
    QualificationRule,
    QualificationStatus,
    TranscriptTurn,
    TurnEventType,
    utc_now,
)
from .gemini_service import GeminiAIService
from .qualification_service import evaluate_lead


PROMPTS = {
    "greeting_new": {
        Language.EN: (
            "Hello! Welcome to Grownest AI Solutions. I'm your virtual voice assistant. "
            "May I know your name and how we can help your business today?"
        ),
        Language.TA: (
            "வணக்கம்! Grownest AI தீர்வுகளுக்கு வரவேற்கிறோம். நான் உங்கள் AI குரல் உதவியாளர். "
            "உங்கள் பெயர் என்ன, உங்கள் வணிகத்திற்கு நாங்கள் எவ்வாறு உதவலாம்?"
        ),
        "gloss": "Hello! Welcome to Grownest AI Solutions. May I know your name and how we can help your business?",
    },
    "ask_name": {
        Language.EN: "Could you please share your full name?",
        Language.TA: "தயவுசெய்து உங்கள் முழுப் பெயரைக் கூற முடியுமா?",
        "gloss": "Could you please share your full name?",
    },
    "ask_phone": {
        Language.EN: "Thank you! What is the best 10-digit phone number to reach you on?",
        Language.TA: "நன்றி! உங்களைத் தொடர்பு கொள்ள சிறந்த 10 இலக்க தொலைபேசி எண் எது?",
        "gloss": "Thank you! What is the best 10-digit phone number to reach you on?",
    },
    "invalid_phone": {
        Language.EN: "That phone number looks incomplete. Could you please repeat your full 10-digit phone number?",
        Language.TA: "அந்த தொலைபேசி எண் முழுமையடையவில்லை போல் தெரிகிறது. தயவுசெய்து 10 இலக்க எண்ணை மீண்டும் கூறவும்.",
        "gloss": "That phone number looks incomplete. Please repeat your 10-digit phone number.",
    },
    "ask_requirements": {
        Language.EN: "Great! What specific product, software, or AI voice solution are you looking to build?",
        Language.TA: "சிறப்பு! உங்கள் வணிகத்திற்கு எந்த மாதிரியான மென்பொருள் அல்லது AI தீர்வு தேவைப்படுகிறது?",
        "gloss": "Great! What specific product, software, or AI solution are you looking to build?",
    },
    "ask_budget": {
        Language.EN: "Got it. Roughly what budget range have you allocated for this project?",
        Language.TA: "புரிந்தது. இந்த திட்டத்திற்காக நீங்கள் திட்டமிட்டுள்ள பட்ஜெட் எவ்வளவு?",
        "gloss": "Got it. Roughly what budget range have you allocated for this project?",
    },
    "ask_interest": {
        Language.EN: "How soon are you looking to start, and how interested are you in scheduling a solution demo?",
        Language.TA: "இதை எவ்வளவு விரைவில் தொடங்க விரும்புகிறீர்கள்? டெமோ பார்க்க எவ்வளவு ஆர்வமாக உள்ளீர்கள்?",
        "gloss": "How soon are you looking to start, and how interested are you in a demo?",
    },
    "ask_callback": {
        Language.EN: "Lastly, what is your preferred date and time for a callback from our specialist team?",
        Language.TA: "கடைசியாக, எங்கள் நிபுணர் குழு உங்களை மீண்டும் அழைக்க உங்களுக்கு வசதியான நாள் மற்றும் நேரம் எது?",
        "gloss": "Lastly, what is your preferred date and time for a callback?",
    },
    "all_collected": {
        Language.EN: (
            "Thank you! I have captured all your details—your requirements, budget, interest level, "
            "and callback preference. Our Grownest specialist will reach out as scheduled. Is there anything you'd like to modify?"
        ),
        Language.TA: (
            "மிக்க நன்றி! உங்கள் தேவைகள், பட்ஜெட், ஆர்வம் மற்றும் அழைப்பு நேரம் அனைத்தையும் பதிவு செய்துவிட்டேன். "
            "எங்கள் Grownest நிபுணர் குறிப்பிட்ட நேரத்தில் தொடர்பு கொள்வார். வேறு ஏதேனும் மாற்ற வேண்டுமா?"
        ),
        "gloss": "Thank you! All details are captured and our specialist will follow up as scheduled.",
    },
    "silence_retry_1": {
        Language.EN: "Are you still there? Take your time—I'm listening whenever you're ready.",
        Language.TA: "நீங்கள் இன்னும் இணைப்பில் இருக்கிறீர்களா? பரவாயில்லை, நீங்கள் தயாராகும்போது பேசுங்கள்.",
        "gloss": "Are you still there? Take your time—I'm listening.",
    },
    "silence_retry_2": {
        Language.EN: (
            "I didn't catch a response. Would you like to switch between English and Tamil, "
            "or should I schedule a callback later?"
        ),
        Language.TA: (
            "உங்கள் குரல் கேட்கவில்லை. ஆங்கிலம் அல்லது தமிழில் தொடர விரும்புகிறீர்களா, "
            "அல்லது பிறகு அழைக்க வேண்டுமா?"
        ),
        "gloss": "I didn't catch a response. Would you like to switch languages or schedule a callback?",
    },
    "silence_max_failed": {
        Language.EN: (
            "Since I haven't heard back after multiple check-ins, I'll end this call for now and save "
            "our progress so we can reconnect easily later. Goodbye!"
        ),
        Language.TA: (
            "பலமுறை முயற்சித்தும் பதில் இல்லாததால், இந்த அழைப்பை இப்போது முடிக்கிறேன். "
            "உங்கள் விவரங்கள் சேமிக்கப்பட்டுள்ளன. நன்றி!"
        ),
        "gloss": "Ending call after max silence retries; progress saved.",
    },
    "off_topic": {
        Language.EN: (
            "That's an interesting question, though I'm specifically designed to help with Grownest "
            "business and AI solutions. Let's get back to your project—"
        ),
        Language.TA: (
            "நல்ல கேள்வி! ஆனால் நான் Grownest வணிக மற்றும் AI தீர்வுகளுக்கு மட்டுமே உதவ வடிவமைக்கப்பட்டுள்ளேன். "
            "உங்கள் திட்டத்தைப் பற்றி தொடர்வோம்—"
        ),
        "gloss": "I'm focused on Grownest business solutions—let's continue with your project.",
    },
    "product_faq": {
        Language.EN: (
            "Grownest builds custom AI voice agents, CRM automation, web apps, and mobile apps starting "
            "from ₹35,000 with full English & Tamil support and 2-4 week delivery. "
        ),
        Language.TA: (
            "Grownest ₹35,000 முதல் தனிப்பயன் AI குரல் முகவர்கள், CRM, வெப் மற்றும் மொபைல் செயலிகளை "
            "தமிழ் மற்றும் ஆங்கில ஆதரவுடன் 2-4 வாரங்களில் உருவாக்கித் தருகிறது. "
        ),
        "gloss": "Grownest builds custom AI voice agents, CRM, web & mobile apps starting ₹35,000 with EN/TA support.",
    },
    "repeated_question": {
        Language.EN: (
            "Just to recap what we covered earlier—Grownest solutions start from ₹35,000 with 2-4 week delivery "
            "and full English & Tamil support. "
        ),
        Language.TA: (
            "முன்பு கூறியது போல், Grownest தீர்வுகள் ₹35,000 முதல் 2-4 வாரங்களில் தமிழ் & ஆங்கில ஆதரவுடன் கிடைக்கும். "
        ),
        "gloss": "As mentioned earlier, Grownest solutions start at ₹35,000 with 2-4 week delivery and EN/TA support.",
    },
    "api_error_recovery": {
        Language.EN: (
            "I hit a brief AI service hiccup while processing that, so I've safely preserved our conversation context. "
            "Could you please repeat that last point or share a callback time so our team can assist right away?"
        ),
        Language.TA: (
            "AI சேவையில் ஒரு சிறிய தற்காலிக இடையூறு ஏற்பட்டது, ஆனால் உங்கள் விவரங்கள் பாதுகாப்பாக சேமிக்கப்பட்டுள்ளன. "
            "தயவுசெய்து கடைசி தகவலை மீண்டும் கூறவும் அல்லது அழைப்பு நேரத்தைத் தெரிவிக்கவும்?"
        ),
        "gloss": "Hit a brief AI service hiccup, but your context is preserved. Please repeat or share a callback time.",
    },
}


class ConversationEngine:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.ai = GeminiAIService()

    async def _load_agent_settings(self) -> AgentSettings:
        doc = await db_manager.collection("settings").find_one({"id": "global_settings"})
        if doc:
            return AgentSettings(**doc)
        return AgentSettings(
            max_silence_retries=self.settings.max_silence_retries,
            silence_timeout_seconds=self.settings.silence_timeout_seconds,
        )

    async def _load_rules(self) -> List[QualificationRule]:
        docs = await db_manager.collection("qualification_rules").find({}).to_list(100)
        return [QualificationRule(**d) for d in docs]

    async def _find_customer(
        self, customer_id: Optional[str] = None, phone: Optional[str] = None
    ) -> Optional[CustomerDocument]:
        col = db_manager.collection("customers")
        if customer_id:
            doc = await col.find_one({"id": customer_id})
            if doc:
                return CustomerDocument(**doc)
        if phone:
            digits = "".join(c for c in phone if c.isdigit())
            all_docs = await col.find({}).to_list(500)
            for doc in all_docs:
                existing_digits = "".join(c for c in str(doc.get("phone", "")) if c.isdigit())
                if existing_digits and digits and (
                    existing_digits == digits or existing_digits[-10:] == digits[-10:]
                ):
                    return CustomerDocument(**doc)
        return None

    def _next_missing_slot(self, state: ExtractedCallState) -> Optional[str]:
        if not state.name:
            return "name"
        if not state.phone:
            return "phone"
        if not state.requirements:
            return "requirements"
        if state.budget is None:
            return "budget"
        if state.interest_level == InterestLevel.UNKNOWN:
            return "interest_level"
        if not state.preferred_callback_time:
            return "preferred_callback_time"
        return None

    def _slot_prompt(self, slot: Optional[str], lang: Language) -> Tuple[str, str]:
        mapping = {
            "name": "ask_name",
            "phone": "ask_phone",
            "requirements": "ask_requirements",
            "budget": "ask_budget",
            "interest_level": "ask_interest",
            "preferred_callback_time": "ask_callback",
        }
        key = mapping.get(slot or "", "all_collected")
        prompt_obj = PROMPTS[key]
        return prompt_obj[lang], prompt_obj["gloss"]

    async def start_call(
        self,
        customer_id: Optional[str] = None,
        customer_phone: Optional[str] = None,
        language: Language = Language.EN,
        call_direction: CallDirection = CallDirection.INBOUND,
        channel: ChannelType = ChannelType.VOICE,
        audio_consent_permitted: bool = False,
        scenario_id: Optional[str] = None,
    ) -> CallRecord:
        agent_cfg = await self._load_agent_settings()
        customer = (
            await self._find_customer(customer_id=customer_id, phone=customer_phone)
            if agent_cfg.enable_customer_memory
            else None
        )
        call_id = f"call_{uuid.uuid4().hex[:10]}"

        state = ExtractedCallState()
        memory_used: List[str] = []
        active_lang = language

        if customer:
            active_lang = customer.preferred_language if language == Language.EN and customer.preferred_language == Language.TA and not scenario_id else language
            state.name = customer.name
            state.phone = customer.phone
            if customer.requirements:
                state.requirements = customer.requirements
            if customer.budget is not None:
                state.budget = customer.budget
                state.budget_raw = customer.budget_raw
            if customer.interest_level != InterestLevel.UNKNOWN:
                state.interest_level = customer.interest_level
            if customer.preferred_callback_time:
                state.preferred_callback_time = customer.preferred_callback_time
            memory_used = list(customer.memory_notes)
            if customer.requirements:
                memory_used.append(f"Previous requirement: {customer.requirements}")
            if customer.budget is not None:
                memory_used.append(f"Previous budget: ₹{customer.budget:,.0f}")

            if active_lang == Language.TA:
                greeting = (
                    f"வணக்கம் {customer.name}! மீண்டும் Grownest AI-க்கு வரவேற்கிறோம். "
                    f"கடந்த முறை உங்கள் '{customer.requirements or 'திட்டம்'}' பற்றி பேசினோம். "
                    "அதில் ஏதேனும் மாற்றங்கள் அல்லது புதிய தேவைகள் உள்ளதா?"
                )
                gloss = (
                    f"Welcome back {customer.name}! Last time we discussed '{customer.requirements or 'your project'}'. "
                    "Would you like to update anything or confirm a callback?"
                )
            else:
                req_part = (
                    f"Last time we discussed '{customer.requirements}'"
                    if customer.requirements
                    else "We have your contact profile on file"
                )
                budget_part = (
                    f" with a budget of ₹{customer.budget:,.0f}"
                    if customer.budget is not None
                    else ""
                )
                greeting = (
                    f"Welcome back, {customer.name}! {req_part}{budget_part}. "
                    "Would you like to continue with those requirements, update anything, or confirm a callback time?"
                )
                gloss = greeting
            state.pending_slot = self._next_missing_slot(state) or "requirements"
        else:
            if call_direction == CallDirection.OUTBOUND:
                greeting = (
                    "வணக்கம்! நான் Grownest AI-யிலிருந்து அழைக்கிறேன். உங்கள் வணிகத்திற்கான AI குரல் மற்றும் CRM தீர்வுகள் குறித்து பேசலாமா? உங்கள் பெயர் என்ன?"
                    if active_lang == Language.TA
                    else "Hello! This is Grownest AI reaching out regarding your business automation inquiry. May I confirm your name and current project needs?"
                )
                gloss = "Hello! Grownest AI reaching out regarding your inquiry. May I confirm your name and project needs?"
            else:
                greeting = PROMPTS["greeting_new"][active_lang]
                gloss = PROMPTS["greeting_new"]["gloss"]
            state.pending_slot = "name"

        first_turn = TranscriptTurn(
            id=f"turn_{uuid.uuid4().hex[:8]}",
            speaker="agent",
            text=greeting,
            english_gloss=gloss if active_lang == Language.TA else None,
            language=active_lang,
            event_type=TurnEventType.SPEECH,
            intent="greeting",
            timestamp=utc_now(),
        )

        rules = await self._load_rules()
        qual = evaluate_lead(
            state,
            rules,
            hot_min_score=agent_cfg.hot_lead_min_score,
            warm_min_score=agent_cfg.warm_lead_min_score,
        )

        call = CallRecord(
            id=call_id,
            customer_id=customer.id if customer else None,
            customer_name=customer.name if customer else None,
            customer_phone=customer.phone if customer else customer_phone,
            call_direction=call_direction,
            channel=channel,
            language=active_lang,
            status=CallStatus.IN_PROGRESS,
            outcome=CallOutcome.INCOMPLETE,
            transcript=[first_turn],
            extracted_data=state,
            qualification_result=qual,
            audio_consent_permitted=audio_consent_permitted,
            scenario_id=scenario_id,
            ai_mode=self.ai.ai_mode,
            memory_used=memory_used,
            started_at=utc_now(),
        )

        doc = call.model_dump(mode="json")
        doc["_id"] = call_id
        await db_manager.collection("calls").insert_one(doc)
        return call

    async def process_turn(
        self,
        call_id: str,
        user_text: str,
        event_type: TurnEventType = TurnEventType.SPEECH,
        requested_language: Optional[Language] = None,
        simulate_api_error: bool = False,
    ) -> Dict[str, Any]:
        call_doc = await db_manager.collection("calls").find_one({"id": call_id})
        if not call_doc:
            raise HTTPException(status_code=404, detail=f"Call '{call_id}' not found")

        call = CallRecord(**call_doc)
        if call.status != CallStatus.IN_PROGRESS:
            raise HTTPException(status_code=400, detail="Call has already ended")

        agent_cfg = await self._load_agent_settings()
        state = call.extracted_data
        active_lang = call.language
        transcript_tail = [f"{t.speaker}: {t.text}" for t in call.transcript[-8:]]

        # Handle explicit UI language switch button
        if requested_language and requested_language != active_lang and agent_cfg.allow_mid_call_language_switch:
            old_lang = active_lang
            active_lang = requested_language
            call.language = active_lang
            call.language_switches.append(
                {
                    "from": old_lang.value,
                    "to": active_lang.value,
                    "trigger": "ui_toggle",
                    "timestamp": utc_now().isoformat(),
                }
            )
            switch_turn = TranscriptTurn(
                id=f"turn_{uuid.uuid4().hex[:8]}",
                speaker="system",
                text=f"Language switched from {old_lang.value.upper()} to {active_lang.value.upper()}",
                language=active_lang,
                event_type=TurnEventType.LANGUAGE_SWITCH,
                intent="language_switch",
            )
            call.transcript.append(switch_turn)

        # Handle Silence Detection & Retries
        if event_type == TurnEventType.SILENCE:
            call.silence_count += 1
            call.retry_count += 1
            silence_turn = TranscriptTurn(
                id=f"turn_{uuid.uuid4().hex[:8]}",
                speaker="system",
                text=f"[Silence detected #{call.silence_count} — no user speech within timeout]",
                language=active_lang,
                event_type=TurnEventType.SILENCE,
                intent="silence",
            )
            call.transcript.append(silence_turn)

            if call.retry_count >= agent_cfg.max_silence_retries:
                agent_text = PROMPTS["silence_max_failed"][active_lang]
                agent_gloss = PROMPTS["silence_max_failed"]["gloss"]
                agent_turn = TranscriptTurn(
                    id=f"turn_{uuid.uuid4().hex[:8]}",
                    speaker="agent",
                    text=agent_text,
                    english_gloss=agent_gloss if active_lang == Language.TA else None,
                    language=active_lang,
                    event_type=TurnEventType.RETRY,
                    intent="max_silence_hangup",
                )
                call.transcript.append(agent_turn)
                call.status = CallStatus.FAILED
                call.outcome = CallOutcome.FAILED_SILENCE
                call.failure_reason = f"Customer unresponsive after {call.retry_count} silence retries"
                call.ended_at = utc_now()
                call.duration_seconds = max(
                    call.duration_seconds, len(call.transcript) * 7
                )
                call.summary = self._build_summary(call)
                await self._save_call_and_sync_customer(call)
                return {"call": call, "agent_turn": agent_turn, "call_ended": True}

            retry_key = "silence_retry_1" if call.retry_count == 1 else "silence_retry_2"
            agent_text = PROMPTS[retry_key][active_lang]
            agent_gloss = PROMPTS[retry_key]["gloss"]
            agent_turn = TranscriptTurn(
                id=f"turn_{uuid.uuid4().hex[:8]}",
                speaker="agent",
                text=agent_text,
                english_gloss=agent_gloss if active_lang == Language.TA else None,
                language=active_lang,
                event_type=TurnEventType.RETRY,
                intent=f"silence_retry_{call.retry_count}",
            )
            call.transcript.append(agent_turn)
            await self._save_call_and_sync_customer(call)
            return {"call": call, "agent_turn": agent_turn, "call_ended": False}

        # Check if user recovered from prior silence retries
        recovered_from_silence = False
        if call.retry_count > 0 and event_type in (TurnEventType.SPEECH, TurnEventType.INTERRUPTION):
            recovered_from_silence = True
            call.recovery_count += 1

        if event_type == TurnEventType.INTERRUPTION:
            call.interruption_count += 1

        # Handle Simulated / Live AI Provider Failure gracefully without losing context
        if simulate_api_error or event_type == TurnEventType.API_ERROR:
            if user_text.strip():
                call.transcript.append(
                    TranscriptTurn(
                        id=f"turn_{uuid.uuid4().hex[:8]}",
                        speaker="customer",
                        text=user_text,
                        language=active_lang,
                        event_type=TurnEventType.SPEECH,
                        intent="user_utterance_before_error",
                    )
                )
            call.failure_reason = "Upstream LLM/speech API timeout — fallback recovery invoked"
            call.transcript.append(
                TranscriptTurn(
                    id=f"turn_{uuid.uuid4().hex[:8]}",
                    speaker="system",
                    text="[API Error Detected] Upstream AI service timed out. Switching to resilient fallback prompt.",
                    language=active_lang,
                    event_type=TurnEventType.API_ERROR,
                    intent="api_error",
                )
            )
            agent_turn = TranscriptTurn(
                id=f"turn_{uuid.uuid4().hex[:8]}",
                speaker="agent",
                text=PROMPTS["api_error_recovery"][active_lang],
                english_gloss=PROMPTS["api_error_recovery"]["gloss"] if active_lang == Language.TA else None,
                language=active_lang,
                event_type=TurnEventType.RECOVERY,
                intent="api_error_recovery",
            )
            call.transcript.append(agent_turn)
            call.recovery_count += 1
            await self._save_call_and_sync_customer(call)
            return {"call": call, "agent_turn": agent_turn, "call_ended": False}

        # Analyze utterance via Gemini / Demo NLU
        analysis = self.ai.analyze_utterance(
            user_text=user_text,
            current_state=state,
            language=active_lang,
            event_type=event_type,
            memory_notes=call.memory_used,
            transcript_tail=transcript_tail,
        )

        # Mid-call spoken language switch
        spoken_lang_switch: Optional[Language] = analysis.get("requested_language")
        if spoken_lang_switch and spoken_lang_switch != active_lang:
            old_lang = active_lang
            active_lang = spoken_lang_switch
            call.language = active_lang
            call.language_switches.append(
                {
                    "from": old_lang.value,
                    "to": active_lang.value,
                    "trigger": "voice_command",
                    "timestamp": utc_now().isoformat(),
                }
            )

        # Record user turn
        user_event = event_type
        if recovered_from_silence and user_event == TurnEventType.SPEECH:
            user_event = TurnEventType.RECOVERY
        elif spoken_lang_switch:
            user_event = TurnEventType.LANGUAGE_SWITCH
        elif analysis["is_contradiction"]:
            user_event = TurnEventType.CONTRADICTION
        elif analysis["is_requirement_change"]:
            user_event = TurnEventType.REQUIREMENT_CHANGE
        elif analysis["is_off_topic"]:
            user_event = TurnEventType.OFF_TOPIC
        elif analysis.get("is_repeated_question"):
            user_event = TurnEventType.REPEATED_QUESTION

        entities = analysis["entities"]
        user_turn = TranscriptTurn(
            id=f"turn_{uuid.uuid4().hex[:8]}",
            speaker="customer",
            text=user_text,
            language=active_lang,
            event_type=user_event,
            intent=analysis["intent"],
            extracted_entities=entities,
        )
        call.transcript.append(user_turn)

        # Apply extracted entities & detect changes/memory/contradictions
        clarification_msg: Optional[str] = None
        clarification_gloss: Optional[str] = None

        if entities.get("name"):
            state.name = entities["name"]
            call.customer_name = state.name

        if entities.get("phone"):
            state.phone = entities["phone"]
            call.customer_phone = state.phone
            # Check returning customer memory mid-call if not already linked
            if not call.customer_id:
                matched = await self._find_customer(phone=state.phone)
                if matched:
                    call.customer_id = matched.id
                    for note in matched.memory_notes:
                        if note not in call.memory_used:
                            call.memory_used.append(note)
                    if matched.requirements and not state.requirements:
                        state.requirements = matched.requirements
                    if matched.budget is not None and state.budget is None:
                        state.budget = matched.budget

        # Handle requirement updates & changes
        if entities.get("requirements"):
            new_req = entities["requirements"]
            if state.requirements and analysis["is_requirement_change"]:
                state.requirements_history.append(
                    ChangeLogEntry(
                        field="requirements",
                        old_value=state.requirements,
                        new_value=new_req,
                        reason="Customer updated requirements mid-call",
                        call_id=call.id,
                    )
                )
                old_req = state.requirements
                state.requirements = new_req
                if active_lang == Language.TA:
                    clarification_msg = (
                        f"புரிந்தது! உங்கள் தேவையை '{old_req}' என்பதிலிருந்து '{new_req}' என மாற்றியுள்ளேன். "
                        "இந்த மாற்றத்திற்கு ஏற்ப பட்ஜெட் அல்லது நேர அட்டவணையில் ஏதேனும் மாற்றம் உள்ளதா?"
                    )
                else:
                    clarification_msg = (
                        f"Got it—I've updated your requirement from '{old_req}' to '{new_req}'. "
                        "Does that change your target budget or timeline as well?"
                    )
                clarification_gloss = (
                    f"Updated requirement from '{old_req}' to '{new_req}'. Does this change your budget or timeline?"
                )
            else:
                state.requirements = new_req

        # Handle contradictions BEFORE overwriting disputed values
        if analysis["is_contradiction"] and analysis.get("contradiction_detail"):
            detail = analysis["contradiction_detail"]
            if isinstance(detail, dict):
                prev_claim = str(detail.get("previous", ""))
                new_claim = str(detail.get("new", ""))
                field_name = str(detail.get("field", "general"))
            else:
                prev_claim = "Earlier statement"
                new_claim = str(detail)
                field_name = "general"

            if field_name == "budget":
                q_en = (
                    f"I noticed a difference in your budget: earlier you mentioned {prev_claim}, "
                    f"and just now {new_claim}. Which budget figure should I record for our proposal?"
                )
                q_ta = (
                    f"உங்கள் பட்ஜெட்டில் ஒரு வேறுபாடு தெரிகிறது: முதலில் {prev_claim} என்றீர்கள், "
                    f"இப்போது {new_claim} என்கிறீர்கள். இதில் எதை இறுதி பட்ஜெட்டாகப் பதிவு செய்யட்டும்?"
                )
                # Keep newer if customer explicitly clarifies next turn, store pending
                state.pending_clarification = "budget"
                if entities.get("budget") is not None:
                    state.budget = entities["budget"]
                    state.budget_raw = entities.get("budget_raw")
            elif field_name == "budget_vs_scope":
                q_en = (
                    f"Just to clarify: you mentioned {prev_claim}, alongside a budget of {new_claim}. "
                    "Enterprise multi-seat solutions typically require a higher investment—would you like to start with a smaller MVP or increase the budget?"
                )
                q_ta = (
                    f"ஒரு சிறிய விளக்கம்: {prev_claim} தேவைக்கு {new_claim} பட்ஜெட் சற்று குறைவாக இருக்கலாம். "
                    "முதலில் சிறிய பதிப்பாக (MVP) தொடங்கலாமா அல்லது பட்ஜெட்டை அதிகரிக்க முடியுமா?"
                )
                state.pending_clarification = "budget_vs_scope"
            else:
                q_en = (
                    f"Earlier it sounded like your interest was '{prev_claim}', and now '{new_claim}'. "
                    "Could you clarify whether you'd like to proceed with a callback or pause for now?"
                )
                q_ta = (
                    f"முன்னதாக '{prev_claim}' எனக் கூறினீர்கள், இப்போது '{new_claim}' என்கிறீர்கள். "
                    "தயவுசெய்து மீண்டும் அழைப்பு வேண்டுமா அல்லது இப்போது நிறுத்த வேண்டுமா எனத் தெளிவுபடுத்துங்கள்?"
                )
                state.pending_clarification = "interest_level"

            c_entry = ContradictionEntry(
                field=field_name,
                previous_claim=prev_claim,
                new_claim=new_claim,
                clarification_question=q_ta if active_lang == Language.TA else q_en,
                resolved=False,
                call_id=call.id,
            )
            state.contradictions.append(c_entry)
            clarification_msg = q_ta if active_lang == Language.TA else q_en
            clarification_gloss = q_en
        else:
            # Resolve pending contradiction if user responded with a valid non-contradictory update
            if state.pending_clarification:
                for c in state.contradictions:
                    if not c.resolved:
                        c.resolved = True
                        c.resolution = f"Clarified by customer: {user_text[:120]}"
                state.pending_clarification = None

            if entities.get("budget") is not None:
                if state.budget is not None and state.budget != entities["budget"]:
                    state.requirements_history.append(
                        ChangeLogEntry(
                            field="budget",
                            old_value=state.budget,
                            new_value=entities["budget"],
                            reason="Customer revised budget",
                            call_id=call.id,
                        )
                    )
                state.budget = entities["budget"]
                state.budget_raw = entities.get("budget_raw")

        if entities.get("interest_level"):
            state.interest_level = InterestLevel(entities["interest_level"])

        if entities.get("purchase_intention"):
            state.purchase_intention = str(entities["purchase_intention"])

        if entities.get("preferred_callback_time"):
            state.preferred_callback_time = entities["preferred_callback_time"]
            state.follow_up_availability = entities["preferred_callback_time"]

        if analysis.get("question_topic") and analysis["question_topic"] not in state.asked_questions:
            state.asked_questions.append(analysis["question_topic"])

        # Re-evaluate lead qualification
        rules = await self._load_rules()
        call.qualification_result = evaluate_lead(
            state,
            rules,
            hot_min_score=agent_cfg.hot_lead_min_score,
            warm_min_score=agent_cfg.warm_lead_min_score,
        )

        # Build contextual agent response
        next_slot = self._next_missing_slot(state)
        state.pending_slot = next_slot
        slot_q, slot_gloss = self._slot_prompt(next_slot, active_lang)

        agent_event = TurnEventType.SPEECH
        if analysis.get("gemini_reply") and not clarification_msg and not analysis.get("invalid_phone_attempt"):
            agent_text = analysis["gemini_reply"]
            agent_gloss = analysis.get("gemini_gloss") or slot_gloss
        elif clarification_msg:
            agent_text = clarification_msg
            agent_gloss = clarification_gloss or clarification_msg
            agent_event = TurnEventType.CLARIFICATION
        elif analysis.get("invalid_phone_attempt"):
            agent_text = PROMPTS["invalid_phone"][active_lang]
            agent_gloss = PROMPTS["invalid_phone"]["gloss"]
            agent_event = TurnEventType.CLARIFICATION
            state.pending_slot = "phone"
        elif spoken_lang_switch:
            if active_lang == Language.TA:
                agent_text = f"நிச்சயமாக! இனி தமிழில் பேசலாம். {slot_q}"
                agent_gloss = f"Certainly! Let's continue in Tamil. {slot_gloss}"
            else:
                agent_text = f"Certainly! Let's continue in English. {slot_q}"
                agent_gloss = agent_text
            agent_event = TurnEventType.LANGUAGE_SWITCH
        elif analysis["is_off_topic"]:
            agent_text = f"{PROMPTS['off_topic'][active_lang]} {slot_q}"
            agent_gloss = f"{PROMPTS['off_topic']['gloss']} {slot_gloss}"
            agent_event = TurnEventType.CLARIFICATION
        elif analysis.get("is_repeated_question"):
            agent_text = f"{PROMPTS['repeated_question'][active_lang]}{slot_q}"
            agent_gloss = f"{PROMPTS['repeated_question']['gloss']} {slot_gloss}"
            agent_event = TurnEventType.REPEATED_QUESTION
        elif analysis["intent"] == "product_question":
            agent_text = f"{PROMPTS['product_faq'][active_lang]}{slot_q}"
            agent_gloss = f"{PROMPTS['product_faq']['gloss']} {slot_gloss}"
        elif event_type == TurnEventType.INTERRUPTION:
            if active_lang == Language.TA:
                ack = "பரவாயில்லை, சொல்லுங்கள்—நான் கவனிக்கிறேன்."
                agent_text = f"{ack} {slot_q}"
                agent_gloss = f"No problem, go ahead—I'm listening. {slot_gloss}"
            else:
                ack = "No problem at all, go right ahead—I've noted that."
                agent_text = f"{ack} {slot_q}"
                agent_gloss = agent_text
        elif recovered_from_silence:
            if active_lang == Language.TA:
                agent_text = f"மீண்டும் இணைந்ததற்கு நன்றி! {slot_q}"
                agent_gloss = f"Glad you're back! {slot_gloss}"
            else:
                agent_text = f"Glad you're back! {slot_q}"
                agent_gloss = agent_text
            agent_event = TurnEventType.RECOVERY
        else:
            ack_parts = []
            if entities.get("name"):
                ack_parts.append(
                    f"வணக்கம் {entities['name']}" if active_lang == Language.TA else f"Nice to meet you, {entities['name']}"
                )
            if entities.get("budget") is not None and not clarification_msg:
                ack_parts.append(
                    f"₹{entities['budget']:,.0f} பட்ஜெட்டை பதிவு செய்தேன்"
                    if active_lang == Language.TA
                    else f"Noted your budget of ₹{entities['budget']:,.0f}"
                )
            if entities.get("preferred_callback_time"):
                ack_parts.append(
                    f"{entities['preferred_callback_time']} அழைப்பு நேரத்தைப் பதிவு செய்தேன்"
                    if active_lang == Language.TA
                    else f"Scheduled callback preference for {entities['preferred_callback_time']}"
                )
            prefix = (". ".join(ack_parts) + ". ") if ack_parts else ""
            agent_text = f"{prefix}{slot_q}".strip()
            agent_gloss = slot_gloss

        # Reset consecutive silence retry count after a real customer speech turn
        if event_type in (TurnEventType.SPEECH, TurnEventType.INTERRUPTION):
            call.retry_count = 0

        agent_turn = TranscriptTurn(
            id=f"turn_{uuid.uuid4().hex[:8]}",
            speaker="agent",
            text=agent_text,
            english_gloss=agent_gloss if active_lang == Language.TA else None,
            language=active_lang,
            event_type=agent_event,
            intent="agent_response",
        )
        call.transcript.append(agent_turn)
        call.extracted_data = state
        call.duration_seconds = max(call.duration_seconds, len(call.transcript) * 8)

        await self._save_call_and_sync_customer(call)
        return {"call": call, "agent_turn": agent_turn, "call_ended": False}

    async def end_call(
        self, call_id: str, duration_seconds: Optional[int] = None, reason: Optional[str] = None
    ) -> CallRecord:
        call_doc = await db_manager.collection("calls").find_one({"id": call_id})
        if not call_doc:
            raise HTTPException(status_code=404, detail=f"Call '{call_id}' not found")

        call = CallRecord(**call_doc)
        if call.status == CallStatus.IN_PROGRESS:
            agent_cfg = await self._load_agent_settings()
            rules = await self._load_rules()
            qual = evaluate_lead(
                call.extracted_data,
                rules,
                hot_min_score=agent_cfg.hot_lead_min_score,
                warm_min_score=agent_cfg.warm_lead_min_score,
            )
            call.qualification_result = qual

            if reason == "failed_silence" or call.retry_count >= agent_cfg.max_silence_retries:
                call.status = CallStatus.FAILED
                call.outcome = CallOutcome.FAILED_SILENCE
                call.failure_reason = call.failure_reason or "Max silence retries reached"
            elif reason == "error":
                call.status = CallStatus.FAILED
                call.outcome = CallOutcome.FAILED_ERROR
                call.failure_reason = call.failure_reason or "External API / service error"
            elif qual.status == QualificationStatus.QUALIFIED:
                call.status = CallStatus.COMPLETED
                call.outcome = CallOutcome.QUALIFIED_LEAD
            elif call.extracted_data.interest_level == InterestLevel.LOW:
                call.status = CallStatus.COMPLETED
                call.outcome = CallOutcome.NOT_INTERESTED
            elif call.recovery_count > 0 and call.extracted_data.preferred_callback_time:
                call.status = CallStatus.COMPLETED
                call.outcome = CallOutcome.RECOVERED_CALLBACK
            elif call.extracted_data.preferred_callback_time or qual.status in (
                QualificationStatus.WARM,
                QualificationStatus.NEEDS_FOLLOW_UP,
            ):
                call.status = CallStatus.COMPLETED
                call.outcome = CallOutcome.FOLLOW_UP_SCHEDULED
            else:
                call.status = CallStatus.FAILED if not call.extracted_data.phone else CallStatus.COMPLETED
                call.outcome = CallOutcome.INCOMPLETE
                if call.status == CallStatus.FAILED and not call.failure_reason:
                    call.failure_reason = "Incomplete customer contact details"

        if duration_seconds is not None and duration_seconds > 0:
            call.duration_seconds = duration_seconds
        elif call.duration_seconds <= 0:
            call.duration_seconds = max(15, len(call.transcript) * 8)

        call.ended_at = utc_now()
        call.summary = self._build_summary(call)
        await self._save_call_and_sync_customer(call)
        return call

    def _build_summary(self, call: CallRecord) -> str:
        s = call.extracted_data
        parts = [
            f"Call {call.status.value.upper()} ({call.outcome.value.replace('_', ' ')}).",
            f"Customer: {s.name or 'Unknown'} ({s.phone or 'No phone'}).",
        ]
        if s.requirements:
            parts.append(f"Requirements: {s.requirements}.")
        if s.budget is not None:
            parts.append(f"Budget: ₹{s.budget:,.0f}.")
        parts.append(f"Interest: {s.interest_level.value}.")
        if s.preferred_callback_time:
            parts.append(f"Callback: {s.preferred_callback_time}.")
        parts.append(
            f"Qualification: {call.qualification_result.status.value} ({call.qualification_result.score}/100)."
        )
        if call.language_switches:
            parts.append(f"Language switches: {len(call.language_switches)}.")
        if call.interruption_count:
            parts.append(f"Interruptions handled: {call.interruption_count}.")
        if call.silence_count:
            parts.append(f"Silences: {call.silence_count} (Recoveries: {call.recovery_count}).")
        if s.contradictions:
            parts.append(f"Contradictions flagged: {len(s.contradictions)}.")
        return " ".join(parts)

    async def _save_call_and_sync_customer(self, call: CallRecord) -> None:
        state = call.extracted_data
        # Upsert customer record once we have phone or existing customer_id
        customer = await self._find_customer(customer_id=call.customer_id, phone=state.phone)
        now = utc_now()

        if customer:
            call.customer_id = customer.id
            notes = list(customer.memory_notes)
            if state.requirements and f"Interested in {state.requirements}" not in notes:
                notes.append(f"Interested in {state.requirements}")
            if call.language_switches:
                notes.append(f"Prefers {call.language.value.upper()} communication")
            if state.contradictions:
                notes.append(f"Clarified {len(state.contradictions)} contradiction(s)")

            req_history = list(customer.requirement_history) + [
                c for c in state.requirements_history if c not in customer.requirement_history
            ]
            contradictions = list(customer.contradictions_flagged) + [
                c for c in state.contradictions if c not in customer.contradictions_flagged
            ]

            update_fields = {
                "name": state.name or customer.name,
                "phone": state.phone or customer.phone,
                "preferred_language": call.language.value,
                "requirements": state.requirements or customer.requirements,
                "budget": state.budget if state.budget is not None else customer.budget,
                "budget_raw": state.budget_raw or customer.budget_raw,
                "interest_level": (
                    state.interest_level.value
                    if state.interest_level != InterestLevel.UNKNOWN
                    else customer.interest_level.value
                ),
                "purchase_intention": (
                    state.purchase_intention
                    if state.purchase_intention != "unknown"
                    else customer.purchase_intention
                ),
                "follow_up_availability": (
                    state.follow_up_availability
                    if state.follow_up_availability != "unknown"
                    else customer.follow_up_availability
                ),
                "preferred_callback_time": state.preferred_callback_time
                or customer.preferred_callback_time,
                "qualification_status": call.qualification_result.status.value,
                "lead_tier": call.qualification_result.lead_tier.value,
                "qualification_score": call.qualification_result.score,
                "memory_notes": notes[-12:],
                "requirement_history": [c.model_dump(mode="json") for c in req_history[-20:]],
                "contradictions_flagged": [c.model_dump(mode="json") for c in contradictions[-20:]],
                "last_call_id": call.id,
                "last_call_at": now.isoformat(),
                "updated_at": now.isoformat(),
            }
            if call.status != CallStatus.IN_PROGRESS and customer.last_call_id != call.id:
                await db_manager.collection("customers").update_one(
                    {"id": customer.id},
                    {"$set": update_fields, "$inc": {"total_calls": 1}},
                )
            else:
                await db_manager.collection("customers").update_one(
                    {"id": customer.id},
                    {"$set": update_fields},
                )
        elif state.name or state.phone:
            cust_id = f"cust_{uuid.uuid4().hex[:10]}"
            call.customer_id = cust_id
            notes = []
            if state.requirements:
                notes.append(f"Interested in {state.requirements}")
            new_cust = CustomerDocument(
                id=cust_id,
                name=state.name or "Voice Caller",
                phone=state.phone or "Pending",
                preferred_language=call.language,
                requirements=state.requirements or "",
                budget=state.budget,
                budget_raw=state.budget_raw,
                interest_level=state.interest_level,
                purchase_intention=state.purchase_intention,
                follow_up_availability=state.follow_up_availability,
                preferred_callback_time=state.preferred_callback_time,
                qualification_status=call.qualification_result.status,
                lead_tier=call.qualification_result.lead_tier,
                qualification_score=call.qualification_result.score,
                memory_notes=notes,
                requirement_history=state.requirements_history,
                contradictions_flagged=state.contradictions,
                total_calls=1 if call.status != CallStatus.IN_PROGRESS else 0,
                last_call_id=call.id,
                last_call_at=now,
                created_at=now,
                updated_at=now,
            )
            cust_doc = new_cust.model_dump(mode="json")
            cust_doc["_id"] = cust_id
            await db_manager.collection("customers").insert_one(cust_doc)

        call_doc = call.model_dump(mode="json")
        call_doc["_id"] = call.id
        await db_manager.collection("calls").update_one(
            {"id": call.id}, {"$set": call_doc}, upsert=True
        )
