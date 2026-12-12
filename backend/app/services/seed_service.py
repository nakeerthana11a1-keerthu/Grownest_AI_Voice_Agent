"""Seed data for qualification rules, realistic customers/calls, permitted audio, and 16 test scenarios."""

from __future__ import annotations

from datetime import timedelta
from typing import List

from ..database import db_manager
from ..models.schemas import (
    AgentSettings,
    AudioSampleMetadata,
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
    LeadTier,
    QualificationResult,
    QualificationRule,
    QualificationStatus,
    RuleWeights,
    ScenarioDefinition,
    ScenarioStep,
    TranscriptTurn,
    TurnEventType,
    utc_now,
)
from .qualification_service import classify_lead_tier
from .speech_service import generate_demo_wav


TEST_SCENARIOS: List[ScenarioDefinition] = [
    ScenarioDefinition(
        id="scen_01",
        title="Happy Path — Qualified Enterprise Lead (English)",
        category="Successful Calls",
        description="Complete English intake collecting name, phone, AI voice agent requirements, ₹2.5L budget, high interest, and callback.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["status == completed", "qualification == qualified", "all 6 slots captured"],
        steps=[
            ScenarioStep(user_text="Hi, my name is Vikram Nair."),
            ScenarioStep(user_text="My phone number is 9840123456."),
            ScenarioStep(user_text="We need an AI voice agent and CRM automation platform for our clinics."),
            ScenarioStep(user_text="Our budget is around ₹2.5 lakhs."),
            ScenarioStep(user_text="We are very interested and want to book a demo ASAP."),
            ScenarioStep(user_text="Please call me back tomorrow at 11 AM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_02",
        title="Happy Path — Qualified Lead in Tamil (தமிழ்)",
        category="Successful Calls",
        description="Full Tamil voice intake with Tamil script responses and lead qualification.",
        language=Language.TA,
        expected_outcome="qualified_lead",
        expected_assertions=["language == ta", "qualification == qualified"],
        steps=[
            ScenarioStep(user_text="வணக்கம், என் பெயர் கார்த்திக் ராஜன்."),
            ScenarioStep(user_text="என் தொலைபேசி எண் 9876543210."),
            ScenarioStep(user_text="எங்கள் கடைக்கு ஈ-காமர்ஸ் வெப்சைட் மற்றும் மொபைல் ஆப் தேவை."),
            ScenarioStep(user_text="எங்கள் பட்ஜெட் 1.5 லட்சம் ரூபாய்."),
            ScenarioStep(user_text="மிகவும் விருப்பம் உள்ளது, உடனே தொடங்க விரும்புகிறோம்."),
            ScenarioStep(user_text="நாளை காலை 10 மணிக்கு அழைக்கவும்."),
        ],
    ),
    ScenarioDefinition(
        id="scen_03",
        title="Mid-Call Language Switch: English → Tamil",
        category="Language Switching",
        description="Caller starts in English, asks to switch to Tamil mid-call, and completes qualification in Tamil.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["language_switches >= 1", "final_language == ta", "qualification == qualified"],
        steps=[
            ScenarioStep(user_text="Hello, my name is Meena Sundaram."),
            ScenarioStep(user_text="Speak in Tamil please. தமிழில் பேசுங்கள்."),
            ScenarioStep(user_text="என் எண் 9444112233."),
            ScenarioStep(user_text="எங்களுக்கு AI சாட்பாட் மற்றும் CRM மென்பொருள் தேவை."),
            ScenarioStep(user_text="பட்ஜெட் 90 ஆயிரம் ரூபாய்."),
            ScenarioStep(user_text="கண்டிப்பாக டெமோ பார்க்க ஆர்வமாக உள்ளோம். நாளை மாலை 4 மணிக்கு அழைக்கவும்."),
        ],
    ),
    ScenarioDefinition(
        id="scen_04",
        title="Mid-Call Language Switch: Tamil → English",
        category="Language Switching",
        description="Caller begins in Tamil and switches to English to discuss technical requirements.",
        language=Language.TA,
        expected_outcome="qualified_lead",
        expected_assertions=["language_switches >= 1", "final_language == en"],
        steps=[
            ScenarioStep(user_text="வணக்கம், என் பெயர் செந்தில் குமார்."),
            ScenarioStep(user_text="Switch to English please."),
            ScenarioStep(user_text="My contact number is 9123456780."),
            ScenarioStep(user_text="We need a custom analytics dashboard and ERP integration."),
            ScenarioStep(user_text="Budget is ₹1.8 lakhs, very interested to proceed."),
            ScenarioStep(user_text="Call me tomorrow at 3 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_05",
        title="Customer Interruption (Barge-In) & Topic Pivot",
        category="Interruptions",
        description="Customer interrupts agent mid-sentence to ask about pricing and delivers slots out of order.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["interruption_count >= 1", "status == completed"],
        steps=[
            ScenarioStep(
                user_text="Wait—before you ask, how much does a voice AI project usually cost?",
                event_type=TurnEventType.INTERRUPTION,
                note="Simulated barge-in",
            ),
            ScenarioStep(user_text="Okay good. My name is Ananya Sharma and my number is 9900112233."),
            ScenarioStep(user_text="Actually we want a multilingual AI voice assistant for support."),
            ScenarioStep(user_text="Our budget is ₹1.2 lakhs, high interest, call me tomorrow at 2 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_06",
        title="Silence Detection → Retry → Successful Recovery",
        category="Silence & Recovery",
        description="Caller goes silent twice, agent issues gentle prompts, caller returns and finishes call.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["silence_count >= 2", "recovery_count >= 1", "status == completed"],
        steps=[
            ScenarioStep(user_text="Hi, I am Deepak Verma."),
            ScenarioStep(user_text="", event_type=TurnEventType.SILENCE, note="Silence #1"),
            ScenarioStep(user_text="", event_type=TurnEventType.SILENCE, note="Silence #2"),
            ScenarioStep(user_text="Sorry, I had a poor signal! My number is 9811223344."),
            ScenarioStep(user_text="I need a CRM web app, budget ₹85,000, very interested, callback tomorrow 5 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_07",
        title="Silence Detection → Max Retries → Failed Call",
        category="Failed Calls",
        description="Caller stops responding for 3 consecutive silence intervals; agent ends call as failed_silence.",
        language=Language.EN,
        expected_outcome="failed_silence",
        expected_assertions=["status == failed", "outcome == failed_silence", "silence_count == 3"],
        steps=[
            ScenarioStep(user_text="Hello, this is Suresh."),
            ScenarioStep(user_text="", event_type=TurnEventType.SILENCE, note="Silence #1"),
            ScenarioStep(user_text="", event_type=TurnEventType.SILENCE, note="Silence #2"),
            ScenarioStep(user_text="", event_type=TurnEventType.SILENCE, note="Silence #3 triggers hangup"),
        ],
    ),
    ScenarioDefinition(
        id="scen_08",
        title="Returning Customer Memory Recall & Update",
        category="Customer Memory",
        description="Returning customer Priya Venkatesh calls again; agent recalls prior solar CRM discussion and updates callback.",
        language=Language.EN,
        returning_customer_phone="+91 98400 55112",
        expected_outcome="qualified_lead",
        expected_assertions=["memory_used > 0", "qualification == qualified"],
        steps=[
            ScenarioStep(user_text="Yes, I'm ready to move forward with the solar CRM automation now."),
            ScenarioStep(user_text="We are very interested and want a demo tomorrow at 11:30 AM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_09",
        title="Changing Requirements Mid-Call (Website → Mobile App)",
        category="Changing Requirements",
        description="Customer initially asks for a marketing website, then pivots mid-call to an iOS/Android mobile app.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["requirement_history >= 1", "final_req contains mobile app"],
        steps=[
            ScenarioStep(user_text="Hi, my name is Rohan Kulkarni, phone 9765432109."),
            ScenarioStep(user_text="We are looking for a corporate website development project."),
            ScenarioStep(user_text="Actually, change that to a mobile app for Android and iOS instead of a website."),
            ScenarioStep(user_text="Budget is ₹1.4 lakhs, we are very interested, call back Friday at 4 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_10",
        title="Changing Budget Mid-Call (Upward Revision)",
        category="Changing Requirements",
        description="Customer revises budget upward from ₹40k to ₹1.1L after discussing scope.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["budget == 110000", "qualification == qualified"],
        steps=[
            ScenarioStep(user_text="I am Kavya Menon, number 9845012345."),
            ScenarioStep(user_text="We want an e-commerce web app with AI recommendations."),
            ScenarioStep(user_text="Initially our budget was ₹40,000."),
            ScenarioStep(user_text="Actually we decided to increase the budget to ₹1.1 lakhs."),
            ScenarioStep(user_text="High interest, please call back tomorrow at 12 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_11",
        title="Contradictory Info: Budget vs Enterprise Scope Conflict",
        category="Contradictions",
        description="Customer asks for a 50-seat enterprise AI platform with ₹15,000 budget; agent flags contradiction & clarifies.",
        language=Language.EN,
        expected_outcome="follow_up_scheduled",
        expected_assertions=["contradictions >= 1", "clarification triggered"],
        steps=[
            ScenarioStep(user_text="My name is Arvind Iyer, phone 9003112244."),
            ScenarioStep(user_text="We need an enterprise custom AI platform for 50 seats and multi-branch ERP."),
            ScenarioStep(user_text="Our budget is ₹15,000."),
            ScenarioStep(user_text="Oh I see, let's start with a smaller MVP and increase budget to ₹75,000."),
            ScenarioStep(user_text="Interested, medium priority. Call me Monday at 3 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_12",
        title="Contradictory Info: High Interest vs Sudden Disinterest",
        category="Contradictions",
        description="Customer says ASAP demo first, then says not interested; agent asks clarification and resolves.",
        language=Language.EN,
        expected_outcome="not_interested",
        expected_assertions=["contradictions >= 1", "clarification triggered"],
        steps=[
            ScenarioStep(user_text="Hello, I'm Farhan Ali, number 9820112233."),
            ScenarioStep(user_text="We want a cloud CRM integration, budget ₹80,000, very interested to book a demo ASAP."),
            ScenarioStep(user_text="Actually wait, I am not interested right now, please cancel."),
            ScenarioStep(user_text="Yes, please pause for now, no callback needed."),
        ],
    ),
    ScenarioDefinition(
        id="scen_13",
        title="Unrelated / Off-Topic Questions & Steering",
        category="Off-Topic Handling",
        description="Customer asks about weather and cricket scores mid-call; agent steers politely back to business intake.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["off_topic turns >= 2", "status == completed"],
        steps=[
            ScenarioStep(user_text="Hi, I'm Nisha Patel, phone 9898765432."),
            ScenarioStep(user_text="By the way, what is the weather like in Chennai today?"),
            ScenarioStep(user_text="Also who won the cricket match yesterday?"),
            ScenarioStep(user_text="Okay back to work—we need an AI chatbot for customer support, budget ₹95,000."),
            ScenarioStep(user_text="Very interested, call me tomorrow at 11 AM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_14",
        title="Invalid / Incomplete Phone Validation & Recovery",
        category="Validation & Recovery",
        description="Customer gives a 4-digit phone number; agent catches invalid input and requests full 10-digit number.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["clarification for phone", "final phone valid"],
        steps=[
            ScenarioStep(user_text="My name is Harish Babu."),
            ScenarioStep(user_text="My phone number is 9840."),
            ScenarioStep(user_text="Sorry, the full number is 9840998877."),
            ScenarioStep(user_text="Need a SaaS dashboard, budget ₹70,000, very interested, tomorrow 4 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_15",
        title="Disqualified Lead (Low Budget & Low Interest)",
        category="Failed / Disqualified",
        description="Lead falls well below minimum budget rule and expresses low interest.",
        language=Language.EN,
        expected_outcome="not_interested",
        expected_assertions=["qualification == disqualified"],
        steps=[
            ScenarioStep(user_text="Hi, I am Manoj Kumar, phone 9112233445."),
            ScenarioStep(user_text="Looking for a simple website."),
            ScenarioStep(user_text="My budget is only ₹5,000 and I am not interested in spending more."),
        ],
    ),
    ScenarioDefinition(
        id="scen_16",
        title="Stress Test: Interruption + Language Switch + Silence Recovery",
        category="Combined Recovery",
        description="Tests barge-in, EN->TA switch, silence retry, and recovery in one continuous call.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["interruption_count >= 1", "language_switches >= 1", "recovery_count >= 1"],
        steps=[
            ScenarioStep(
                user_text="Hold on, switch to Tamil please. தமிழில் பேசுங்கள்.",
                event_type=TurnEventType.INTERRUPTION,
            ),
            ScenarioStep(user_text="என் பெயர் லட்சுமி நாராயணன், எண் 9841223344."),
            ScenarioStep(user_text="", event_type=TurnEventType.SILENCE),
            ScenarioStep(user_text="மன்னிக்கவும், சிக்னல் கட் ஆகிடுச்சு. எங்களுக்கு AI குரல் முகவர் தேவை."),
            ScenarioStep(user_text="பட்ஜெட் 1.8 லட்சம் ரூபாய், மிகவும் விருப்பம். நாளை காலை 11 மணிக்கு அழைக்கவும்."),
        ],
    ),
    ScenarioDefinition(
        id="scen_17",
        title="AI Encounters API / Service Failure & Graceful Recovery",
        category="API Failure & Recovery",
        description="Simulates an upstream LLM/speech API timeout mid-call; agent preserves context, logs failure_reason, and recovers.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["api_error event logged", "context preserved & recovered"],
        steps=[
            ScenarioStep(user_text="Hi, my name is Arjun Rao, phone 9810022334."),
            ScenarioStep(
                user_text="We need an enterprise WhatsApp automation workflow.",
                simulate_api_error=True,
                note="Simulated API timeout",
            ),
            ScenarioStep(user_text="I need WhatsApp AI automation, budget ₹1.3 lakhs, very interested."),
            ScenarioStep(user_text="Call me tomorrow at 3 PM."),
        ],
    ),
    ScenarioDefinition(
        id="scen_18",
        title="Customer Repeats a Previous Question",
        category="Repeated Questions",
        description="Customer asks pricing twice mid-conversation; agent detects repeated question and keeps intake on track.",
        language=Language.EN,
        expected_outcome="qualified_lead",
        expected_assertions=["repeated_question event logged", "status == completed"],
        steps=[
            ScenarioStep(user_text="Hi, I'm Sneha Kapoor, number 9822334455."),
            ScenarioStep(user_text="How much does your AI voice agent cost?"),
            ScenarioStep(user_text="We need an AI customer support bot, budget ₹95,000."),
            ScenarioStep(user_text="Sorry, how much does the pricing start at again?"),
            ScenarioStep(user_text="Very interested, please call me tomorrow at 11 AM."),
        ],
    ),
]


async def ensure_seed_data() -> None:
    """Populate initial settings, rules, customers, calls, and permitted audio samples if collections are empty."""
    settings_col = db_manager.collection("settings")
    if await settings_col.count_documents({}) == 0:
        default_settings = AgentSettings()
        sdoc = default_settings.model_dump(mode="json")
        sdoc["_id"] = "global_settings"
        await settings_col.insert_one(sdoc)

    rules_col = db_manager.collection("qualification_rules")
    if await rules_col.count_documents({}) == 0:
        default_rules = [
            QualificationRule(
                id="rule_enterprise_b2b",
                name="Standard Growth & AI Lead Rule",
                description="Qualifies leads with >= ₹50,000 budget, medium/high interest, and complete contact details.",
                enabled=True,
                priority=1,
                min_budget=50000,
                required_interest_levels=[InterestLevel.HIGH, InterestLevel.MEDIUM],
                require_name=True,
                require_phone=True,
                require_requirements=True,
                require_callback_time=False,
                min_score_threshold=65,
                weights=RuleWeights(
                    budget_weight=35,
                    interest_weight=30,
                    completeness_weight=25,
                    callback_weight=10,
                ),
            ),
            QualificationRule(
                id="rule_startup_mvp",
                name="Fast-Track Startup MVP Rule",
                description="Qualifies smaller MVP inquiries >= ₹30,000 when interest is high and callback is scheduled.",
                enabled=True,
                priority=2,
                min_budget=30000,
                required_interest_levels=[InterestLevel.HIGH],
                require_name=True,
                require_phone=True,
                require_requirements=True,
                require_callback_time=True,
                min_score_threshold=70,
                weights=RuleWeights(
                    budget_weight=25,
                    interest_weight=35,
                    completeness_weight=25,
                    callback_weight=15,
                ),
            ),
        ]
        for rule in default_rules:
            doc = rule.model_dump(mode="json")
            doc["_id"] = rule.id
            await rules_col.insert_one(doc)

    cust_col = db_manager.collection("customers")
    if await cust_col.count_documents({}) > 0:
        # Backfill Task 2 fields on any pre-existing records from earlier schemas
        existing_custs = await cust_col.find({}).to_list(1000)
        for cdoc in existing_custs:
            if "lead_tier" not in cdoc:
                tier = classify_lead_tier(
                    score=int(cdoc.get("qualification_score", 0)),
                    status=QualificationStatus(cdoc.get("qualification_status", "pending")),
                    interest_level=InterestLevel(cdoc.get("interest_level", "unknown")),
                )
                await cust_col.update_one(
                    {"id": cdoc["id"]},
                    {"$set": {"lead_tier": tier.value}},
                )
        calls_col = db_manager.collection("calls")
        existing_calls = await calls_col.find({}).to_list(1000)
        for call_doc in existing_calls:
            q = call_doc.get("qualification_result") or {}
            updates = {}
            if "lead_tier" not in q:
                ext = call_doc.get("extracted_data") or {}
                q["lead_tier"] = classify_lead_tier(
                    score=int(q.get("score", 0)),
                    status=QualificationStatus(q.get("status", "pending")),
                    interest_level=InterestLevel(ext.get("interest_level", "unknown")),
                ).value
                updates["qualification_result"] = q
            if call_doc.get("outcome") == "failed_silence" and not call_doc.get("failure_reason"):
                updates["failure_reason"] = "Customer unresponsive after 3 silence retries"
            if updates:
                await calls_col.update_one({"id": call_doc["id"]}, {"$set": updates})
        return

    now = utc_now()

    # Seed permitted audio sample files
    wav1 = generate_demo_wav("seed_sample_en.wav", duration_sec=1.5, freq=440.0)
    wav2 = generate_demo_wav("seed_sample_ta.wav", duration_sec=1.5, freq=523.25)

    aud1 = AudioSampleMetadata(
        id="aud_seed_01",
        call_id="call_seed_01",
        customer_id="cust_seed_01",
        consent_permitted=True,
        language=Language.EN,
        duration_ms=1500,
        mime_type="audio/wav",
        filename=wav1.name,
        url="/api/audio/aud_seed_01",
        transcript_excerpt="We need a solar CRM automation and voice follow-up workflow, budget ₹1.5L.",
        created_at=now - timedelta(days=2),
    )
    aud2 = AudioSampleMetadata(
        id="aud_seed_02",
        call_id="call_seed_02",
        customer_id="cust_seed_02",
        consent_permitted=True,
        language=Language.TA,
        duration_ms=1500,
        mime_type="audio/wav",
        filename=wav2.name,
        url="/api/audio/aud_seed_02",
        transcript_excerpt="எங்கள் மருத்துவமனைக்கு தமிழ் AI குரல் உதவியாளர் தேவை.",
        created_at=now - timedelta(days=1),
    )
    for aud in (aud1, aud2):
        adoc = aud.model_dump(mode="json")
        adoc["_id"] = aud.id
        await db_manager.collection("audio_samples").insert_one(adoc)

    customers = [
        CustomerDocument(
            id="cust_seed_01",
            name="Priya Venkatesh",
            phone="+91 98400 55112",
            email="priya@sunsphere.in",
            company="SunSphere Energy",
            preferred_language=Language.EN,
            requirements="Solar CRM automation & AI lead follow-up",
            budget=150000,
            budget_raw="₹1.5 lakhs",
            interest_level=InterestLevel.HIGH,
            purchase_intention="immediate",
            follow_up_availability="Tomorrow 11:00 AM",
            preferred_callback_time="Tomorrow 11:00 AM",
            qualification_status=QualificationStatus.QUALIFIED,
            lead_tier=LeadTier.HOT_LEAD,
            qualification_score=96,
            memory_notes=[
                "Interested in Solar CRM automation & AI lead follow-up",
                "Prefers morning callbacks between 10 AM - 12 PM",
                "Decision maker for Chennai & Coimbatore branches",
            ],
            total_calls=2,
            last_call_id="call_seed_01",
            last_call_at=now - timedelta(days=2),
            created_at=now - timedelta(days=7),
            updated_at=now - timedelta(days=2),
        ),
        CustomerDocument(
            id="cust_seed_02",
            name="தமிழ்ச்செல்வன் முருகன் (Tamilselvan)",
            phone="+91 94430 77889",
            email="tamil@kauverycare.in",
            company="Kauvery Care Clinic",
            preferred_language=Language.TA,
            requirements="Tamil AI appointment voice bot for clinic",
            budget=120000,
            budget_raw="1.2 லட்சம்",
            interest_level=InterestLevel.HIGH,
            purchase_intention="immediate",
            follow_up_availability="Tomorrow 4:00 PM",
            preferred_callback_time="Tomorrow 4:00 PM",
            qualification_status=QualificationStatus.QUALIFIED,
            lead_tier=LeadTier.HOT_LEAD,
            qualification_score=92,
            memory_notes=[
                "Prefers TA communication",
                "Needs Tamil appointment booking & reminder calls",
            ],
            total_calls=1,
            last_call_id="call_seed_02",
            last_call_at=now - timedelta(days=1),
            created_at=now - timedelta(days=3),
            updated_at=now - timedelta(days=1),
        ),
        CustomerDocument(
            id="cust_seed_03",
            name="Karthikeyan Balasubramanian",
            phone="+91 98841 22019",
            email="karthik@madrasretail.com",
            company="Madras Retail Hub",
            preferred_language=Language.EN,
            requirements="Mobile app for B2B wholesale ordering",
            budget=85000,
            budget_raw="₹85,000",
            interest_level=InterestLevel.MEDIUM,
            purchase_intention="short_term",
            follow_up_availability="Friday 3:00 PM",
            preferred_callback_time="Friday 3:00 PM",
            qualification_status=QualificationStatus.WARM,
            lead_tier=LeadTier.WARM_LEAD,
            qualification_score=74,
            memory_notes=[
                "Switched requirement from Website to Mobile App",
            ],
            requirement_history=[
                ChangeLogEntry(
                    field="requirements",
                    old_value="Wholesale website portal",
                    new_value="Mobile app for B2B wholesale ordering",
                    reason="Customer updated requirements mid-call",
                    call_id="call_seed_03",
                    timestamp=now - timedelta(hours=18),
                )
            ],
            total_calls=1,
            last_call_id="call_seed_03",
            last_call_at=now - timedelta(hours=18),
            created_at=now - timedelta(days=2),
            updated_at=now - timedelta(hours=18),
        ),
        CustomerDocument(
            id="cust_seed_04",
            name="Sathish Kumar",
            phone="+91 97900 11220",
            preferred_language=Language.EN,
            requirements="Basic landing page",
            budget=8000,
            budget_raw="₹8,000",
            interest_level=InterestLevel.LOW,
            purchase_intention="none",
            qualification_status=QualificationStatus.DISQUALIFIED,
            lead_tier=LeadTier.COLD_LEAD,
            qualification_score=28,
            memory_notes=["Budget below minimum threshold"],
            total_calls=1,
            last_call_id="call_seed_04",
            last_call_at=now - timedelta(hours=10),
            created_at=now - timedelta(days=1),
            updated_at=now - timedelta(hours=10),
        ),
    ]
    for c in customers:
        cdoc = c.model_dump(mode="json")
        cdoc["_id"] = c.id
        await cust_col.insert_one(cdoc)

    calls = [
        CallRecord(
            id="call_seed_01",
            customer_id="cust_seed_01",
            customer_name="Priya Venkatesh",
            customer_phone="+91 98400 55112",
            language=Language.EN,
            status=CallStatus.COMPLETED,
            outcome=CallOutcome.QUALIFIED_LEAD,
            duration_seconds=142,
            started_at=now - timedelta(days=2),
            ended_at=now - timedelta(days=2) + timedelta(seconds=142),
            transcript=[
                TranscriptTurn(
                    id="t1",
                    speaker="agent",
                    text="Hello! Welcome to Grownest AI Solutions. May I know your name and how we can help?",
                    language=Language.EN,
                ),
                TranscriptTurn(
                    id="t2",
                    speaker="customer",
                    text="Hi, I'm Priya Venkatesh from SunSphere Energy. We need Solar CRM automation and AI voice follow-ups.",
                    language=Language.EN,
                    intent="provide_information",
                ),
                TranscriptTurn(
                    id="t3",
                    speaker="customer",
                    text="Our budget is ₹1.5 lakhs and we want to launch quickly. Call tomorrow 11 AM.",
                    language=Language.EN,
                    intent="provide_information",
                ),
            ],
            summary="Qualified Enterprise Lead for Priya Venkatesh (SunSphere Energy). Solar CRM + AI voice follow-up, ₹1.5L budget, high interest.",
            extracted_data=ExtractedCallState(
                name="Priya Venkatesh",
                phone="+91 98400 55112",
                requirements="Solar CRM automation & AI lead follow-up",
                budget=150000,
                budget_raw="₹1.5 lakhs",
                interest_level=InterestLevel.HIGH,
                preferred_callback_time="Tomorrow 11:00 AM",
            ),
            qualification_result=QualificationResult(
                status=QualificationStatus.QUALIFIED,
                lead_tier=LeadTier.HOT_LEAD,
                score=96,
                matched_rule_id="rule_enterprise_b2b",
                matched_rule_name="Standard Growth & AI Lead Rule",
                reasons=["Budget ₹150,000 meets minimum ₹50,000", "Interest level 'high' matches rule target"],
            ),
            audio_consent_permitted=True,
            permitted_audio_samples=[aud1],
            ai_mode="demo_rule_engine",
        ),
        CallRecord(
            id="call_seed_02",
            customer_id="cust_seed_02",
            customer_name="தமிழ்ச்செல்வன் முருகன் (Tamilselvan)",
            customer_phone="+91 94430 77889",
            language=Language.TA,
            language_switches=[{"from": "en", "to": "ta", "trigger": "voice_command"}],
            status=CallStatus.COMPLETED,
            outcome=CallOutcome.QUALIFIED_LEAD,
            duration_seconds=168,
            started_at=now - timedelta(days=1),
            ended_at=now - timedelta(days=1) + timedelta(seconds=168),
            transcript=[
                TranscriptTurn(
                    id="t2_1",
                    speaker="agent",
                    text="Hello! Welcome to Grownest AI Solutions. How can we help today?",
                    language=Language.EN,
                ),
                TranscriptTurn(
                    id="t2_2",
                    speaker="customer",
                    text="தமிழில் பேசுங்கள். என் பெயர் தமிழ்ச்செல்வன், எண் 9443077889.",
                    language=Language.TA,
                    event_type=TurnEventType.LANGUAGE_SWITCH,
                    intent="language_switch",
                ),
                TranscriptTurn(
                    id="t2_3",
                    speaker="agent",
                    text="நிச்சயமாக! இனி தமிழில் பேசலாம். உங்கள் வணிகத்திற்கு எந்த மாதிரியான AI தீர்வு தேவை?",
                    english_gloss="Certainly! Let's continue in Tamil. What AI solution do you need?",
                    language=Language.TA,
                    event_type=TurnEventType.LANGUAGE_SWITCH,
                ),
                TranscriptTurn(
                    id="t2_4",
                    speaker="customer",
                    text="எங்கள் மருத்துவமனைக்கு தமிழ் AI குரல் உதவியாளர் தேவை. பட்ஜெட் 1.2 லட்சம், நாளை மாலை 4 மணிக்கு அழைக்கவும்.",
                    language=Language.TA,
                    intent="provide_information",
                ),
            ],
            summary="Qualified Lead in Tamil after EN->TA switch. Tamil AI voice assistant for Kauvery Care Clinic, ₹1.2L budget.",
            extracted_data=ExtractedCallState(
                name="தமிழ்ச்செல்வன் முருகன் (Tamilselvan)",
                phone="+91 94430 77889",
                requirements="Tamil AI appointment voice bot for clinic",
                budget=120000,
                budget_raw="1.2 லட்சம்",
                interest_level=InterestLevel.HIGH,
                preferred_callback_time="Tomorrow 4:00 PM",
            ),
            qualification_result=QualificationResult(
                status=QualificationStatus.QUALIFIED,
                lead_tier=LeadTier.HOT_LEAD,
                score=92,
                matched_rule_id="rule_enterprise_b2b",
                matched_rule_name="Standard Growth & AI Lead Rule",
                reasons=["Budget ₹120,000 meets minimum ₹50,000", "High interest"],
            ),
            audio_consent_permitted=True,
            permitted_audio_samples=[aud2],
            ai_mode="demo_rule_engine",
        ),
        CallRecord(
            id="call_seed_03",
            customer_id="cust_seed_03",
            customer_name="Karthikeyan Balasubramanian",
            customer_phone="+91 98841 22019",
            language=Language.EN,
            status=CallStatus.COMPLETED,
            outcome=CallOutcome.FOLLOW_UP_SCHEDULED,
            duration_seconds=118,
            started_at=now - timedelta(hours=18),
            ended_at=now - timedelta(hours=18) + timedelta(seconds=118),
            interruption_count=1,
            silence_count=1,
            recovery_count=1,
            transcript=[
                TranscriptTurn(
                    id="t3_1",
                    speaker="customer",
                    text="Wait, actually change my requirement from a website to a B2B mobile app.",
                    language=Language.EN,
                    event_type=TurnEventType.INTERRUPTION,
                ),
                TranscriptTurn(
                    id="t3_2",
                    speaker="system",
                    text="[Silence detected #1 — no user speech within timeout]",
                    language=Language.EN,
                    event_type=TurnEventType.SILENCE,
                ),
                TranscriptTurn(
                    id="t3_3",
                    speaker="customer",
                    text="Sorry, back now. Budget ₹85,000, medium interest, call Friday 3 PM.",
                    language=Language.EN,
                    event_type=TurnEventType.RECOVERY,
                ),
            ],
            summary="Follow-up scheduled. Handled requirement change (Website -> Mobile App), 1 interruption, and 1 silence recovery.",
            extracted_data=ExtractedCallState(
                name="Karthikeyan Balasubramanian",
                phone="+91 98841 22019",
                requirements="Mobile app for B2B wholesale ordering",
                budget=85000,
                interest_level=InterestLevel.MEDIUM,
                preferred_callback_time="Friday 3:00 PM",
            ),
            qualification_result=QualificationResult(
                status=QualificationStatus.WARM,
                lead_tier=LeadTier.WARM_LEAD,
                score=74,
                matched_rule_id="rule_enterprise_b2b",
                matched_rule_name="Standard Growth & AI Lead Rule",
                reasons=["Budget ₹85,000 meets threshold", "Medium interest"],
            ),
            ai_mode="demo_rule_engine",
        ),
        CallRecord(
            id="call_seed_04",
            customer_id="cust_seed_04",
            customer_name="Sathish Kumar",
            customer_phone="+91 97900 11220",
            language=Language.EN,
            status=CallStatus.COMPLETED,
            outcome=CallOutcome.NOT_INTERESTED,
            duration_seconds=64,
            started_at=now - timedelta(hours=10),
            ended_at=now - timedelta(hours=10) + timedelta(seconds=64),
            transcript=[
                TranscriptTurn(
                    id="t4_1",
                    speaker="customer",
                    text="My budget is only ₹8,000 and I'm not interested in custom AI.",
                    language=Language.EN,
                    event_type=TurnEventType.SPEECH,
                )
            ],
            summary="Disqualified lead: budget ₹8,000 below rule minimum and low interest.",
            extracted_data=ExtractedCallState(
                name="Sathish Kumar",
                phone="+91 97900 11220",
                requirements="Basic landing page",
                budget=8000,
                interest_level=InterestLevel.LOW,
            ),
            qualification_result=QualificationResult(
                status=QualificationStatus.DISQUALIFIED,
                lead_tier=LeadTier.COLD_LEAD,
                score=28,
                matched_rule_id="rule_enterprise_b2b",
                matched_rule_name="Standard Growth & AI Lead Rule",
                reasons=["Budget ₹8,000 is below minimum ₹50,000", "Interest level is low"],
            ),
            ai_mode="demo_rule_engine",
        ),
        CallRecord(
            id="call_seed_05",
            customer_name="Unknown Caller",
            customer_phone="+91 90000 12345",
            language=Language.EN,
            status=CallStatus.FAILED,
            outcome=CallOutcome.FAILED_SILENCE,
            failure_reason="Customer unresponsive after 3 silence retries",
            duration_seconds=42,
            started_at=now - timedelta(hours=4),
            ended_at=now - timedelta(hours=4) + timedelta(seconds=42),
            silence_count=3,
            retry_count=3,
            transcript=[
                TranscriptTurn(
                    id="t5_1",
                    speaker="agent",
                    text="Hello! Welcome to Grownest AI Solutions. May I know your name?",
                    language=Language.EN,
                ),
                TranscriptTurn(
                    id="t5_2",
                    speaker="system",
                    text="[Silence detected #3 — max retries reached]",
                    language=Language.EN,
                    event_type=TurnEventType.SILENCE,
                ),
            ],
            summary="Call failed due to repeated silence after 3 retry prompts.",
            qualification_result=QualificationResult(
                status=QualificationStatus.PENDING,
                lead_tier=LeadTier.COLD_LEAD,
                score=0,
                missing_fields=["name", "phone", "requirements", "budget"],
            ),
            ai_mode="demo_rule_engine",
        ),
    ]
    for call in calls:
        cdoc = call.model_dump(mode="json")
        cdoc["_id"] = call.id
        await db_manager.collection("calls").insert_one(cdoc)
