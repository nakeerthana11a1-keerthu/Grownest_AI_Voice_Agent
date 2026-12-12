import React, { useEffect, useState } from 'react';
import { AudioLines, Clock, Eye, Search, Trash2 } from 'lucide-react';
import { api, formatCurrencyINR, formatDuration } from '../services/api';
import type { CallRecord } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CallDetailModal } from '../components/CallDetailModal';

export const CallHistoryPage: React.FC = () => {
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [selectedCall, setSelectedCall] = useState<CallRecord | null>(null);

  const loadCalls = async () => {
    setLoading(true);
    try {
      const list = await api.listCalls({
        search: search || undefined,
        status: statusFilter,
        language: langFilter,
      });
      setCalls(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalls();
  }, [statusFilter, langFilter]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await api.deleteCall(id);
    setCalls((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-5">
      <div className="ai-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCalls()}
            placeholder="Search by customer name, phone, or summary..."
            className="ai-input w-full pl-9 pr-3 py-2 rounded-xl text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ai-input rounded-xl px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="in_progress">In Progress</option>
          </select>

          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="ai-input rounded-xl px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Languages</option>
            <option value="en">English (EN)</option>
            <option value="ta">Tamil (தமிழ்)</option>
          </select>

          <button
            onClick={loadCalls}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 text-white text-xs font-semibold hover:brightness-110 transition"
          >
            Search
          </button>
        </div>
      </div>

      <div className="ai-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gradient-to-r from-sky-100/75 via-indigo-50/75 to-violet-100/75 border-b border-indigo-200/60 text-slate-700">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Customer & Date</th>
                <th className="py-3.5 px-4 font-semibold">Channel / Lang</th>
                <th className="py-3.5 px-4 font-semibold">Status & Outcome</th>
                <th className="py-3.5 px-4 font-semibold">Qualification</th>
                <th className="py-3.5 px-4 font-semibold">Summary & Failure Reason</th>
                <th className="py-3.5 px-4 font-semibold">Duration</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-600">
                    Loading call records...
                  </td>
                </tr>
              ) : calls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-600">
                    No calls match the selected filters.
                  </td>
                </tr>
              ) : (
                calls.map((call) => (
                  <tr
                    key={call.id}
                    onClick={() => setSelectedCall(call)}
                    className="hover:bg-sky-50/75 cursor-pointer transition"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0F172A]">
                        {call.customer_name || 'Unknown Caller'}
                      </div>
                      <div className="text-[11px] text-slate-500">{call.customer_phone || '—'}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(call.started_at).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 space-y-1">
                      <div>
                        <StatusBadge value={call.language} />
                      </div>
                      <div className="flex items-center gap-1 flex-wrap">
                        <StatusBadge value={call.call_direction || 'inbound'} />
                        {call.permitted_audio_samples.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-teal-700 font-semibold">
                            <AudioLines className="h-3 w-3" /> {call.permitted_audio_samples.length}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 space-y-1">
                      <div>
                        <StatusBadge value={call.status} />
                      </div>
                      <div>
                        <StatusBadge value={call.outcome} />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 space-y-1">
                      <StatusBadge value={call.qualification_result.lead_tier || 'cold_lead'} />
                      <div className="text-[11px] text-slate-600 font-medium">
                        {formatCurrencyINR(call.extracted_data.budget)} • {call.qualification_result.score}/100
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <p className="text-slate-700 line-clamp-2">{call.summary || 'In progress...'}</p>
                      {call.failure_reason && (
                        <p className="text-[11px] text-rose-600 font-semibold mt-0.5">
                          Failure: {call.failure_reason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-teal-600" />
                        {formatDuration(call.duration_seconds)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCall(call);
                          }}
                          title="Inspect transcript"
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-sky-100/70"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(call.id, e)}
                          title="Delete call"
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-100/70"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CallDetailModal call={selectedCall} onClose={() => setSelectedCall(null)} />
    </div>
  );
};
