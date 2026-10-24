import React from 'react';
import { Route, Navigation, Clock, CheckCircle } from 'lucide-react';

export default function RoutePlanner({ routeData, onConfirmDispatch }) {
  if (!routeData) return null;

  return (
    <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Route color="var(--accent-cyan)" size={24} />
          <div>
            <h3 style={{ fontSize: '1.1rem', color: '#fff', margin: 0 }}>
              Dynamic Municipal Dispatch Route
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
              Optimized Sequence by Priority Urgency Index (PUI)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent-cyan)' }}>
            <Navigation size={16} />
            <strong>{routeData.estimatedDistanceKm} km</strong> Total
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent-amber)' }}>
            <Clock size={16} />
            <strong>{routeData.estimatedTimeMinutes} mins</strong> Est. Time
          </div>
        </div>
      </div>

      {/* Stop Sequence List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem' }}>
        {routeData.waypoints?.map((stop) => (
          <div
            key={stop.ticketId}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(15, 23, 42, 0.6)',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              border: '1px solid var(--border-glass)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <div style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: 'var(--primary)',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {stop.sequenceOrder}
              </div>
              <div>
                <h4 style={{ fontSize: '0.9rem', color: '#fff', margin: 0 }}>
                  {stop.ticketNumber}: {stop.title}
                </h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                  {stop.address}
                </p>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span className="badge badge-critical" style={{ fontSize: '0.7rem' }}>
                PUI: {stop.puiScore}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn-primary" onClick={onConfirmDispatch}>
          <CheckCircle size={18} />
          Confirm Dispatch to Crew Unit-01
        </button>
      </div>
    </div>
  );
}
