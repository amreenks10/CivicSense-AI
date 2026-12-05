import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Locate, Loader2, MapPin, Users, ThumbsUp, Check, Plus, Truck, CheckCircle2, Clock } from 'lucide-react';
import { fetchNearby, confirmReport } from '../services/api';
import { getCurrentPosition, reverseGeocode } from '../services/geo';
import { hasConfirmed, markConfirmed } from '../services/myReports';
import { CATEGORIES } from '../constants/categories';
import DispatchMap from '../components/DispatchMap';
import { timeAgo } from '../components/TicketCard';
import { Toast } from '../components/ui';

const RADII = [2, 5, 10, 25];
const STATUS = {
  unassigned: { label: 'Reported', icon: Clock, color: 'var(--accent-amber)' },
  in_progress: { label: 'Crew assigned', icon: Truck, color: 'var(--accent-cyan)' },
  resolved: { label: 'Fixed', icon: CheckCircle2, color: 'var(--accent-emerald)' },
};
const SHOW = [
  { id: 'open', label: 'Still open' },
  { id: 'resolved', label: 'Fixed' },
  { id: 'all', label: 'All' },
];

// The map component expects the staff-side ticket shape.
const forMap = (t) => ({
  _id: t._id, ticketNumber: t.ticketNumber, title: t.title, status: t.status,
  overallPui: t.priority, incidentCount: t.incidentCount, centroidLocation: { coordinates: t.coordinates },
});

export default function Nearby({ onNavigate = () => {} }) {
  const [me, setMe] = useState(null); // { lat, lng, label }
  const [radius, setRadius] = useState(5);
  const [city, setCity] = useState('all');
  const [show, setShow] = useState('open');
  const [tickets, setTickets] = useState(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [, force] = useState(0);
  const clearToast = useCallback(() => setToast(null), []);

  const load = useCallback(async () => {
    try {
      const res = await fetchNearby(me ? { lat: me.lat, lng: me.lng, radiusKm: radius } : {});
      setTickets(res.tickets || []);
    } catch {
      setTickets([]);
      setToast({ kind: 'error', text: 'Couldn’t load issues right now.' });
    }
  }, [me, radius]);

  useEffect(() => { load(); }, [load]);

  const locate = async () => {
    setLocating(true);
    setGpsError('');
    try {
      const pos = await getCurrentPosition();
      let label = 'your location';
      try { label = (await reverseGeocode(pos.lat, pos.lng)).label; } catch { /* keep generic label */ }
      setMe({ ...pos, label });
      setCity('all');
    } catch {
      setGpsError('Location access was blocked. Allow it in your browser, or browse by city below.');
    } finally {
      setLocating(false);
    }
  };

  const cities = useMemo(() => [...new Set((tickets || []).map((t) => t.city).filter(Boolean))].sort(), [tickets]);

  const visible = useMemo(() => (tickets || [])
    .filter((t) => me || city === 'all' || t.city === city)
    .filter((t) => show === 'all' || (show === 'open' ? t.status !== 'resolved' : t.status === 'resolved')),
  [tickets, me, city, show]);

  const confirm = async (t) => {
    try {
      const updated = await confirmReport(t.ticketNumber);
      markConfirmed(t.ticketNumber);
      setTickets((list) => list.map((x) => (x.ticketNumber === t.ticketNumber ? { ...x, ...updated, distanceKm: x.distanceKm } : x)));
      setToast({ kind: 'ok', text: `Thanks! ${updated.incidentCount} people have now reported this, which moves it up the city’s list.` });
      force((n) => n + 1);
    } catch (e) {
      setToast({ kind: 'error', text: e.response?.data?.error || 'Couldn’t send that. Try again.' });
    }
  };

  return (
    <div className="page">
      <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <div style={{ maxWidth: 640 }}>
          <p className="eyebrow" style={{ marginBottom: '0.85rem' }}>Your neighbourhood</p>
          <h1 className="display" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.2rem)' }}>
            {me ? <>Issues <em>near you</em></> : 'Issues reported nearby'}
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
            Already reported? Tap <strong style={{ color: 'var(--text-main)', fontWeight: 500 }}>I see this too</strong> instead of sending a new report.
            Every confirmation pushes the issue higher on the city’s list.
          </p>
        </div>
        <button className="btn-primary" onClick={() => onNavigate('report')}>
          <Plus size={16} /> Report something new
        </button>
      </section>

      {/* Location controls */}
      <div className="glass-card" style={{ padding: '0.9rem 1rem', marginBottom: '1rem', display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
        {me ? (
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.9rem', minWidth: 0, flex: '1 1 220px' }}>
              <span className="cs-me" style={{ width: 12, height: 12, borderWidth: 2, boxShadow: 'none', flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Near {me.label}</span>
            </span>
            <div className="segmented" role="tablist" aria-label="Distance">
              {RADII.map((r) => (
                <button key={r} role="tab" aria-selected={radius === r} className={radius === r ? 'on' : ''} onClick={() => setRadius(r)}>{r} km</button>
              ))}
            </div>
            <button className="btn-ghost" onClick={() => setMe(null)}>Browse by city instead</button>
          </>
        ) : (
          <>
            <button className="btn-secondary" onClick={locate} disabled={locating}>
              {locating ? <Loader2 size={16} className="spin" /> : <Locate size={16} />} Use my location
            </button>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>or pick a city:</span>
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
              {['all', ...cities].map((c) => (
                <button key={c} className="chip" aria-pressed={city === c} style={{ padding: '0.35rem 0.7rem' }} onClick={() => setCity(c)}>
                  {c === 'all' ? 'All cities' : c}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {gpsError && <p style={{ fontSize: '0.84rem', color: 'var(--accent-amber)', margin: '-0.4rem 0 1rem' }}>{gpsError}</p>}

      <div className="dispatch-grid">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <div className="segmented" role="tablist" aria-label="Status">
              {SHOW.map((s) => (
                <button key={s.id} role="tab" aria-selected={show === s.id} className={show === s.id ? 'on' : ''} onClick={() => setShow(s.id)}>{s.label}</button>
              ))}
            </div>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
              {tickets ? `${visible.length} ${visible.length === 1 ? 'issue' : 'issues'}` : ''}
            </span>
          </div>

          <div className="ticket-scroll">
            {!tickets ? (
              [0, 1, 2].map((i) => <div key={i} className="glass-card skeleton" style={{ height: 120 }} />)
            ) : visible.length === 0 ? (
              <div className="glass-card" style={{ padding: '2.5rem 1.25rem', textAlign: 'center' }}>
                <h3 style={{ fontSize: '1.05rem' }}>{me ? `Nothing reported within ${radius} km` : 'Nothing to show here'}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0.4rem auto 1.1rem', maxWidth: 340 }}>
                  {me ? 'Lucky street! If you spot something, you can be the first to report it.' : 'Try another filter or city.'}
                </p>
                {me && radius < 25 && <button className="btn-secondary" onClick={() => setRadius(RADII[RADII.indexOf(radius) + 1])}>Search a wider area</button>}
              </div>
            ) : (
              visible.map((t) => (
                <IssueCard key={t._id} t={t} selected={t._id === selectedId} onSelect={() => setSelectedId(t._id === selectedId ? null : t._id)} onConfirm={() => confirm(t)} />
              ))
            )}
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          <DispatchMap tickets={visible.map(forMap)} selectedId={selectedId} onSelect={(t) => setSelectedId(t._id)} colorBy="status" me={me} />
        </div>
      </div>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  );
}

function IssueCard({ t, selected, onSelect, onConfirm }) {
  const cat = CATEGORIES.find((c) => c.value === t.category);
  const CatIcon = cat?.icon || MapPin;
  const st = STATUS[t.status] || STATUS.unassigned;
  const confirmed = hasConfirmed(t.ticketNumber);
  const [busy, setBusy] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect())}
      className="glass-card"
      style={{ padding: '1rem', cursor: 'pointer', borderColor: selected ? 'var(--primary)' : undefined, background: selected ? 'var(--bg-card-hover)' : undefined }}
    >
      <div style={{ display: 'flex', gap: '0.85rem' }}>
        <span style={{ width: 38, height: 38, borderRadius: 8, display: 'grid', placeItems: 'center', flexShrink: 0, background: 'var(--bg-inset)', border: '1px solid var(--border-glass)' }}>
          <CatIcon size={17} color="var(--text-muted)" />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
            <h3 style={{ fontSize: '0.98rem' }}>{t.title}</h3>
            {t.distanceKm != null && <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>{t.distanceKm < 1 ? `${Math.round(t.distanceKm * 1000)} m` : `${t.distanceKm.toFixed(1)} km`}</span>}
          </div>
          <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.address}</div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.9rem', fontSize: '0.8rem', flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: st.color }}>
                <st.icon size={13} /> {t.status === 'in_progress' && t.crewName ? t.crewName : st.label}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: 'var(--text-dim)' }}>
                <Users size={13} /> {t.incidentCount} {t.incidentCount === 1 ? 'person' : 'people'}
              </span>
              <span style={{ color: 'var(--text-dim)' }}>{timeAgo(t.createdAt)}</span>
            </div>

            {t.status !== 'resolved' && (
              <button
                className={confirmed ? 'btn-ghost' : 'btn-secondary'}
                style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem', color: confirmed ? 'var(--accent-emerald)' : undefined }}
                disabled={confirmed || busy}
                onClick={async (e) => { e.stopPropagation(); setBusy(true); await onConfirm(); setBusy(false); }}
              >
                {confirmed ? <><Check size={13} /> You confirmed this</> : busy ? <Loader2 size={13} className="spin" /> : <><ThumbsUp size={13} /> I see this too</>}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
