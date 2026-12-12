# Conversation Flow Architecture — Grownest AI Voice Agent

## 1. High-Level System Architecture

```mermaid
flowchart TD
    UI["React SaaS Dashboard & Voice Console<br/>(Web Speech API STT/TTS + MediaRecorder)"] -->|REST / JSON| API["FastAPI Backend<br/>(Routes + Pydantic Validation)"]
    API --> Engine["ConversationEngine<br/>(Stateful Turn Orchestrator)"]
    Engine --> Settings["AgentSettings & QualificationRules<br/>(MongoDB / DemoStore)"]
    Engine --> NLU["GeminiAIService<br/>(Google Gemini API + Bilingual Demo NLU)"]
    Engine --> Qual["LeadQualificationService<br/>(Hot / Warm / Cold Scoring)"]
    Engine --> DB[("MongoDB / JSON DemoStore<br/>customers, calls, rules, settings, audio_samples")]
```

## 2. Conversational Turn Workflow

```mermaid
flowchart TD
    Start(["Start Call / WhatsApp Demo<br/>(Inbound or Outbound)"]) --> Memory{"Returning Customer<br/>Matched by ID/Phone?"}
    Memory -->|Yes| LoadMem["Preload Memory Notes,<br/>Requirements, Budget & Language"]
    Memory -->|No| GreetNew["Greet New Caller in<br/>Configured Language (EN / TA)"]
    LoadMem --> GreetBack["Greet by Name + Recall<br/>Prior Context"]

    GreetNew --> WaitInput["Await Customer Speech / Text"]
    GreetBack --> WaitInput

    WaitInput -->|Silence Timeout| Silence["Increment Silence & Retry Count"]
    Silence -->|Retries < Max| RetryPrompt["Issue Gentle Retry Prompt (EN / TA)"]
    RetryPrompt --> WaitInput
    Silence -->|Retries >= Max| FailSilence["End Call: failed_silence<br/>Log Failure Reason & Summary"]

    WaitInput -->|API Error / Timeout| ApiErr["Log API_ERROR & failure_reason"]
    ApiErr --> ApiRecover["Preserve Context + Issue<br/>Resilient Fallback Prompt"]
    ApiRecover --> WaitInput

    WaitInput -->|Barge-In Interruption| CancelTTS["Stop TTS Immediately &<br/>Log Interruption Event"]
    CancelTTS --> NLUCheck

    WaitInput -->|Speech / Text Turn| NLUCheck["Gemini / Bilingual NLU Analysis"]

    NLUCheck --> LangSwitch{"Language Switch<br/>Requested?"}
    LangSwitch -->|Yes| SwitchLang["Switch EN <-> TA & Log<br/>language_switch Event"]
    SwitchLang --> SlotUpdate

    LangSwitch -->|No| Contradiction{"Contradiction or<br/>Req Change?"}
    Contradiction -->|Contradiction| FlagContradict["Flag ContradictionEntry &<br/>Ask Clarification Question"]
    Contradiction -->|Req Change| LogChange["Log ChangeLogEntry &<br/>Confirm Budget/Timeline Impact"]
    Contradiction -->|Off-Topic| SteerBack["Acknowledge Briefly &<br/>Steer Back to Business Intake"]
    Contradiction -->|Repeated Q| RecapAnswer["Acknowledge Prior Q &<br/>Give Concise Answer"]
    Contradiction -->|Normal Slot| SlotUpdate["Update Extracted Slots<br/>(Name, Phone, Req, Budget, Interest, Callback)"]

    FlagContradict --> QualEval
    LogChange --> QualEval
    SteerBack --> QualEval
    RecapAnswer --> QualEval
    SlotUpdate --> QualEval

    QualEval["Evaluate Against Active Rules<br/>Classify Hot / Warm / Cold Lead"] --> SaveDB["Persist Transcript & Sync Customer Memory"]
    SaveDB -->|Call Active| WaitInput
    SaveDB -->|Stop / End Call| Finalize(["Generate Summary, Outcome & Final Score"])
```

## 3. Core Subsystem Responsibilities

1. **Intent Detection (`GeminiAIService`)**:
   - Uses `google-genai` when `GEMINI_API_KEY` is configured and falls back deterministically to the bilingual English/Tamil NLU rule engine when credentials are absent or `DEMO_MODE=true`.
   - Extracts `name`, `phone` (including incomplete/invalid phone detection), `requirements`, `budget` (lakhs/crores/thousands/INR and Tamil numerals), `interest_level`, `purchase_intention`, `preferred_callback_time`, `language_switch`, `off_topic`, and `repeated_question`.
2. **Context & Memory Management (`ConversationEngine`)**:
   - Maintains per-call `ExtractedCallState` (`pending_slot`, `asked_questions`, `requirements_history`, `contradictions`) and cross-call `CustomerDocument.memory_notes`.
   - When a returning caller is recognized by `customer_id` or `phone`, prior context is loaded immediately without forcing the customer to repeat earlier details.
3. **Lead Qualification (`qualification_service.py`)**:
   - Evaluates extracted slots against active MongoDB `qualification_rules` weighted across budget, interest level, slot completeness, and callback availability.
   - Maps scores and interest into **Hot Lead**, **Warm Lead**, or **Cold Lead** using thresholds configured on the **Settings** page (`hot_lead_min_score`, `warm_lead_min_score`).
4. **Error, Silence & Interruption Recovery**:
   - **Interruptions**: UI cancels `window.speechSynthesis` immediately on barge-in and submits `event_type="interruption"`, incrementing `interruption_count` while preserving slots.
   - **Silence**: Configurable timeout & `max_silence_retries`; issues progressive English/Tamil check-ins before gracefully closing as `failed_silence`, or logs `recovery_count` if the caller resumes.
   - **API / Service Failures**: Caught without dropping collected context; logs `failure_reason` and `TurnEventType.API_ERROR` and responds with a bilingual recovery prompt.
