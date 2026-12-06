import axios from 'axios';
import { buildDemoTickets } from '../data/demoTickets';

// Offline demo state (used only when the backend can't be reached).
let demoTickets = null;
const getDemoTickets = () => (demoTickets ||= buildDemoTickets());

const API_BASE = '/api';
const DIRECT_BACKEND = 'http://localhost:5001/api';

// No answer from the backend: no connection, or the dev proxy's empty 5xx when port 5001 is down.
function isOffline(e) {
  return !e.response || (e.response.status >= 500 && !e.response.data?.error);
}

export const submitCitizenComplaint = async (formData) => {
  try {
    // 1. Try relative URL via Vite proxy
    const response = await axios.post(`${API_BASE}/complaints`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 4000
    });
    return response.data;
  } catch (err1) {
    if (!isOffline(err1)) throw err1; // server answered (e.g. not signed in) — don't simulate
    console.warn('[API Client] Vite proxy submission failed. Retrying direct backend at http://localhost:5001/api/complaints...');
    
    try {
      // 2. Try direct localhost:5001 endpoint
      const response = await axios.post(`${DIRECT_BACKEND}/complaints`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 4000
      });
      return response.data;
    } catch (err2) {
      if (err2.response) throw err2;
      console.warn('[API Client] Backend server unreachable on port 5001. Executing Client High-Availability Simulation fallback.');

      // Extract form values for client simulation
      const category = formData.get('category') || 'overflowing_bin';
      const address = formData.get('address') || 'Reported location';
      const desc = formData.get('description') || 'Reported civic issue';

      const mockVsi = parseFloat((Math.random() * 3 + 6.8).toFixed(1));
      const mockPui = parseFloat((mockVsi * 2.4).toFixed(1));
      const mockTicketNum = `TKT-${Math.floor(Math.random() * 800 + 100)}`;

      return {
        success: true,
        mode: 'client_simulation_fallback',
        message: `New Master Ticket ${mockTicketNum} created & logged successfully (Local Simulation Mode).`,
        complaint: {
          title: `${category.replace('_', ' ').toUpperCase()} Report`,
          description: desc,
          category,
          location: { address },
          aiAnalysis: {
            vsiScore: mockVsi,
            mccvScore: 0.92,
            priorityIndex: mockPui
          }
        },
        masterTicket: {
          ticketNumber: mockTicketNum,
          overallPui: mockPui,
          averageVsi: mockVsi,
          incidentCount: Math.floor(Math.random() * 5 + 1)
        }
      };
    }
  }
};

export const fetchMasterTickets = async (status = 'all', sortBy = 'pui') => {
  try {
    const response = await axios.get(`${API_BASE}/admin/tickets`, { params: { status, sortBy }, timeout: 3000 });
    return response.data;
  } catch (err1) {
    try {
      const response = await axios.get(`${DIRECT_BACKEND}/admin/tickets`, { params: { status, sortBy }, timeout: 3000 });
      return response.data;
    } catch (err2) {
      // Offline fallback: demo tickets, filtered and sorted like the server does
      const sorters = {
        vsi: (x, y) => y.averageVsi - x.averageVsi,
        recency: (x, y) => new Date(y.createdAt) - new Date(x.createdAt),
        count: (x, y) => y.incidentCount - x.incidentCount,
        pui: (x, y) => y.overallPui - x.overallPui,
      };
      const mockTickets = getDemoTickets()
        .filter((t) => status === 'all' || t.status === status)
        .sort(sorters[sortBy] || sorters.pui);
      return { success: true, offline: true, count: mockTickets.length, tickets: mockTickets };
    }
  }
};

export const fetchHeatmapData = async () => {
  try {
    const response = await axios.get(`${API_BASE}/admin/heatmap`, { timeout: 3000 });
    return response.data;
  } catch (err1) {
    try {
      const response = await axios.get(`${DIRECT_BACKEND}/admin/heatmap`, { timeout: 3000 });
      return response.data;
    } catch (err2) {
      const points = getDemoTickets()
        .filter((t) => t.status !== 'resolved')
        .map((t) => ({
          ticketId: t._id, ticketNumber: t.ticketNumber, title: t.title, category: t.primaryCategory,
          city: t.city, status: t.status,
          lat: t.centroidLocation.coordinates[1], lng: t.centroidLocation.coordinates[0],
          weight: t.overallPui, vsi: t.averageVsi, incidentCount: t.incidentCount,
          address: t.centroidLocation.address,
        }));
      return { success: true, count: points.length, points };
    }
  }
};

export const assignCrewToTicket = async (ticketId, crewId, crewName) => {
  try {
    const response = await axios.post(`${API_BASE}/admin/assign-crew`, { ticketId, crewId, crewName }, { timeout: 3000 });
    return response.data;
  } catch (err1) {
    if (err1.response) throw err1;
    try {
      const response = await axios.post(`${DIRECT_BACKEND}/admin/assign-crew`, { ticketId, crewId, crewName }, { timeout: 3000 });
      return response.data;
    } catch (err2) {
      if (err2.response) throw err2;
      const t = getDemoTickets().find((x) => x._id === ticketId);
      if (t) {
        t.status = 'in_progress';
        t.assignedCrew = { crewId, crewName, assignedAt: new Date() };
      }
      return { success: true, message: `Ticket assigned to ${crewName}` };
    }
  }
};

export const fetchOptimizedRoute = async (selectedTicketIds, startLocation) => {
  try {
    const response = await axios.post(`${API_BASE}/admin/optimize-route`, { selectedTicketIds, startLocation }, { timeout: 3000 });
    return response.data;
  } catch (err1) {
    if (err1.response) throw err1;
    try {
      const response = await axios.post(`${DIRECT_BACKEND}/admin/optimize-route`, { selectedTicketIds, startLocation }, { timeout: 3000 });
      return response.data;
    } catch (err2) {
      if (err2.response) throw err2;
      return buildOfflineRoute(selectedTicketIds);
    }
  }
};

// Same logic as the server's optimizeRoute, for offline demos.
const buildOfflineRoute = (ids = []) => {
  const stops = getDemoTickets()
    .filter((t) => ids.includes(t._id))
    .sort((x, y) => y.overallPui - x.overallPui);
  if (!stops.length) return { success: true, totalStops: 0, estimatedDistanceKm: 0, estimatedTimeMinutes: 0, waypoints: [] };
  const coords = stops.map((t) => t.centroidLocation.coordinates);
  const depot = {
    lng: coords.reduce((s, c) => s + c[0], 0) / coords.length,
    lat: coords.reduce((s, c) => s + c[1], 0) / coords.length,
    address: 'Ward depot',
  };
  const rad = (d) => (d * Math.PI) / 180;
  const km = ([lng1, lat1], [lng2, lat2]) => {
    const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  let dist = 0;
  let prev = [depot.lng, depot.lat];
  coords.forEach((c) => { dist += km(prev, c) * 1.3; prev = c; });
  return {
    success: true,
    depot,
    totalStops: stops.length,
    estimatedDistanceKm: +dist.toFixed(1),
    estimatedTimeMinutes: Math.round((dist / 20) * 60 + stops.length * 10),
    waypoints: stops.map((t, i) => ({
      sequenceOrder: i + 1, ticketId: t._id, ticketNumber: t.ticketNumber, title: t.title,
      puiScore: t.overallPui, category: t.primaryCategory, coordinates: t.centroidLocation.coordinates,
      address: t.centroidLocation.address, city: t.city,
    })),
  };
};

export const fetchAnalyticsData = async () => {
  try {
    const response = await axios.get(`${API_BASE}/admin/analytics`, { timeout: 3000 });
    return response.data;
  } catch (err1) {
    return {
      success: true,
      metrics: { totalRawComplaints: 35, totalMasterTickets: 14, deduplicationRatePercent: 60.0, averageVsi: 7.2, averageMccvScore: 0.88, activeHighPuiAlerts: 4, resolvedCount: 3 },
      categoryDistribution: { overflowing_bin: 14, construction_debris: 8, hazardous_e_waste: 9, litter_plastic: 4 },
      puiHistogram: [ { range: '0-5 (Low)', count: 2 }, { range: '5-15 (Moderate)', count: 12 }, { range: '15-25 (High)', count: 14 }, { range: '>25 (Critical)', count: 7 } ]
    };
  }
};

// ---------------------------------------------------------------------------
// Citizen-facing endpoints (with offline fallbacks on the demo data)
// ---------------------------------------------------------------------------
const tryBoth = async (fn) => {
  try {
    return await fn(API_BASE);
  } catch (e1) {
    if (!isOffline(e1)) throw e1; // server answered (e.g. 404) — don't retry
    return fn(DIRECT_BACKEND);
  }
};

const toPublic = (t) => ({
  _id: t._id, ticketNumber: t.ticketNumber, title: t.title, city: t.city || '', category: t.primaryCategory,
  address: t.centroidLocation?.address || '', coordinates: t.centroidLocation?.coordinates || null,
  status: t.status, incidentCount: t.incidentCount, priority: t.overallPui,
  crewName: t.assignedCrew?.crewName || '', assignedAt: t.assignedCrew?.assignedAt || null,
  resolvedAt: t.resolutionProof?.resolvedAt || null, resolutionNotes: t.resolutionProof?.notes || '',
  createdAt: t.createdAt,
});

const kmBetween = ([lng1, lat1], [lng2, lat2]) => {
  const r = (d) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/** Issues near a point (nearest first), or all issues (newest first) when no point is given. */
export const fetchNearby = async ({ lat, lng, radiusKm = 10 } = {}) => {
  const params = Number.isFinite(lat) ? { lat, lng, radiusKm } : {};
  try {
    return (await tryBoth((base) => axios.get(`${base}/nearby`, { params, timeout: 4000 }))).data;
  } catch (e) {
    if (!isOffline(e)) throw e;
    let list = getDemoTickets().map(toPublic);
    if (Number.isFinite(lat)) {
      list = list.map((t) => ({ ...t, distanceKm: +kmBetween([lng, lat], t.coordinates).toFixed(2) }))
        .filter((t) => t.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm);
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return { success: true, count: list.length, tickets: list, offline: true };
  }
};

/** Look up one report by its reference number (e.g. TKT-104). Returns null if not found. */
export const trackReport = async (ticketNumber) => {
  try {
    return (await tryBoth((base) => axios.get(`${base}/track/${encodeURIComponent(ticketNumber)}`, { timeout: 4000 }))).data.ticket;
  } catch (e) {
    if (e.response?.status === 404) return null;
    if (!isOffline(e)) throw e;
    const t = getDemoTickets().find((x) => x.ticketNumber === String(ticketNumber).trim().toUpperCase());
    return t ? toPublic(t) : null;
  }
};

/** "I see this too" — confirm an existing issue. */
export const confirmReport = async (ticketNumber) => {
  try {
    return (await tryBoth((base) => axios.post(`${base}/track/${encodeURIComponent(ticketNumber)}/confirm`, {}, { timeout: 4000 }))).data.ticket;
  } catch (e) {
    if (!isOffline(e)) throw e;
    const t = getDemoTickets().find((x) => x.ticketNumber === ticketNumber);
    if (t) {
      t.incidentCount += 1;
      t.overallPui = +((t.averageVsi || 5) * (1 + Math.log(t.incidentCount))).toFixed(2);
      return toPublic(t);
    }
    throw e;
  }
};

/** Staff: mark a ticket as fixed. */
export const resolveTicket = async (ticketId, notes, resolvedBy) => {
  try {
    return (await tryBoth((base) => axios.post(`${base}/admin/resolve`, { ticketId, notes, resolvedBy }, { timeout: 4000 }))).data;
  } catch (e) {
    if (!isOffline(e)) throw e;
    const t = getDemoTickets().find((x) => x._id === ticketId);
    if (t) {
      t.status = 'resolved';
      t.resolutionProof = { resolvedAt: new Date(), notes, resolvedBy };
    }
    return { success: true };
  }
};

/** The signed-in citizen's reports, stored on their account (works across devices). */
export const fetchMyAccountReports = async () =>
  (await tryBoth((base) => axios.get(`${base}/my/reports`, { timeout: 5000 }))).data.reports || [];

/** Withdraw one of the signed-in citizen's reports. A report the server no longer has counts as removed. */
export const deleteMyAccountReport = async (id) => {
  try {
    await tryBoth((base) => axios.delete(`${base}/my/reports/${encodeURIComponent(id)}`, { timeout: 5000 }));
  } catch (e) {
    if (e?.response?.status !== 404) throw e;
  }
};
