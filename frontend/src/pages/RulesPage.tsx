import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { api, formatCurrencyINR } from '../services/api';
import type { InterestLevel, QualificationResult, QualificationRule } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const RulesPage: React.FC = () => {
  const [rules, setRules] = useState<QualificationRule[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  // Rule creation form
  const [newRule, setNewRule] = useState({
    name: '',
    description: '',
    priority: 3,
    min_budget: 75000,
    min_score_threshold: 65,
    require_callback_time: false,
    required_interest_levels: ['high', 'medium'] as InterestLevel[],
  });

  // Live rule evaluator
  const [simState, setSimState] = useState({
    name: 'Test Lead',
    phone: '9840123456',
    requirements: 'AI Voice Agent',
    budget: 90000,
    interest_level: 'high' as InterestLevel,
    preferred_callback_time: 'Tomorrow 11 AM',
  });
  const [simResult, setSimResult] = useState<QualificationResult | null>(null);

  const load = async () => {
    const list = await api.listRules();
    setRules(list);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleRule = async (rule: QualificationRule) => {
    await api.updateRule(rule.id, { enabled: !rule.enabled });
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRule.name.trim()) return;
    await api.createRule({
      ...newRule,
      enabled: true,
    });
    setShowCreate(false);
    setNewRule({
      name: '',
      description: '',
      priority: 3,
      min_budget: 75000,
      min_score_threshold: 65,
      require_callback_time: false,
      required_interest_levels: ['high', 'medium'],
    });
    load();
  };

  const handleDelete = async (id: string) => {
    await api.deleteRule(id);
    load();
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Configurable Lead Qualification Rules</h2>
          <p className="text-xs text-slate-500">
            Rules are persisted in MongoDB and evaluated automatically after every conversation turn.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" /> New Qualification Rule
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-4 shadow-xs"
        >
          <div className="text-sm font-bold text-slate-900">Create Qualification Rule</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              required
              placeholder="Rule Name *"
              value={newRule.name}
              onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
              className="rounded-xl border border-slate-200 px-3 py-2"
            />
            <input
              type="number"
              placeholder="Min Budget (INR)"
              value={newRule.min_budget}
              onChange={(e) => setNewRule({ ...newRule, min_budget: Number(e.target.value) })}
              className="rounded-xl border border-slate-200 px-3 py-2"
            />
            <input
              type="number"
              placeholder="Score Threshold (0-100)"
              value={newRule.min_score_threshold}
              onChange={(e) =>
                setNewRule({ ...newRule, min_score_threshold: Number(e.target.value) })
              }
              className="rounded-xl border border-slate-200 px-3 py-2"
            />
            <input
              placeholder="Description"
              value={newRule.description}
              onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
              className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2"
            />
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={newRule.require_callback_time}
                onChange={(e) =>
                  setNewRule({ ...newRule, require_callback_time: e.target.checked })
                }
              />
              <span>Require Callback Time</span>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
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
              className={`rounded-2xl bg-white border p-5 transition ${
                rule.enabled ? 'border-slate-200' : 'border-slate-200 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-blue-50 text-blue-600 mt-0.5">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{rule.name}</h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        Priority #{rule.priority}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{rule.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleRule(rule)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                      rule.enabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    onClick={() => handleDelete(rule.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-3 border-t border-slate-100">
                <div>
                  <span className="text-slate-400 block">Min Budget</span>
                  <span className="font-bold text-slate-900">{formatCurrencyINR(rule.min_budget)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Min Score</span>
                  <span className="font-bold text-slate-900">{rule.min_score_threshold}/100</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Target Interest</span>
                  <span className="font-semibold text-slate-800">
                    {rule.required_interest_levels.join(', ')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Weights (B/I/C/T)</span>
                  <span className="font-semibold text-slate-800">
                    {rule.weights.budget_weight}/{rule.weights.interest_weight}/
                    {rule.weights.completeness_weight}/{rule.weights.callback_weight}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Live Rule Simulator */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 h-fit">
          <h3 className="text-sm font-bold text-slate-900">Live Qualification Simulator</h3>
          <div className="space-y-2.5 text-xs">
            <div>
              <label className="text-slate-500 block mb-1">Budget (INR)</label>
              <input
                type="number"
                value={simState.budget}
                onChange={(e) => setSimState({ ...simState, budget: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Interest Level</label>
              <select
                value={simState.interest_level}
                onChange={(e) =>
                  setSimState({ ...simState, interest_level: e.target.value as InterestLevel })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Phone Number</label>
              <input
                value={simState.phone}
                onChange={(e) => setSimState({ ...simState, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Callback Time</label>
              <input
                value={simState.preferred_callback_time}
                onChange={(e) =>
                  setSimState({ ...simState, preferred_callback_time: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <button
            onClick={runSimulation}
            className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" /> Test Qualification Rules
          </button>

          {simResult && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <StatusBadge value={simResult.status} />
                <span className="font-bold text-slate-900">Score: {simResult.score}/100</span>
              </div>
              {simResult.reasons.map((r, i) => (
                <div key={i} className="flex items-start gap-1.5 text-slate-600">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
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
