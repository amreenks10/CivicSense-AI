import React from 'react';
import { MapPin, Users, Clock, Send, CheckCircle2, Truck } from 'lucide-react';
import SeverityBadge, { priorityOf } from './SeverityBadge';
import { CATEGORIES } from '../constants/categories';

export const timeAgo = (date) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(date).getTime()) / 60000));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
};

// Older/server-generated titles are ALL CAPS — show them in sentence case.
const niceTitle = (t = '') => (t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t).replace(/_/g, ' ');

export default function TicketCard({ ticket, onAssignCrew, isSelected, onSelect }) {
  const p = priorityOf(ticket.overallPui);
  const cat = CATEGORIES.find((c) => c.value === ticket.primaryCategory);
  const CatIcon = cat?.icon;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect())}
      className="glass-card"
      style={{
        position: 'relative',
        padding: '1rem 1rem 1rem 1.15rem',
        cursor: 'pointer',
        overflow: 'hidden',
        borderColor: isSelected ? 'var(--primary)' : undefined,
        background: isSelected ? 'var(--bg-card-hover)' : undefined,
      }}
    >
      {/* priority stripe */}
      <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: ticket.status === 'resolved' ? 'var(--border-strong)' : p.color }} />

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', color: 'var(--text-dim)' }}>
            <span className="mono">{ticket.ticketNumber}</span>
            {CatIcon && <><span>·</span><CatIcon size={12} /> {cat.label}</>}
          </div>
          <h3 style={{ fontSize: '0.98rem', marginTop: '0.2rem' }}>{niceTitle(ticket.title)}</h3>
        </div>
        <SeverityBadge score={ticket.overallPui} />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.83rem', color: 'var(--text-muted)', marginTop: '0.45rem', minWidth: 0 }}>
        <MapPin size={13} style={{ flexShrink: 0 }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {ticket.centroidLocation?.address || 'Pinned location'}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginTop: '0.8rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem', color: 'var(--text-dim)', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Users size={13} /> <strong style={{ color: 'var(--text-main)', fontWeight: 500 }}>{ticket.incidentCount}</strong> reports
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Clock size={13} /> {timeAgo(ticket.createdAt)}
          </span>
        </div>

        {ticket.status === 'unassigned' ? (
          <button
            onClick={(e) => { e.stopPropagation(); onAssignCrew(ticket); }}
            className="btn-primary"
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
          >
            <Send size={13} /> Assign crew
          </button>
        ) : ticket.status === 'resolved' ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', color: 'var(--accent-emerald)' }}>
            <CheckCircle2 size={14} /> Resolved
          </span>
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', color: 'var(--accent-amber)', maxWidth: '60%' }}>
            <Truck size={14} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ticket.assignedCrew?.crewName || 'Crew on the way'}</span>
          </span>
        )}
      </div>
    </div>
  );
}
