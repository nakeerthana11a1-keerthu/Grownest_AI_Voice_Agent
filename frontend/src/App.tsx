import React, { useEffect, useState } from 'react';
import { Layout, type NavPage } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { VoiceAgentPage } from './pages/VoiceAgentPage';
import { CustomersPage } from './pages/CustomersPage';
import { CallHistoryPage } from './pages/CallHistoryPage';
import { ConversationHistoryPage } from './pages/ConversationHistoryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ScenariosPage } from './pages/ScenariosPage';
import { api } from './services/api';
import type { CustomerDocument, ScenarioDefinition, SystemStatus } from './types';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [callCustomer, setCallCustomer] = useState<CustomerDocument | null>(null);
  const [loadedScenario, setLoadedScenario] = useState<ScenarioDefinition | null>(null);

  useEffect(() => {
    api.getSystemStatus().then(setSystemStatus).catch(() => {});
  }, []);

  return (
    <Layout activePage={activePage} onNavigate={setActivePage} systemStatus={systemStatus}>
      {activePage === 'dashboard' && (
        <DashboardPage
          demoMode={systemStatus?.demo_mode ?? true}
          onOpenVoiceAgent={() => setActivePage('agent')}
          onOpenScenarios={() => setActivePage('scenarios')}
        />
      )}
      {activePage === 'agent' && (
        <VoiceAgentPage
          initialCustomer={callCustomer}
          initialScenario={loadedScenario}
          onClearInitial={() => {
            setCallCustomer(null);
            setLoadedScenario(null);
          }}
        />
      )}
      {activePage === 'customers' && (
        <CustomersPage
          onCallCustomer={(cust) => {
            setCallCustomer(cust);
            setLoadedScenario(null);
            setActivePage('agent');
          }}
        />
      )}
      {activePage === 'calls' && <CallHistoryPage />}
      {activePage === 'conversations' && <ConversationHistoryPage />}
      {activePage === 'analytics' && <AnalyticsPage />}
      {activePage === 'settings' && <SettingsPage />}
      {activePage === 'scenarios' && (
        <ScenariosPage
          onLoadInAgent={(scenario) => {
            setLoadedScenario(scenario);
            setCallCustomer(null);
            setActivePage('agent');
          }}
        />
      )}
    </Layout>
  );
}

export default App;
