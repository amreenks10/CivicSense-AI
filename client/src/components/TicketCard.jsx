import React from 'react';
import SeverityBadge from './SeverityBadge';
import { MapPin, Users, Activity, Clock, Navigation } from 'lucide-react';

export default function TicketCard({ ticket, onAssignCrew, isSelected, onSelect }) {
  const categoryFormatted = (ticket.primaryCategory || 'civic_issue')
    .replace('_', ' ')
    .toUpperCase();

  return (
    <div
      onClick={onSelect}
      className="glass-card"
      style={{
        padding: '1.25rem',
        marginBottom: '1rem',
        cursor: 'pointer',
        borderLeft: isSelected ? '4px solid var(--accent-cyan)' : '1px solid var(--border-glass)',
        background: isSelected ? 'rgba(30, 41, 59, 0.9)' : 'var(--bg-card)'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
        <div>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-cyan)', letterSpacing: '0.05em' }}>
            {ticket.ticketNumber} • {categoryFormatted}
          </span>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff', marginTop: '0.2rem' }}>
            {ticket.title}
          </h3>
        </div>
        <SeverityBadge score={ticket.overallPui} type="pui" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <MapPin size={15} color="var(--accent-cyan)" />
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {ticket.centroidLocation?.address || 'GPS Coordinates Recorded'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Users size={15} color="var(--accent-amber)" />
          <span>
            <strong style={{ color: '#fff' }}>{ticket.incidentCount}</strong> Citizen Reports (CRF)
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Activity size={15} color="var(--accent-rose)" />
          <span>VSI Severity: <strong style={{ color: '#fff' }}>{ticket.averageVsi}/10</strong></span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Clock size={15} color="var(--text-dim)" />
          <span>{new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <div style={{ fontSize: '0.8rem' }}>
          {ticket.status === 'in_progress' ? (
            <span style={{ color: 'var(--accent-amber)', fontWeight: 600 }}>
              Assigned: {ticket.assignedCrew?.crewName}
            </span>
          ) : ticket.status === 'resolved' ? (
            <span style={{ color: 'var(--accent-emerald)', fontWeight: 600 }}>
              ✔ Resolved & Verified
            </span>
          ) : (
            <span style={{ color: 'var(--text-dim)' }}>Unassigned Incident</span>
          )}
        </div>

        {ticket.status === 'unassigned' && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAssignCrew(ticket);
            }}
            className="btn-primary"
            style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem' }}
          >
            <Navigation size={13} />
            Dispatch Crew
          </button>
        )}
      </div>
    </div>
  );
}
