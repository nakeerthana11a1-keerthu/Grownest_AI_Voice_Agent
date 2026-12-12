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
import { api, formatCurrencyINR, formatDuration } from '../services/api';
import type { AnalyticsOverview } from '../types';
import { DarkChartTooltip } from '../components/DarkChartTooltip';

const COLORS = ['#FB7185', '#7C3AED', '#0EA5E9', '#0D9488', '#2563EB'];

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsOverview | null>(null);

  useEffect(() => {
    api.getAnalytics().then(setData);
  }, []);

  if (!data) {
    return <div className="py-16 text-center text-sm text-slate-600">Loading analytics...</div>;
  }

  const successVsFailed = [
    { name: 'Successful Calls', value: data.kpis.successful_calls },
    { name: 'Failed / Dropped', value: data.kpis.failed_calls },
    { name: 'In Progress', value: data.kpis.in_progress_calls },
  ];

  const eventSeries = [
    { name: 'Interruptions', count: data.conversation_events.interruptions },
    { name: 'Silences', count: data.conversation_events.silences },
    { name: 'Recoveries', count: data.conversation_events.recoveries },
    { name: 'Lang Switches', count: data.conversation_events.language_switches },
    { name: 'Contradictions', count: data.conversation_events.contradictions },
    { name: 'Req Changes', count: data.conversation_events.requirement_changes },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ai-card ai-card-hover rounded-2xl p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-violet-600" />
          <div className="text-xs text-slate-500 font-medium pt-1">Total Calls & Conversion</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1">
            {data.kpis.total_calls}{' '}
            <span className="text-sm text-blue-600 font-semibold">({data.kpis.conversion_rate}%)</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {data.kpis.qualified_calls} qualified calls • {data.kpis.hot_leads} Hot leads
          </div>
        </div>
        <div className="ai-card ai-card-hover rounded-2xl p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-400 to-cyan-500" />
          <div className="text-xs text-slate-500 font-medium pt-1">Average Customer Budget</div>
          <div className="text-2xl font-bold text-teal-700 mt-1">
            {formatCurrencyINR(data.kpis.avg_budget)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Across {data.kpis.total_customers} customers</div>
        </div>
        <div className="ai-card ai-card-hover rounded-2xl p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-400 to-blue-600" />
          <div className="text-xs text-slate-500 font-medium pt-1">Average Call Duration</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1">
            {formatDuration(data.kpis.avg_duration_seconds)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Total talk time: {formatDuration(data.kpis.total_duration_seconds)}
          </div>
        </div>
        <div className="ai-card ai-card-hover rounded-2xl p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-violet-500 to-rose-400" />
          <div className="text-xs text-slate-500 font-medium pt-1">Permitted Audio Clips</div>
          <div className="text-2xl font-bold text-violet-700 mt-1">
            {data.conversation_events.permitted_audio_samples}
          </div>
          <div className="text-xs text-slate-500 mt-1">Consent-verified recordings stored</div>
        </div>
      </div>

      {/* Row 1: Call Duration Trends + Successful vs Failed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ai-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-1">Call Duration Trends (Seconds)</h3>
          <p className="text-xs text-slate-500 mb-4">Daily average duration across voice sessions</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily_trends}>
                <defs>
                  <linearGradient id="durGradVibrant" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="avg_duration"
                  name="Avg Duration (s)"
                  stroke="#0284C7"
                  fill="url(#durGradVibrant)"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ai-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-1">Successful vs Failed Calls</h3>
          <p className="text-xs text-slate-500 mb-4">Overall call completion health</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={successVsFailed}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={86}
                  stroke="rgba(255,255,255,0.9)"
                  label={{ fill: '#1E293B', fontSize: 11 }}
                >
                  <Cell fill="#0D9488" />
                  <Cell fill="#FB7185" />
                  <Cell fill="#0EA5E9" />
                </Pie>
                <Tooltip content={<DarkChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Hot/Warm/Cold Lead Breakdown + Failure Reasons */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ai-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-1">Qualified vs Unqualified & Lead Tiers</h3>
          <p className="text-xs text-slate-500 mb-4">Hot, Warm, and Cold lead classification</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.lead_tier_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkChartTooltip />} />
                <Bar dataKey="value" name="Leads" radius={[8, 8, 0, 0]}>
                  {data.lead_tier_distribution.map((entry, idx) => (
                    <Cell key={entry.key} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ai-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-1">Failure Reasons & Service Errors</h3>
          <p className="text-xs text-slate-500 mb-4">Silence timeouts, incomplete info & API hiccups</p>
          <div className="h-64">
            {data.failure_reasons.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-600">
                No failures recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.failure_reasons} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={160} tick={{ fontSize: 10, fill: '#1E293B' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<DarkChartTooltip />} />
                  <Bar dataKey="value" name="Count" fill="#FB7185" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Language Usage + Interest Levels + Resilience Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="ai-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-4">Language Usage (EN vs தமிழ்)</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.language_distribution}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={70}
                  stroke="rgba(255,255,255,0.9)"
                  label={{ fill: '#1E293B', fontSize: 11 }}
                >
                  <Cell fill="#2563EB" />
                  <Cell fill="#7C3AED" />
                </Pie>
                <Tooltip content={<DarkChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ai-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-4">Lead Interest Levels</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.interest_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkChartTooltip />} />
                <Bar dataKey="value" name="Leads" fill="#7C3AED" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ai-card rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] mb-4">Workflow & Recovery Events</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkChartTooltip />} />
                <Bar dataKey="count" name="Events" radius={[8, 8, 0, 0]}>
                  {eventSeries.map((item, idx) => (
                    <Cell key={item.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
