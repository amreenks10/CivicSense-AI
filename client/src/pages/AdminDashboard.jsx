import React, { useState, useEffect } from 'react';
import { fetchMasterTickets, fetchHeatmapData, assignCrewToTicket, fetchOptimizedRoute } from '../services/api';
import TicketCard from '../components/TicketCard';
import GoogleMapView from '../components/GoogleMapView';
import RoutePlanner from '../components/RoutePlanner';
import { Map, List, Navigation, RefreshCw, Layers } from 'lucide-react';

export default function AdminDashboard() {
  const [tickets, setTickets] = useState([]);
  const [heatmapPoints, setHeatmapPoints] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('pui');
  
  const [routeData, setRouteData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const ticketsRes = await fetchMasterTickets(filterStatus, sortBy);
      setTickets(ticketsRes.tickets || []);

      const heatmapRes = await fetchHeatmapData();
      setHeatmapPoints(heatmapRes.points || []);
    } catch (err) {
      console.error('Failed to fetch admin dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [filterStatus, sortBy]);

  const handleAssignCrew = async (ticket) => {
    const crewName = prompt(`Assign dispatch crew to Ticket ${ticket.ticketNumber}:`, 'South Zone Sanitation Crew 1');
    if (!crewName) return;

    try {
      await assignCrewToTicket(ticket._id, 'CREW-01', crewName);
      alert(`Crew "${crewName}" successfully dispatched to ${ticket.ticketNumber}`);
      loadDashboardData();
    } catch (err) {
      alert('Failed to assign crew');
    }
  };

  const handleGenerateRoute = async () => {
    try {
      const unassignedIds = tickets.filter(t => t.status === 'unassigned').map(t => t._id);
      const data = await fetchOptimizedRoute(unassignedIds);
      setRouteData(data);
    } catch (err) {
      alert('Failed to generate optimized dispatch route.');
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '1.5rem auto', padding: '0 1.5rem' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', color: '#fff', fontWeight: 800 }}>
            Municipal Priority Dispatch Dashboard
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0.2rem 0 0' }}>
            Spatio-Temporal Master Tickets ordered by Priority Urgency Index (PUI)
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn-secondary" onClick={loadDashboardData}>
            <RefreshCw size={16} />
            Refresh Feed
          </button>
          
          <button className="btn-primary" onClick={handleGenerateRoute}>
            <Navigation size={16} />
            Generate PUI Dispatch Route
          </button>
        </div>
      </div>

      {/* Optional Dynamic Route Optimization Section */}
      {routeData && (
        <RoutePlanner
          routeData={routeData}
          onConfirmDispatch={() => {
            alert('Municipal dispatch order confirmed and dispatched to crew units.');
            setRouteData(null);
          }}
        />
      )}

      {/* Main Grid: Ticket Stream (Left) + Spatial Map (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '1.5rem' }}>
        {/* Left Column: Filter & Master Ticket Stream */}
        <div>
          {/* Filter Controls */}
          <div className="glass-card" style={{ padding: '1rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {['all', 'unassigned', 'in_progress', 'resolved'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={filterStatus === st ? 'btn-primary' : 'btn-secondary'}
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', textTransform: 'capitalize' }}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--text-dim)' }}>Sort:</span>
              <select
                className="form-select"
                style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="pui">Highest PUI</option>
                <option value="vsi">Highest VSI</option>
                <option value="count">Most Complaints (CRF)</option>
                <option value="recency">Newest First</option>
              </select>
            </div>
          </div>

          {/* Ticket Stream List */}
          <div style={{ maxHeight: '600px', overflowY: 'auto', paddingRight: '0.3rem' }}>
            {loading ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
                Loading Master Tickets...
              </div>
            ) : tickets.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
                No tickets matching current filters.
              </div>
            ) : (
              tickets.map((t) => (
                <TicketCard
                  key={t._id}
                  ticket={t}
                  isSelected={selectedTicket && selectedTicket._id === t._id}
                  onSelect={() => setSelectedTicket(t)}
                  onAssignCrew={handleAssignCrew}
                />
              ))
            )}
          </div>
        </div>

        {/* Right Column: Google Maps Heatmap & Selected Ticket Details */}
        <div>
          <GoogleMapView
            points={heatmapPoints}
            selectedTicket={selectedTicket}
            onSelectTicket={(pt) => {
              const matched = tickets.find(t => t._id === pt.ticketId);
              if (matched) setSelectedTicket(matched);
            }}
          />

          {/* Selected Ticket Drawer Detail Card */}
          {selectedTicket && (
            <div className="glass-card" style={{ padding: '1.25rem', marginTop: '1rem', border: '1px solid var(--primary-glow)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                  DETAILED ANALYSIS: {selectedTicket.ticketNumber}
                </span>
                <button
                  className="btn-secondary"
                  style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                  onClick={() => setSelectedTicket(null)}
                >
                  Close
                </button>
              </div>

              <h3 style={{ fontSize: '1.1rem', color: '#fff', marginBottom: '0.75rem' }}>
                {selectedTicket.title}
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', fontSize: '0.85rem', marginBottom: '1rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.6rem', borderRadius: '8px' }}>
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>Master PUI Score</span>
                  <p style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-rose)', margin: 0 }}>
                    {selectedTicket.overallPui}
                  </p>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.6rem', borderRadius: '8px' }}>
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>Avg Visual VSI</span>
                  <p style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-amber)', margin: 0 }}>
                    {selectedTicket.averageVsi} / 10
                  </p>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.6rem', borderRadius: '8px' }}>
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>Recurrence (CRF)</span>
                  <p style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-cyan)', margin: 0 }}>
                    {selectedTicket.incidentCount} Reports
                  </p>
                </div>
              </div>

              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <strong>Location:</strong> {selectedTicket.centroidLocation?.address}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
