import React, { useState } from 'react';
import { Loader2, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import { signIn, signUp, authErrorMessage } from '../services/auth';

/**
 * Sign-in / create-account form.
 * mode: 'citizen' (sign in or sign up) | 'staff' (sign in only — staff accounts are issued by the city)
 */
// Demo account (created by the server on startup) — pre-filled on the citizen sign-in form.
export const DEMO_EMAIL = 'user123@gmail.com';
export const DEMO_PASSWORD = '123456';
export const STAFF_DEMO_EMAIL = 'staff123@gmail.com';
export const STAFF_DEMO_PASSWORD = '123456';

export default function AuthForm({ mode = 'citizen', initial = 'signin', onDone, onViewChange }) {
  const [view, setView] = useState(mode === 'staff' ? 'signin' : initial);
  const [name, setName] = useState('');
  const demo = mode === 'staff' || initial === 'signin';
  const demoEmail = mode === 'staff' ? STAFF_DEMO_EMAIL : DEMO_EMAIL;
  const demoPassword = mode === 'staff' ? STAFF_DEMO_PASSWORD : DEMO_PASSWORD;
  const [email, setEmail] = useState(demo ? demoEmail : '');
  const [password, setPassword] = useState(demo ? demoPassword : '');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const signingUp = view === 'signup';

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (signingUp && password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    try {
      const user = signingUp ? await signUp(name, email, password) : await signIn(email, password);
      onDone?.(user);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const switchTo = (v) => {
    setView(v);
    setError(null);
    onViewChange?.(v);
    // Start a new account with empty fields; going back to sign-in restores the demo login.
    setEmail(v === 'signup' ? '' : demoEmail);
    setPassword(v === 'signup' ? '' : demoPassword);
  };

  return (
    <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {signingUp && (
        <label className="auth-field">
          <span>Full name</span>
          <input className="form-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required placeholder="e.g. Priya Sharma" />
        </label>
      )}
      <label className="auth-field">
        <span>{mode === 'staff' ? 'Staff email' : 'Email'}</span>
        <input className="form-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@example.com" />
      </label>
      <label className="auth-field">
        <span>Password</span>
        <div style={{ position: 'relative' }}>
          <input
            className="form-input"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            required
            minLength={signingUp ? 8 : undefined}
            placeholder={signingUp ? 'At least 8 characters' : ''}
            style={{ paddingRight: '2.6rem' }}
          />
          <button type="button" className="btn-ghost" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}
            style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', padding: '0.35rem' }}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </label>

      {error && (
        <p role="alert" style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', fontSize: '0.86rem', color: 'var(--accent-rose)' }}>
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} /> {error}
        </p>
      )}

      <button className="btn-primary" type="submit" disabled={busy} style={{ justifyContent: 'center', marginTop: '0.25rem' }}>
        {busy && <Loader2 size={16} className="spin" />}
        {signingUp ? 'Create account' : 'Sign in'}
      </button>

      {mode === 'citizen' ? (
        <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          {signingUp ? 'Already have an account?' : 'New to Civic Sense?'}{' '}
          <button type="button" className="link-btn" onClick={() => switchTo(signingUp ? 'signin' : 'signup')}>
            {signingUp ? 'Sign in' : 'Create a free account'}
          </button>
        </p>
      ) : (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textAlign: 'center' }}>
          Staff accounts are issued by the municipal office. Citizens can’t sign up here.
        </p>
      )}
    </form>
  );
}
