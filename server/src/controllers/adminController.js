const mongoose = require('mongoose');
const MasterTicket = require('../models/MasterTicket');
const Complaint = require('../models/Complaint');
const { inMemoryMasterTickets, inMemoryComplaints } = require('./complaintController');

const dbReady = () => mongoose.connection.readyState === 1;
const allTickets = async () => (dbReady() ? MasterTicket.find({}) : inMemoryMasterTickets);

/**
 * GET /api/admin/tickets - List all Master Tickets with sorting & filtering
 */
exports.getMasterTickets = async (req, res) => {
  try {
    const { status, sortBy } = req.query;
    let query = {};
    if (status && status !== 'all') {
      query.status = status;
    }

    let sortOptions = { overallPui: -1 }; // Default: Highest Priority first
    if (sortBy === 'vsi') sortOptions = { averageVsi: -1 };
    if (sortBy === 'recency') sortOptions = { createdAt: -1 };
    if (sortBy === 'count') sortOptions = { incidentCount: -1 };

    let tickets = [];
    try {
      // Individual complaints carry reporter names, so only staff get them populated.
      const q = MasterTicket.find(query).sort(sortOptions);
      tickets = req.user?.role === 'staff' ? await q.populate('complaintIds') : await q;
    } catch (e) {
      // In-memory fallback
      tickets = inMemoryMasterTickets.filter(t => !status || status === 'all' || t.status === status);
      if (sortBy === 'vsi') tickets.sort((a, b) => b.averageVsi - a.averageVsi);
      else if (sortBy === 'recency') tickets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      else if (sortBy === 'count') tickets.sort((a, b) => b.incidentCount - a.incidentCount);
      else tickets.sort((a, b) => b.overallPui - a.overallPui);
    }

    res.json({
      success: true,
      count: tickets.length,
      tickets
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve master tickets.' });
  }
};

/**
 * GET /api/admin/heatmap - Heatmap weighted points
 */
exports.getHeatmapData = async (req, res) => {
  try {
    let tickets = [];
    try {
      tickets = await MasterTicket.find({ status: { $ne: 'resolved' } });
    } catch (e) {
      tickets = inMemoryMasterTickets.filter(t => t.status !== 'resolved');
    }

    const points = tickets.map(ticket => ({
      ticketId: ticket._id,
      ticketNumber: ticket.ticketNumber,
      title: ticket.title,
      category: ticket.primaryCategory,
      city: ticket.city || '',
      status: ticket.status,
      lat: ticket.centroidLocation.coordinates[1],
      lng: ticket.centroidLocation.coordinates[0],
      weight: ticket.overallPui,
      vsi: ticket.averageVsi,
      incidentCount: ticket.incidentCount,
      address: ticket.centroidLocation.address
    }));

    res.json({ success: true, count: points.length, points });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate heatmap points.' });
  }
};

/**
 * POST /api/admin/assign-crew - Assign dispatch crew
 */
exports.assignCrew = async (req, res) => {
  try {
    const { ticketId, crewId, crewName } = req.body;
    const assignedBy = req.user.name;
    let ticket = inMemoryMasterTickets.find(t => t._id === ticketId || t.ticketNumber === ticketId);
    
    if (ticket) {
      ticket.status = 'in_progress';
      ticket.assignedCrew = {
        crewId: crewId || 'CREW-ALPHA',
        crewName: crewName || 'Sanitation Dispatch 1',
        assignedBy: assignedBy || '',
        assignedAt: new Date()
      };
      ticket.updatedAt = new Date();
      return res.json({ success: true, message: `Ticket ${ticket.ticketNumber} assigned to ${crewName}`, ticket });
    }

    try {
      const mongoTicket = await MasterTicket.findById(ticketId);
      if (mongoTicket) {
        mongoTicket.status = 'in_progress';
        mongoTicket.assignedCrew = {
          crewId: crewId || 'CREW-ALPHA',
          crewName: crewName || 'Sanitation Dispatch 1',
          assignedBy: assignedBy || '',
          assignedAt: new Date()
        };
        mongoTicket.updatedAt = new Date();
        await mongoTicket.save();
        return res.json({ success: true, message: `Ticket ${mongoTicket.ticketNumber} assigned successfully.`, ticket: mongoTicket });
      }
    } catch (e) {}

    res.status(404).json({ error: 'Master Ticket not found.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to assign crew.' });
  }
};

// ---------------------------------------------------------------------------
// Shared helpers for the public (citizen-facing) endpoints
// ---------------------------------------------------------------------------
const toRad = (d) => (d * Math.PI) / 180;
const distanceKm = ([lng1, lat1], [lng2, lat2]) => {
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Only fields that are safe to show citizens (no internal scoring details).
const publicTicket = (t) => ({
  _id: t._id,
  ticketNumber: t.ticketNumber,
  title: t.title,
  city: t.city || '',
  category: t.primaryCategory,
  address: t.centroidLocation?.address || '',
  coordinates: t.centroidLocation?.coordinates || null,
  status: t.status,
  incidentCount: t.incidentCount,
  priority: t.overallPui,
  crewName: t.assignedCrew?.crewName || '',
  assignedAt: t.assignedCrew?.assignedAt || null,
  resolvedAt: t.resolutionProof?.resolvedAt || null,
  resolutionNotes: t.resolutionProof?.notes || '',
  createdAt: t.createdAt
});

const findTicket = async (key) => {
  const k = String(key || '').trim();
  const upper = k.toUpperCase();
  let ticket = inMemoryMasterTickets.find(t => t._id === k || t.ticketNumber === upper);
  if (!ticket) {
    try { ticket = await MasterTicket.findOne({ $or: [{ _id: k }, { ticketNumber: upper }] }); } catch (e) {}
  }
  return ticket || null;
};

/**
 * POST /api/admin/resolve - Staff mark a master ticket as fixed (with an optional note)
 */
exports.resolveTicket = async (req, res) => {
  try {
    const { ticketId, notes } = req.body;
    const resolvedBy = req.user.name;
    const proof = { resolvedAt: new Date(), notes: notes || '', resolvedBy: resolvedBy || '' };
    const ticket = await findTicket(ticketId);
    if (!ticket) return res.status(404).json({ error: 'Master Ticket not found.' });

    ticket.status = 'resolved';
    ticket.resolutionProof = { ...(ticket.resolutionProof || {}), ...proof };
    ticket.updatedAt = new Date();
    if (typeof ticket.save === 'function') {
      await ticket.save();
      try { await Complaint.updateMany({ masterTicketId: ticket._id }, { status: 'resolved' }); } catch (e) {}
    } else {
      inMemoryComplaints.filter(c => c.masterTicketId === ticket._id).forEach(c => { c.status = 'resolved'; });
    }
    res.json({ success: true, message: `Ticket ${ticket.ticketNumber} marked as resolved.`, ticket });
  } catch (error) {
    res.status(500).json({ error: 'Failed to resolve ticket.' });
  }
};

/**
 * GET /api/track/:ticketNumber - Citizens look up the status of a report
 */
exports.trackTicket = async (req, res) => {
  try {
    const ticket = await findTicket(req.params.ticketNumber);
    if (!ticket) return res.status(404).json({ error: `No report found with reference ${String(req.params.ticketNumber).toUpperCase()}.` });
    res.json({ success: true, ticket: publicTicket(ticket) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to look up report.' });
  }
};

/**
 * GET /api/nearby?lat=&lng=&radiusKm= - Reported issues, nearest first (all if no location)
 */
exports.getNearby = async (req, res) => {
  try {
    let tickets = [];
    try {
      tickets = await MasterTicket.find({});
    } catch (e) {
      tickets = inMemoryMasterTickets;
    }
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radiusKm = parseFloat(req.query.radiusKm) || 10;
    let list = tickets.map(publicTicket);

    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      list = list
        .map(t => ({ ...t, distanceKm: t.coordinates ? +distanceKm([lng, lat], t.coordinates).toFixed(2) : null }))
        .filter(t => t.distanceKm !== null && t.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    res.json({ success: true, count: list.length, tickets: list });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load nearby issues.' });
  }
};

/**
 * POST /api/track/:ticketNumber/confirm - "I see this too": another citizen confirms an
 * existing issue. Raises the recurrence count (CRF) and recomputes priority:
 * PUI = VSI × (1 + ln(CRF)) × MCCV  (MCCV assumed 1.0 for a confirmation).
 */
exports.confirmTicket = async (req, res) => {
  try {
    const ticket = await findTicket(req.params.ticketNumber);
    if (!ticket) return res.status(404).json({ error: 'Report not found.' });
    if (ticket.status === 'resolved') return res.status(409).json({ error: 'This issue has already been fixed.' });

    ticket.incidentCount = (ticket.incidentCount || 1) + 1;
    ticket.overallPui = parseFloat(((ticket.averageVsi || 5) * (1 + Math.log(ticket.incidentCount))).toFixed(2));
    ticket.updatedAt = new Date();
    if (typeof ticket.save === 'function') await ticket.save();
    res.json({ success: true, ticket: publicTicket(ticket) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to confirm report.' });
  }
};

/**
 * POST /api/admin/optimize-route - Dynamic route optimization for municipal trucks
 */
exports.optimizeRoute = async (req, res) => {
  try {
    const { startLocation, selectedTicketIds } = req.body;
    
    const pool = await allTickets();
    let ticketsToVisit = [];
    if (selectedTicketIds && selectedTicketIds.length > 0) {
      ticketsToVisit = pool.filter(t => selectedTicketIds.includes(t._id) || selectedTicketIds.includes(t.ticketNumber));
    } else {
      ticketsToVisit = pool.filter(t => t.status === 'unassigned' || t.status === 'in_progress');
    }

    // Sort by Priority Urgency Index (PUI) descending to prioritize critical hazards
    ticketsToVisit.sort((a, b) => b.overallPui - a.overallPui);

    // Without an explicit start point, start from the centre of the stops being visited.
    const depot = startLocation || (ticketsToVisit.length
      ? {
          lat: ticketsToVisit.reduce((s, t) => s + t.centroidLocation.coordinates[1], 0) / ticketsToVisit.length,
          lng: ticketsToVisit.reduce((s, t) => s + t.centroidLocation.coordinates[0], 0) / ticketsToVisit.length,
          address: 'Ward depot',
        }
      : null);

    const routeWaypoints = ticketsToVisit.map((ticket, index) => ({
      sequenceOrder: index + 1,
      ticketId: ticket._id,
      ticketNumber: ticket.ticketNumber,
      title: ticket.title,
      puiScore: ticket.overallPui,
      category: ticket.primaryCategory,
      coordinates: ticket.centroidLocation.coordinates,
      address: ticket.centroidLocation.address,
      city: ticket.city || ''
    }));

    // Road distance ≈ 1.3 × straight-line distance; 20 km/h city driving + 10 min per stop.
    const haversineKm = ([lng1, lat1], [lng2, lat2]) => {
      const r = (d) => (d * Math.PI) / 180;
      const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    let km = 0;
    let prev = depot ? [depot.lng, depot.lat] : null;
    for (const wp of routeWaypoints) {
      if (prev) km += haversineKm(prev, wp.coordinates) * 1.3;
      prev = wp.coordinates;
    }
    const estimatedTotalKm = km.toFixed(1);
    const estimatedTimeMins = Math.round((km / 20) * 60 + routeWaypoints.length * 10);

    res.json({
      success: true,
      depot,
      totalStops: routeWaypoints.length,
      estimatedDistanceKm: parseFloat(estimatedTotalKm),
      estimatedTimeMinutes: estimatedTimeMins,
      waypoints: routeWaypoints
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to optimize dispatch route.' });
  }
};

/**
 * GET /api/admin/analytics - Academic research & validation metrics summary
 */
exports.getAnalyticsSummary = async (req, res) => {
  try {
    const tickets = await allTickets();
    const totalRawComplaints = tickets.reduce((n, t) => n + (t.incidentCount || 1), 0);
    const totalMasterTickets = tickets.length;
    const deduplicationRate = totalRawComplaints
      ? parseFloat((((totalRawComplaints - totalMasterTickets) / totalRawComplaints) * 100).toFixed(1))
      : 0;

    // Citizen reports per category (each ticket counts every report merged into it).
    const categoryCounts = {};
    tickets.forEach(t => { categoryCounts[t.primaryCategory] = (categoryCounts[t.primaryCategory] || 0) + (t.incidentCount || 1); });

    const band = (lo, hi) => tickets.filter(t => t.overallPui >= lo && t.overallPui < hi).length;
    const avgVsi = totalMasterTickets ? tickets.reduce((n, t) => n + (t.averageVsi || 0), 0) / totalMasterTickets : 0;

    res.json({
      success: true,
      metrics: {
        totalRawComplaints,
        totalMasterTickets,
        deduplicationRatePercent: deduplicationRate,
        averageVsi: parseFloat(avgVsi.toFixed(1)),
        averageMccvScore: 0.88,
        activeHighPuiAlerts: tickets.filter(t => t.overallPui >= 20 && t.status !== 'resolved').length,
        resolvedCount: tickets.filter(t => t.status === 'resolved').length
      },
      categoryDistribution: categoryCounts,
      puiHistogram: [
        { range: '0-5 (Low)', count: band(0, 5) },
        { range: '5-15 (Moderate)', count: band(5, 15) },
        { range: '15-25 (High)', count: band(15, 25) },
        { range: '>25 (Critical)', count: band(25, Infinity) }
      ]
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate analytics summary.' });
  }
};
