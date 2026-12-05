import React, { useEffect, useState } from 'react';
import { Camera, FileText, MapPin, BarChart3 } from 'lucide-react';
import { getMyReports, onMyReportsChange } from '../services/myReports';

// Citizen-facing sections. The staff dispatch tools live in a separate portal (footer link).
const TABS = [
  { id: 'report', label: 'Report an issue', short: 'Report', icon: Camera },
  { id: 'nearby', label: 'Near me', icon: MapPin },
  { id: 'myreports', label: 'My reports', short: 'My reports', icon: FileText, showCount: true },
  { id: 'analytics', label: 'Impact', icon: BarChart3 },
];

export default function Navbar({ activeTab, setActiveTab }) {
  const [count, setCount] = useState(() => getMyReports().length);

  useEffect(() => onMyReportsChange(() => setCount(getMyReports().length)), []);

  return (
    <>
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 50,
      background: 'rgba(13, 14, 16, 0.88)',
      backdropFilter: 'saturate(140%) blur(10px)',
      WebkitBackdropFilter: 'saturate(140%) blur(10px)',
      borderBottom: '1px solid var(--border-glass)',
    }}>
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '0.95rem 1.25rem',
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
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="var(--primary)" />
            <path d="M9 21V11l7 6 7-6v10" stroke="var(--primary-ink)" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
          </svg>
          <span style={{ fontWeight: 600, fontSize: '1.02rem', letterSpacing: '-0.02em' }}>
            Civic Sense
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

      </div>
    </header>

      {/* Phone: bottom tab bar — outside the header, whose backdrop-filter would trap position:fixed */}
      <nav className="tabbar" aria-label="Main">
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
