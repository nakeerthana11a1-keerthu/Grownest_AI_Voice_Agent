# API Reference — Grownest AI Voice Agent

Base URL (local development): `http://127.0.0.1:8000`
Interactive Swagger / OpenAPI UI: `http://127.0.0.1:8000/docs`

---

## System
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service metadata & docs pointer |
| `GET` | `/api/system/status` | Runtime status (`demo_mode`, `database_mode`, `ai_mode`, supported languages) |

## Voice Agent & Conversations
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/agent/start` | Start an inbound/outbound voice or WhatsApp demo session (`customer_id`, `customer_phone`, `language`, `call_direction`, `channel`, `audio_consent_permitted`) |
| `POST` | `/api/agent/turn` | Process customer speech/text, interruption, silence, language switch, or simulated API failure (`call_id`, `user_text`, `event_type`, `requested_language`, `simulate_api_error`) |
| `POST` | `/api/agent/end` | Finalize call, evaluate lead qualification, generate summary, and sync customer memory |

## Customers (CRM & Memory)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/customers` | List/search customers (`search`, `status`, `language`) |
| `POST` | `/api/customers` | Create a new customer record |
| `GET` | `/api/customers/{customer_id}` | Get customer profile & memory |
| `GET` | `/api/customers/{customer_id}/calls` | List all past calls for a customer |
| `PATCH` | `/api/customers/{customer_id}` | Update customer record |
| `DELETE` | `/api/customers/{customer_id}` | Delete customer record |

## Call & Conversation History
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/calls` | List calls & conversation transcripts (`status`, `outcome`, `language`, `search`, `limit`) |
| `GET` | `/api/calls/{call_id}` | Get full call transcript, extracted slots, summary & audio metadata |
| `DELETE` | `/api/calls/{call_id}` | Delete call record |

## Settings & Lead Qualification Rules
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/settings` | Fetch persisted voice, language, retry, conversation & tier settings |
| `PATCH` | `/api/settings` | Update persisted agent settings |
| `POST` | `/api/settings/reset` | Restore default settings |
| `GET` | `/api/rules` | List configurable lead qualification rules |
| `POST` | `/api/rules` | Create a new qualification rule |
| `PATCH` | `/api/rules/{rule_id}` | Update or toggle a qualification rule |
| `DELETE` | `/api/rules/{rule_id}` | Delete a qualification rule |
| `POST` | `/api/rules/evaluate` | Simulate lead classification (`Hot Lead`, `Warm Lead`, `Cold Lead`) |

## Analytics & Audio Samples
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | Aggregated KPIs, Hot/Warm/Cold tiers, failure reasons, duration trends & resilience events |
| `GET` | `/api/audio` | List consent-permitted audio recordings |
| `POST` | `/api/audio/upload` | Upload audio clip (returns `403 Forbidden` unless `consent_permitted=true`) |
| `GET` | `/api/audio/{sample_id}` | Stream permitted audio file |

## Test Scenarios (18)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/scenarios` | List all 18 test conversation scenarios |
| `POST` | `/api/scenarios/{scenario_id}/run` | Execute a single scenario and verify assertions |
| `POST` | `/api/scenarios/run-all` | Execute all 18 scenarios end-to-end |
