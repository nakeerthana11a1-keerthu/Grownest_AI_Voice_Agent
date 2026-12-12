# Demo Video Recording Guide — Grownest AI Voice Agent

> **Note:** This is a step-by-step live demonstration & recording script. No pre-recorded video file is bundled in the repository.

## Pre-Recording Checklist
1. Start the FastAPI backend (`uvicorn app.main:app --host 127.0.0.1 --port 8000`) and React frontend (`npm run dev`).
2. Open `http://localhost:5173` in Google Chrome or Microsoft Edge (recommended for Web Speech STT/TTS).
3. Confirm the **Demo Mode Active** (or **Live Gemini + MongoDB**) status pill is visible in the top header.

## Recommended 4-Minute Walkthrough Script

### Part 1: Executive Dashboard & Analytics (0:00 – 0:45)
- Show the **Dashboard** KPI cards (Total Calls, Successful Calls, Failed Calls, Qualified Leads, Conversion Rate, Avg Call Duration).
- Point out the **Hot / Warm / Cold Lead** breakdown, Call Performance trend chart, and Recent Customer Interactions panel.
- Open **Analytics** briefly to highlight Call Duration Trends, Failure Reasons, and Language Usage charts.

### Part 2: Successful Bilingual Conversation & Language Switching (0:45 – 2:00)
- Navigate to **AI Voice Agent**.
- Keep **Inbound (Demo)** and **Voice Agent** selected, enable **Voice TTS Output**, and click **Start Conversation**.
- Use the microphone or quick chips to send `"Hi, my name is Arjun Mehta and my phone number is 9840123456."`
- Click **தமிழ் (Tamil)** mid-call (or say `"Speak in Tamil please"`) and show the agent switching smoothly to Tamil while keeping Arjun's name and phone number in the **Live Lead Qualification** panel.
- Complete requirements, ₹1.5L budget, high interest, and callback time; show the **Hot Lead** badge and click **Stop & Summarize**.

### Part 3: Failed Conversation Handling & Recovery (2:00 – 3:00)
- Start a new session, send a partial intro, then click **Silence (0/3)** three times (or enable Auto Silence Timer) to demonstrate progressive retry prompts ending in `failed_silence` with a logged `failure_reason`.
- Start another session and demonstrate **Interrupt** (barge-in) + **API Failure** recovery showing context preservation without losing customer details.

### Part 4: Customer Memory, Call History, Settings & 18 Scenarios (3:00 – 4:00)
- Open **Customers** to show Arjun Mehta's newly saved record, memory notes, and edit/update modal.
- Open **Conversation History** and **Call History** to inspect full differentiated transcripts and failure reasons.
- Open **Settings** to demonstrate live configurable Hot/Warm lead thresholds, retry settings, and qualification rules.
- Open **Test Scenarios (18)** and click **Run All 18 Scenarios** to show `18 / 18 Passed`.
