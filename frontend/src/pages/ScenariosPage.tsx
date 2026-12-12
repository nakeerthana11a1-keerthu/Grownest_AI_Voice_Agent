import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FlaskConical,
  Play,
  PlayCircle,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import type { CallRecord, ScenarioDefinition, ScenarioRunResult } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CallDetailModal } from '../components/CallDetailModal';

export const ScenariosPage: React.FC<{
  onLoadInAgent: (scenario: ScenarioDefinition) => void;
}> = ({ onLoadInAgent }) => {
  const [scenarios, setScenarios] = useState<ScenarioDefinition[]>([]);
  const [results, setResults] = useState<Record<string, ScenarioRunResult>>({});
  const [category, setCategory] = useState('All');
  const [runningAll, setRunningAll] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [inspectCall, setInspectCall] = useState<CallRecord | null>(null);

  useEffect(() => {
    api.listScenarios().then(setScenarios);
  }, []);

  const categories = ['All', ...Array.from(new Set(scenarios.map((s) => s.category)))];
  const filtered =
    category === 'All' ? scenarios : scenarios.filter((s) => s.category === category);

  const handleRunAll = async () => {
    setRunningAll(true);
    try {
      const list = await api.runAllScenarios();
      const map: Record<string, ScenarioRunResult> = {};
      list.forEach((r) => {
        map[r.scenario_id] = r;
      });
      setResults(map);
    } finally {
      setRunningAll(false);
    }
  };

  const handleRunOne = async (id: string) => {
    setRunningId(id);
    try {
      const res = await api.runScenario(id);
      setResults((prev) => ({ ...prev, [id]: res }));
    } finally {
      setRunningId(null);
    }
  };

  const totalRun = Object.keys(results).length;
  const totalPassed = Object.values(results).filter((r) => r.passed).length;

  return (
    <div className="space-y-6">
      <div className="ai-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-sky-100/75 via-indigo-50/75 to-violet-100/75">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-[#0F172A]">
              {scenarios.length} Conversational AI Test Scenarios
            </h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Automated & interactive test suite covering happy paths, Tamil/English switching,
            interruptions, silence recovery, API failures, repeated questions, memory recall,
            requirement shifts & contradictions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {totalRun > 0 && (
            <span
              className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                totalPassed === totalRun
                  ? 'bg-teal-100/85 text-teal-800 border-teal-300'
                  : 'bg-amber-100/85 text-amber-800 border-amber-300'
              }`}
            >
              {totalPassed} / {totalRun} Passed
            </span>
          )}
          <button
            onClick={handleRunAll}
            disabled={runningAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 text-white text-xs font-semibold shadow-md shadow-blue-600/20 hover:brightness-110 disabled:opacity-50 transition"
          >
            <PlayCircle className="h-4 w-4" />
            {runningAll ? `Running All ${scenarios.length}...` : `Run All ${scenarios.length} Scenarios`}
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
              category === cat
                ? 'bg-gradient-to-r from-blue-600 to-teal-600 text-white border-transparent shadow-sm'
                : 'bg-white/75 text-slate-700 border-white hover:bg-white hover:text-blue-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Scenario Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((scen) => {
          const res = results[scen.id];
          return (
            <div
              key={scen.id}
              className="ai-card ai-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                        {scen.category}
                      </span>
                      <StatusBadge value={scen.language} />
                    </div>
                    <h3 className="text-sm font-bold text-[#0F172A] mt-1">{scen.title}</h3>
                  </div>

                  {res && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                        res.passed
                          ? 'bg-teal-100/85 text-teal-800 border border-teal-300'
                          : 'bg-rose-100/85 text-rose-800 border border-rose-300'
                      }`}
                    >
                      {res.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {res.passed ? 'PASS' : 'FAIL'}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{scen.description}</p>

                <div className="text-[11px] text-slate-500">
                  <span className="font-semibold text-[#0F172A]">Steps:</span> {scen.steps.length} •{' '}
                  <span className="font-semibold text-[#0F172A]">Expected:</span>{' '}
                  {scen.expected_outcome}
                </div>

                {res && (
                  <div className="rounded-xl bg-gradient-to-r from-sky-50/85 to-violet-50/85 border border-indigo-200/70 p-3 space-y-1.5">
                    {res.checks.map((chk, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs">
                        {chk.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <span className="font-semibold text-[#0F172A]">{chk.assertion}</span>
                          <span className="text-slate-500 ml-1.5">({chk.detail})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-indigo-100">
                <button
                  onClick={() => handleRunOne(scen.id)}
                  disabled={runningId === scen.id || runningAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 transition"
                >
                  <Play className="h-3.5 w-3.5" />
                  {runningId === scen.id ? 'Running...' : 'Run Test'}
                </button>

                <button
                  onClick={() => onLoadInAgent(scen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-sky-50/80 text-blue-700 text-xs font-semibold hover:bg-sky-100 transition"
                >
                  Load in Live Agent
                </button>

                {res && (
                  <button
                    onClick={() => setInspectCall(res.call)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-indigo-200 bg-white/85 text-[#0F172A] text-xs font-semibold hover:bg-white ml-auto"
                  >
                    <Eye className="h-3.5 w-3.5" /> Transcript
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <CallDetailModal call={inspectCall} onClose={() => setInspectCall(null)} />
    </div>
  );
};
