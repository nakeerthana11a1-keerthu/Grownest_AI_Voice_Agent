"""Pydantic schemas and MongoDB document models for Grownest AI Voice Agent."""

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Language(str, Enum):
    EN = "en"
    TA = "ta"


class InterestLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    UNKNOWN = "unknown"


class QualificationStatus(str, Enum):
    QUALIFIED = "qualified"
    WARM = "warm"
    NEEDS_FOLLOW_UP = "needs_follow_up"
    DISQUALIFIED = "disqualified"
    PENDING = "pending"


class LeadTier(str, Enum):
    HOT_LEAD = "hot_lead"
    WARM_LEAD = "warm_lead"
    COLD_LEAD = "cold_lead"


class CallDirection(str, Enum):
    INBOUND = "inbound"
    OUTBOUND = "outbound"


class ChannelType(str, Enum):
    VOICE = "voice"
    WHATSAPP_DEMO = "whatsapp_demo"


class CallStatus(str, Enum):
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"
    DROPPED = "dropped"


class CallOutcome(str, Enum):
    QUALIFIED_LEAD = "qualified_lead"
    FOLLOW_UP_SCHEDULED = "follow_up_scheduled"
    NOT_INTERESTED = "not_interested"
    INCOMPLETE = "incomplete"
    FAILED_SILENCE = "failed_silence"
    FAILED_ERROR = "failed_error"
    RECOVERED_CALLBACK = "recovered_callback"


class TurnEventType(str, Enum):
    SPEECH = "speech"
    INTERRUPTION = "interruption"
    SILENCE = "silence"
    RETRY = "retry"
    RECOVERY = "recovery"
    LANGUAGE_SWITCH = "language_switch"
    CLARIFICATION = "clarification"
    CONTRADICTION = "contradiction"
    REQUIREMENT_CHANGE = "requirement_change"
    OFF_TOPIC = "off_topic"
    REPEATED_QUESTION = "repeated_question"
    API_ERROR = "api_error"
    SYSTEM = "system"


class ChangeLogEntry(BaseModel):
    field: str
    old_value: Optional[Any] = None
    new_value: Optional[Any] = None
    reason: str = ""
    call_id: Optional[str] = None
    timestamp: datetime = Field(default_factory=utc_now)


class ContradictionEntry(BaseModel):
    field: str
    previous_claim: str
    new_claim: str
    clarification_question: str
    resolved: bool = False
    resolution: Optional[str] = None
    call_id: Optional[str] = None
    timestamp: datetime = Field(default_factory=utc_now)


class CustomerBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    phone: str = Field(..., min_length=5, max_length=32)
    email: Optional[str] = None
    company: Optional[str] = None
    preferred_language: Language = Language.EN
    requirements: str = ""
    budget: Optional[float] = Field(default=None, ge=0)
    budget_raw: Optional[str] = None
    interest_level: InterestLevel = InterestLevel.UNKNOWN
    purchase_intention: str = "unknown"
    follow_up_availability: str = "unknown"
    preferred_callback_time: Optional[str] = None
    memory_notes: List[str] = Field(default_factory=list)


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=5, max_length=32)
    email: Optional[str] = None
    company: Optional[str] = None
    preferred_language: Optional[Language] = None
    requirements: Optional[str] = None
    budget: Optional[float] = Field(default=None, ge=0)
    budget_raw: Optional[str] = None
    interest_level: Optional[InterestLevel] = None
    purchase_intention: Optional[str] = None
    follow_up_availability: Optional[str] = None
    preferred_callback_time: Optional[str] = None
    qualification_status: Optional[QualificationStatus] = None
    lead_tier: Optional[LeadTier] = None
    qualification_score: Optional[int] = Field(default=None, ge=0, le=100)
    memory_notes: Optional[List[str]] = None


class CustomerDocument(CustomerBase):
    id: str
    qualification_status: QualificationStatus = QualificationStatus.PENDING
    lead_tier: LeadTier = LeadTier.COLD_LEAD
    qualification_score: int = 0
    requirement_history: List[ChangeLogEntry] = Field(default_factory=list)
    contradictions_flagged: List[ContradictionEntry] = Field(default_factory=list)
    total_calls: int = 0
    last_call_id: Optional[str] = None
    last_call_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class TranscriptTurn(BaseModel):
    id: str
    speaker: str  # "agent" | "customer" | "system"
    text: str
    english_gloss: Optional[str] = None
    language: Language = Language.EN
    event_type: TurnEventType = TurnEventType.SPEECH
    intent: Optional[str] = None
    confidence: float = 0.95
    extracted_entities: Dict[str, Any] = Field(default_factory=dict)
    timestamp: datetime = Field(default_factory=utc_now)


class AudioSampleMetadata(BaseModel):
    id: str
    call_id: str
    customer_id: Optional[str] = None
    consent_permitted: bool = False
    language: Language = Language.EN
    duration_ms: int = 0
    mime_type: str = "audio/wav"
    filename: str
    url: str
    transcript_excerpt: str = ""
    created_at: datetime = Field(default_factory=utc_now)


class ExtractedCallState(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    requirements: Optional[str] = None
    budget: Optional[float] = None
    budget_raw: Optional[str] = None
    interest_level: InterestLevel = InterestLevel.UNKNOWN
    purchase_intention: str = "unknown"
    follow_up_availability: str = "unknown"
    preferred_callback_time: Optional[str] = None
    pending_clarification: Optional[str] = None
    pending_slot: Optional[str] = None
    last_agent_topic: Optional[str] = None
    asked_questions: List[str] = Field(default_factory=list)
    requirements_history: List[ChangeLogEntry] = Field(default_factory=list)
    contradictions: List[ContradictionEntry] = Field(default_factory=list)


class QualificationResult(BaseModel):
    status: QualificationStatus = QualificationStatus.PENDING
    lead_tier: LeadTier = LeadTier.COLD_LEAD
    score: int = 0
    matched_rule_id: Optional[str] = None
    matched_rule_name: Optional[str] = None
    reasons: List[str] = Field(default_factory=list)
    missing_fields: List[str] = Field(default_factory=list)


class CallRecord(BaseModel):
    id: str
    customer_id: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    call_direction: CallDirection = CallDirection.INBOUND
    channel: ChannelType = ChannelType.VOICE
    language: Language = Language.EN
    language_switches: List[Dict[str, Any]] = Field(default_factory=list)
    status: CallStatus = CallStatus.IN_PROGRESS
    outcome: CallOutcome = CallOutcome.INCOMPLETE
    failure_reason: Optional[str] = None
    duration_seconds: int = 0
    started_at: datetime = Field(default_factory=utc_now)
    ended_at: Optional[datetime] = None
    transcript: List[TranscriptTurn] = Field(default_factory=list)
    summary: str = ""
    extracted_data: ExtractedCallState = Field(default_factory=ExtractedCallState)
    qualification_result: QualificationResult = Field(default_factory=QualificationResult)
    silence_count: int = 0
    retry_count: int = 0
    interruption_count: int = 0
    recovery_count: int = 0
    audio_consent_permitted: bool = False
    permitted_audio_samples: List[AudioSampleMetadata] = Field(default_factory=list)
    scenario_id: Optional[str] = None
    ai_mode: str = "demo"
    memory_used: List[str] = Field(default_factory=list)


class RuleWeights(BaseModel):
    budget_weight: int = Field(default=35, ge=0, le=100)
    interest_weight: int = Field(default=30, ge=0, le=100)
    completeness_weight: int = Field(default=25, ge=0, le=100)
    callback_weight: int = Field(default=10, ge=0, le=100)


class QualificationRuleBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    description: str = ""
    enabled: bool = True
    priority: int = Field(default=1, ge=1, le=100)
    min_budget: float = Field(default=25000, ge=0)
    required_interest_levels: List[InterestLevel] = Field(
        default_factory=lambda: [InterestLevel.HIGH, InterestLevel.MEDIUM]
    )
    require_name: bool = True
    require_phone: bool = True
    require_requirements: bool = True
    require_callback_time: bool = False
    min_score_threshold: int = Field(default=65, ge=0, le=100)
    weights: RuleWeights = Field(default_factory=RuleWeights)


class QualificationRuleCreate(QualificationRuleBase):
    pass


class QualificationRuleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    enabled: Optional[bool] = None
    priority: Optional[int] = None
    min_budget: Optional[float] = None
    required_interest_levels: Optional[List[InterestLevel]] = None
    require_name: Optional[bool] = None
    require_phone: Optional[bool] = None
    require_requirements: Optional[bool] = None
    require_callback_time: Optional[bool] = None
    min_score_threshold: Optional[int] = None
    weights: Optional[RuleWeights] = None


class QualificationRule(QualificationRuleBase):
    id: str
    updated_at: datetime = Field(default_factory=utc_now)


class StartCallRequest(BaseModel):
    customer_id: Optional[str] = None
    customer_phone: Optional[str] = None
    language: Language = Language.EN
    call_direction: CallDirection = CallDirection.INBOUND
    channel: ChannelType = ChannelType.VOICE
    audio_consent_permitted: bool = False
    scenario_id: Optional[str] = None


class AgentTurnRequest(BaseModel):
    call_id: str
    user_text: str = ""
    event_type: TurnEventType = TurnEventType.SPEECH
    requested_language: Optional[Language] = None
    elapsed_seconds: Optional[int] = None
    simulate_api_error: bool = False


class EndCallRequest(BaseModel):
    call_id: str
    duration_seconds: Optional[int] = None
    reason: Optional[str] = None


class ScenarioStep(BaseModel):
    user_text: str
    event_type: TurnEventType = TurnEventType.SPEECH
    requested_language: Optional[Language] = None
    simulate_api_error: bool = False
    note: str = ""


class AgentSettings(BaseModel):
    id: str = "global_settings"
    supported_languages: List[Language] = Field(default_factory=lambda: [Language.EN, Language.TA])
    default_language: Language = Language.EN
    allow_mid_call_language_switch: bool = True
    tts_enabled_by_default: bool = True
    tts_speech_rate: float = Field(default=1.0, ge=0.6, le=1.6)
    default_call_direction: CallDirection = CallDirection.INBOUND
    enable_whatsapp_demo_mode: bool = True
    silence_timeout_seconds: int = Field(default=10, ge=3, le=60)
    max_silence_retries: int = Field(default=3, ge=1, le=5)
    enable_customer_memory: bool = True
    enable_contradiction_clarification: bool = True
    steer_off_topic_questions: bool = True
    hot_lead_min_score: int = Field(default=75, ge=50, le=100)
    warm_lead_min_score: int = Field(default=45, ge=20, le=85)
    require_audio_consent: bool = True
    updated_at: datetime = Field(default_factory=utc_now)


class AgentSettingsUpdate(BaseModel):
    supported_languages: Optional[List[Language]] = None
    default_language: Optional[Language] = None
    allow_mid_call_language_switch: Optional[bool] = None
    tts_enabled_by_default: Optional[bool] = None
    tts_speech_rate: Optional[float] = Field(default=None, ge=0.6, le=1.6)
    default_call_direction: Optional[CallDirection] = None
    enable_whatsapp_demo_mode: Optional[bool] = None
    silence_timeout_seconds: Optional[int] = Field(default=None, ge=3, le=60)
    max_silence_retries: Optional[int] = Field(default=None, ge=1, le=5)
    enable_customer_memory: Optional[bool] = None
    enable_contradiction_clarification: Optional[bool] = None
    steer_off_topic_questions: Optional[bool] = None
    hot_lead_min_score: Optional[int] = Field(default=None, ge=50, le=100)
    warm_lead_min_score: Optional[int] = Field(default=None, ge=20, le=85)
    require_audio_consent: Optional[bool] = None


class ScenarioDefinition(BaseModel):
    id: str
    title: str
    category: str
    description: str
    language: Language = Language.EN
    returning_customer_phone: Optional[str] = None
    expected_outcome: str
    expected_assertions: List[str]
    steps: List[ScenarioStep]


class ScenarioRunResult(BaseModel):
    scenario_id: str
    title: str
    call_id: str
    passed: bool
    checks: List[Dict[str, Any]]
    call: CallRecord
