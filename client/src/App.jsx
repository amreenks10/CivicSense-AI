import React, { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import CitizenReport from './pages/CitizenReport';
import MyReports from './pages/MyReports';
import Nearby from './pages/Nearby';
import AdminDashboard from './pages/AdminDashboard';
import AnalyticsPage from './pages/AnalyticsPage';

// Each tab has its own URL hash so pages can be linked and the back button works.
const HASHES = { report: '', nearby: 'near-me', myreports: 'my-reports', analytics: 'impact', admin: 'staff' };
const ALIASES = { dispatch: 'admin', analytics: 'analytics' }; // older links
const tabFromHash = () => {
  const h = window.location.hash.replace('#', '');
  return Object.keys(HASHES).find((k) => HASHES[k] === h && h) || ALIASES[h] || 'report';
};

export default function App() {
  const [activeTab, setActiveTab] = useState(tabFromHash);

  useEffect(() => {
    const onHash = () => setActiveTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (tab) => {
    const hash = HASHES[tab] ? `#${HASHES[tab]}` : window.location.pathname;
    window.history.pushState(null, '', hash);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar activeTab={activeTab} setActiveTab={go} />

      <main style={{ flex: 1 }}>
        {activeTab === 'report' && <CitizenReport onNavigate={go} />}
        {activeTab === 'nearby' && <Nearby onNavigate={go} />}
        {activeTab === 'myreports' && <MyReports onNavigate={go} />}
        {activeTab === 'admin' && <AdminDashboard onNavigate={go} />}
        {activeTab === 'analytics' && <AnalyticsPage />}
      </main>

      <footer style={{ borderTop: '1px solid var(--border-glass)', marginTop: '4rem' }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '1.75rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          fontSize: '0.82rem',
          color: 'var(--text-dim)',
        }}>
          <span>© {new Date().getFullYear()} Civic Sense · Chitkara University capstone project</span>
          <span style={{ display: 'inline-flex', gap: '1.25rem', flexWrap: 'wrap' }}>
            <span>Made for cleaner, safer streets.</span>
            <button className="btn-ghost" style={{ padding: 0, fontSize: 'inherit', color: 'var(--text-muted)' }} onClick={() => go('admin')}>
              Municipal staff? Open the staff portal →
            </button>
          </span>
        </div>
      </footer>
    </div>
  );
}
