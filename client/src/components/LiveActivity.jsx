import React, { useEffect, useState } from 'react';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { fetchMasterTickets } from '../services/api';
import { CATEGORIES } from '../constants/categories';
import { timeAgo } from './TicketCard';

const STATUS = {
  unassigned: { label: 'Reported', color: 'var(--text-muted)' },
  in_progress: { label: 'Crew on the way', color: 'var(--accent-amber)' },
  resolved: { label: 'Fixed', color: 'var(--accent-emerald)' },
};

/** Real numbers + latest tickets, shown under the report form as social proof. */
export default function LiveActivity({ onNavigate }) {
  const [tickets, setTickets] = useState(null);

  useEffect(() => {
    fetchMasterTickets('all', 'recency').then((r) => setTickets(r.tickets || [])).catch(() => setTickets([]));
  }, []);

  if (!tickets?.length) return null;

  const reports = tickets.reduce((s, t) => s + (t.incidentCount || 0), 0);
  const cities = new Set(tickets.map((t) => t.city).filter(Boolean)).size;
  const fixed = tickets.filter((t) => t.status === 'resolved').length;
  const active = tickets.filter((t) => t.status === 'in_progress').length;
  const latest = [...tickets].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6);

  return (
    <section style={{ marginTop: '4.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="live-dot" /> Live
          </p>
          <h2 className="display" style={{ fontSize: 'clamp(1.9rem, 4vw, 2.6rem)' }}>
            Happening across <em>{cities} cities</em>
          </h2>
        </div>
        <button className="btn-ghost" onClick={() => onNavigate('nearby')}>
          See issues near you <ArrowUpRight size={16} />
        </button>
      </div>

      <div className="live-grid">
        <div className="glass-card live-stats">
          {[
            [reports, 'citizen reports received'],
            [tickets.length, 'locations being tracked'],
            [active, 'crews working right now'],
            [fixed, 'issues already fixed'],
          ].map(([n, label]) => (
            <div key={label}>
              <div className="display" style={{ fontSize: '2.6rem' }}>{n}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{label}</div>
            </div>
          ))}
        </div>

        <div className="glass-card" style={{ padding: '0.4rem 0' }}>
          <ul style={{ listStyle: 'none' }}>
            {latest.map((t, i) => {
              const cat = CATEGORIES.find((c) => c.value === t.primaryCategory);
              const Icon = cat?.icon || MapPin;
              const st = STATUS[t.status] || STATUS.unassigned;
              return (
                <li key={t._id} style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.75rem 1.1rem', borderTop: i ? '1px solid var(--border-glass)' : 'none' }}>
                  <span style={{ width: 34, height: 34, borderRadius: 8, display: 'grid', placeItems: 'center', flexShrink: 0, background: 'var(--bg-inset)', border: '1px solid var(--border-glass)' }}>
                    <Icon size={16} color="var(--text-muted)" />
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '0.92rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                      {t.city || 'Unknown city'} · {timeAgo(t.createdAt)} · {t.incidentCount} {t.incidentCount === 1 ? 'report' : 'reports'}
                    </div>
                  </div>
                  <span style={{ fontSize: '0.78rem', color: st.color, whiteSpace: 'nowrap' }}>{st.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
