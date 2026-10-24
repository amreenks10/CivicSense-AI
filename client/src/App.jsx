import React, { useState } from 'react';
import Navbar from './components/Navbar';
import CitizenReport from './pages/CitizenReport';
import AdminDashboard from './pages/AdminDashboard';
import AnalyticsPage from './pages/AnalyticsPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('report');

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main style={{ flex: 1 }}>
        {activeTab === 'report' && <CitizenReport />}
        {activeTab === 'admin' && <AdminDashboard />}
        {activeTab === 'analytics' && <AnalyticsPage />}
      </main>

      <footer style={{
        textAlign: 'center',
        padding: '1.5rem',
        borderTop: '1px solid var(--border-glass)',
        fontSize: '0.8rem',
        color: 'var(--text-dim)',
        marginTop: '3rem'
      }}>
        Civic Sense AI • Intelligent Urban Issue Verification & Priority Triage Platform • All Rights Reserved
      </footer>
    </div>
  );
}
