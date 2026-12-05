import React, { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import CitizenReport from './pages/CitizenReport';
import MyReports from './pages/MyReports';
import Nearby from './pages/Nearby';
import AdminDashboard from './pages/AdminDashboard';
import AnalyticsPage from './pages/AnalyticsPage';
import AuthForm from './components/AuthForm';
import { Modal } from './components/ui';
import AuthPage from './pages/AuthPage';
import { useUser } from './services/auth';

// Each tab has its own URL hash so pages can be linked and the back button works.
const HASHES = { report: '', nearby: 'near-me', myreports: 'my-reports', analytics: 'impact', admin: 'staff' };
const ALIASES = { dispatch: 'admin', analytics: 'analytics' }; // older links
const tabFromHash = () => {
  const h = window.location.hash.replace('#', '');
  return Object.keys(HASHES).find((k) => HASHES[k] === h && h) || ALIASES[h] || 'report';
};

export default function App() {
  const user = useUser();
  const [activeTab, setActiveTab] = useState(tabFromHash);

  useEffect(() => {
    const onHash = () => setActiveTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Sign-in dialog. Pages call askSignIn({ reason, onDone }) when an action needs an account.
  const [auth, setAuth] = useState(null);
  const askSignIn = useCallback((opts = {}) => setAuth({ initial: 'signin', ...opts }), []);
  const closeAuth = useCallback(() => setAuth(null), []);

  const go = (tab) => {
    const hash = HASHES[tab] ? `#${HASHES[tab]}` : window.location.pathname;
    window.history.pushState(null, '', hash);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Signing in comes first: nobody sees the app until they have an account.
  if (!user) return <AuthPage onSignedIn={(u) => go(u.role === 'staff' ? 'admin' : 'report')} />;

  // Staff work from the dispatch dashboard; citizen-only pages send them there.
  const isStaff = user.role === 'staff';
  const tab = isStaff && (activeTab === 'report' || activeTab === 'myreports') ? 'admin' : activeTab;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar activeTab={tab} setActiveTab={go} onSignIn={() => askSignIn()} />

      <main style={{ flex: 1 }}>
        {tab === 'report' && <CitizenReport onNavigate={go} askSignIn={askSignIn} />}
        {tab === 'nearby' && <Nearby onNavigate={go} />}
        {tab === 'myreports' && <MyReports onNavigate={go} askSignIn={askSignIn} />}
        {tab === 'admin' && <AdminDashboard onNavigate={go} />}
        {tab === 'analytics' && <AnalyticsPage />}
      </main>

      <Modal open={!!auth} title={auth?.initial === 'signup' ? 'Create your account' : 'Sign in to Civic Sense'} onClose={closeAuth} width={420}>
        {auth?.reason && <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.1rem' }}>{auth.reason}</p>}
        {auth && (
          <AuthForm
            initial={auth.initial}
            onDone={(user) => { const next = auth.onDone; setAuth(null); next?.(user); }}
          />
        )}
      </Modal>

      <footer className="site-footer" style={{ marginTop: tab === 'report' ? 0 : '5rem' }}>
        <div className="cols">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.9rem' }}>
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
                <rect width="32" height="32" rx="8" fill="#fff" />
                <path d="M9 21V11l7 6 7-6v10" stroke="#1450c8" strokeWidth="2.8" fill="none" strokeLinejoin="round" />
              </svg>
              <strong style={{ color: '#fff', fontSize: '1.05rem', fontFamily: 'var(--font-heading)' }}>Civic Sense</strong>
            </div>
            <p style={{ maxWidth: 340 }}>
              A citizen reporting platform for cleaner, safer streets. Report an issue with a photo, and follow it until your city fixes it.
            </p>
          </div>
          <div>
            <h4>For citizens</h4>
            <ul>
              <li><button onClick={() => go('report')}>Report an issue</button></li>
              <li><button onClick={() => go('nearby')}>Issues near me</button></li>
              <li><button onClick={() => go('myreports')}>My reports</button></li>
              <li><button onClick={() => go('analytics')}>City impact</button></li>
            </ul>
          </div>
          <div>
            <h4>For municipal staff</h4>
            <ul>
              <li><button onClick={() => go('admin')}>Staff portal sign-in</button></li>
              <li><button onClick={() => go('admin')}>Crew dispatch</button></li>
            </ul>
          </div>
        </div>
        <div className="base">
          <div>
            <span>© {new Date().getFullYear()} Civic Sense · Chitkara University capstone project</span>
            <span>Map data © OpenStreetMap contributors · Photos: Unsplash</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
