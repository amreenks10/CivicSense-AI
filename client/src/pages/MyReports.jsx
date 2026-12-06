import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, MapPin, RefreshCw, Trash2, Users, WifiOff, Search, Truck, CheckCircle2, Loader2, Eye, LogIn, Smartphone } from 'lucide-react';
import { getMyReports, onMyReportsChange, refreshMyReportStatuses, removeMyReport, followReport, syncAccountReports } from '../services/myReports';
import { useUser } from '../services/auth';
import AuthForm from '../components/AuthForm';
import { trackReport } from '../services/api';
import { CATEGORIES } from '../constants/categories';
import { EmptyReportsArt } from '../components/GuideArt';
import { timeAgo } from '../components/TicketCard';

const STEPS = ['Submitted', 'Verified', 'Crew assigned', 'Fixed'];

// How far along the timeline a report is, based on what the city has done with it.
const stepFor = (r) => {
  if (r.ticketStatus === 'resolved' || r.status === 'resolved') return 3;
  if (r.ticketStatus === 'in_progress' || r.status === 'assigned') return 2;
  return 1;
};
const isFixed = (r) => stepFor(r) === 3;

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'In progress' },
  { id: 'resolved', label: 'Fixed' },
];

export default function MyReports({ onNavigate = () => {} }) {
  const user = useUser();
  if (!user) return <SignedOut onNavigate={onNavigate} />;
  return <MyReportsList key={user.id} onNavigate={onNavigate} />;
}

/** Shown when nobody is signed in: sign-in form plus public "track a report" lookup. */
function SignedOut({ onNavigate }) {
  return (
    <div className="page">
      <section style={{ marginBottom: '2rem', maxWidth: 640 }}>
        <p className="eyebrow" style={{ marginBottom: '0.85rem' }}>Your activity</p>
        <h1 className="display" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.2rem)' }}>My reports</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
          Sign in to see every issue you’ve reported and follow it until it’s fixed — on your phone, laptop or any other device.
        </p>
      </section>
      <div className="signin-grid">
        <div className="glass-card auth-card" style={{ margin: 0 }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <LogIn size={18} color="var(--primary)" /> Sign in to continue
          </h2>
          <AuthForm />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <ul className="glass-card" style={{ listStyle: 'none', padding: '1.25rem 1.4rem', display: 'flex', flexDirection: 'column', gap: '0.9rem', fontSize: '0.92rem' }}>
            {[
              [Smartphone, 'Your reports follow you to every device you sign in on.'],
              [Truck, 'See when a crew is assigned and when the issue is fixed.'],
              [Eye, 'Follow issues other people reported in your area.'],
            ].map(([Icon, text]) => (
              <li key={text} style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                <Icon size={18} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} /> <span>{text}</span>
              </li>
            ))}
          </ul>
          <TrackBox canFollow={false} />
          <button className="btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => onNavigate('nearby')}>
            <MapPin size={15} /> Browse issues near me without signing in
          </button>
        </div>
      </div>
    </div>
  );
}

function MyReportsList({ onNavigate }) {
  const [reports, setReports] = useState(getMyReports);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [removeError, setRemoveError] = useState(null);

  const remove = async (id) => {
    setRemoveError(null);
    try {
      await removeMyReport(id);
      setConfirmId(null);
    } catch {
      setRemoveError('Couldn’t remove the report — the server isn’t reachable. Please try again.');
    }
  };

  useEffect(() => onMyReportsChange(() => setReports(getMyReports())), []);

  const refresh = async () => {
    setRefreshing(true);
    try {
      try { await syncAccountReports(); } catch { /* offline — use what this browser has */ }
      setReports(await refreshMyReportStatuses());
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const counts = useMemo(() => ({
    all: reports.length,
    open: reports.filter((r) => !isFixed(r)).length,
    resolved: reports.filter(isFixed).length,
  }), [reports]);

  const visible = reports.filter((r) => filter === 'all' || (filter === 'open' ? !isFixed(r) : isFixed(r)));

  return (
    <div className="page">
      <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: '0.85rem' }}>Your activity</p>
          <h1 className="display" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.2rem)' }}>My reports</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Follow what the city does with each report — from the moment you send it until it’s fixed.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {reports.length > 0 && (
            <button className="btn-secondary" onClick={refresh} disabled={refreshing}>
              <RefreshCw size={15} className={refreshing ? 'spin' : ''} /> Check for updates
            </button>
          )}
          <button className="btn-primary" onClick={() => onNavigate('report')}>
            New report <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <TrackBox />

      {reports.length === 0 ? (
        <div className="glass-card fade-in" style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
          <EmptyReportsArt />
          <h2 style={{ fontSize: '1.35rem', marginTop: '1.5rem' }}>No reports yet</h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: 420, margin: '0.5rem auto 1.5rem' }}>
            When you report a pothole, an overflowing bin or anything else on your street, it will show up here so you can follow its progress.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn-primary" onClick={() => onNavigate('report')}>
              Report your first issue <ArrowRight size={16} />
            </button>
            <button className="btn-secondary" onClick={() => onNavigate('nearby')}>
              <MapPin size={15} /> See issues near me
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="glass-card stat-strip three" style={{ marginBottom: '1.5rem' }}>
            {[
              ['Reports you’re following', counts.all],
              ['Being worked on', counts.open],
              ['Fixed', counts.resolved],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="eyebrow" style={{ fontSize: '0.66rem' }}>{k}</div>
                <div className="display" style={{ fontSize: '2.2rem', marginTop: '0.2rem' }}>{v}</div>
              </div>
            ))}
          </div>

          <div role="tablist" aria-label="Filter reports" style={{ display: 'flex', gap: '0.4rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            {FILTERS.map((f) => (
              <button key={f.id} role="tab" aria-selected={filter === f.id} className="chip" aria-pressed={filter === f.id} style={{ padding: '0.4rem 0.8rem' }} onClick={() => setFilter(f.id)}>
                {f.label}
                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{counts[f.id]}</span>
              </button>
            ))}
          </div>

          {removeError && (
            <p role="alert" style={{ color: '#b42318', fontSize: '0.85rem', marginBottom: '0.75rem' }}>{removeError}</p>
          )}
          {visible.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', padding: '2rem 0' }}>Nothing in this list right now.</p>
          ) : (
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {visible.map((r) => (
                <ReportRow
                  key={r.id}
                  report={r}
                  confirming={confirmId === r.id}
                  onAskRemove={() => setConfirmId(r.id)}
                  onCancelRemove={() => setConfirmId(null)}
                  onRemove={() => remove(r.id)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** Look up any report by its reference number and optionally follow it. */
function TrackBox({ canFollow = true }) {
  const [ref, setRef] = useState('');
  const [state, setState] = useState({ kind: 'idle' }); // idle | loading | found | missing | error

  const lookup = async (e) => {
    e.preventDefault();
    const q = ref.trim();
    if (!q) return;
    setState({ kind: 'loading' });
    try {
      const t = await trackReport(/^\d+$/.test(q) ? `TKT-${q}` : q);
      setState(t ? { kind: 'found', ticket: t } : { kind: 'missing' });
    } catch {
      setState({ kind: 'error' });
    }
  };

  const t = state.ticket;
  const already = t && getMyReports().some((r) => r.ticketNumber === t.ticketNumber);

  return (
    <div className="glass-card" style={{ padding: '1.1rem 1.25rem', marginBottom: '1.5rem' }}>
      <form onSubmit={lookup} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 220px' }}>
          <div style={{ fontWeight: 500 }}>Track a report</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>Have a reference number from a friend or another device? Look it up.</div>
        </div>
        <div style={{ position: 'relative', flex: '0 1 220px' }}>
          <Search size={15} color="var(--text-dim)" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
          <input className="form-input mono" style={{ paddingLeft: '2.1rem', textTransform: 'uppercase' }} placeholder="TKT-104" value={ref} onChange={(e) => setRef(e.target.value)} aria-label="Reference number" />
        </div>
        <button className="btn-secondary" disabled={state.kind === 'loading'}>
          {state.kind === 'loading' ? <Loader2 size={15} className="spin" /> : 'Look up'}
        </button>
      </form>

      {state.kind === 'missing' && <p style={{ fontSize: '0.85rem', color: 'var(--accent-amber)', marginTop: '0.75rem' }}>No report with that reference. Check the number and try again.</p>}
      {state.kind === 'error' && <p style={{ fontSize: '0.85rem', color: 'var(--accent-rose)', marginTop: '0.75rem' }}>Couldn’t reach the city’s system. Try again in a moment.</p>}
      {state.kind === 'found' && (
        <div className="fade-in" style={{ marginTop: '0.9rem', padding: '0.9rem', borderRadius: 8, background: 'var(--bg-inset)', border: '1px solid var(--border-glass)', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}><span className="mono">{t.ticketNumber}</span> · {t.city}</div>
            <div style={{ fontWeight: 500 }}>{t.title}</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}><StatusLine ticketStatus={t.status} crewName={t.crewName} resolutionNotes={t.resolutionNotes} /></div>
          </div>
          {canFollow && (
            <button className="btn-primary" disabled={already} onClick={() => followReport(t)}>
              {already ? 'In your list' : (<><Eye size={15} /> Follow this report</>)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function StatusLine({ ticketStatus, crewName, resolutionNotes }) {
  if (ticketStatus === 'resolved') {
    return <span style={{ color: 'var(--accent-emerald)' }}>Fixed{resolutionNotes ? ` — “${resolutionNotes}”` : ''}</span>;
  }
  if (ticketStatus === 'in_progress') {
    return <span style={{ color: 'var(--accent-amber)' }}>{crewName ? `${crewName} has been assigned` : 'A crew has been assigned'}</span>;
  }
  return <span>Verified and waiting for a crew</span>;
}

function ReportRow({ report: r, confirming, onAskRemove, onCancelRemove, onRemove }) {
  const cat = CATEGORIES.find((c) => c.value === r.category);
  const Icon = cat?.icon;
  const step = stepFor(r);
  const fixed = step === 3;

  return (
    <li className="glass-card fade-in" style={{ padding: '1.1rem', display: 'flex', gap: '1.1rem', flexWrap: 'wrap' }}>
      <div style={{ width: 96, height: 96, borderRadius: 8, overflow: 'hidden', flexShrink: 0, background: 'var(--bg-inset)', border: '1px solid var(--border-glass)', display: 'grid', placeItems: 'center' }}>
        {r.thumbnail
          ? <img src={r.thumbnail} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : Icon && <Icon size={26} color="var(--text-dim)" />}
      </div>

      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '1.02rem' }}>{cat?.label || r.category}</h3>
          <span className="badge" style={fixed ? { color: '#13693e', borderColor: '#bfe3cc' } : undefined}>{STEPS[step]}</span>
          {r.followed && <span className="badge"><Eye size={11} /> Following</span>}
          {r.offline && <span className="badge" title="Saved on this device while the server was offline"><WifiOff size={11} /> Offline</span>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
          <MapPin size={13} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.address}</span>
        </div>

        {r.description && (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.4rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {r.description}
          </p>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.35rem', marginTop: '0.9rem', maxWidth: 520 }}>
          {STEPS.map((s, i) => (
            <div key={s}>
              <div style={{ height: 3, borderRadius: 2, background: i <= step ? (fixed ? 'var(--accent-emerald)' : 'var(--primary)') : 'var(--border-strong)' }} />
              <div style={{ fontSize: '0.72rem', marginTop: '0.35rem', color: i <= step ? 'var(--text-main)' : 'var(--text-dim)' }}>{s}</div>
            </div>
          ))}
        </div>

        {/* What the city did */}
        {step >= 2 && (
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', marginTop: '0.75rem', fontSize: '0.85rem', color: fixed ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
            {fixed ? <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} /> : <Truck size={15} style={{ flexShrink: 0, marginTop: 2 }} />}
            <span>
              {fixed
                ? <>Fixed {r.resolvedAt ? timeAgo(r.resolvedAt) : ''}{r.resolutionNotes ? <> — <span style={{ color: 'var(--text-muted)' }}>“{r.resolutionNotes}”</span></> : ''}</>
                : <>{r.crewName || 'A crew'} is on it{r.assignedAt ? ` · assigned ${timeAgo(r.assignedAt)}` : ''}</>}
            </span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between', gap: '0.5rem', marginLeft: 'auto', textAlign: 'right' }}>
        <div>
          <div className="mono" style={{ fontSize: '0.85rem' }}>{r.ticketNumber}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{timeAgo(r.createdAt)}</div>
          {r.groupedWith > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.3rem', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              <Users size={12} /> {r.groupedWith} people reported this
            </div>
          )}
        </div>

        {confirming ? (
          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Remove this report?</span>
            <button className="btn-ghost" style={{ padding: '0.3rem 0.55rem', fontSize: '0.78rem' }} onClick={onCancelRemove}>Cancel</button>
            <button className="btn-secondary" style={{ padding: '0.3rem 0.55rem', fontSize: '0.78rem', color: '#b42318' }} onClick={onRemove}>Remove</button>
          </div>
        ) : (
          <button className="btn-ghost" style={{ padding: '0.3rem 0.5rem', fontSize: '0.78rem' }} onClick={onAskRemove} aria-label={`Remove ${r.ticketNumber} from my list`}>
            <Trash2 size={13} /> Remove
          </button>
        )}
      </div>
    </li>
  );
}
