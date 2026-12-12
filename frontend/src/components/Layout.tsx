import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Cpu,
  FlaskConical,
  History,
  Info,
  Menu,
  MessagesSquare,
  PhoneCall,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { SystemStatus } from '../types';
import { NeuralBackground } from './NeuralBackground';

export type NavPage =
  | 'dashboard'
  | 'agent'
  | 'customers'
  | 'calls'
  | 'conversations'
  | 'analytics'
  | 'scenarios'
  | 'settings';

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  systemStatus: SystemStatus | null;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'agent', label: 'AI Voice Agent', icon: PhoneCall },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'calls', label: 'Call History', icon: History },
  { id: 'conversations', label: 'Conversation History', icon: MessagesSquare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'scenarios', label: 'Test Scenarios (18)', icon: FlaskConical },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  systemStatus,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showSystemModal, setShowSystemModal] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-sky-50/85 via-indigo-50/80 to-violet-100/85 backdrop-blur-xl text-[#0F172A] border-r border-white/80 shadow-lg shadow-blue-900/5">
      {/* Brand Block */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-indigo-200/50">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-violet-600 text-white shadow-md shadow-blue-500/25 shrink-0">
          <Bot className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-[#0F172A] truncate">Grownest AI</div>
          <div className="text-[11px] font-semibold bg-gradient-to-r from-blue-600 via-teal-600 to-violet-600 bg-clip-text text-transparent truncate">
            Voice & Workflow Engine
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1.5 px-3 py-4 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`group relative w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 text-white shadow-md shadow-blue-600/25'
                  : 'text-slate-700 hover:bg-white/75 hover:text-blue-700 hover:shadow-xs border border-transparent hover:border-white/90'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  active ? 'text-cyan-200' : 'text-blue-600/80 group-hover:text-teal-600'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bilingual Core Glass Card */}
      <div className="p-4 border-t border-indigo-200/50">
        <div className="rounded-2xl bg-gradient-to-br from-white/80 via-sky-50/80 to-violet-100/80 p-3.5 border border-white/90 shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-blue-600" /> Bilingual AI
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-teal-500 to-blue-600 text-white shadow-2xs">
              EN + தமிழ்
            </span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Real-time STT/TTS, neural lead qualification, silence recovery & WhatsApp workflow.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen flex text-[#0F172A]">
      <NeuralBackground />

      {/* Desktop Sidebar */}
      <aside className="relative z-20 hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-indigo-950/25 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[82vw] h-full z-10">
            <button
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-white/60"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/55 backdrop-blur-xl border-b border-white/80 px-4 sm:px-6 py-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 max-w-7xl mx-auto">
            <div className="flex items-center gap-3">
              <button
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-indigo-200/80 bg-white/75 text-slate-700 hover:bg-white"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] bg-gradient-to-r from-blue-600 via-teal-600 to-violet-600 bg-clip-text text-transparent flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-teal-600" /> Grownest AI • Neural Workflow Engine
                </div>
                <h1 className="text-base sm:text-lg font-bold text-[#0F172A] leading-tight">
                  {NAV_ITEMS.find((i) => i.id === activePage)?.label || 'Grownest AI Voice Agent'}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {systemStatus && (
                <button
                  onClick={() => setShowSystemModal(true)}
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold border backdrop-blur-md transition ${
                    systemStatus.demo_mode
                      ? 'bg-amber-50/90 text-amber-800 border-amber-300/80 hover:bg-amber-100'
                      : 'bg-teal-50/90 text-teal-800 border-teal-300/80 hover:bg-teal-100'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      systemStatus.demo_mode ? 'bg-amber-500 animate-pulse' : 'bg-teal-600'
                    }`}
                  />
                  <span>
                    {systemStatus.demo_mode ? 'Demo Mode Active' : 'Live Gemini + MongoDB'}
                  </span>
                  <Info className="h-3.5 w-3.5 opacity-80" />
                </button>
              )}

              <button
                onClick={() => onNavigate('agent')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-blue-600/25 hover:brightness-110 hover:-translate-y-0.5 transition-all"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Launch AI Agent</span>
              </button>
            </div>
          </div>
        </header>

        <main key={activePage} className="animate-page-enter flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* System / Demo Mode Modal */}
      {showSystemModal && systemStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-indigo-950/25 backdrop-blur-sm">
          <div className="ai-card rounded-2xl max-w-md w-full p-6 text-[#0F172A]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-blue-600" />
                <h2 className="text-base font-bold text-[#0F172A]">Runtime & Integration Status</h2>
              </div>
              <button
                onClick={() => setShowSystemModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-sky-50/85 border border-sky-200/80">
                <div className="text-xs text-slate-500">AI Engine</div>
                <div className="font-semibold text-[#0F172A] mt-0.5">
                  {systemStatus.ai_mode === 'gemini'
                    ? `Google Gemini (${systemStatus.gemini_model})`
                    : 'Demo Bilingual NLU Rule Engine (Fallback)'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-violet-50/85 border border-violet-200/80">
                <div className="text-xs text-slate-500">Database Storage</div>
                <div className="font-semibold text-[#0F172A] mt-0.5">
                  {systemStatus.database_mode === 'mongodb'
                    ? 'Live MongoDB'
                    : 'JSON-Persisted Demo Store (MongoDB-compatible)'}
                </div>
                <div className="text-xs text-slate-600 mt-1">{systemStatus.database_detail}</div>
              </div>
              <div className="p-3 rounded-xl bg-teal-50/85 border border-teal-200/80 text-xs text-slate-700 leading-relaxed">
                <strong>Telephony & WhatsApp Note:</strong> WhatsApp & inbound/outbound calls run in
                simulated Demo Mode until external provider credentials (`GEMINI_API_KEY`, `MONGODB_URI`,
                and telephony/WhatsApp webhooks) are configured in `backend/.env`.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
