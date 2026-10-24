import React, { useEffect, useRef } from 'react';
import { MapPin, Flame } from 'lucide-react';

export default function GoogleMapView({ points = [], selectedTicket, onSelectTicket }) {
  const mapRef = useRef(null);

  return (
    <div className="glass-card" style={{ height: '550px', position: 'relative', overflow: 'hidden' }}>
      {/* Map Header Overlay */}
      <div style={{
        position: 'absolute',
        top: '1rem',
        left: '1rem',
        zIndex: 10,
        background: 'rgba(15, 23, 42, 0.9)',
        backdropFilter: 'blur(12px)',
        padding: '0.6rem 1.2rem',
        borderRadius: '12px',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem'
      }}>
        <Flame color="var(--accent-rose)" size={20} />
        <div>
          <h4 style={{ fontSize: '0.9rem', color: '#fff', margin: 0 }}>
            Spatial Priority Heatmap Engine
          </h4>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
            PUI Weighted Clusters ({points.length} Incidents)
          </p>
        </div>
      </div>

      {/* Map Canvas Visual Area */}
      <div
        ref={mapRef}
        style={{
          width: '100%',
          height: '100%',
          background: '#0d1322',
          backgroundImage: 'radial-gradient(#1e293b 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative'
        }}
      >
        {/* Render Interactive Marker Pins representing Master Tickets */}
        <div style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          padding: '2rem'
        }}>
          {points.map((pt, idx) => {
            // Compute percentage positions for visualization in container
            const topPct = 25 + ((idx * 17) % 55);
            const leftPct = 20 + ((idx * 23) % 65);
            const isCritical = pt.weight >= 20;
            const isSelected = selectedTicket && selectedTicket._id === pt.ticketId;

            return (
              <div
                key={pt.ticketId || idx}
                onClick={() => onSelectTicket && onSelectTicket(pt)}
                style={{
                  position: 'absolute',
                  top: `${topPct}%`,
                  left: `${leftPct}%`,
                  transform: 'translate(-50%, -50%)',
                  cursor: 'pointer',
                  zIndex: isSelected ? 30 : 20,
                  transition: 'all 0.3s ease'
                }}
              >
                {/* Marker Pulse Animation */}
                <div style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <div style={{
                    width: isCritical ? '48px' : '36px',
                    height: isCritical ? '48px' : '36px',
                    borderRadius: '50%',
                    background: isCritical ? 'rgba(244, 63, 94, 0.25)' : 'rgba(245, 158, 11, 0.25)',
                    border: `2px solid ${isCritical ? 'var(--accent-rose)' : 'var(--accent-amber)'}`,
                    boxShadow: isCritical ? '0 0 25px var(--accent-rose)' : '0 0 15px var(--accent-amber)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.8rem'
                  }}>
                    <MapPin size={isCritical ? 22 : 18} color={isCritical ? '#fda4af' : '#fde047'} />
                  </div>

                  {/* Marker Info Tag */}
                  <div style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    marginBottom: '0.35rem',
                    background: 'rgba(15, 23, 42, 0.95)',
                    padding: '0.25rem 0.6rem',
                    borderRadius: '6px',
                    border: '1px solid var(--border-glass)',
                    whiteSpace: 'nowrap',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    color: '#fff',
                    boxShadow: 'var(--shadow-glass)'
                  }}>
                    {pt.ticketNumber} (PUI: {pt.weight})
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Map Legend */}
        <div style={{
          position: 'absolute',
          bottom: '1rem',
          right: '1rem',
          background: 'rgba(15, 23, 42, 0.9)',
          backdropFilter: 'blur(10px)',
          padding: '0.75rem 1rem',
          borderRadius: '10px',
          border: '1px solid var(--border-glass)',
          display: 'flex',
          gap: '1rem',
          fontSize: '0.75rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-rose)' }}></span>
            <span>Critical PUI (&ge;20)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-amber)' }}></span>
            <span>High Urgency (12-20)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-cyan)' }}></span>
            <span>Moderate (&lt;12)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
