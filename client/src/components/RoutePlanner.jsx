import React from 'react';
import { Route, Clock, X, Send } from 'lucide-react';
import { priorityOf } from './SeverityBadge';

export default function RoutePlanner({ routeData, city, onConfirmDispatch, onClose, busy }) {
  if (!routeData) return null;
  const empty = !routeData.waypoints?.length;

  return (
    <div className="glass-card fade-in" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ width: 36, height: 36, borderRadius: 8, display: 'grid', placeItems: 'center', background: 'rgba(201,242,107,0.1)', border: '1px solid rgba(201,242,107,0.3)' }}>
            <Route size={18} color="var(--primary)" />
          </span>
          <div>
            <h3 style={{ fontSize: '1.05rem' }}>Suggested route{city ? ` · ${city}` : ''}</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Most urgent stops first. The route is drawn on the map.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <span><strong style={{ color: 'var(--text-main)' }}>{routeData.totalStops}</strong> {routeData.totalStops === 1 ? 'stop' : 'stops'}</span>
          {routeData.estimatedDistanceKm > 0 && <span><strong style={{ color: 'var(--text-main)' }}>{routeData.estimatedDistanceKm}</strong> km</span>}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><Clock size={14} /> ~{routeData.estimatedTimeMinutes} min</span>
          <button className="btn-ghost" style={{ padding: '0.3rem' }} onClick={onClose} aria-label="Close route"><X size={16} /></button>
        </div>
      </div>

      {empty ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No open, unassigned tickets here — nothing to route.</p>
      ) : (
        <>
          <ol style={{ listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.5rem', marginBottom: '1rem' }}>
            {routeData.waypoints.map((stop) => {
              const p = priorityOf(stop.puiScore);
              return (
                <li key={stop.ticketId} style={{ display: 'flex', gap: '0.7rem', alignItems: 'center', padding: '0.6rem 0.75rem', borderRadius: 8, background: 'var(--bg-inset)', border: '1px solid var(--border-glass)', minWidth: 0 }}>
                  <span className="mono" style={{ flexShrink: 0, width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: '0.75rem', fontWeight: 600, background: 'var(--primary)', color: 'var(--primary-ink)' }}>
                    {stop.sequenceOrder}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.86rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stop.title}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
                      <span className="mono">{stop.ticketNumber}</span> · <span style={{ color: p.color }}>{p.label}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn-primary" onClick={onConfirmDispatch} disabled={busy}>
              <Send size={16} /> Send route to a crew
            </button>
          </div>
        </>
      )}
    </div>
  );
}
