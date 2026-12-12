import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  Flame,
  Globe,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { api, formatCurrencyINR, formatDuration } from '../services/api';
import type { AnalyticsOverview, CallRecord } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CallDetailModal } from '../components/CallDetailModal';
import { DarkChartTooltip } from '../components/DarkChartTooltip';

const CHART_COLORS = ['#2563EB', '#06B6D4', '#7C3AED', '#0D9488', '#FB7185', '#0EA5E9'];

export const DashboardPage: React.FC<{
  onOpenVoiceAgent: () => void;
  onOpenScenarios: () => void;
  demoMode?: boolean;
}> = ({ onOpenVoiceAgent, onOpenScenarios, demoMode = true }) => {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCall, setSelectedCall] = useState<CallRecord | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.getAnalytics();
      setData(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-600 font-medium">
        Loading neural voice analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="ai-card rounded-2xl border-rose-300 bg-rose-50/90 p-6 text-sm text-rose-700">
        {error || 'Unable to load dashboard.'}
      </div>
    );
  }

  const { kpis, conversation_events } = data;

  const kpiCards = [
    {
      label: 'Total Calls',
      value: kpis.total_calls,
      sub: `${kpis.total_customers} CRM profiles`,
      icon: PhoneCall,
      topBar: 'from-sky-400 to-blue-600',
      iconCls: 'text-white bg-gradient-to-br from-sky-500 to-blue-600 shadow-sky-500/25',
    },
    {
      label: 'Successful Calls',
      value: kpis.successful_calls,
      sub: `${kpis.total_calls ? Math.round((kpis.successful_calls / kpis.total_calls) * 100) : 0}% completion rate`,
      icon: CheckCircle2,
      topBar: 'from-teal-400 to-cyan-500',
      iconCls: 'text-white bg-gradient-to-br from-teal-500 to-cyan-500 shadow-teal-500/25',
    },
    {
      label: 'Failed Calls',
      value: kpis.failed_calls,
      sub: `${conversation_events.silences} silence events`,
      icon: PhoneOff,
      topBar: 'from-rose-400 to-pink-500',
      iconCls: 'text-white bg-gradient-to-br from-rose-400 to-pink-500 shadow-rose-400/25',
    },
    {
      label: 'Qualified Leads',
      value: kpis.qualified_leads,
      sub: `${kpis.hot_leads} Hot • ${kpis.warm_leads} Warm`,
      icon: UserCheck,
      topBar: 'from-violet-500 to-purple-600',
      iconCls: 'text-white bg-gradient-to-br from-violet-500 to-purple-600 shadow-violet-500/25',
    },
    {
      label: 'Conversion Rate',
      value: `${kpis.conversion_rate}%`,
      sub: `${kpis.qualified_calls} qualified calls`,
      icon: TrendingUp,
      topBar: 'from-blue-500 to-indigo-600',
      iconCls: 'text-white bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/25',
    },
    {
      label: 'Avg Call Duration',
      value: formatDuration(kpis.avg_duration_seconds),
      sub: `Total ${formatDuration(kpis.total_duration_seconds)}`,
      icon: Clock,
      topBar: 'from-cyan-500 to-teal-600',
      iconCls: 'text-white bg-gradient-to-br from-cyan-500 to-teal-600 shadow-cyan-500/25',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Colourful AI Hero Card with Animated Voice Spectrum */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-sky-100/90 via-indigo-100/85 to-teal-100/85 backdrop-blur-xl p-6 border border-white/90 shadow-lg shadow-blue-900/10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div
          className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full opacity-55 blur-2xl"
          style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.38) 0%, transparent 70%)' }}
        />
        <div className="relative space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 text-xs font-bold text-blue-700 border border-white shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-teal-600" /> Grownest Neural Voice Engine
            </span>
            {demoMode && (
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-100/85 text-amber-800 border border-amber-300/80 text-[11px] font-semibold">
                Demo Mode & Sample Data Active
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
            AI Voice & Conversational Workflow Command Center
          </h2>
          <p className="text-sm text-slate-700 max-w-2xl">
            Orchestrate bilingual English & Tamil conversations, real-time Hot/Warm/Cold lead
            qualification, autonomous silence recovery, and cross-call customer memory.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-3 shrink-0">
          {/* Animated AI Voice Visualizer Pill */}
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/75 border border-white shadow-xs">
            <div className="flex items-end gap-1 h-5">
              {[0, 0.15, 0.3, 0.45, 0.2].map((delay, idx) => (
                <span
                  key={idx}
                  className={`w-1 h-full rounded-full animate-voice-bar ${
                    idx % 3 === 0
                      ? 'bg-blue-600'
                      : idx % 3 === 1
                      ? 'bg-teal-500'
                      : 'bg-violet-500'
                  }`}
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>
            <span className="text-[11px] font-bold text-slate-700">AI Active</span>
          </div>

          <button
            onClick={onOpenVoiceAgent}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 text-white text-xs font-bold shadow-md shadow-blue-600/25 hover:brightness-110 hover:-translate-y-0.5 transition-all"
          >
            Launch AI Voice Agent
          </button>
          <button
            onClick={onOpenScenarios}
            className="px-4 py-2.5 rounded-xl bg-white/85 text-[#0F172A] border border-white text-xs font-bold shadow-xs hover:bg-white hover:-translate-y-0.5 transition-all"
          >
            Run 18 Scenarios
          </button>
        </div>
      </div>

      {/* 6 Colourful Glass KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="ai-card ai-card-hover rounded-2xl p-4 relative overflow-hidden">
              <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${card.topBar}`} />
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-semibold text-slate-600">{card.label}</span>
                <span className={`p-2 rounded-xl shadow-md ${card.iconCls}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-bold text-[#0F172A] tracking-tight">{card.value}</div>
              <div className="mt-1 text-[11px] font-medium text-slate-500">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Lead Qualification Tiers + Conversation Resilience */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="ai-card ai-card-hover rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5 mb-2.5">
              <Flame className="h-4 w-4 text-rose-500" /> Lead Qualification Tiers
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="px-2.5 py-1 rounded-xl bg-rose-100/80 border border-rose-300/70 text-xs font-bold text-rose-700">
                Hot: {kpis.hot_leads}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-violet-100/80 border border-violet-300/70 text-xs font-bold text-violet-700">
                Warm: {kpis.warm_leads}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-sky-100/80 border border-sky-200 text-xs font-bold text-slate-700">
                Cold: {kpis.cold_leads}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-500 font-medium">Avg Budget</div>
            <div className="text-sm font-bold text-teal-700 mt-0.5">
              {formatCurrencyINR(kpis.avg_budget)}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="ai-card ai-card-hover rounded-2xl px-4 py-3 flex items-center gap-3">
            <span className="p-2 rounded-xl bg-amber-100/80 text-amber-600">
              <Zap className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] text-slate-500 font-medium">Interruptions</div>
              <div className="text-base font-bold text-[#0F172A]">{conversation_events.interruptions}</div>
            </div>
          </div>
          <div className="ai-card ai-card-hover rounded-2xl px-4 py-3 flex items-center gap-3">
            <span className="p-2 rounded-xl bg-teal-100/80 text-teal-600">
              <RefreshCw className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] text-slate-500 font-medium">Recoveries</div>
              <div className="text-base font-bold text-[#0F172A]">{conversation_events.recoveries}</div>
            </div>
          </div>
          <div className="ai-card ai-card-hover rounded-2xl px-4 py-3 flex items-center gap-3">
            <span className="p-2 rounded-xl bg-sky-100/80 text-blue-600">
              <Globe className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] text-slate-500 font-medium">EN ↔ TA</div>
              <div className="text-base font-bold text-[#0F172A]">{conversation_events.language_switches}</div>
            </div>
          </div>
          <div className="ai-card ai-card-hover rounded-2xl px-4 py-3 flex items-center gap-3">
            <span className="p-2 rounded-xl bg-rose-100/80 text-rose-500">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] text-slate-500 font-medium">Contradictions</div>
              <div className="text-base font-bold text-[#0F172A]">{conversation_events.contradictions}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 ai-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Call Performance & Lead Qualification</h3>
              <p className="text-xs text-slate-500">Total calls vs qualified leads over time</p>
            </div>
            <button onClick={load} className="text-xs font-bold text-blue-600 hover:text-teal-600 transition">
              Refresh
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily_trends}>
                <defs>
                  <linearGradient id="gradQualColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradTotalColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total Calls"
                  stroke="#2563EB"
                  fill="url(#gradTotalColor)"
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="qualified"
                  name="Qualified Leads"
                  stroke="#0D9488"
                  fill="url(#gradQualColor)"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ai-card rounded-2xl p-5 flex flex-col">
          <h3 className="text-sm font-bold text-[#0F172A]">Lead Qualification Stats</h3>
          <p className="text-xs text-slate-500 mb-3">Hot, Warm & Cold lead split</p>
          <div className="h-48 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.lead_tier_distribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={72}
                  paddingAngle={4}
                  stroke="rgba(255,255,255,0.85)"
                >
                  {data.lead_tier_distribution.map((entry, idx) => (
                    <Cell
                      key={entry.key}
                      fill={
                        entry.key === 'hot_lead'
                          ? '#FB7185'
                          : entry.key === 'warm_lead'
                          ? '#7C3AED'
                          : CHART_COLORS[idx % CHART_COLORS.length]
                      }
                    />
                  ))}
                </Pie>
                <Tooltip content={<DarkChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-3 text-xs mt-2 flex-wrap">
            {data.lead_tier_distribution.map((item) => (
              <div key={item.key} className="flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    item.key === 'hot_lead'
                      ? 'bg-rose-400'
                      : item.key === 'warm_lead'
                      ? 'bg-violet-600'
                      : 'bg-sky-500'
                  }`}
                />
                <span className="font-medium text-slate-600">
                  {item.name}: <strong className="text-[#0F172A]">{item.value}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Call Activity & Recent Customer Interactions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 ai-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Recent Call Activity</h3>
              <p className="text-xs text-slate-500">Click any row to inspect transcript & qualification</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-indigo-200/60 text-slate-600">
                  <th className="pb-2.5 font-semibold">Customer</th>
                  <th className="pb-2.5 font-semibold">Language</th>
                  <th className="pb-2.5 font-semibold">Outcome</th>
                  <th className="pb-2.5 font-semibold">Lead Tier</th>
                  <th className="pb-2.5 font-semibold">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-100/70">
                {data.recent_calls.map((call) => (
                  <tr
                    key={call.id}
                    onClick={() => setSelectedCall(call)}
                    className="hover:bg-sky-50/75 cursor-pointer transition"
                  >
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-[#0F172A]">
                        {call.customer_name || 'Unknown Caller'}
                      </div>
                      <div className="text-[11px] text-slate-500">{call.customer_phone || '—'}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge value={call.language} />
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge value={call.outcome} />
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge value={call.qualification_result.lead_tier || 'cold_lead'} />
                    </td>
                    <td className="py-3 text-slate-700 font-semibold">
                      {formatDuration(call.duration_seconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ai-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Users className="h-4 w-4 text-teal-600" /> Recent Customer Interactions
            </h3>
          </div>
          <div className="space-y-3 flex-1">
            {data.recent_customers.map((cust) => (
              <div
                key={cust.id}
                className="p-3 rounded-xl bg-gradient-to-r from-sky-50/75 to-violet-50/75 border border-white/90 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F172A] truncate">{cust.name}</span>
                  <StatusBadge value={cust.lead_tier || 'cold_lead'} />
                </div>
                <div className="text-[11px] text-slate-600 line-clamp-1">
                  {cust.requirements || 'Pending requirements'}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="text-teal-700 font-bold">{formatCurrencyINR(cust.budget)}</span>
                  <span>{cust.total_calls} call(s)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Outcome Bar Chart */}
      <div className="ai-card rounded-2xl p-5">
        <h3 className="text-sm font-bold text-[#0F172A] mb-1">Call Outcome Distribution</h3>
        <p className="text-xs text-slate-500 mb-4">Completed, follow-ups, recoveries & failures</p>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.outcome_distribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <Tooltip content={<DarkChartTooltip />} />
              <Bar dataKey="value" name="Calls" radius={[8, 8, 0, 0]}>
                {data.outcome_distribution.map((entry, idx) => (
                  <Cell key={entry.key} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <CallDetailModal call={selectedCall} onClose={() => setSelectedCall(null)} />
    </div>
  );
};
