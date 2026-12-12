import React, { useEffect, useState } from 'react';
import { Bot, MessagesSquare, Search, User } from 'lucide-react';
import { api, formatCurrencyINR, formatDuration } from '../services/api';
import type { CallRecord } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const ConversationHistoryPage: React.FC = () => {
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [selected, setSelected] = useState<CallRecord | null>(null);
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.listCalls({
        search: search || undefined,
        language: langFilter,
      });
      setCalls(list);
      if (list.length > 0 && (!selected || !list.some((c) => c.id === selected.id))) {
        setSelected(list[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [langFilter]);

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="ai-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search conversations by name, phone, or topic..."
            className="ai-input w-full pl-9 pr-3 py-2 rounded-xl text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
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
            onClick={load}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 text-white text-xs font-semibold hover:brightness-110 transition"
          >
            Search
          </button>
        </div>
      </div>

      {/* Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Conversation List */}
        <div className="ai-card rounded-2xl overflow-hidden h-[620px] flex flex-col">
          <div className="px-4 py-3 border-b border-indigo-200/60 bg-gradient-to-r from-sky-100/75 to-violet-100/75 text-xs font-bold text-[#0F172A] flex items-center gap-2">
            <MessagesSquare className="h-4 w-4 text-blue-600" />
            Conversations ({calls.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-indigo-100/70">
            {loading ? (
              <div className="p-6 text-center text-xs text-slate-600">Loading transcripts...</div>
            ) : calls.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-600">No conversations found.</div>
            ) : (
              calls.map((c) => {
                const active = selected?.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className={`w-full text-left p-4 transition space-y-1.5 ${
                      active
                        ? 'bg-gradient-to-r from-sky-100/90 to-violet-100/75 border-l-4 border-blue-600'
                        : 'hover:bg-sky-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0F172A] truncate">
                        {c.customer_name || 'Unknown Caller'}
                      </span>
                      <StatusBadge value={c.language} />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <StatusBadge value={c.outcome} />
                      <StatusBadge value={c.qualification_result.lead_tier || 'cold_lead'} />
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{c.summary || 'No summary'}</p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Transcript + Extracted Information */}
        <div className="lg:col-span-2 ai-card rounded-2xl h-[620px] flex flex-col overflow-hidden">
          {!selected ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-600">
              Select a conversation to view full transcript and extracted profile.
            </div>
          ) : (
            <>
              <div className="px-5 py-4 border-b border-indigo-200/60 bg-gradient-to-r from-sky-100/75 via-indigo-50/75 to-teal-100/70 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      {selected.customer_name || 'Unknown Caller'}
                    </h3>
                    <StatusBadge value={selected.qualification_result.lead_tier || 'cold_lead'} />
                    <StatusBadge value={selected.channel || 'voice'} />
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1">
                    {selected.customer_phone || 'No phone'} • {formatDuration(selected.duration_seconds)} •{' '}
                    {new Date(selected.started_at).toLocaleString()}
                  </div>
                </div>
                <StatusBadge value={selected.outcome} />
              </div>

              {/* Summary & Extracted Slots Strip */}
              <div className="p-4 border-b border-indigo-200/60 bg-violet-50/55 space-y-2.5 text-xs">
                <div>
                  <span className="font-bold text-blue-700">AI Summary: </span>
                  <span className="text-slate-700">{selected.summary || 'In progress'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="bg-white/85 rounded-lg p-2 border border-white">
                    <span className="text-[10px] text-slate-500 block">Requirements</span>
                    <span className="font-semibold text-[#0F172A] line-clamp-1">
                      {selected.extracted_data.requirements || '—'}
                    </span>
                  </div>
                  <div className="bg-white/85 rounded-lg p-2 border border-white">
                    <span className="text-[10px] text-slate-500 block">Budget</span>
                    <span className="font-bold text-teal-700">
                      {formatCurrencyINR(selected.extracted_data.budget)}
                    </span>
                  </div>
                  <div className="bg-white/85 rounded-lg p-2 border border-white">
                    <span className="text-[10px] text-slate-500 block">Interest</span>
                    <span className="font-semibold text-[#0F172A] capitalize">
                      {selected.extracted_data.interest_level}
                    </span>
                  </div>
                  <div className="bg-white/85 rounded-lg p-2 border border-white">
                    <span className="text-[10px] text-slate-500 block">Callback Time</span>
                    <span className="font-semibold text-[#0F172A] line-clamp-1">
                      {selected.extracted_data.preferred_callback_time || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Differentiated Transcript Stream */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-gradient-to-b from-sky-50/35 via-indigo-50/25 to-violet-50/35">
                {selected.transcript.map((turn) => {
                  const isAgent = turn.speaker === 'agent';
                  const isSystem = turn.speaker === 'system';
                  return (
                    <div
                      key={turn.id}
                      className={`flex gap-2.5 ${
                        isSystem ? 'justify-center' : isAgent ? 'justify-start' : 'justify-end'
                      }`}
                    >
                      {isAgent && (
                        <div className="h-7 w-7 rounded-full bg-gradient-to-br from-violet-500 to-blue-600 text-white flex items-center justify-center shrink-0 mt-1 shadow-2xs">
                          <Bot className="h-3.5 w-3.5" />
                        </div>
                      )}
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          isSystem
                            ? 'bg-amber-50/90 text-amber-900 text-xs border border-amber-200/80'
                            : isAgent
                            ? 'bg-white/85 backdrop-blur-md text-[#0F172A] border border-indigo-200/80'
                            : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[10px] opacity-80 mb-0.5">
                          <span className="font-bold uppercase">
                            {isAgent ? 'Grownest AI Response' : isSystem ? 'System Event' : 'Customer Message'}
                          </span>
                          <span>
                            {turn.event_type !== 'speech' ? `${turn.event_type} • ` : ''}
                            {turn.language.toUpperCase()}
                          </span>
                        </div>
                        <p className="leading-relaxed">{turn.text}</p>
                        {turn.english_gloss && turn.language === 'ta' && (
                          <p className="text-[11px] opacity-75 mt-1 italic">EN gloss: {turn.english_gloss}</p>
                        )}
                      </div>
                      {!isAgent && !isSystem && (
                        <div className="h-7 w-7 rounded-full bg-gradient-to-br from-teal-500 to-cyan-500 text-white flex items-center justify-center shrink-0 mt-1 shadow-2xs">
                          <User className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
