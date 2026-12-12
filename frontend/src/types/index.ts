export type Language = 'en' | 'ta';
export type InterestLevel = 'high' | 'medium' | 'low' | 'unknown';
export type QualificationStatus =
  | 'qualified'
  | 'warm'
  | 'needs_follow_up'
  | 'disqualified'
  | 'pending';

export type LeadTier = 'hot_lead' | 'warm_lead' | 'cold_lead';
export type CallDirection = 'inbound' | 'outbound';
export type ChannelType = 'voice' | 'whatsapp_demo';

export type CallStatus = 'in_progress' | 'completed' | 'failed' | 'dropped';
export type CallOutcome =
  | 'qualified_lead'
  | 'follow_up_scheduled'
  | 'not_interested'
  | 'incomplete'
  | 'failed_silence'
  | 'failed_error'
  | 'recovered_callback';

export type TurnEventType =
  | 'speech'
  | 'interruption'
  | 'silence'
  | 'retry'
  | 'recovery'
  | 'language_switch'
  | 'clarification'
  | 'contradiction'
  | 'requirement_change'
  | 'off_topic'
  | 'repeated_question'
  | 'api_error'
  | 'system';

export interface SystemStatus {
  app_name: string;
  version: string;
  demo_mode: boolean;
  database_mode: 'mongodb' | 'demo_fallback';
  database_detail: string;
  ai_mode: 'gemini' | 'demo_rule_engine';
  gemini_model: string;
  supported_languages: Language[];
  max_silence_retries: number;
  silence_timeout_seconds: number;
}

export interface AgentSettings {
  id: string;
  supported_languages: Language[];
  default_language: Language;
  allow_mid_call_language_switch: boolean;
  tts_enabled_by_default: boolean;
  tts_speech_rate: number;
  default_call_direction: CallDirection;
  enable_whatsapp_demo_mode: boolean;
  silence_timeout_seconds: number;
  max_silence_retries: number;
  enable_customer_memory: boolean;
  enable_contradiction_clarification: boolean;
  steer_off_topic_questions: boolean;
  hot_lead_min_score: number;
  warm_lead_min_score: number;
  require_audio_consent: boolean;
  updated_at: string;
}

export interface ChangeLogEntry {
  field: string;
  old_value: unknown;
  new_value: unknown;
  reason: string;
  call_id?: string | null;
  timestamp: string;
}

export interface ContradictionEntry {
  field: string;
  previous_claim: string;
  new_claim: string;
  clarification_question: string;
  resolved: boolean;
  resolution?: string | null;
  call_id?: string | null;
  timestamp: string;
}

export interface CustomerDocument {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  company?: string | null;
  preferred_language: Language;
  requirements: string;
  budget?: number | null;
  budget_raw?: string | null;
  interest_level: InterestLevel;
  purchase_intention?: string;
  follow_up_availability?: string;
  preferred_callback_time?: string | null;
  memory_notes: string[];
  qualification_status: QualificationStatus;
  lead_tier: LeadTier;
  qualification_score: number;
  requirement_history: ChangeLogEntry[];
  contradictions_flagged: ContradictionEntry[];
  total_calls: number;
  last_call_id?: string | null;
  last_call_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TranscriptTurn {
  id: string;
  speaker: 'agent' | 'customer' | 'system';
  text: string;
  english_gloss?: string | null;
  language: Language;
  event_type: TurnEventType;
  intent?: string | null;
  confidence: number;
  extracted_entities: Record<string, unknown>;
  timestamp: string;
}

export interface AudioSampleMetadata {
  id: string;
  call_id: string;
  customer_id?: string | null;
  consent_permitted: boolean;
  language: Language;
  duration_ms: number;
  mime_type: string;
  filename: string;
  url: string;
  transcript_excerpt: string;
  created_at: string;
}

export interface ExtractedCallState {
  name?: string | null;
  phone?: string | null;
  requirements?: string | null;
  budget?: number | null;
  budget_raw?: string | null;
  interest_level: InterestLevel;
  purchase_intention?: string;
  follow_up_availability?: string;
  preferred_callback_time?: string | null;
  pending_clarification?: string | null;
  pending_slot?: string | null;
  asked_questions?: string[];
  requirements_history: ChangeLogEntry[];
  contradictions: ContradictionEntry[];
}

export interface QualificationResult {
  status: QualificationStatus;
  lead_tier: LeadTier;
  score: number;
  matched_rule_id?: string | null;
  matched_rule_name?: string | null;
  reasons: string[];
  missing_fields: string[];
}

export interface CallRecord {
  id: string;
  customer_id?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  call_direction: CallDirection;
  channel: ChannelType;
  language: Language;
  language_switches: Array<{ from: string; to: string; trigger: string; timestamp?: string }>;
  status: CallStatus;
  outcome: CallOutcome;
  failure_reason?: string | null;
  duration_seconds: number;
  started_at: string;
  ended_at?: string | null;
  transcript: TranscriptTurn[];
  summary: string;
  extracted_data: ExtractedCallState;
  qualification_result: QualificationResult;
  silence_count: number;
  retry_count: number;
  interruption_count: number;
  recovery_count: number;
  audio_consent_permitted: boolean;
  permitted_audio_samples: AudioSampleMetadata[];
  scenario_id?: string | null;
  ai_mode: string;
  memory_used: string[];
}

export interface RuleWeights {
  budget_weight: number;
  interest_weight: number;
  completeness_weight: number;
  callback_weight: number;
}

export interface QualificationRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  priority: number;
  min_budget: number;
  required_interest_levels: InterestLevel[];
  require_name: boolean;
  require_phone: boolean;
  require_requirements: boolean;
  require_callback_time: boolean;
  min_score_threshold: number;
  weights: RuleWeights;
  updated_at: string;
}

export interface AnalyticsOverview {
  kpis: {
    total_calls: number;
    successful_calls: number;
    failed_calls: number;
    in_progress_calls: number;
    total_duration_seconds: number;
    avg_duration_seconds: number;
    qualified_leads: number;
    qualified_calls: number;
    hot_leads: number;
    warm_leads: number;
    cold_leads: number;
    total_customers: number;
    conversion_rate: number;
    avg_budget: number;
  };
  conversation_events: {
    interruptions: number;
    silences: number;
    recoveries: number;
    language_switches: number;
    contradictions: number;
    requirement_changes: number;
    permitted_audio_samples: number;
  };
  outcome_distribution: Array<{ name: string; key: string; value: number }>;
  language_distribution: Array<{ name: string; key: string; value: number }>;
  qualification_distribution: Array<{ name: string; key: string; value: number }>;
  lead_tier_distribution: Array<{ name: string; key: string; value: number }>;
  failure_reasons: Array<{ name: string; value: number }>;
  interest_distribution: Array<{ name: string; key: string; value: number }>;
  daily_trends: Array<{
    date: string;
    total: number;
    successful: number;
    failed: number;
    qualified: number;
    avg_duration: number;
  }>;
  recent_calls: CallRecord[];
  recent_customers: CustomerDocument[];
}

export interface ScenarioStep {
  user_text: string;
  event_type: TurnEventType;
  requested_language?: Language | null;
  simulate_api_error?: boolean;
  note?: string;
}

export interface ScenarioDefinition {
  id: string;
  title: string;
  category: string;
  description: string;
  language: Language;
  returning_customer_phone?: string | null;
  expected_outcome: string;
  expected_assertions: string[];
  steps: ScenarioStep[];
}

export interface ScenarioRunResult {
  scenario_id: string;
  title: string;
  call_id: string;
  passed: boolean;
  checks: Array<{ assertion: string; passed: boolean; detail: string }>;
  call: CallRecord;
}
