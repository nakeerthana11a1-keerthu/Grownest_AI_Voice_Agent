import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  AudioLines,
  Brain,
  CheckCircle2,
  Globe,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Play,
  Send,
  ShieldAlert,
  Timer,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { api, formatCurrencyINR } from '../services/api';
import type {
  CallDirection,
  CallRecord,
  ChannelType,
  CustomerDocument,
  Language,
  ScenarioDefinition,
  TurnEventType,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';
import {
  createSpeechRecognition,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
} from '../utils/speech';

const QUICK_PHRASES: Record<Language, Array<{ label: string; text: string; event?: TurnEventType }>> = {
  en: [
    { label: 'Name & Phone', text: 'Hi, my name is Arjun Mehta and my phone number is 9840123456.' },
    { label: 'Project + ₹1.5L Budget', text: 'We need an AI voice agent and CRM web app. Budget is ₹1.5 lakhs, high interest.' },
    { label: 'Schedule Callback', text: 'Please call me back tomorrow at 11 AM.' },
    { label: 'Switch to Tamil', text: 'Speak in Tamil please. தமிழில் பேசுங்கள்.' },
    { label: 'Change Req → Mobile App', text: 'Actually, change that to a mobile app instead of a website.' },
    { label: 'Contradiction (₹10k Enterprise)', text: 'Our budget is ₹10,000 for 50 enterprise seats.' },
    { label: 'Off-Topic (Weather)', text: 'What is the weather like in Chennai today?' },
    { label: 'Repeat Pricing Q', text: 'How much does your AI voice agent cost?' },
  ],
  ta: [
    { label: 'பெயர் & எண்', text: 'வணக்கம், என் பெயர் கார்த்திக். என் தொலைபேசி எண் 9876543210.' },
    { label: 'தேவை & பட்ஜெட்', text: 'எங்களுக்கு AI குரல் உதவியாளர் மற்றும் CRM தேவை. பட்ஜெட் 1.5 லட்சம் ரூபாய்.' },
    { label: 'ஆர்வம் & அழைப்பு', text: 'மிகவும் விருப்பம் உள்ளது. நாளை காலை 10 மணிக்கு அழைக்கவும்.' },
    { label: 'Switch to English', text: 'Switch to English please.' },
  ],
};

export const VoiceAgentPage: React.FC<{
  initialCustomer?: CustomerDocument | null;
  initialScenario?: ScenarioDefinition | null;
  onClearInitial?: () => void;
}> = ({ initialCustomer, initialScenario, onClearInitial }) => {
  const [customers, setCustomers] = useState<CustomerDocument[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(initialCustomer?.id || '');
  const [language, setLanguage] = useState<Language>(
    initialScenario?.language || initialCustomer?.preferred_language || 'en'
  );
  const [callDirection, setCallDirection] = useState<CallDirection>('inbound');
  const [channel, setChannel] = useState<ChannelType>('voice');
  const [audioConsent, setAudioConsent] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [silenceTimerEnabled, setSilenceTimerEnabled] = useState(false);
  const [silenceCountdown, setSilenceCountdown] = useState(10);

  const [call, setCall] = useState<CallRecord | null>(null);
  const [inputText, setInputText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [loadedScenario, setLoadedScenario] = useState<ScenarioDefinition | null>(
    initialScenario || null
  );
  const [scenarioStepIdx, setScenarioStepIdx] = useState(0);

  const recognitionRef = useRef<ReturnType<typeof createSpeechRecognition>>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api.listCustomers().then(setCustomers).catch(() => {});
    api
      .getSettings()
      .then((cfg) => {
        if (!initialScenario && !initialCustomer) {
          setLanguage(cfg.default_language);
        }
        setCallDirection(cfg.default_call_direction);
        setTtsEnabled(cfg.tts_enabled_by_default);
        setSilenceCountdown(cfg.silence_timeout_seconds);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialCustomer) {
      setSelectedCustomerId(initialCustomer.id);
      setLanguage(initialCustomer.preferred_language);
    }
  }, [initialCustomer]);

  useEffect(() => {
    if (initialScenario) {
      setLoadedScenario(initialScenario);
      setScenarioStepIdx(0);
      setLanguage(initialScenario.language);
    }
  }, [initialScenario]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [call?.transcript.length]);

  useEffect(() => {
    if (!call || call.status !== 'in_progress' || !silenceTimerEnabled || isListening || isSpeaking || busy) {
      setSilenceCountdown(10);
      return;
    }
    const timer = window.setInterval(() => {
      setSilenceCountdown((prev) => {
        if (prev <= 1) {
          handleSimulateSilence();
          return 10;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [call?.id, call?.status, silenceTimerEnabled, isListening, isSpeaking, busy]);

  const speakAgentTurn = (text: string, lang: Language) => {
    if (!ttsEnabled || channel === 'whatsapp_demo') return;
    speakText(
      text,
      lang,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );
  };

  const startRecordingConsentClip = async (activeCall: CallRecord) => {
    if (!audioConsent || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (audioChunksRef.current.length === 0) return;
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const fd = new FormData();
        fd.append('call_id', activeCall.id);
        if (activeCall.customer_id) fd.append('customer_id', activeCall.customer_id);
        fd.append('consent_permitted', 'true');
        fd.append('language', activeCall.language);
        fd.append('duration_ms', String(Math.max(1000, blob.size)));
        fd.append('transcript_excerpt', 'Permitted live microphone recording sample');
        fd.append('file', blob, `voice_${activeCall.id}.webm`);
        try {
          await api.uploadAudioSample(fd);
          const refreshed = await api.getCall(activeCall.id);
          setCall(refreshed);
          setStatusNote('Permitted audio sample saved to call record.');
        } catch (err) {
          setStatusNote(err instanceof Error ? err.message : 'Audio upload error');
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
    } catch {
      setStatusNote('Mic recording unavailable (permission denied or no mic); text & STT simulation active.');
    }
  };

  const stopRecordingConsentClip = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
  };

  const handleStartCall = async () => {
    setBusy(true);
    setStatusNote('');
    try {
      const res = await api.startCall({
        customer_id: selectedCustomerId || null,
        customer_phone: loadedScenario?.returning_customer_phone || null,
        language,
        call_direction: callDirection,
        channel,
        audio_consent_permitted: audioConsent,
        scenario_id: loadedScenario?.id || null,
      });
      setCall(res.call);
      setLanguage(res.call.language);
      setScenarioStepIdx(0);
      speakAgentTurn(res.greeting_turn.text, res.call.language);
      if (audioConsent && channel === 'voice') {
        await startRecordingConsentClip(res.call);
      }
      onClearInitial?.();
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Failed to start call');
    } finally {
      setBusy(false);
    }
  };

  const sendTurn = async (
    text: string,
    eventType: TurnEventType = 'speech',
    requestedLang?: Language,
    simulateApiError = false
  ) => {
    if (!call || call.status !== 'in_progress') return;
    if (eventType !== 'silence' && !simulateApiError && !text.trim() && !requestedLang) return;

    setBusy(true);
    setSilenceCountdown(10);
    try {
      const res = await api.sendTurn({
        call_id: call.id,
        user_text: text,
        event_type: eventType,
        requested_language: requestedLang || null,
        simulate_api_error: simulateApiError,
      });
      setCall(res.call);
      setLanguage(res.call.language);
      setInputText('');
      setInterimText('');
      speakAgentTurn(res.agent_turn.text, res.call.language);
      if (res.call_ended) {
        stopRecordingConsentClip();
        setStatusNote(`Conversation ended: ${res.call.outcome.replace(/_/g, ' ')}`);
      }
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Turn failed');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLanguage = async (nextLang: Language) => {
    setLanguage(nextLang);
    if (call && call.status === 'in_progress') {
      const phrase =
        nextLang === 'ta' ? 'தமிழில் பேசுங்கள் (Switch to Tamil)' : 'Switch to English please.';
      await sendTurn(phrase, 'language_switch', nextLang);
    }
  };

  const handleInterruptAgent = async () => {
    stopSpeaking();
    setIsSpeaking(false);
    const interruptText =
      inputText.trim() ||
      (language === 'ta'
        ? 'நிறுத்துங்கள், முதலில் இதன் விலை எவ்வளவு என்று சொல்லுங்கள்?'
        : 'Wait—before you continue, how much does a voice AI project cost?');
    await sendTurn(interruptText, 'interruption');
  };

  const handleSimulateSilence = async () => {
    if (!call || call.status !== 'in_progress') return;
    await sendTurn('', 'silence');
  };

  const handleSimulateApiFailure = async () => {
    if (!call || call.status !== 'in_progress') return;
    await sendTurn(
      inputText.trim() || 'Checking integration options for our CRM',
      'api_error',
      undefined,
      true
    );
  };

  const handleEndCall = async () => {
    if (!call) return;
    stopSpeaking();
    stopListening();
    stopRecordingConsentClip();
    setBusy(true);
    try {
      const res = await api.endCall({ call_id: call.id });
      setCall(res.call);
      setStatusNote('Conversation finalized, summarized, and saved to customer memory.');
    } finally {
      setBusy(false);
    }
  };

  const startListening = () => {
    if (!isSpeechRecognitionSupported()) {
      setStatusNote('Web Speech Recognition is unavailable in this browser; use text or quick chips below.');
      return;
    }
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    }

    const rec = createSpeechRecognition(
      language,
      (text, isFinal) => {
        if (isFinal) {
          setInterimText('');
          sendTurn(text, isSpeaking ? 'interruption' : 'speech');
        } else {
          setInterimText(text);
        }
      },
      (err) => {
        setStatusNote(`Speech recognition notice: ${err}`);
        setIsListening(false);
      },
      () => setIsListening(false)
    );
    if (rec) {
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setSilenceCountdown(10);
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const runNextScenarioStep = async () => {
    if (!loadedScenario || !call || call.status !== 'in_progress') return;
    const step = loadedScenario.steps[scenarioStepIdx];
    if (!step) return;
    await sendTurn(
      step.user_text,
      step.event_type,
      step.requested_language || undefined,
      Boolean(step.simulate_api_error)
    );
    setScenarioStepIdx((prev) => prev + 1);
  };

  const activeCallRunning = call?.status === 'in_progress';
  const agentStateLabel = !call
    ? 'Idle'
    : !activeCallRunning
    ? 'Completed'
    : busy
    ? 'Processing'
    : isListening
    ? 'Listening'
    : isSpeaking
    ? 'Speaking'
    : call.retry_count > 0
    ? 'Retrying'
    : 'Listening / Ready';

  const latestAgentReply = [...(call?.transcript || [])]
    .reverse()
    .find((t) => t.speaker === 'agent');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left 2 cols: Voice Console & Transcript */}
      <div className="lg:col-span-2 space-y-4">
        {/* Call Controls Header */}
        <div className="ai-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                disabled={Boolean(activeCallRunning)}
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="ai-input rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-60"
              >
                <option value="">New Caller (Fresh Context)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    Returning: {c.name} ({c.phone})
                  </option>
                ))}
              </select>

              <select
                disabled={Boolean(activeCallRunning)}
                value={callDirection}
                onChange={(e) => setCallDirection(e.target.value as CallDirection)}
                className="ai-input rounded-xl px-2.5 py-2 text-xs font-semibold disabled:opacity-60"
              >
                <option value="inbound">Inbound (Demo)</option>
                <option value="outbound">Outbound (Demo)</option>
              </select>

              <select
                disabled={Boolean(activeCallRunning)}
                value={channel}
                onChange={(e) => setChannel(e.target.value as ChannelType)}
                className="ai-input rounded-xl px-2.5 py-2 text-xs font-semibold disabled:opacity-60"
              >
                <option value="voice">Voice Agent</option>
                <option value="whatsapp_demo">WhatsApp Workflow (Demo)</option>
              </select>

              <div className="inline-flex rounded-xl border border-indigo-200 p-0.5 bg-sky-50/80">
                <button
                  onClick={() => handleToggleLanguage('en')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    language === 'en'
                      ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  English
                </button>
                <button
                  onClick={() => handleToggleLanguage('ta')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    language === 'ta'
                      ? 'bg-gradient-to-r from-violet-600 to-teal-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  தமிழ் (Tamil)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!activeCallRunning ? (
                <button
                  onClick={handleStartCall}
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:brightness-110 text-white text-xs font-semibold shadow-md shadow-blue-600/25 disabled:opacity-50 transition"
                >
                  <PhoneCall className="h-4 w-4" />
                  {call ? 'Start New Session' : 'Start Conversation'}
                </button>
              ) : (
                <button
                  onClick={handleEndCall}
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-semibold shadow-md shadow-rose-500/20 hover:brightness-110 transition"
                >
                  <PhoneOff className="h-4 w-4" /> Stop & Summarize
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-indigo-100 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={ttsEnabled}
                onChange={(e) => {
                  setTtsEnabled(e.target.checked);
                  if (!e.target.checked) stopSpeaking();
                }}
                className="accent-blue-600"
              />
              {ttsEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-blue-600" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span>Voice TTS Output</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={audioConsent}
                disabled={Boolean(activeCallRunning)}
                onChange={(e) => setAudioConsent(e.target.checked)}
                className="accent-teal-600"
              />
              <AudioLines className="h-3.5 w-3.5 text-teal-600" />
              <span>Recording Consent Permitted</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={silenceTimerEnabled}
                onChange={(e) => setSilenceTimerEnabled(e.target.checked)}
                className="accent-violet-600"
              />
              <Timer className="h-3.5 w-3.5 text-violet-600" />
              <span>
                Auto Silence Timer {silenceTimerEnabled && activeCallRunning ? `(${silenceCountdown}s)` : ''}
              </span>
            </label>
          </div>
        </div>

        {/* Loaded Scenario Banner */}
        {loadedScenario && (
          <div className="ai-card rounded-2xl bg-gradient-to-r from-violet-100/80 to-sky-100/80 border-violet-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[#0F172A]">
                Loaded Scenario: {loadedScenario.title}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                {scenarioStepIdx < loadedScenario.steps.length
                  ? `Next Step (${scenarioStepIdx + 1}/${loadedScenario.steps.length}): "${
                      loadedScenario.steps[scenarioStepIdx].user_text || '[Silence Event]'
                    }"`
                  : 'All scenario steps sent — click Stop & Summarize to finalize.'}
              </div>
            </div>
            {activeCallRunning && scenarioStepIdx < loadedScenario.steps.length && (
              <button
                onClick={runNextScenarioStep}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-xs font-semibold shrink-0 hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5" /> Play Next Step
              </button>
            )}
          </div>
        )}

        {/* Voice Activity + AI Response Spotlight + Transcript */}
        <div className="ai-card rounded-2xl flex flex-col h-[560px] overflow-hidden">
          {/* Voice Activity Bar */}
          <div className="px-5 py-3.5 border-b border-indigo-200/60 bg-gradient-to-r from-sky-100/75 via-indigo-50/80 to-teal-100/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center">
                {(isListening || isSpeaking || busy) && (
                  <span className="absolute inset-0 rounded-full bg-cyan-400/50 animate-pulse-ring" />
                )}
                <div
                  className={`h-10 w-10 rounded-full flex items-center justify-center text-white shadow-md ${
                    busy
                      ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                      : isListening
                      ? 'bg-gradient-to-br from-teal-500 to-cyan-500'
                      : isSpeaking
                      ? 'bg-gradient-to-br from-blue-600 to-violet-600'
                      : activeCallRunning
                      ? 'bg-gradient-to-br from-blue-600 to-teal-500'
                      : 'bg-gradient-to-br from-slate-400 to-slate-500'
                  }`}
                >
                  {isListening ? <Mic className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#0F172A]">State: {agentStateLabel}</span>
                  {(isListening || isSpeaking) && (
                    <span className="inline-flex items-end gap-0.5 h-3.5">
                      <span className="w-0.5 h-full bg-teal-500 rounded animate-voice-bar" />
                      <span
                        className="w-0.5 h-full bg-blue-600 rounded animate-voice-bar"
                        style={{ animationDelay: '0.15s' }}
                      />
                      <span
                        className="w-0.5 h-full bg-violet-500 rounded animate-voice-bar"
                        style={{ animationDelay: '0.3s' }}
                      />
                      <span
                        className="w-0.5 h-full bg-rose-400 rounded animate-voice-bar"
                        style={{ animationDelay: '0.45s' }}
                      />
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-600">
                  {interimText
                    ? `Hearing: "${interimText}"`
                    : statusNote ||
                      `${channel === 'whatsapp_demo' ? 'WhatsApp Demo' : 'Voice'} • ${callDirection.toUpperCase()} mode`}
                </div>
              </div>
            </div>

            {activeCallRunning && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={handleInterruptAgent}
                  disabled={busy}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-100/85 text-amber-800 border border-amber-300/80 text-[11px] font-semibold hover:bg-amber-200/80 inline-flex items-center gap-1"
                >
                  <Zap className="h-3 w-3" /> Interrupt
                </button>
                <button
                  onClick={handleSimulateSilence}
                  disabled={busy}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-100/85 text-rose-700 border border-rose-300/80 text-[11px] font-semibold hover:bg-rose-200/80"
                >
                  Silence ({call.retry_count}/3)
                </button>
                <button
                  onClick={handleSimulateApiFailure}
                  disabled={busy}
                  className="px-2.5 py-1.5 rounded-lg bg-violet-100/85 text-violet-700 border border-violet-300/80 text-[11px] font-semibold hover:bg-violet-200/80 inline-flex items-center gap-1"
                >
                  <ShieldAlert className="h-3 w-3" /> API Failure
                </button>
              </div>
            )}
          </div>

          {/* Latest AI Response Spotlight */}
          {latestAgentReply && (
            <div className="px-4 py-2.5 bg-gradient-to-r from-violet-100/60 to-sky-100/60 border-b border-indigo-200/50 text-xs flex items-start justify-between gap-3">
              <div>
                <span className="font-bold text-blue-700 uppercase tracking-wide mr-2">
                  Latest AI Response:
                </span>
                <span className="text-[#0F172A]">{latestAgentReply.text}</span>
              </div>
              <StatusBadge value={latestAgentReply.language} />
            </div>
          )}

          {/* Transcript Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-sky-50/35 via-indigo-50/25 to-violet-50/35">
            {!call ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-blue-500 via-cyan-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 mb-3">
                  <PhoneCall className="h-7 w-7" />
                </div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Start an Inbound, Outbound, or WhatsApp Demo Session
                </h3>
                <p className="text-xs text-slate-600 max-w-md mt-1.5 leading-relaxed">
                  Test live English & Tamil voice STT/TTS, mid-call language switching, barge-in
                  interruptions, silence recovery, API fallback, and customer memory recall.
                </p>
              </div>
            ) : (
              call.transcript.map((turn) => {
                const isAgent = turn.speaker === 'agent';
                const isSystem = turn.speaker === 'system';
                return (
                  <div
                    key={turn.id}
                    className={`flex ${
                      isSystem ? 'justify-center' : isAgent ? 'justify-start' : 'justify-end'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                        isSystem
                          ? 'bg-amber-50/90 text-amber-900 text-xs border border-amber-200/80'
                          : isAgent
                          ? 'bg-white/85 backdrop-blur-md text-[#0F172A] border border-indigo-200/80'
                          : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-0.5 text-[10px] opacity-80">
                        <span className="font-bold uppercase">
                          {isAgent ? 'Grownest AI' : isSystem ? 'System Event' : 'Customer'}
                        </span>
                        <span>
                          {turn.event_type !== 'speech' ? `${turn.event_type} • ` : ''}
                          {turn.language.toUpperCase()}
                        </span>
                      </div>
                      <p className="leading-relaxed">{turn.text}</p>
                      {turn.english_gloss && turn.language === 'ta' && (
                        <p className="text-[11px] opacity-75 mt-1 italic">
                          Gloss: {turn.english_gloss}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Input & Quick Chips */}
          <div className="border-t border-indigo-200/60 p-3 bg-white/75 backdrop-blur-md space-y-2.5">
            {activeCallRunning && (
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PHRASES[language].map((chip) => (
                  <button
                    key={chip.label}
                    disabled={busy}
                    onClick={() => sendTurn(chip.text, chip.event || 'speech')}
                    className="px-2.5 py-1 rounded-full bg-gradient-to-r from-sky-50 to-violet-50 border border-indigo-200 text-[11px] font-semibold text-blue-800 hover:border-cyan-400 hover:from-sky-100 hover:to-teal-100 transition"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!activeCallRunning}
                onClick={isListening ? stopListening : startListening}
                className={`p-2.5 rounded-xl border transition disabled:opacity-40 ${
                  isListening
                    ? 'bg-rose-500 text-white border-rose-500 shadow-md shadow-rose-500/25'
                    : 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100'
                }`}
                title="Toggle Microphone STT"
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <input
                disabled={!activeCallRunning || busy}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendTurn(inputText, 'speech')}
                placeholder={
                  activeCallRunning
                    ? language === 'ta'
                      ? 'தமிழில் அல்லது ஆங்கிலத்தில் தட்டச்சு செய்யவும்...'
                      : 'Speak with mic or type customer message...'
                    : 'Click Start Conversation to begin...'
                }
                className="ai-input flex-1 rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-50"
              />

              <button
                disabled={!activeCallRunning || busy || !inputText.trim()}
                onClick={() => sendTurn(inputText, 'speech')}
                className="p-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 text-white hover:brightness-110 disabled:opacity-40 transition shadow-sm"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Col: Live Extracted Profile, Lead Tier, Memory & Contradictions */}
      <div className="space-y-4">
        <div className="ai-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-[#0F172A]">Live Lead Qualification</h3>
            <div className="flex items-center gap-1.5">
              {call && <StatusBadge value={call.qualification_result.lead_tier || 'cold_lead'} />}
              {call && <StatusBadge value={call.qualification_result.status} />}
            </div>
          </div>

          {call && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium">Qualification Score</span>
                <span className="font-bold text-[#0F172A]">{call.qualification_result.score}/100</span>
              </div>
              <div className="h-2.5 rounded-full bg-indigo-100/80 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 transition-all"
                  style={{ width: `${call.qualification_result.score}%` }}
                />
              </div>
            </div>
          )}

          <div className="space-y-2 text-xs">
            {[
              { label: 'Name', val: call?.extracted_data.name },
              { label: 'Phone', val: call?.extracted_data.phone },
              { label: 'Requirements', val: call?.extracted_data.requirements },
              {
                label: 'Budget',
                val: call?.extracted_data.budget ? formatCurrencyINR(call.extracted_data.budget) : null,
              },
              {
                label: 'Interest Level',
                val:
                  call?.extracted_data.interest_level &&
                  call.extracted_data.interest_level !== 'unknown'
                    ? call.extracted_data.interest_level
                    : null,
              },
              {
                label: 'Purchase Intent',
                val:
                  call?.extracted_data.purchase_intention &&
                  call.extracted_data.purchase_intention !== 'unknown'
                    ? call.extracted_data.purchase_intention
                    : null,
              },
              { label: 'Preferred Callback', val: call?.extracted_data.preferred_callback_time },
            ].map((slot) => (
              <div
                key={slot.label}
                className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-gradient-to-r from-sky-50/75 to-violet-50/75 border border-white/90"
              >
                <span className="text-slate-600 shrink-0 font-medium">{slot.label}</span>
                <span className="font-bold text-[#0F172A] text-right">
                  {slot.val || <span className="text-slate-400 font-normal">Pending</span>}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Customer Memory */}
        <div className="ai-card rounded-2xl p-5">
          <div className="text-xs font-bold text-blue-700 flex items-center gap-1.5 mb-2">
            <Brain className="h-4 w-4 text-violet-600" /> Recalled Customer Memory
          </div>
          {!call || call.memory_used.length === 0 ? (
            <p className="text-xs text-slate-600">
              Select a returning customer or provide an existing phone number to load cross-call
              customer context.
            </p>
          ) : (
            <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
              {call.memory_used.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Changes & Contradictions */}
        {call &&
          (call.extracted_data.requirements_history.length > 0 ||
            call.extracted_data.contradictions.length > 0) && (
            <div className="ai-card rounded-2xl p-5 space-y-3">
              <div className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" /> Changes & Contradictions
              </div>
              {call.extracted_data.requirements_history.map((h, i) => (
                <div key={i} className="text-xs p-2.5 rounded-xl bg-violet-100/75 border border-violet-200 text-slate-800">
                  <span className="font-bold text-violet-800">Changed {h.field}:</span>{' '}
                  {String(h.old_value)} → {String(h.new_value)}
                </div>
              ))}
              {call.extracted_data.contradictions.map((c, i) => (
                <div key={i} className="text-xs p-2.5 rounded-xl bg-rose-100/75 border border-rose-200">
                  <div className="font-bold text-rose-900">
                    Contradiction ({c.field}): {c.previous_claim} vs {c.new_claim}
                  </div>
                  {c.resolved && (
                    <div className="text-teal-700 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="h-3 w-3" /> Resolved
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

        {call && call.status !== 'in_progress' && call.summary && (
          <div className="ai-card rounded-2xl bg-gradient-to-r from-teal-50/90 to-cyan-50/90 border-teal-200 p-4 text-xs space-y-2">
            <div className="font-bold text-teal-800 flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" /> Final Conversation Summary
            </div>
            <p className="text-slate-700 leading-relaxed">{call.summary}</p>
          </div>
        )}
      </div>
    </div>
  );
};
