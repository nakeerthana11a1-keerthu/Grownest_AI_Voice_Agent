import React from 'react';

interface TooltipPayloadItem {
  name?: string;
  value?: string | number;
  color?: string;
}

export const DarkChartTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl bg-white/90 border border-indigo-200/80 px-3.5 py-2.5 shadow-lg shadow-blue-900/10 backdrop-blur-md text-xs">
      {label && <div className="font-bold text-[#0F172A] mb-1">{label}</div>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 font-medium">
              <span
                className="h-2.5 w-2.5 rounded-full shadow-2xs"
                style={{ backgroundColor: entry.color || '#2563EB' }}
              />
              {entry.name}
            </span>
            <span className="font-bold text-[#0F172A]">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
