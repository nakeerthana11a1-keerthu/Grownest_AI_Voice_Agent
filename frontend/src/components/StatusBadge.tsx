import React from 'react';

const STYLES: Record<string, string> = {
  hot_lead: 'bg-gradient-to-r from-rose-100/90 to-orange-100/80 text-rose-700 border-rose-300/80',
  warm_lead: 'bg-gradient-to-r from-violet-100/90 to-indigo-100/80 text-violet-700 border-violet-300/80',
  cold_lead: 'bg-sky-50/90 text-slate-600 border-sky-200',
  qualified: 'bg-gradient-to-r from-teal-100/90 to-cyan-100/80 text-teal-800 border-teal-300/80',
  qualified_lead: 'bg-gradient-to-r from-teal-100/90 to-cyan-100/80 text-teal-800 border-teal-300/80',
  completed: 'bg-gradient-to-r from-teal-100/90 to-emerald-100/80 text-teal-800 border-teal-300/80',
  high: 'bg-teal-100/80 text-teal-800 border-teal-300/80',
  warm: 'bg-sky-100/85 text-blue-700 border-sky-300/80',
  follow_up_scheduled: 'bg-sky-100/85 text-blue-700 border-sky-300/80',
  recovered_callback: 'bg-violet-100/85 text-violet-700 border-violet-300/80',
  medium: 'bg-sky-100/85 text-blue-700 border-sky-300/80',
  in_progress: 'bg-cyan-100/85 text-cyan-800 border-cyan-300/80',
  needs_follow_up: 'bg-amber-100/85 text-amber-800 border-amber-300/80',
  incomplete: 'bg-amber-100/85 text-amber-800 border-amber-300/80',
  pending: 'bg-slate-100/90 text-slate-600 border-slate-300/70',
  unknown: 'bg-slate-100/90 text-slate-600 border-slate-300/70',
  disqualified: 'bg-rose-100/85 text-rose-700 border-rose-300/80',
  not_interested: 'bg-rose-100/85 text-rose-700 border-rose-300/80',
  failed: 'bg-rose-100/85 text-rose-700 border-rose-300/80',
  failed_silence: 'bg-rose-100/85 text-rose-700 border-rose-300/80',
  failed_error: 'bg-rose-100/85 text-rose-700 border-rose-300/80',
  low: 'bg-rose-100/85 text-rose-700 border-rose-300/80',
  en: 'bg-sky-100/85 text-blue-700 border-sky-300/80',
  ta: 'bg-violet-100/85 text-violet-700 border-violet-300/80',
  inbound: 'bg-indigo-100/80 text-indigo-700 border-indigo-200',
  outbound: 'bg-purple-100/80 text-purple-700 border-purple-200',
  voice: 'bg-cyan-100/80 text-cyan-800 border-cyan-300/80',
  whatsapp_demo: 'bg-teal-100/85 text-teal-800 border-teal-300/80',
};

const LABELS: Record<string, string> = {
  ta: 'தமிழ் (TA)',
  en: 'English (EN)',
  hot_lead: 'Hot Lead',
  warm_lead: 'Warm Lead',
  cold_lead: 'Cold Lead',
  whatsapp_demo: 'WhatsApp (Demo)',
};

export const StatusBadge: React.FC<{ value: string; label?: string }> = ({ value, label }) => {
  const cls = STYLES[value] || 'bg-slate-100/90 text-slate-700 border-slate-200';
  const text =
    label ||
    LABELS[value] ||
    value.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cls}`}
    >
      {text}
    </span>
  );
};
