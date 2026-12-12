"""Gemini AI integration + rich Bilingual (English/Tamil) Demo Fallback NLU & Response Engine."""

from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional
from ..config import get_settings
from ..models.schemas import ExtractedCallState, InterestLevel, Language, TurnEventType


def _extract_phone(text: str) -> Optional[str]:
    # Look for Indian/international phone patterns (at least 8 digits)
    candidates = re.findall(r"(?:\+?\d[\d\s\-()]{7,18}\d)", text)
    for cand in candidates:
        digits = re.sub(r"\D", "", cand)
        if 8 <= len(digits) <= 15:
            return cand.strip()
    return None


def _extract_invalid_phone_attempt(text: str) -> Optional[str]:
    lowered = text.lower()
    if any(k in lowered for k in ["phone", "number", "mobile", "contact", "எண்", "போன்", "மொபைல்"]):
        digits = re.sub(r"\D", "", text)
        if 1 <= len(digits) < 8:
            return digits
    return None


def _extract_budget(text: str) -> tuple[Optional[float], Optional[str]]:
    lowered = text.lower().replace(",", "")
    # Match lakhs / crores / k / plain currency numbers (avoid \b after Tamil virama chars)
    patterns = [
        (r"(?:₹|rs\.?|inr|budget|around|is|to|பட்ஜெட்|ரூபாய்)?\s*(\d+(?:\.\d+)?)\s*(?:crores?|cr)(?=\s|$|[.,!?])", 10_000_000),
        (r"(?:₹|rs\.?|inr|budget|around|is|to|பட்ஜெட்|ரூபாய்)?\s*(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?|லட்சம்)(?=\s|$|[.,!?])", 100_000),
        (r"(?:₹|rs\.?|inr|budget|around|is|to|பட்ஜெட்|ரூபாய்)?\s*(\d+(?:\.\d+)?)\s*(?:k|thousand|ஆயிரம்)(?=\s|$|[.,!?])", 1_000),
        (r"(?:₹|rs\.?|inr)\s*(\d{4,9}(?:\.\d+)?)(?=\s|$|[.,!?])", 1),
        (r"(?:budget|spent|spend|pay|பட்ஜெட்)[^\d]{0,18}(\d{4,9}(?:\.\d+)?)(?=\s|$|[.,!?])", 1),
    ]
    for pattern, multiplier in patterns:
        m = re.search(pattern, lowered)
        if m:
            num = round(float(m.group(1)) * multiplier, 2)
            return num, m.group(0).strip()
    return None, None


def _extract_name(text: str) -> Optional[str]:
    patterns = [
        r"(?:my name is|i am|i'm|this is|name is)\s+([A-Za-z][A-Za-z\s]{1,40}?)(?=[.,!?]|\s+(?:and|from|my|phone|number|i|is|looking|interested|not)\b|$)",
        r"(?:call me)\s+([A-Za-z][A-Za-z\s]{1,35}?)(?=[.,!?]|\s+(?:and|from|my|phone|number|at)\b|$)",
        r"(?:என் பெயர்|நான்)\s+([A-Za-z\u0B80-\u0BFF\s]{2,40}?)(?=[.,!?]|\s*(?:,|என்|நான்|பேசுகிறேன்|பேசறேன்|எண்)|$)",
    ]
    blocked_names = {
        "interested", "not interested", "not interested right now", "calling", "looking",
        "fine", "good", "here", "back", "tomorrow", "today", "tomorrow at", "back now",
        "pause", "sorry", "ready", "very interested",
    }
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            candidate = m.group(1).strip(" .,-!?")
            low = candidate.lower()
            if low in blocked_names or any(
                bad in low for bad in ["tomorrow", "today", "interested", "callback", "monday", "friday", "at "]
            ):
                continue
            if 2 <= len(candidate) <= 45:
                return candidate.title() if candidate.isascii() else candidate
    return None


def _extract_callback_time(text: str) -> Optional[str]:
    lowered = text.lower()
    if any(neg in lowered for neg in ["no callback", "don't call", "do not call", "cancel", "no call"]):
        return None
    patterns = [
        r"(?:call(?:back)?\s*(?:me\s*)?(?:at|around|on|after|by)?|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|evening|morning|afternoon|நாளை|இன்று|மாலை|காலை)\s*(?:at\s*)?(?:\d{1,2}(?::\d{2})?\s*(?:am|pm|மணி)?|\w+\s*\d{1,2}\s*(?:am|pm))?",
    ]
    if any(
        kw in lowered
        for kw in [
            "callback", "call back", "call me", "tomorrow", "morning", "evening", "afternoon",
            "am", "pm", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
            "sunday", "நாளை", "மாலை", "காலை", "மணி", "அழை", "கால்",
        ]
    ):
        for pat in patterns:
            m = re.search(pat, text, re.IGNORECASE)
            if m and len(m.group(0).strip()) >= 3:
                time_m = re.search(
                    r"((?:today|tomorrow|this evening|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|நாளை|இன்று)\s*(?:at|around|morning|evening|afternoon|காலை|மாலை)?\s*(?:\d{1,2}(?::\d{2})?\s*(?:am|pm|மணி)?)?|\d{1,2}(?::\d{2})?\s*(?:am|pm|மணி))",
                    text,
                    re.IGNORECASE,
                )
                if time_m:
                    return time_m.group(1).strip()
                return m.group(0).strip()
    return None


def _extract_interest(text: str) -> Optional[InterestLevel]:
    lowered = text.lower()
    negative_phrases = [
        "not interested", "no interest", "don't want", "do not want", "no thanks",
        "cancel", "stop calling", "வேண்டாம்", "விருப்பம் இல்லை", "தேவையில்லை",
    ]
    if any(p in lowered for p in negative_phrases):
        return InterestLevel.LOW

    high_phrases = [
        "very interested", "definitely", "urgent", "asap", "ready to start", "book a demo",
        "high interest", "sign up", "want to proceed", "let's do it", "sounds great",
        "கண்டிப்பாக", "மிகவும் விருப்பம்", "உடனே", "தேவை", "ஆர்வம்",
    ]
    if any(p in lowered for p in high_phrases):
        return InterestLevel.HIGH

    medium_phrases = [
        "maybe", "exploring", "comparing", "just checking", "medium", "later",
        "think about it", "let me know", "பார்க்கிறேன்", "யோசிக்கிறேன்",
    ]
    if any(p in lowered for p in medium_phrases):
        return InterestLevel.MEDIUM

    if "interested" in lowered and "not" not in lowered:
        return InterestLevel.HIGH
    return None


def _extract_requirements(text: str) -> Optional[str]:
    lowered = text.lower()
    # Ignore pure greetings/meta lines or off-topic questions
    if len(text.strip()) < 6 or _detect_off_topic(text):
        return None
    req_triggers = [
        "looking for", "need ", "want ", "require", "interested in", "build", "develop",
        "website", "web app", "mobile app", "android", "ios", "crm", "erp", "voice agent",
        "chatbot", "automation", "solar", "marketing", "ecommerce", "e-commerce",
        "cloud", "software", "dashboard", "integration", "change that to", "switch to",
        "instead of", "actually we need", "வேலை", "செயலி", "வெப்சைட்", "ஆப்", "தேவை",
        "மென்பொருள்", "வணிக", "ஆட்டோமேஷன்",
    ]
    has_ai_word = bool(re.search(r"\bai\b", lowered))
    if has_ai_word or any(t in lowered for t in req_triggers):
        # Clean leading filler
        cleaned = re.sub(
            r"^(?:hi|hello|vanakkam|வணக்கம்|actually|sorry|change that to|we need|i need|i want|looking for|need)\s+",
            "",
            text.strip(),
            flags=re.IGNORECASE,
        )
        return cleaned.strip(" .")[:220] if cleaned.strip() else text.strip()[:220]
    return None


def _detect_language_switch(text: str) -> Optional[Language]:
    lowered = text.lower()
    if any(
        p in lowered
        for p in [
            "speak in tamil", "tamil please", "switch to tamil", "talk in tamil",
            "in tamil", "தமிழில்", "தமிழ்ல", "தமிழ்",
        ]
    ) and not any(p in lowered for p in ["english please", "switch to english", "speak in english"]):
        return Language.TA
    if any(
        p in lowered
        for p in [
            "speak in english", "english please", "switch to english", "talk in english",
            "in english", "english la", "ஆங்கிலத்தில்", "இங்கிலீஷ்",
        ]
    ):
        return Language.EN
    return None


def _detect_off_topic(text: str) -> bool:
    lowered = text.lower()
    off_topic_keywords = [
        "weather", "rain", "temperature", "cricket", "football", "ipl", "movie",
        "song", "joke", "recipe", "biryani", "stock market", "bitcoin", "president",
        "prime minister", "வானிலை", "மழை", "கிரிக்கெட்", "சினிமா", "பாடல்", "ஜோக்",
    ]
    business_keywords = [
        "grownest", "website", "app", "software", "crm", "ai", "budget", "price",
        "cost", "demo", "callback", "phone", "project", "service", "voice",
    ]
    has_off_topic = any(k in lowered for k in off_topic_keywords)
    has_business = any(re.search(r"\b" + re.escape(b) + r"\b", lowered) for b in business_keywords)
    return has_off_topic and not has_business


def _detect_question_topic(text: str) -> Optional[str]:
    lowered = text.lower()
    is_q = "?" in text or any(
        w in lowered for w in ["how much", "what is", "what are", "how long", "do you", "can you", "again", "என்ன", "எவ்வளவு", "எப்படி"]
    )
    if not is_q:
        return None
    if any(w in lowered for w in ["price", "cost", "pricing", "budget", "charge", "விலை", "எவ்வளவு"]):
        return "pricing"
    if any(w in lowered for w in ["long", "timeline", "weeks", "delivery", "time", "நாட்கள்", "நேரம்"]):
        return "timeline"
    if any(w in lowered for w in ["tamil", "language", "english", "தமிழ்"]):
        return "languages"
    return "general_product"


def _extract_purchase_intention(text: str, interest: Optional[InterestLevel]) -> Optional[str]:
    lowered = text.lower()
    if any(w in lowered for w in ["asap", "immediately", "right away", "this week", "ready to start", "உடனே"]):
        return "immediate"
    if any(w in lowered for w in ["next month", "soon", "book a demo", "demo", "பார்க்க", "விரைவில்"]):
        return "short_term"
    if any(w in lowered for w in ["exploring", "comparing", "just checking", "later", "யோசிக்கிறேன்"]):
        return "exploring"
    if interest == InterestLevel.LOW:
        return "none"
    if interest == InterestLevel.HIGH:
        return "immediate"
    if interest == InterestLevel.MEDIUM:
        return "exploring"
    return None


def _detect_change_intent(text: str) -> bool:
    lowered = text.lower()
    return any(
        p in lowered
        for p in [
            "actually", "change that", "changed my mind", "instead", "revise",
            "increase", "update my", "not website", "rather have", "மாற்ற", "வேண்டாம் அதற்கு பதில்",
            "புதிய", "அதிகரிக்க",
        ]
    )


class GeminiAIService:
    """Wrapper around Google Gemini API with structured NLU + Demo fallback."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self._client = None
        if self.settings.has_gemini_key:
            try:
                from google import genai  # type: ignore

                self._client = genai.Client(api_key=self.settings.gemini_api_key)
            except Exception:
                self._client = None

    @property
    def ai_mode(self) -> str:
        return "gemini" if self._client is not None else "demo_rule_engine"

    def analyze_utterance(
        self,
        user_text: str,
        current_state: ExtractedCallState,
        language: Language,
        event_type: TurnEventType,
        memory_notes: List[str],
        transcript_tail: List[str],
    ) -> Dict[str, Any]:
        """Extract intent, entities, contradictions, requirement changes, and reply."""
        # Always run deterministic guardrails first for reliable slot/flag extraction
        heuristic = self._heuristic_analyze(
            user_text=user_text,
            current_state=current_state,
            language=language,
            event_type=event_type,
        )

        if self._client is None:
            return heuristic

        # If Gemini API key is configured, enrich understanding & natural response via Gemini
        try:
            lang_label = "Tamil (தமிழ் script)" if language == Language.TA else "English"
            if heuristic.get("requested_language") == Language.TA:
                lang_label = "Tamil (தமிழ் script)"
            elif heuristic.get("requested_language") == Language.EN:
                lang_label = "English"

            prompt = (
                "You are Grownest AI Voice Agent, a polite, concise, professional B2B sales & "
                "intake voice assistant.\n"
                f"Respond strictly in {lang_label}. Keep responses natural for voice (1-3 short sentences).\n"
                f"Customer Memory: {json.dumps(memory_notes)}\n"
                f"Current Collected State: {current_state.model_dump_json()}\n"
                f"Recent Transcript:\n" + "\n".join(transcript_tail[-6:]) + "\n"
                f"Event Type: {event_type.value}\n"
                f"Latest Customer Input: {user_text!r}\n\n"
                "Return ONLY valid JSON with keys:\n"
                '{"intent": str, "reply": str, "english_gloss": str, '
                '"is_off_topic": bool, "is_contradiction": bool, "contradiction_reason": str|null, '
                '"is_requirement_change": bool, '
                '"entities": {"name": str|null, "phone": str|null, "requirements": str|null, '
                '"budget": number|null, "budget_raw": str|null, '
                '"interest_level": "high"|"medium"|"low"|null, "preferred_callback_time": str|null}}'
            )
            response = self._client.models.generate_content(
                model=self.settings.gemini_model,
                contents=prompt,
            )
            raw = (response.text or "").strip()
            raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.DOTALL)
            parsed = json.loads(raw)

            # Merge Gemini entities with heuristic safety checks
            merged_entities = {**heuristic["entities"]}
            for k, v in (parsed.get("entities") or {}).items():
                if v not in (None, "", "null"):
                    merged_entities[k] = v

            return {
                "intent": parsed.get("intent") or heuristic["intent"],
                "requested_language": heuristic.get("requested_language"),
                "is_off_topic": bool(parsed.get("is_off_topic", heuristic["is_off_topic"])),
                "is_contradiction": bool(
                    parsed.get("is_contradiction", heuristic["is_contradiction"])
                ),
                "contradiction_detail": parsed.get("contradiction_reason")
                or heuristic.get("contradiction_detail"),
                "is_requirement_change": bool(
                    parsed.get("is_requirement_change", heuristic["is_requirement_change"])
                ),
                "is_repeated_question": heuristic.get("is_repeated_question", False),
                "question_topic": heuristic.get("question_topic"),
                "invalid_phone_attempt": heuristic.get("invalid_phone_attempt"),
                "entities": merged_entities,
                "gemini_reply": parsed.get("reply"),
                "gemini_gloss": parsed.get("english_gloss"),
            }
        except Exception:
            return heuristic

    def _heuristic_analyze(
        self,
        user_text: str,
        current_state: ExtractedCallState,
        language: Language,
        event_type: TurnEventType,
    ) -> Dict[str, Any]:
        requested_lang = _detect_language_switch(user_text)
        off_topic = _detect_off_topic(user_text)
        change_intent = _detect_change_intent(user_text)

        name = _extract_name(user_text)
        phone = _extract_phone(user_text)
        invalid_phone = None if phone else _extract_invalid_phone_attempt(user_text)
        budget, budget_raw = _extract_budget(user_text)
        interest = _extract_interest(user_text)
        callback = _extract_callback_time(user_text)
        requirements = _extract_requirements(user_text)

        # Avoid misclassifying pure short slot answers when awaiting a specific slot
        if (
            not name
            and current_state.pending_slot == "name"
            and len(user_text.split()) <= 4
            and not off_topic
            and not requested_lang
            and not phone
            and budget is None
        ):
            cleaned_name = user_text.strip(" .,!?")
            if len(cleaned_name) >= 2 and not any(c.isdigit() for c in cleaned_name):
                name = cleaned_name.title() if cleaned_name.isascii() else cleaned_name

        # Detect requirement change
        is_req_change = False
        if requirements and current_state.requirements:
            old_norm = current_state.requirements.lower()
            new_norm = requirements.lower()
            if old_norm != new_norm and (
                change_intent
                or (
                    ("mobile app" in new_norm or "android" in new_norm or "ios" in new_norm)
                    and "website" in old_norm
                )
                or ("crm" in new_norm and "website" in old_norm)
                or ("website" in new_norm and "app" in old_norm)
            ):
                is_req_change = True

        # Detect budget change vs contradiction
        is_contradiction = False
        contradiction_detail = None

        if budget is not None and current_state.budget is not None:
            ratio = budget / max(current_state.budget, 1)
            if not change_intent and (ratio <= 0.35 or ratio >= 3.0):
                is_contradiction = True
                contradiction_detail = {
                    "field": "budget",
                    "previous": f"₹{current_state.budget:,.0f}",
                    "new": f"₹{budget:,.0f}",
                }

        # Contradiction: enterprise/large scope stated right after tiny budget, or vice versa
        combined_req = (requirements or current_state.requirements or "").lower()
        effective_budget = budget if budget is not None else current_state.budget
        if (
            not is_contradiction
            and effective_budget is not None
            and effective_budget <= 20000
            and any(
                k in combined_req
                for k in ["enterprise", "50 seats", "100 users", "full erp", "custom ai platform", "multi-branch"]
            )
        ):
            is_contradiction = True
            contradiction_detail = {
                "field": "budget_vs_scope",
                "previous": f"Scope '{requirements or current_state.requirements}'",
                "new": f"Budget ₹{effective_budget:,.0f}",
            }

        # Contradiction: previously LOW / not interested, suddenly ASAP demo, or HIGH -> refuse callback
        if (
            current_state.interest_level == InterestLevel.HIGH
            and interest == InterestLevel.LOW
        ) or (
            current_state.interest_level == InterestLevel.LOW
            and interest == InterestLevel.HIGH
        ):
            is_contradiction = True
            contradiction_detail = {
                "field": "interest_level",
                "previous": current_state.interest_level.value,
                "new": interest.value if interest else "unknown",
            }

        # Determine question topic & repeated question detection
        question_topic = None if off_topic else _detect_question_topic(user_text)
        is_repeated_question = bool(
            not off_topic
            and question_topic
            and question_topic in (current_state.asked_questions or [])
        )
        purchase_intention = _extract_purchase_intention(user_text, interest)

        # Determine intent
        intent = "provide_information"
        if event_type == TurnEventType.SILENCE:
            intent = "silence"
        elif event_type == TurnEventType.INTERRUPTION:
            intent = "interruption_barge_in"
        elif requested_lang is not None:
            intent = "language_switch"
        elif off_topic:
            intent = "off_topic_question"
        elif is_contradiction:
            intent = "contradiction_detected"
        elif is_req_change:
            intent = "requirement_change"
        elif is_repeated_question:
            intent = "repeated_question"
        elif question_topic is not None:
            intent = "product_question"
        elif any(g in user_text.lower() for g in ["hello", "hi", "vanakkam", "வணக்கம்", "hey"]):
            if not any([name, phone, requirements, budget]):
                intent = "greeting"

        entities: Dict[str, Any] = {}
        if name:
            entities["name"] = name
        if phone:
            entities["phone"] = phone
        if requirements:
            entities["requirements"] = requirements
        if budget is not None:
            entities["budget"] = budget
            entities["budget_raw"] = budget_raw
        if interest is not None:
            entities["interest_level"] = interest.value
        if purchase_intention is not None:
            entities["purchase_intention"] = purchase_intention
        if callback:
            entities["preferred_callback_time"] = callback
            entities["follow_up_availability"] = callback

        return {
            "intent": intent,
            "requested_language": requested_lang,
            "is_off_topic": off_topic,
            "is_contradiction": is_contradiction,
            "contradiction_detail": contradiction_detail,
            "is_requirement_change": is_req_change,
            "is_repeated_question": is_repeated_question,
            "question_topic": question_topic,
            "change_intent": change_intent,
            "invalid_phone_attempt": invalid_phone,
            "entities": entities,
            "gemini_reply": None,
            "gemini_gloss": None,
        }
