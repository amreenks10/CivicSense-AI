import React, { useEffect, useRef, useState } from 'react';
import { Camera, FileText, MapPin, BarChart3, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { getMyReports, onMyReportsChange } from '../services/myReports';
import { useUser, signOut } from '../services/auth';

// Citizen-facing sections. The staff dispatch tools live in a separate portal (footer link).
const STAFF_TABS = [
  { id: 'admin', label: 'Dispatch', icon: ShieldCheck },
  { id: 'nearby', label: 'Map', icon: MapPin },
  { id: 'analytics', label: 'Impact', icon: BarChart3 },
];

const CITIZEN_TABS = [
  { id: 'report', label: 'Report an issue', short: 'Report', icon: Camera },
  { id: 'nearby', label: 'Near me', icon: MapPin },
  { id: 'myreports', label: 'My reports', short: 'My reports', icon: FileText, showCount: true },
  { id: 'analytics', label: 'Impact', icon: BarChart3 },
];

export default function Navbar({ activeTab, setActiveTab, onSignIn }) {
  const user = useUser();
  const TABS = user?.role === 'staff' ? STAFF_TABS : CITIZEN_TABS;
  const [count, setCount] = useState(() => getMyReports().length);

  useEffect(() => onMyReportsChange(() => setCount(getMyReports().length)), []);
  useEffect(() => setCount(getMyReports().length), [user]);

  return (
    <>
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 50,
      background: 'rgba(255, 255, 255, 0.92)',
      backdropFilter: 'saturate(140%) blur(10px)',
      WebkitBackdropFilter: 'saturate(140%) blur(10px)',
      borderBottom: '1px solid var(--border-glass)',
    }}>
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '0.8rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        gap: '2rem',
        flexWrap: 'wrap',
      }}>
        {/* Wordmark */}
        <button
          onClick={() => setActiveTab('report')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-main)', padding: 0 }}
          aria-label="Civic Sense home"
        >
          <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--primary)" />
            <path d="M9 21V11l7 6 7-6v10" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
            <circle cx="25" cy="7" r="3.2" fill="var(--saffron)" />
          </svg>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.1 }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.08rem', letterSpacing: '-0.03em' }}>Civic Sense</span>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 500, letterSpacing: '0.02em' }}>Citizen services portal</span>
          </span>
        </button>

        <nav className="topnav" style={{ display: 'flex', gap: '1.5rem', flex: 1, flexWrap: 'wrap' }} aria-label="Main">
          {TABS.map(({ id, label, icon: Icon, showCount }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`nav-link${activeTab === id ? ' active' : ''}`}
              aria-current={activeTab === id ? 'page' : undefined}
            >
              <Icon size={16} strokeWidth={1.8} />
              <span className="nav-label">{label}</span>
              {showCount && count > 0 && <span className="nav-count">{count}</span>}
            </button>
          ))}
        </nav>

        {user ? <AccountMenu user={user} onNavigate={setActiveTab} /> : (
          <button className="btn-secondary" onClick={onSignIn} style={{ padding: '0.45rem 0.9rem', marginLeft: 'auto' }}>
            <LogIn size={15} /> Sign in
          </button>
        )}
      </div>
    </header>

      {/* Phone: bottom tab bar — outside the header, whose backdrop-filter would trap position:fixed */}
      <nav className="tabbar" aria-label="Main" style={{ gridTemplateColumns: `repeat(${TABS.length}, 1fr)` }}>
        {TABS.map(({ id, short, label, icon: Icon, showCount }) => (
          <button key={id} onClick={() => setActiveTab(id)} className={activeTab === id ? 'on' : ''} aria-current={activeTab === id ? 'page' : undefined}>
            <span style={{ position: 'relative', display: 'inline-flex' }}>
              <Icon size={20} strokeWidth={1.8} />
              {showCount && count > 0 && <span className="tabbar-dot">{count}</span>}
            </span>
            {short || label}
          </button>
        ))}
      </nav>
    </>
  );
}

function AccountMenu({ user, onNavigate }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const initials = user.name.split(/s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const go = (tab) => { setOpen(false); onNavigate(tab); };

  return (
    <div ref={ref} style={{ position: 'relative', marginLeft: 'auto' }}>
      <button className="account-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <span className="avatar" aria-hidden="true">{initials}</span>
        <span className="nav-label" style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name.split(' ')[0]}</span>
      </button>
      {open && (
        <div className="account-menu fade-in" role="menu">
          <div className="who">
            <div style={{ fontWeight: 600 }}>{user.name}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
            <span className="role-pill">{user.role === 'staff' ? 'Municipal staff' : 'Citizen'}</span>
          </div>
          {user.role === 'staff' ? (
            <button className="btn-ghost" role="menuitem" onClick={() => go('admin')}><ShieldCheck size={15} /> Staff portal</button>
          ) : (
            <button className="btn-ghost" role="menuitem" onClick={() => go('myreports')}><FileText size={15} /> My reports</button>
          )}
          <button className="btn-ghost" role="menuitem" onClick={() => { setOpen(false); signOut(); onNavigate('report'); }}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
