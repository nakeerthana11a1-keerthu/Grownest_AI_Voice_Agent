import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Play,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Timer,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api, formatCurrencyINR } from '../services/api';
import type {
  AgentSettings,
  CallDirection,
  InterestLevel,
  Language,
  QualificationResult,
  QualificationRule,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<AgentSettings | null>(null);
  const [rules, setRules] = useState<QualificationRule[]>([]);
  const [savedMsg, setSavedMsg] = useState('');
  const [showCreateRule, setShowCreateRule] = useState(false);

  const [newRule, setNewRule] = useState({
    name: '',
    description: '',
    priority: 3,
    min_budget: 75000,
    min_score_threshold: 65,
    require_callback_time: false,
    required_interest_levels: ['high', 'medium'] as InterestLevel[],
  });

  const [simState, setSimState] = useState({
    name: 'Test Lead',
    phone: '9840123456',
    requirements: 'AI Voice Agent',
    budget: 90000,
    interest_level: 'high' as InterestLevel,
    preferred_callback_time: 'Tomorrow 11 AM',
  });
  const [simResult, setSimResult] = useState<QualificationResult | null>(null);

  const loadAll = async () => {
    const [cfg, rList] = await Promise.all([api.getSettings(), api.listRules()]);
    setSettings(cfg);
    setRules(rList);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSettings = async () => {
    if (!settings) return;
    const updated = await api.updateSettings(settings);
    setSettings(updated);
    setSavedMsg('Settings saved and active across all conversations.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleResetSettings = async () => {
    const reset = await api.resetSettings();
    setSettings(reset);
    setSavedMsg('Settings restored to defaults.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const toggleSupportedLang = (lang: Language) => {
    if (!settings) return;
    const exists = settings.supported_languages.includes(lang);
    const next = exists
      ? settings.supported_languages.filter((l) => l !== lang)
      : [...settings.supported_languages, lang];
    if (next.length === 0) return;
    setSettings({ ...settings, supported_languages: next });
  };

  const toggleRule = async (rule: QualificationRule) => {
    await api.updateRule(rule.id, { enabled: !rule.enabled });
    loadAll();
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRule.name.trim()) return;
    await api.createRule({ ...newRule, enabled: true });
    setShowCreateRule(false);
    setNewRule({
      name: '',
      description: '',
      priority: 3,
      min_budget: 75000,
      min_score_threshold: 65,
      require_callback_time: false,
      required_interest_levels: ['high', 'medium'],
    });
    loadAll();
  };

  const handleDeleteRule = async (id: string) => {
    await api.deleteRule(id);
    loadAll();
  };

  const runSimulation = async () => {
    const res = await api.evaluateLead({
      name: simState.name || null,
      phone: simState.phone || null,
      requirements: simState.requirements || null,
      budget: Number(simState.budget) || 0,
      interest_level: simState.interest_level,
      preferred_callback_time: simState.preferred_callback_time || null,
    });
    setSimResult(res);
  };

  return (
    <div className="space-y-6">
      {/* Header & Save Bar */}
      <div className="ai-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-sky-100/75 via-indigo-50/75 to-violet-100/75">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Voice Agent, Language, Retry & Lead Qualification Settings
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Changes persist to the backend database and apply immediately to live conversations.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {savedMsg && (
            <span className="text-xs font-semibold text-teal-800 bg-teal-100/90 border border-teal-300 px-3 py-1.5 rounded-full">
              {savedMsg}
            </span>
          )}
          <button
            onClick={handleResetSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-white/85 text-xs font-semibold text-slate-700 hover:bg-white transition"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            onClick={handleSaveSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:brightness-110 text-white text-xs font-semibold shadow-sm transition"
          >
            <Save className="h-3.5 w-3.5" /> Save Settings
          </button>
        </div>
      </div>

      {/* Configurable Agent Settings Grid */}
      {settings && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Supported Languages */}
          <div className="ai-card ai-card-hover rounded-2xl p-5 space-y-3">
            <div className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-sky-100 text-blue-600">
                <Globe className="h-4 w-4" />
              </span>
              Supported Languages
            </div>
            <div className="space-y-2.5 text-xs text-slate-700">
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-sky-50/80 border border-sky-200/70">
                <span>English (en-IN / en-US)</span>
                <input
                  type="checkbox"
                  checked={settings.supported_languages.includes('en')}
                  onChange={() => toggleSupportedLang('en')}
                  className="accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-violet-50/80 border border-violet-200/70">
                <span>Tamil (தமிழ் • ta-IN)</span>
                <input
                  type="checkbox"
                  checked={settings.supported_languages.includes('ta')}
                  onChange={() => toggleSupportedLang('ta')}
                  className="accent-violet-600"
                />
              </label>
              <div>
                <label className="text-slate-600 font-medium block mb-1">Default Greeting Language</label>
                <select
                  value={settings.default_language}
                  onChange={(e) =>
                    setSettings({ ...settings, default_language: e.target.value as Language })
                  }
                  className="ai-input w-full rounded-xl px-3 py-2"
                >
                  <option value="en">English</option>
                  <option value="ta">Tamil (தமிழ்)</option>
                </select>
              </div>
              <label className="flex items-center justify-between pt-1">
                <span>Allow Mid-Call Language Switching</span>
                <input
                  type="checkbox"
                  checked={settings.allow_mid_call_language_switch}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      allow_mid_call_language_switch: e.target.checked,
                    })
                  }
                  className="accent-blue-600"
                />
              </label>
            </div>
          </div>

          {/* Voice-Agent Preferences */}
          <div className="ai-card ai-card-hover rounded-2xl p-5 space-y-3">
            <div className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-teal-100 text-teal-700">
                <Volume2 className="h-4 w-4" />
              </span>
              Voice-Agent Preferences
            </div>
            <div className="space-y-2.5 text-xs text-slate-700">
              <div>
                <label className="text-slate-600 font-medium block mb-1">Default Call Direction</label>
                <select
                  value={settings.default_call_direction}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      default_call_direction: e.target.value as CallDirection,
                    })
                  }
                  className="ai-input w-full rounded-xl px-3 py-2"
                >
                  <option value="inbound">Inbound (Demo)</option>
                  <option value="outbound">Outbound (Demo)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-600 font-medium block mb-1">
                  TTS Speech Rate ({settings.tts_speech_rate}x)
                </label>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.1}
                  value={settings.tts_speech_rate}
                  onChange={(e) =>
                    setSettings({ ...settings, tts_speech_rate: Number(e.target.value) })
                  }
                  className="w-full accent-teal-600"
                />
              </div>
              <label className="flex items-center justify-between">
                <span>Enable TTS Audio Output by Default</span>
                <input
                  type="checkbox"
                  checked={settings.tts_enabled_by_default}
                  onChange={(e) =>
                    setSettings({ ...settings, tts_enabled_by_default: e.target.checked })
                  }
                  className="accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Enable WhatsApp Demo Workflow</span>
                <input
                  type="checkbox"
                  checked={settings.enable_whatsapp_demo_mode}
                  onChange={(e) =>
                    setSettings({ ...settings, enable_whatsapp_demo_mode: e.target.checked })
                  }
                  className="accent-teal-600"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Require Explicit Audio Consent</span>
                <input
                  type="checkbox"
                  checked={settings.require_audio_consent}
                  onChange={(e) =>
                    setSettings({ ...settings, require_audio_consent: e.target.checked })
                  }
                  className="accent-teal-600"
                />
              </label>
            </div>
          </div>

          {/* Retry, Conversation & Tier Thresholds */}
          <div className="ai-card ai-card-hover rounded-2xl p-5 space-y-3">
            <div className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-violet-100 text-violet-700">
                <Timer className="h-4 w-4" />
              </span>
              Retry & Conversation Settings
            </div>
            <div className="space-y-2.5 text-xs text-slate-700">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Silence Timeout (s)</label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={settings.silence_timeout_seconds}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        silence_timeout_seconds: Number(e.target.value),
                      })
                    }
                    className="ai-input w-full rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Max Silence Retries</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={settings.max_silence_retries}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        max_silence_retries: Number(e.target.value),
                      })
                    }
                    className="ai-input w-full rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Hot Lead Min Score</label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={settings.hot_lead_min_score}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        hot_lead_min_score: Number(e.target.value),
                      })
                    }
                    className="ai-input w-full rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-medium block mb-1">Warm Lead Min Score</label>
                  <input
                    type="number"
                    min={20}
                    max={85}
                    value={settings.warm_lead_min_score}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        warm_lead_min_score: Number(e.target.value),
                      })
                    }
                    className="ai-input w-full rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between pt-1">
                <span>Recall Cross-Call Customer Memory</span>
                <input
                  type="checkbox"
                  checked={settings.enable_customer_memory}
                  onChange={(e) =>
                    setSettings({ ...settings, enable_customer_memory: e.target.checked })
                  }
                  className="accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Clarify Contradictory Information</span>
                <input
                  type="checkbox"
                  checked={settings.enable_contradiction_clarification}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      enable_contradiction_clarification: e.target.checked,
                    })
                  }
                  className="accent-violet-600"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Lead Qualification Criteria Rules */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">Lead Qualification Criteria Rules</h3>
          <p className="text-xs text-slate-600">
            Configure budget thresholds, required slots, and scoring weights for Hot / Warm / Cold classification.
          </p>
        </div>
        <button
          onClick={() => setShowCreateRule((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-blue-600 hover:brightness-110 text-white text-xs font-semibold shadow-sm transition"
        >
          <Plus className="h-4 w-4" /> Add Qualification Rule
        </button>
      </div>

      {showCreateRule && (
        <form onSubmit={handleCreateRule} className="ai-card rounded-2xl p-5 space-y-4">
          <div className="text-sm font-bold text-[#0F172A]">Create Qualification Rule</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              required
              placeholder="Rule Name *"
              value={newRule.name}
              onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
              className="ai-input rounded-xl px-3 py-2"
            />
            <input
              type="number"
              placeholder="Min Budget (INR)"
              value={newRule.min_budget}
              onChange={(e) => setNewRule({ ...newRule, min_budget: Number(e.target.value) })}
              className="ai-input rounded-xl px-3 py-2"
            />
            <input
              type="number"
              placeholder="Score Threshold (0-100)"
              value={newRule.min_score_threshold}
              onChange={(e) =>
                setNewRule({ ...newRule, min_score_threshold: Number(e.target.value) })
              }
              className="ai-input rounded-xl px-3 py-2"
            />
            <input
              placeholder="Description"
              value={newRule.description}
              onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
              className="ai-input sm:col-span-2 rounded-xl px-3 py-2"
            />
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50/80 border border-indigo-200 text-slate-700">
              <input
                type="checkbox"
                checked={newRule.require_callback_time}
                onChange={(e) =>
                  setNewRule({ ...newRule, require_callback_time: e.target.checked })
                }
                className="accent-blue-600"
              />
              <span>Require Callback Time</span>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateRule(false)}
              className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-white/80 text-xs font-semibold text-slate-700 hover:bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 text-white text-xs font-semibold hover:brightness-110"
            >
              Save Rule
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className={`ai-card ai-card-hover rounded-2xl p-5 transition ${rule.enabled ? '' : 'opacity-60'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-white mt-0.5 shadow-sm">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#0F172A]">{rule.name}</h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-100/80 text-blue-700 border border-sky-200">
                        Priority #{rule.priority}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{rule.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleRule(rule)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                      rule.enabled
                        ? 'bg-teal-100/85 text-teal-800 border-teal-300'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    onClick={() => handleDeleteRule(rule.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-100/70"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-3 border-t border-indigo-100">
                <div>
                  <span className="text-slate-500 block">Min Budget</span>
                  <span className="font-bold text-teal-700">{formatCurrencyINR(rule.min_budget)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Min Score</span>
                  <span className="font-bold text-[#0F172A]">{rule.min_score_threshold}/100</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Target Interest</span>
                  <span className="font-semibold text-slate-700">
                    {rule.required_interest_levels.join(', ')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Weights (B/I/C/T)</span>
                  <span className="font-semibold text-slate-700">
                    {rule.weights.budget_weight}/{rule.weights.interest_weight}/
                    {rule.weights.completeness_weight}/{rule.weights.callback_weight}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Live Qualification Simulator */}
        <div className="ai-card rounded-2xl p-5 space-y-4 h-fit">
          <h3 className="text-sm font-bold text-[#0F172A]">Live Qualification Simulator</h3>
          <div className="space-y-2.5 text-xs">
            <div>
              <label className="text-slate-600 font-medium block mb-1">Budget (INR)</label>
              <input
                type="number"
                value={simState.budget}
                onChange={(e) => setSimState({ ...simState, budget: Number(e.target.value) })}
                className="ai-input w-full rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="text-slate-600 font-medium block mb-1">Interest Level</label>
              <select
                value={simState.interest_level}
                onChange={(e) =>
                  setSimState({ ...simState, interest_level: e.target.value as InterestLevel })
                }
                className="ai-input w-full rounded-xl px-3 py-2"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
            <div>
              <label className="text-slate-600 font-medium block mb-1">Phone Number</label>
              <input
                value={simState.phone}
                onChange={(e) => setSimState({ ...simState, phone: e.target.value })}
                className="ai-input w-full rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="text-slate-600 font-medium block mb-1">Callback Time</label>
              <input
                value={simState.preferred_callback_time}
                onChange={(e) =>
                  setSimState({ ...simState, preferred_callback_time: e.target.value })
                }
                className="ai-input w-full rounded-xl px-3 py-2"
              />
            </div>
          </div>

          <button
            onClick={runSimulation}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
          >
            <Play className="h-3.5 w-3.5" /> Test Lead Classification
          </button>

          {simResult && (
            <div className="rounded-xl bg-gradient-to-r from-sky-50/85 to-violet-50/85 border border-indigo-200 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <StatusBadge value={simResult.lead_tier || 'cold_lead'} />
                <StatusBadge value={simResult.status} />
                <span className="font-bold text-[#0F172A]">Score: {simResult.score}/100</span>
              </div>
              {simResult.reasons.map((r, i) => (
                <div key={i} className="flex items-start gap-1.5 text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
