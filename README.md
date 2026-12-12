# Grownest AI Voice Agent — Conversational Workflow & Automation Platform

An enterprise-grade, full-stack **AI-powered bilingual (English & Tamil) voice agent and conversational workflow management system** built with **React + TypeScript + Tailwind CSS**, **Python FastAPI**, **MongoDB**, and **Google Gemini AI**.

> **Demo vs Live External Integrations:** When `GEMINI_API_KEY`, `MONGODB_URI`, or telephony/WhatsApp provider credentials are not configured, the application runs in a clearly labelled **Demo Mode** backed by a local JSON-persisted MongoDB-compatible store (`backend/data/demo_db.json`) and a bilingual NLU fallback engine. Real external WhatsApp/telephony calls require configuring your provider credentials in `backend/.env`.

---

## Main Features

- **Enterprise SaaS Dashboard**: Deep navy & royal purple command center showing Total Calls, Successful Calls, Failed Calls, Qualified Leads (Hot / Warm / Cold), Conversion Rate, Avg Call Duration, charts, and Recent Customer Interactions.
- **Interactive AI Voice Agent**:
  - Simulated **Inbound & Outbound** voice calls and **WhatsApp Workflow (Demo)** channel.
  - Real-time **Idle / Listening / Processing / Speaking / Retrying** states with voice activity indicators.
  - Browser-native **Speech-to-Text (STT)** and **Text-to-Speech (TTS)** in **English** and **Tamil (தமிழ்)** with mid-call language switching.
  - **Barge-In Interruptions**, **Configurable Silence Retries & Recovery**, **API Failure Fallback**, **Changing Requirements**, **Contradiction Clarification**, **Repeated Question Detection**, and **Off-Topic Steering**.
  - Explicit consent-gated audio sample recording (`403 Forbidden` if consent is not permitted).
- **Customer Management (CRM & Cross-Call Memory)**: View, add, update, search, and delete customer records with persistent memory notes, requirement/budget change logs, and Hot/Warm/Cold tiers.
- **Call History & Conversation History**: Filterable call logs with failure reasons, plus a dedicated split-pane **Conversation History** viewer differentiating customer messages, AI responses, and system events.
- **Analytics**: Call duration trends, successful vs failed calls, Hot/Warm/Cold qualification breakdown, failure reasons, language usage, and interest levels.
- **Configurable Settings**: Customize lead qualification criteria (Hot/Warm thresholds & custom rules), supported languages, TTS/channel preferences, silence retry counts, and conversation behaviors.
- **18 Automated Test Scenarios**: Executable via `pytest` and one-click inside the **Test Scenarios (18)** UI page.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons, Web Speech API (`SpeechRecognition` & `speechSynthesis`), `MediaRecorder` API
- **Backend**: Python, FastAPI, Pydantic v2, Uvicorn, Motor (async MongoDB driver), Google GenAI SDK (`google-genai`)
- **Database**: MongoDB (with automatic JSON-persisted `DemoDatabase` fallback)
- **Testing**: `pytest`, FastAPI `TestClient`, TypeScript (`tsc -b`), Vite build

---

## Folder Structure

```text
Grownest_AI_Voice_Agent/
├── backend/
│   ├── app/
│   │   ├── config.py
│   │   ├── database.py               # MongoDB + JSON-persisted DemoDatabase fallback
│   │   ├── main.py                   # FastAPI entrypoint
│   │   ├── models/schemas.py         # Pydantic schemas & document models
│   │   ├── routes/                   # system, customers, calls, voice_agent, rules, settings, analytics, audio, scenarios
│   │   └── services/                 # gemini_service, conversation_engine, qualification_service, speech_service, seed_service
│   ├── tests/
│   │   └── test_api_and_scenarios.py # Automated API & 18-scenario test suite
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/               # Layout, StatusBadge, CallDetailModal
│   │   ├── pages/                    # Dashboard, VoiceAgent, Customers, CallHistory, ConversationHistory, Analytics, Scenarios, Settings
│   │   ├── services/api.ts
│   │   ├── types/index.ts
│   │   └── utils/speech.ts
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── ARCHITECTURE.md               # Conversation flow architecture & Mermaid diagrams
│   ├── API_REFERENCE.md              # Endpoint reference summary
│   ├── TEST_SCENARIOS.md             # 18 test scenarios & expected results
│   └── DEMO_VIDEO_GUIDE.md           # Step-by-step live demo recording script
└── README.md
```

---

## Setup & Installation

### 1. Environment Variables Setup

Copy `backend/.env.example` to `backend/.env` and configure your credentials (optional — omit to use Demo Mode):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash

MONGODB_URI=mongodb://localhost:27017
MONGODB_DB_NAME=grownest_voice_agent

DEMO_MODE=false
MAX_SILENCE_RETRIES=3
SILENCE_TIMEOUT_SECONDS=10
```

Optionally copy `frontend/.env.example` to `frontend/.env` (leave `VITE_API_URL` empty to use the Vite `/api` proxy).

### 2. Backend Setup & Startup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- **API Documentation (Swagger UI)**: `http://127.0.0.1:8000/docs`
- **System Status Endpoint**: `http://127.0.0.1:8000/api/system/status`

### 3. Frontend Setup & Startup

```powershell
cd frontend
npm install
npm run dev
```

- **Web App URL**: `http://127.0.0.1:5173` (use Chrome or Edge for full Web Speech STT/TTS support)

---

## Database & Demo Mode Instructions

- **MongoDB Mode**: When a MongoDB instance is reachable at `MONGODB_URI` and `DEMO_MODE=false`, all collections (`customers`, `calls`, `qualification_rules`, `settings`, `audio_samples`) persist directly in MongoDB.
- **Demo Mode**: If MongoDB is offline or `GEMINI_API_KEY` is unset, the top navigation bar displays **Demo Mode Active**. All customer updates, calls, transcripts, rules, and settings persist locally in `backend/data/demo_db.json`.

---

## Test Execution Instructions

Run the automated backend & 18-scenario verification suite:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests/test_api_and_scenarios.py -v
```

You can also run all 18 scenarios directly inside the browser under **Test Scenarios (18)**.

---

## Documentation & Deliverables

- [Conversation Flow Architecture](docs/ARCHITECTURE.md)
- [API Endpoint Reference](docs/API_REFERENCE.md)
- [18 Test Scenarios](docs/TEST_SCENARIOS.md)
- [Demo Video Recording Guide](docs/DEMO_VIDEO_GUIDE.md)
