import React, { useState } from 'react';
import { Camera, MapPin, BellRing, ShieldCheck, Users } from 'lucide-react';
import AuthForm from '../components/AuthForm';

const POINTS = [
  [Camera, 'Report potholes, garbage and other problems with one photo'],
  [MapPin, 'See what’s already been reported near you'],
  [BellRing, 'Follow every report until your city fixes it'],
];

/** First screen of the site: sign in (or create an account) before using Civic Sense. */
export default function AuthPage({ onSignedIn }) {
  const [audience, setAudience] = useState('citizen'); // citizen | staff
  const [view, setView] = useState('signin');           // signin | signup
  const staff = audience === 'staff';

  const pick = (a) => { setAudience(a); setView('signin'); };

  return (
    <div className="auth-page">
      {/* Left: photo + what the service does */}
      <aside className="auth-visual">
        <img src={staff ? '/images/delhi.jpg' : '/images/hero-city.jpg'} alt="" />
        <div className="auth-visual-shade" />
        <div className="auth-visual-inner">
          <Brand light />
          <div>
            <h1 className="display">
              {staff ? <>Every report in your city, <em>ranked by urgency.</em></> : <>Cleaner, safer streets — <em>one photo at a time.</em></>}
            </h1>
            {staff ? (
              <p className="auth-visual-lead">
                Assign crews, plan routes and close issues. Citizens see every update in their “My reports”.
              </p>
            ) : (
              <ul className="auth-points">
                {POINTS.map(([Icon, text]) => (
                  <li key={text}><span><Icon size={16} /></span>{text}</li>
                ))}
              </ul>
            )}
          </div>
          <p className="auth-visual-foot">Works in every city · Free for citizens</p>
        </div>
      </aside>

      {/* Right: the form */}
      <main className="auth-panel">
        <div className="auth-panel-inner fade-in" key={audience}>
          <div className="auth-brand-mobile"><Brand /></div>

          <div className="segmented auth-audience" role="tablist" aria-label="Who are you?">
            <button role="tab" aria-selected={!staff} className={!staff ? 'on' : ''} onClick={() => pick('citizen')}>
              <Users size={15} /> Citizen
            </button>
            <button role="tab" aria-selected={staff} className={staff ? 'on' : ''} onClick={() => pick('staff')}>
              <ShieldCheck size={15} /> Municipal staff
            </button>
          </div>

          <h2 className="display" style={{ fontSize: '2rem', marginBottom: '0.4rem' }}>
            {staff ? 'Staff sign-in' : view === 'signup' ? 'Create your account' : 'Welcome back'}
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.75rem' }}>
            {staff
              ? 'Use the account issued by your municipal office.'
              : view === 'signup'
                ? 'It’s free and takes less than a minute.'
                : 'Sign in to report issues and track your reports.'}
          </p>

          <AuthForm key={audience} mode={audience} initial="signin" onViewChange={setView} onDone={onSignedIn} />

          <p className="auth-legal">
            By continuing you agree to use Civic Sense to report genuine civic issues. Your email is never shown to other citizens.
          </p>
        </div>
      </main>
    </div>
  );
}

function Brand({ light }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
      <svg width="36" height="36" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={light ? '#fff' : 'var(--primary)'} />
        <path d="M9 21V11l7 6 7-6v10" stroke={light ? 'var(--primary)' : '#fff'} strokeWidth="2.6" fill="none" strokeLinejoin="round" />
        <circle cx="25" cy="7" r="3.2" fill="var(--saffron)" />
      </svg>
      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
        <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.03em', color: light ? '#fff' : 'var(--text-main)' }}>Civic Sense</span>
        <span style={{ fontSize: '0.7rem', fontWeight: 500, color: light ? 'rgba(255,255,255,0.75)' : 'var(--text-dim)' }}>Citizen services portal</span>
      </span>
    </div>
  );
}
