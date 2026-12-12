# Test Scenarios Documentation (18 Scenarios)

All 18 scenarios are defined in `backend/app/services/seed_service.py`, evaluated in `backend/app/routes/scenarios.py`, executable from the **Test Scenarios (18)** page in the UI, and verified automatically via `pytest` in `backend/tests/test_api_and_scenarios.py`.

| ID | Scenario Title | Category | Key Expected Behavior & Assertions |
| :--- | :--- | :--- | :--- |
| `scen_01` | Happy Path — Qualified Enterprise Lead (English) | Successful Calls | Captures all 6 slots; `status == completed`, `qualification == qualified` (Hot Lead) |
| `scen_02` | Happy Path — Qualified Lead in Tamil (தமிழ்) | Successful Calls | Tamil greeting & intake (`language == ta`), extracts Tamil name & budget, `qualified` |
| `scen_03` | Mid-Call Language Switch: English → Tamil | Language Switching | Detects switch command, logs `language_switches >= 1`, continues in Tamil, `qualified` |
| `scen_04` | Mid-Call Language Switch: Tamil → English | Language Switching | Switches from Tamil to English mid-call and completes intake |
| `scen_05` | Customer Interruption (Barge-In) & Topic Pivot | Interruptions | Captures `interruption_count >= 1`, answers pricing question, completes intake |
| `scen_06` | Silence Detection → Retry → Successful Recovery | Silence & Recovery | Logs `silence_count >= 2`, issues gentle retries, logs `recovery_count >= 1` when caller returns |
| `scen_07` | Silence Detection → Max Retries → Failed Call | Failed Calls | Reaches 3 silences, ends with `status == failed`, `outcome == failed_silence`, sets `failure_reason` |
| `scen_08` | Returning Customer Memory Recall & Update | Customer Memory | Matches Priya Venkatesh by phone, loads `memory_used`, avoids re-asking known slots |
| `scen_09` | Changing Requirements Mid-Call (Website → Mobile App) | Changing Requirements | Logs `requirements_history >= 1`, updates requirement to mobile app, asks timeline/budget check |
| `scen_10` | Changing Budget Mid-Call (Upward Revision) | Changing Requirements | Updates budget from ₹40,000 to ₹110,000, logs history, qualifies lead |
| `scen_11` | Contradictory Info: Budget vs Enterprise Scope Conflict | Contradictions | Flags `contradictions >= 1` for ₹15k vs 50-seat enterprise, clarifies & resolves |
| `scen_12` | Contradictory Info: High Interest vs Sudden Disinterest | Contradictions | Flags interest contradiction, clarifies, finishes with `outcome == not_interested` |
| `scen_13` | Unrelated / Off-Topic Questions & Steering | Off-Topic Handling | Marks 2 off-topic turns (weather/cricket) and steers back to qualified completion |
| `scen_14` | Invalid / Incomplete Phone Validation & Recovery | Validation & Recovery | Rejects 4-digit phone (`9840`), requests 10-digit number, captures `9840998877` |
| `scen_15` | Disqualified Lead (Low Budget & Low Interest) | Failed / Disqualified | Classifies as `disqualified` (Cold Lead), `outcome == not_interested` |
| `scen_16` | Stress Test: Interruption + Language Switch + Silence Recovery | Combined Recovery | Exercises barge-in, EN→TA switch, silence retry & recovery in one session |
| `scen_17` | AI Encounters API / Service Failure & Graceful Recovery | API Failure & Recovery | Logs `API_ERROR` & `failure_reason`, preserves prior name/phone context, recovers cleanly |
| `scen_18` | Customer Repeats a Previous Question | Repeated Questions | Detects second pricing question (`REPEATED_QUESTION`), recaps concisely & completes |

## Running the Automated Suite

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests/test_api_and_scenarios.py -v
```
