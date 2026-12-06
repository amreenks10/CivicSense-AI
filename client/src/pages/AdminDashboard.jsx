import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Route, MapPin, Users, Gauge, Clock, X, Send, CheckCircle2, ShieldCheck, ArrowLeft } from 'lucide-react';
import { fetchMasterTickets, assignCrewToTicket, fetchOptimizedRoute, resolveTicket } from '../services/api';
import TicketCard, { timeAgo } from '../components/TicketCard';
import DispatchMap from '../components/DispatchMap';
import RoutePlanner from '../components/RoutePlanner';
import SeverityBadge from '../components/SeverityBadge';
import { Modal, Toast } from '../components/ui';
import AuthForm from '../components/AuthForm';
import { useUser, signOut } from '../services/auth';
import { CATEGORIES } from '../constants/categories';

const ALL = 'all';
const STATUS_TABS = [
  { id: 'open', label: 'Open' },
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'resolved', label: 'Resolved' },
  { id: ALL, label: 'All' },
];
const SORTS = {
  pui: { label: 'Most urgent', fn: (a, b) => b.overallPui - a.overallPui },
  count: { label: 'Most reported', fn: (a, b) => b.incidentCount - a.incidentCount },
  vsi: { label: 'Most severe', fn: (a, b) => b.averageVsi - a.averageVsi },
  recency: { label: 'Newest', fn: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
};

const cityOf = (t) => t.city || 'Other';

const crewsFor = (city) => {
  const c = city && city !== ALL && city !== 'Other' ? `${city} ` : '';
  return [`${c}Sanitation Crew A`, `${c}Sanitation Crew B`, `${c}Roads & Potholes Unit`, `${c}Traffic Wardens`];
};

export default function AdminDashboard({ onNavigate = () => {} }) {
  const user = useUser();
  if (user?.role === 'staff') return <Dispatch onNavigate={onNavigate} user={user} />;
  return <StaffSignIn onNavigate={onNavigate} user={user} />;
}

/** Staff login. Citizen accounts are turned away — staff accounts are issued by the city. */
function StaffSignIn({ onNavigate, user }) {
  return (
    <div className="page">
      <div className="staff-split fade-in">
      <div className="photo">
        <img src="/images/delhi.jpg" alt="" />
        <div>
          <p style={{ fontSize: '0.78rem', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.8, marginBottom: '0.5rem' }}>Municipal operations</p>
          <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.45rem', lineHeight: 1.25 }}>See every citizen report in your city, ranked by urgency.</p>
        </div>
      </div>
      <div className="form">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
          <ShieldCheck size={20} color="var(--primary)" />
          <p className="eyebrow">Municipal staff only</p>
        </div>
        <h1 className="display" style={{ fontSize: '2.1rem', marginBottom: '0.5rem' }}>Staff portal</h1>
        {user ? (
          <>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
              You’re signed in as <strong style={{ color: 'var(--text-main)' }}>{user.email}</strong>, which is a citizen account.
              The staff portal is only for municipal employees.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={() => onNavigate('myreports')}>Go to my reports</button>
              <button className="btn-secondary" onClick={signOut}>Sign in with a staff account</button>
            </div>
          </>
        ) : (
          <>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
              Sign in with the account issued by your municipal office to assign crews and close issues.
            </p>
            <AuthForm mode="staff" />
          </>
        )}
        <button className="btn-ghost" style={{ marginTop: '1.25rem', paddingLeft: 0 }} onClick={() => onNavigate('report')}>
          <ArrowLeft size={15} /> Back to citizen site
        </button>
      </div>
      </div>
    </div>
  );
}

const errorText = (e, fallback) => e?.response?.data?.error || fallback;

function Dispatch({ onNavigate, user }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [city, setCity] = useState(ALL);
  const [status, setStatus] = useState('open');
  const [sortBy, setSortBy] = useState('pui');
  const [selectedId, setSelectedId] = useState(null);
  const [route, setRoute] = useState(null);
  const [assigning, setAssigning] = useState(null); // { tickets: [], label }
  const [crew, setCrew] = useState('');
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState(null); // ticket being marked fixed
  const [note, setNote] = useState('');
  const [toast, setToast] = useState(null);
  const clearToast = useCallback(() => setToast(null), []);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const res = await fetchMasterTickets('all', 'pui');
      setTickets(res.tickets || []);
      setOffline(!!res.offline);
    } catch {
      if (!quiet) setToast({ kind: 'error', text: 'Could not load tickets.' });
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  // New citizen reports appear without a manual refresh: reload every 20 s and when the tab regains focus.
  useEffect(() => {
    load();
    const tick = () => { if (document.visibilityState === 'visible') load({ quiet: true }); };
    const timer = setInterval(tick, 20000);
    window.addEventListener('focus', tick);
    return () => { clearInterval(timer); window.removeEventListener('focus', tick); };
  }, [load]);

  const cities = useMemo(() => {
    const counts = {};
    tickets.forEach((t) => { if (t.status !== 'resolved') counts[cityOf(t)] = (counts[cityOf(t)] || 0) + 1; });
    return [...new Set(tickets.map(cityOf))].sort().map((c) => ({ name: c, open: counts[c] || 0 }));
  }, [tickets]);

  const inCity = useMemo(() => tickets.filter((t) => city === ALL || cityOf(t) === city), [tickets, city]);

  const visible = useMemo(() => inCity
    .filter((t) => status === ALL || (status === 'open' ? t.status !== 'resolved' : t.status === status))
    .sort(SORTS[sortBy].fn), [inCity, status, sortBy]);

  const stats = useMemo(() => ({
    open: inCity.filter((t) => t.status !== 'resolved').length,
    critical: inCity.filter((t) => t.status !== 'resolved' && t.overallPui >= 20).length,
    progress: inCity.filter((t) => t.status === 'in_progress').length,
    resolved: inCity.filter((t) => t.status === 'resolved').length,
    reports: inCity.reduce((s, t) => s + (t.incidentCount || 0), 0),
  }), [inCity]);

  const selected = tickets.find((t) => t._id === selectedId) || null;

  const changeCity = (c) => {
    setCity(c);
    setRoute(null);
    setSelectedId(null);
  };

  const openAssign = (list, label) => {
    setAssigning({ tickets: list, label });
    setCrew(crewsFor(cityOf(list[0]))[0]);
  };

  const confirmAssign = async () => {
    if (!crew.trim() || !assigning) return;
    setBusy(true);
    try {
      for (const t of assigning.tickets) {
        await assignCrewToTicket(t._id, `CREW-${t.ticketNumber}`, crew.trim());
      }
      setToast({ kind: 'ok', text: `${crew.trim()} assigned to ${assigning.label}.` });
      setAssigning(null);
      setRoute(null);
      await load();
    } catch (e) {
      setToast({ kind: 'error', text: errorText(e, 'Assignment failed. Please try again.') });
    } finally {
      setBusy(false);
    }
  };

  const confirmResolve = async () => {
    if (!resolving) return;
    setBusy(true);
    try {
      await resolveTicket(resolving._id, note.trim());
      setToast({ kind: 'ok', text: `${resolving.ticketNumber} marked as fixed. The ${resolving.incidentCount} citizens who reported it will see the update.` });
      setResolving(null);
      setNote('');
      await load();
    } catch (e) {
      setToast({ kind: 'error', text: errorText(e, 'Could not update the ticket. Please try again.') });
    } finally {
      setBusy(false);
    }
  };

  const planRoute = async () => {
    const ids = inCity.filter((t) => t.status === 'unassigned').map((t) => t._id);
    try {
      setRoute(await fetchOptimizedRoute(ids));
      setSelectedId(null);
    } catch (e) {
      setToast({ kind: 'error', text: errorText(e, 'Could not plan a route.') });
    }
  };

  const routeTickets = route?.waypoints?.map((w) => tickets.find((t) => t._id === w.ticketId)).filter(Boolean) || [];

  return (
    <div className="page">
      {/* Staff-only notice */}
      <div className="staff-banner">
        <ShieldCheck size={18} color="var(--accent-cyan)" style={{ flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 200 }}>
          <strong style={{ fontWeight: 600 }}>Staff portal</strong>{' '}
          <span style={{ color: 'var(--text-muted)' }}>
            Signed in as {user.name} ({user.email}). Crews you assign and issues you close show up in citizens’ “My reports”.
          </span>
        </div>
        <button className="btn-ghost" onClick={() => onNavigate('report')}><ArrowLeft size={15} /> Citizen site</button>
        <button className="btn-ghost" onClick={signOut}>Sign out</button>
      </div>

      {offline && (
        <div role="alert" style={{ background: '#fff4e5', border: '1px solid #f5c27a', color: '#7a4b00', borderRadius: 12, padding: '0.75rem 1rem', marginBottom: '1.25rem', fontSize: '0.9rem' }}>
          <strong>Server not reachable — showing sample tickets only.</strong> Real citizen reports will appear once the backend (and MongoDB) are running. This page retries every 20 seconds.
        </div>
      )}

      {/* Header */}
      <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '1.75rem' }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: '0.85rem' }}>Municipal staff</p>
          <h1 className="display" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.2rem)' }}>Dispatch</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.4rem' }}>
            Grouped citizen reports, most urgent first. Pick a city to plan a crew route.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="btn-secondary" onClick={() => load()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
          </button>
          <button
            className="btn-primary"
            onClick={planRoute}
            disabled={city === ALL}
            title={city === ALL ? 'Choose a city first — crews work within one city' : undefined}
          >
            <Route size={16} /> {city === ALL ? 'Pick a city to plan a route' : `Plan route in ${city}`}
          </button>
        </div>
      </section>

      {/* City switcher */}
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }} role="tablist" aria-label="City">
        <button className="chip" role="tab" aria-selected={city === ALL} aria-pressed={city === ALL} style={{ padding: '0.4rem 0.8rem' }} onClick={() => changeCity(ALL)}>
          All cities <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{tickets.filter((t) => t.status !== 'resolved').length}</span>
        </button>
        {cities.map((c) => (
          <button key={c.name} className="chip" role="tab" aria-selected={city === c.name} aria-pressed={city === c.name} style={{ padding: '0.4rem 0.8rem' }} onClick={() => changeCity(c.name)}>
            {c.name} <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{c.open}</span>
          </button>
        ))}
      </div>

      {/* Summary */}
      <div className="glass-card stat-strip" style={{ marginBottom: '1.5rem' }}>
        {[
          ['Open tickets', stats.open],
          ['Critical', stats.critical, 'var(--accent-rose)'],
          ['Crew on site', stats.progress],
          ['Resolved', stats.resolved],
          ['Citizen reports', stats.reports],
        ].map(([k, v, color]) => (
          <div key={k}>
            <div className="eyebrow" style={{ fontSize: '0.66rem' }}>{k}</div>
            <div className="display" style={{ fontSize: '2rem', marginTop: '0.15rem', color }}>{v}</div>
          </div>
        ))}
      </div>

      {route && (
        <RoutePlanner
          routeData={route}
          city={city !== ALL ? city : ''}
          busy={busy}
          onClose={() => setRoute(null)}
          onConfirmDispatch={() => openAssign(routeTickets, `${routeTickets.length} ${routeTickets.length === 1 ? 'stop' : 'stops'} in ${city}`)}
        />
      )}

      <div className="dispatch-grid">
        {/* Ticket list */}
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <div className="segmented" role="tablist" aria-label="Status">
              {STATUS_TABS.map((s) => (
                <button key={s.id} role="tab" aria-selected={status === s.id} className={status === s.id ? 'on' : ''} onClick={() => setStatus(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
            <select className="form-select" style={{ width: 'auto', padding: '0.4rem 0.6rem', fontSize: '0.82rem' }} value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort tickets">
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>

          <div className="ticket-scroll">
            {loading && !tickets.length ? (
              [0, 1, 2].map((i) => <div key={i} className="glass-card skeleton" style={{ height: 118 }} />)
            ) : visible.length === 0 ? (
              <div className="glass-card" style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                Nothing here. {status !== ALL && 'Try another status filter.'}
              </div>
            ) : (
              visible.map((t) => (
                <TicketCard
                  key={t._id}
                  ticket={t}
                  isSelected={t._id === selectedId}
                  onSelect={() => setSelectedId(t._id === selectedId ? null : t._id)}
                  onAssignCrew={(tk) => openAssign([tk], tk.ticketNumber)}
                />
              ))
            )}
          </div>
        </div>

        {/* Map + detail */}
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <DispatchMap tickets={visible} selectedId={selectedId} onSelect={(t) => setSelectedId(t._id)} route={route} />

          {selected && (
            <div className="glass-card fade-in" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                    <span className="mono">{selected.ticketNumber}</span> · {CATEGORIES.find((c) => c.value === selected.primaryCategory)?.label || selected.primaryCategory} · {cityOf(selected)}
                  </div>
                  <h3 style={{ fontSize: '1.1rem', marginTop: '0.2rem' }}>{selected.title}</h3>
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    <MapPin size={13} /> {selected.centroidLocation?.address}
                  </div>
                </div>
                <button className="btn-ghost" style={{ padding: '0.3rem' }} onClick={() => setSelectedId(null)} aria-label="Close details"><X size={16} /></button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', border: '1px solid var(--border-glass)', borderRadius: 8, margin: '1rem 0' }}>
                {[
                  [Gauge, 'Priority', <SeverityBadge key="b" score={selected.overallPui} />],
                  [Users, 'Reports grouped', `${selected.incidentCount} citizens`],
                  [Clock, 'First reported', timeAgo(selected.createdAt)],
                ].map(([Icon, k, v], i) => (
                  <div key={k} style={{ padding: '0.75rem', borderLeft: i ? '1px solid var(--border-glass)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: 'var(--text-dim)', marginBottom: '0.3rem' }}><Icon size={12} /> {k}</div>
                    <div style={{ fontSize: '0.9rem' }}>{v}</div>
                  </div>
                ))}
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                Photo severity averages <strong style={{ color: 'var(--text-main)' }}>{selected.averageVsi}/10</strong>.{' '}
                Priority = severity × (1 + ln(reports)) × photo-match score, so places many people report rise to the top.
              </div>

              {selected.status === 'unassigned' && (
                <button className="btn-primary" onClick={() => openAssign([selected], selected.ticketNumber)}>
                  <Send size={15} /> Assign crew
                </button>
              )}
              {selected.status === 'in_progress' && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <p style={{ fontSize: '0.88rem', color: 'var(--accent-amber)' }}>Assigned to {selected.assignedCrew?.crewName}</p>
                  <button className="btn-primary" onClick={() => { setResolving(selected); setNote(''); }}>
                    <CheckCircle2 size={15} /> Mark as fixed
                  </button>
                </div>
              )}
              {selected.status === 'resolved' && (
                <p style={{ fontSize: '0.88rem', color: 'var(--accent-emerald)' }}>Resolved{selected.resolutionProof?.notes ? ` — ${selected.resolutionProof.notes}` : ''}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Assign crew dialog */}
      <Modal open={!!assigning} title={`Assign a crew · ${assigning?.label || ''}`} onClose={() => !busy && setAssigning(null)}>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.9rem' }}>
          Choose who should handle {assigning?.tickets.length > 1 ? 'these stops' : 'this ticket'}.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.9rem' }}>
          {assigning && crewsFor(cityOf(assigning.tickets[0])).map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={crew === c} onClick={() => setCrew(c)}>
              <Users size={15} /> {c}
            </button>
          ))}
        </div>
        <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: '0.35rem' }} htmlFor="crew-name">Or type a crew name</label>
        <input id="crew-name" className="form-input" value={crew} onChange={(e) => setCrew(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && confirmAssign()} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
          <button className="btn-ghost" onClick={() => setAssigning(null)} disabled={busy}>Cancel</button>
          <button className="btn-primary" onClick={confirmAssign} disabled={busy || !crew.trim()}>
            {busy ? <RefreshCw size={15} className="spin" /> : <Send size={15} />} Assign
          </button>
        </div>
      </Modal>

      {/* Mark-as-fixed dialog */}
      <Modal open={!!resolving} title={`Mark ${resolving?.ticketNumber || ''} as fixed`} onClose={() => !busy && setResolving(null)}>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.9rem' }}>
          Citizens who reported “{resolving?.title}” will see this in their reports.
        </p>
        <label htmlFor="fix-note" style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: '0.35rem' }}>What was done? (shown to citizens)</label>
        <textarea id="fix-note" className="form-textarea" rows={3} placeholder="e.g. Garbage cleared and bin replaced." value={note} onChange={(e) => setNote(e.target.value)} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
          <button className="btn-ghost" onClick={() => setResolving(null)} disabled={busy}>Cancel</button>
          <button className="btn-primary" onClick={confirmResolve} disabled={busy}>
            {busy ? <RefreshCw size={15} className="spin" /> : <CheckCircle2 size={15} />} Mark as fixed
          </button>
        </div>
      </Modal>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
}
