import React from 'react';
import {
  AlertTriangle,
  AudioLines,
  Brain,
  CheckCircle2,
  Clock,
  Globe,
  MessageSquare,
  PhoneOff,
  RefreshCw,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type { CallRecord, TurnEventType } from '../types';
import { formatCurrencyINR, formatDuration } from '../services/api';
import { StatusBadge } from './StatusBadge';

const EVENT_BADGES: Record<TurnEventType, { label: string; cls: string }> = {
  speech: { label: 'Speech', cls: 'bg-slate-100 text-slate-600' },
  interruption: { label: 'Interruption', cls: 'bg-amber-100 text-amber-800' },
  silence: { label: 'Silence', cls: 'bg-rose-100 text-rose-700' },
  retry: { label: 'Retry Prompt', cls: 'bg-orange-100 text-orange-700' },
  recovery: { label: 'Recovered', cls: 'bg-teal-100 text-teal-800' },
  language_switch: { label: 'Lang Switch', cls: 'bg-sky-100 text-blue-700' },
  clarification: { label: 'Clarification', cls: 'bg-violet-100 text-violet-700' },
  contradiction: { label: 'Contradiction', cls: 'bg-rose-100 text-rose-800' },
  requirement_change: { label: 'Req Change', cls: 'bg-violet-100 text-violet-700' },
  off_topic: { label: 'Off-Topic', cls: 'bg-amber-100 text-amber-800' },
  repeated_question: { label: 'Repeated Q', cls: 'bg-violet-100 text-violet-700' },
  api_error: { label: 'API Error', cls: 'bg-rose-100 text-rose-800' },
  system: { label: 'System', cls: 'bg-slate-200 text-slate-700' },
};

export const CallDetailModal: React.FC<{
  call: CallRecord | null;
  onClose: () => void;
}> = ({ call, onClose }) => {
  if (!call) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-indigo-950/25 backdrop-blur-sm">
      <div className="h-full w-full max-w-3xl bg-gradient-to-b from-sky-50/95 via-indigo-50/95 to-violet-50/95 backdrop-blur-xl border-l border-white/90 shadow-2xl flex flex-col overflow-hidden text-[#0F172A]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-indigo-200/60 flex items-center justify-between bg-white/70 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-[#0F172A]">
                {call.customer_name || 'Voice Caller'}
              </h2>
              <StatusBadge value={call.status} />
              <StatusBadge value={call.outcome} />
              <StatusBadge value={call.qualification_result.lead_tier || 'cold_lead'} />
              <StatusBadge value={call.language} />
              <StatusBadge value={call.call_direction || 'inbound'} />
              <StatusBadge value={call.channel || 'voice'} />
            </div>
            <div className="text-xs text-slate-600 mt-1.5 flex items-center gap-3 flex-wrap">
              <span>ID: {call.id}</span>
              <span>Phone: {call.customer_phone || 'Not provided'}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-teal-600" /> {formatDuration(call.duration_seconds)}
              </span>
              <span>AI: {call.ai_mode}</span>
              {call.failure_reason && (
                <span className="text-rose-600 font-semibold">Failure: {call.failure_reason}</span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/80"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Summary */}
          <div className="ai-card rounded-2xl p-4 bg-gradient-to-r from-sky-50/85 via-violet-50/85 to-teal-50/85">
            <div className="text-xs font-bold uppercase tracking-wide text-blue-700 mb-1">
              Call Summary & Qualification
            </div>
            <p className="text-sm text-[#0F172A] leading-relaxed">
              {call.summary || 'No summary generated yet.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 items-center">
              <StatusBadge value={call.qualification_result.status} />
              <span className="text-xs font-semibold text-slate-700">
                Score: {call.qualification_result.score}/100
              </span>
              {call.qualification_result.matched_rule_name && (
                <span className="text-xs text-slate-500">
                  Rule: {call.qualification_result.matched_rule_name}
                </span>
              )}
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="ai-card p-3 rounded-xl">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 text-amber-500" /> Interruptions
              </div>
              <div className="text-lg font-bold text-[#0F172A] mt-0.5">{call.interruption_count}</div>
            </div>
            <div className="ai-card p-3 rounded-xl">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <PhoneOff className="h-3.5 w-3.5 text-rose-500" /> Silences / Retries
              </div>
              <div className="text-lg font-bold text-[#0F172A] mt-0.5">
                {call.silence_count} / {call.retry_count}
              </div>
            </div>
            <div className="ai-card p-3 rounded-xl">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <RefreshCw className="h-3.5 w-3.5 text-teal-600" /> Recoveries
              </div>
              <div className="text-lg font-bold text-[#0F172A] mt-0.5">{call.recovery_count}</div>
            </div>
            <div className="ai-card p-3 rounded-xl">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Globe className="h-3.5 w-3.5 text-blue-600" /> Lang Switches
              </div>
              <div className="text-lg font-bold text-[#0F172A] mt-0.5">
                {call.language_switches.length}
              </div>
            </div>
          </div>

          {/* Extracted Customer Info */}
          <div className="ai-card rounded-2xl p-4">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-3">Extracted Lead Profile</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Customer Name</span>
                <span className="font-medium text-[#0F172A]">{call.extracted_data.name || '—'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Phone Number</span>
                <span className="font-medium text-[#0F172A]">{call.extracted_data.phone || '—'}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-500 block">Requirements</span>
                <span className="font-medium text-[#0F172A]">
                  {call.extracted_data.requirements || '—'}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Budget</span>
                <span className="font-semibold text-teal-700">
                  {formatCurrencyINR(call.extracted_data.budget)}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Interest Level</span>
                <StatusBadge value={call.extracted_data.interest_level} />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Preferred Callback</span>
                <span className="font-medium text-[#0F172A]">
                  {call.extracted_data.preferred_callback_time || '—'}
                </span>
              </div>
            </div>

            {call.memory_used.length > 0 && (
              <div className="mt-4 pt-3 border-t border-indigo-100">
                <div className="text-xs font-semibold text-blue-700 flex items-center gap-1.5 mb-1.5">
                  <Brain className="h-3.5 w-3.5" /> Recalled Customer Memory
                </div>
                <ul className="list-disc list-inside text-xs text-slate-600 space-y-0.5">
                  {call.memory_used.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            {call.extracted_data.contradictions.length > 0 && (
              <div className="mt-4 pt-3 border-t border-indigo-100">
                <div className="text-xs font-semibold text-rose-700 flex items-center gap-1.5 mb-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Contradictions Flagged
                </div>
                <div className="space-y-2">
                  {call.extracted_data.contradictions.map((c, idx) => (
                    <div key={idx} className="text-xs rounded-lg bg-rose-50/90 border border-rose-200 p-2.5">
                      <div className="font-semibold text-rose-900">
                        {c.field}: {c.previous_claim} → {c.new_claim}
                      </div>
                      <div className="text-rose-700 mt-0.5">{c.clarification_question}</div>
                      {c.resolved && (
                        <div className="text-teal-700 font-medium mt-1 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> {c.resolution || 'Resolved'}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Permitted Audio Samples */}
          <div className="ai-card rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                <AudioLines className="h-4 w-4 text-teal-600" />
                Permitted Audio Samples
              </h3>
              <span className="text-xs text-slate-500">
                Consent: {call.audio_consent_permitted ? 'Permitted' : 'Not Permitted'}
              </span>
            </div>
            {call.permitted_audio_samples.length === 0 ? (
              <p className="text-xs text-slate-500">
                No audio clips recorded for this call (only saved when explicit recording consent is granted).
              </p>
            ) : (
              <div className="space-y-2.5">
                {call.permitted_audio_samples.map((aud) => (
                  <div
                    key={aud.id}
                    className="p-3 rounded-lg bg-sky-50/75 border border-sky-200 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 flex items-center gap-1.5">
                        <Volume2 className="h-3.5 w-3.5 text-blue-600" />
                        {aud.filename} ({aud.language.toUpperCase()})
                      </span>
                      <span className="text-teal-700 font-semibold">Consent Verified</span>
                    </div>
                    {aud.transcript_excerpt && (
                      <p className="text-xs text-slate-600 italic">"{aud.transcript_excerpt}"</p>
                    )}
                    <audio controls className="w-full h-9" src={aud.url} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Transcript */}
          <div className="ai-card rounded-2xl p-4">
            <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2 mb-3">
              <MessageSquare className="h-4 w-4 text-blue-600" />
              Full Call Transcript ({call.transcript.length} turns)
            </h3>
            <div className="space-y-3">
              {call.transcript.map((t) => {
                const badge = EVENT_BADGES[t.event_type] || EVENT_BADGES.speech;
                const isAgent = t.speaker === 'agent';
                const isSystem = t.speaker === 'system';
                return (
                  <div
                    key={t.id}
                    className={`rounded-xl p-3 text-sm border ${
                      isSystem
                        ? 'bg-slate-100/90 border-slate-200 text-slate-700'
                        : isAgent
                        ? 'bg-gradient-to-r from-violet-50/90 to-sky-50/90 border-indigo-200/80 text-[#0F172A]'
                        : 'bg-gradient-to-r from-teal-50/90 to-cyan-50/90 border-teal-200/80 text-[#0F172A]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        {isAgent ? 'Grownest AI Agent' : isSystem ? 'System Event' : 'Customer'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 uppercase">
                          {t.language}
                        </span>
                      </div>
                    </div>
                    <p className="text-[#0F172A] leading-relaxed">{t.text}</p>
                    {t.english_gloss && t.language === 'ta' && (
                      <p className="text-xs text-slate-500 mt-1 italic">EN gloss: {t.english_gloss}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
