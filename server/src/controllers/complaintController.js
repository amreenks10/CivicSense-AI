const mongoose = require('mongoose');
const Complaint = require('../models/Complaint');
const MasterTicket = require('../models/MasterTicket');
const { analyzeImageAndText } = require('./aiBridge');
const path = require('path');
const { buildDemoTickets } = require('../data/demoTickets');

// In-memory dataset fallback for standalone operation without local MongoDB
const inMemoryComplaints = [];
const inMemoryMasterTickets = [];
let complaintIdCounter = 1;
let ticketIdCounter = 201; // demo tickets use 101–110

const dbReady = () => mongoose.connection.readyState === 1;

// Next reference number. With MongoDB it continues from the highest saved ticket, so numbers
// never repeat after a restart; in memory it counts up from 201 (demo tickets use 101–110).
const nextTicketNumber = async () => {
  if (dbReady()) {
    const all = await MasterTicket.find({}, { ticketNumber: 1 }).lean();
    return Math.max(200, ...all.map((t) => parseInt(String(t.ticketNumber).slice(4), 10) || 0)) + 1;
  }
  return ticketIdCounter++;
};

// Haversine distance calculator in meters between two [lng, lat] pairs
function getHaversineDistanceMeters([lng1, lat1], [lng2, lat2]) {
  const R = 6371000; // Radius of Earth in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * POST /api/complaints - Citizen Report Submission
 */
exports.createComplaint = async (req, res) => {
  try {
    const { title, description, category, longitude, latitude, address, city } = req.body;
    // The reporter comes from the signed-in account, never from the form.
    const reportedBy = req.user.name;
    const reporterId = req.user.id;
    
    if (!req.file) {
      return res.status(400).json({ error: 'An image submission is required.' });
    }

    const lng = parseFloat(longitude);
    const lat = parseFloat(latitude);
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return res.status(400).json({ error: 'A valid location is required. Pick an address or use your current location.' });
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    const imagePath = req.file.path;

    // 1. Analyze via AI Microservice
    const aiResult = await analyzeImageAndText(imagePath, description, category);

    // 'ai' = real Python vision service; 'estimate' = Node heuristic used when that service is down.
    const analysisSource = aiResult.mode === 'heuristic_fallback' ? 'estimate' : 'ai';
    const vsiScore = aiResult.vsiScore || 5.0;
    const mccvScore = aiResult.mccvScore || 0.85;
    const priorityIndex = aiResult.priorityIndex || (vsiScore * mccvScore);

    // 2. Perform Spatio-Temporal Deduplication Lookup (Radius: 35 meters)
    const RADIUS_METERS = 35;
    let masterTicket = null;

    try {
      // Attempt Mongo geospatial query if MongoDB is connected
      const existingNear = await MasterTicket.findOne({
        status: { $ne: 'resolved' },
        centroidLocation: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: RADIUS_METERS
          }
        }
      });
      masterTicket = existingNear;
    } catch (dbErr) {
      // MongoDB offline fallback: Search in-memory tickets
      masterTicket = inMemoryMasterTickets.find(ticket => {
        if (ticket.status === 'resolved') return false;
        const dist = getHaversineDistanceMeters(ticket.centroidLocation.coordinates, [lng, lat]);
        return dist <= RADIUS_METERS;
      });
    }

    let complaintObj = null;

    if (masterTicket) {
      // Merge into existing Master Ticket
      masterTicket.incidentCount += 1; // Increment CRF
      const crf = masterTicket.incidentCount;
      masterTicket.averageVsi = parseFloat(((masterTicket.averageVsi + vsiScore) / 2).toFixed(2));
      
      // Update PUI: PUI = VSI * (1 + ln(CRF)) * MCCV
      masterTicket.overallPui = parseFloat((masterTicket.averageVsi * (1 + Math.log(crf)) * mccvScore).toFixed(2));
      masterTicket.updatedAt = new Date();

      complaintObj = {
        _id: Complaint.newComplaintId(),
        title: title || `${category.replace('_', ' ').toUpperCase()} Report`,
        description,
        imageUrl,
        category: category || 'other',
        location: { type: 'Point', coordinates: [lng, lat], address: address || 'Reported Location' },
        aiAnalysis: {
          detectedObjects: aiResult.detectedObjects || [],
          vsiScore,
          mccvScore,
          priorityIndex,
          maskUrl: aiResult.maskUrl || null,
            source: analysisSource,
            frameResolution: aiResult.frameResolution || null
        },
        status: 'deduplicated',
        masterTicketId: masterTicket._id,
        reportedBy: reportedBy || 'Anonymous Citizen',
        reporterId,
        createdAt: new Date()
      };

      if (masterTicket.complaintIds) {
        masterTicket.complaintIds.push(complaintObj._id);
      }

      try {
        await masterTicket.save();
        const mongoComp = new Complaint(complaintObj);
        await mongoComp.save();
      } catch (e) {
        // In-memory fallback persistence
        inMemoryComplaints.push(complaintObj);
      }
    } else {
      // Create new Master Ticket
      const ticketNum = `TKT-${await nextTicketNumber()}`;
      const newMasterTicketData = {
        _id: `tkt_${ticketNum.slice(4)}`,
        ticketNumber: ticketNum,
        title: title || `${(category || 'Civic Issue').replace('_', ' ').toUpperCase()} Incident`,
        primaryCategory: category || 'other',
        city: city || '',
        centroidLocation: { type: 'Point', coordinates: [lng, lat], address: address || 'Cluster Location' },
        complaintIds: [],
        incidentCount: 1,
        averageVsi: vsiScore,
        overallPui: priorityIndex,
        status: 'unassigned',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      try {
        const mongoMaster = new MasterTicket(newMasterTicketData);
        masterTicket = await mongoMaster.save();

        complaintObj = new Complaint({
          title: title || `${category.replace('_', ' ').toUpperCase()} Report`,
          description,
          imageUrl,
          category: category || 'other',
          location: { type: 'Point', coordinates: [lng, lat], address: address || 'Reported Location' },
          aiAnalysis: {
            detectedObjects: aiResult.detectedObjects || [],
            vsiScore,
            mccvScore,
            priorityIndex,
            maskUrl: aiResult.maskUrl || null,
            source: analysisSource,
            frameResolution: aiResult.frameResolution || null
          },
          status: 'pending',
          masterTicketId: mongoMaster._id,
          reportedBy: reportedBy || 'Anonymous Citizen',
        reporterId,
          createdAt: new Date()
        });
        await complaintObj.save();

        mongoMaster.complaintIds.push(complaintObj._id);
        await mongoMaster.save();
      } catch (dbErr) {
        // In-memory fallback
        masterTicket = newMasterTicketData;
        complaintObj = {
          _id: Complaint.newComplaintId(),
          title: title || `${(category || 'Civic Issue').replace('_', ' ').toUpperCase()} Report`,
          description,
          imageUrl,
          category: category || 'other',
          location: { type: 'Point', coordinates: [lng, lat], address: address || 'Reported Location' },
          aiAnalysis: {
            detectedObjects: aiResult.detectedObjects || [],
            vsiScore,
            mccvScore,
            priorityIndex,
            maskUrl: aiResult.maskUrl || null,
            source: analysisSource,
            frameResolution: aiResult.frameResolution || null
          },
          status: 'pending',
          masterTicketId: masterTicket._id,
          reportedBy: reportedBy || 'Anonymous Citizen',
        reporterId,
          createdAt: new Date()
        };
        masterTicket.complaintIds.push(complaintObj._id);
        inMemoryMasterTickets.push(masterTicket);
        inMemoryComplaints.push(complaintObj);
      }
    }

    res.status(201).json({
      success: true,
      message: masterTicket.incidentCount > 1 
        ? `Complaint merged into Master Ticket ${masterTicket.ticketNumber} (Recurrence count: ${masterTicket.incidentCount})`
        : `New Master Ticket ${masterTicket.ticketNumber} created successfully.`,
      complaint: complaintObj,
      masterTicket: masterTicket
    });
  } catch (error) {
    console.error('Error creating complaint:', error);
    res.status(500).json({ error: 'Failed to process citizen complaint submission.' });
  }
};

/**
 * GET /api/complaints - Get all raw complaints
 */
exports.getAllComplaints = async (req, res) => {
  try {
    const complaints = await Complaint.find().sort({ createdAt: -1 });
    res.json({ success: true, count: complaints.length, complaints });
  } catch (err) {
    res.json({ success: true, count: inMemoryComplaints.length, complaints: inMemoryComplaints });
  }
};

/**
 * GET /api/my/reports - The signed-in citizen's own reports, with the latest status of each issue
 */
exports.getMyReports = async (req, res) => {
  const uid = req.user.id;
  let mine = [];
  try {
    mine = await Complaint.find({ reporterId: uid }).sort({ createdAt: -1 }).lean();
  } catch (e) {
    mine = inMemoryComplaints.filter(c => c.reporterId === uid).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  const ticketFor = async (id) => {
    let t = inMemoryMasterTickets.find(x => String(x._id) === String(id));
    if (!t) { try { t = await MasterTicket.findById(id).lean(); } catch (e) {} }
    return t;
  };
  const reports = await Promise.all(mine.map(async (c) => {
    const t = await ticketFor(c.masterTicketId);
    return {
      id: String(c._id),
      serverId: String(c._id),
      ticketNumber: t?.ticketNumber || '—',
      ticketStatus: t?.status || 'unassigned',
      category: c.category,
      description: c.description || '',
      address: c.location?.address || '',
      severity: c.aiAnalysis?.vsiScore ?? null,
      priority: t?.overallPui ?? c.aiAnalysis?.priorityIndex ?? null,
      authenticity: c.aiAnalysis?.mccvScore ?? null,
      groupedWith: t?.incidentCount || 1,
      status: c.status,
      imageUrl: c.imageUrl,
      crewName: t?.assignedCrew?.crewName || '',
      assignedAt: t?.assignedCrew?.assignedAt || null,
      resolvedAt: t?.resolutionProof?.resolvedAt || null,
      resolutionNotes: t?.resolutionProof?.notes || '',
      createdAt: c.createdAt
    };
  }));
  res.json({ success: true, count: reports.length, reports });
};

// Seed sample data for immediate presentation demo
exports.seedSampleData = () => {
  if (inMemoryMasterTickets.length > 0) return;

  const sampleTickets = buildDemoTickets();

  inMemoryMasterTickets.push(...sampleTickets);
};

/**
 * DELETE /api/my/reports/:id - A citizen withdraws one of their own reports.
 * The report is taken off its ticket. A ticket left with no reports is deleted while nobody is
 * working on it yet; once a crew is assigned or it's fixed, the ticket stays for the city's records.
 */
exports.deleteMyReport = async (req, res) => {
  const id = String(req.params.id);
  const uid = req.user.id;
  try {
    if (dbReady()) {
      const c = await Complaint.findOne({ _id: id, reporterId: uid });
      if (!c) return res.status(404).json({ error: 'Report not found.' });
      await Complaint.deleteOne({ _id: id });
      const t = await MasterTicket.findById(c.masterTicketId);
      if (t) {
        t.complaintIds = t.complaintIds.filter((x) => String(x) !== id);
        t.incidentCount = Math.max(0, (t.incidentCount || 1) - 1);
        if (t.incidentCount === 0 && t.status === 'unassigned') await MasterTicket.deleteOne({ _id: t._id });
        else { t.updatedAt = new Date(); await t.save(); }
      }
    } else {
      const i = inMemoryComplaints.findIndex((c) => String(c._id) === id && c.reporterId === uid);
      if (i === -1) return res.status(404).json({ error: 'Report not found.' });
      const [c] = inMemoryComplaints.splice(i, 1);
      const ti = inMemoryMasterTickets.findIndex((t) => String(t._id) === String(c.masterTicketId));
      if (ti !== -1) {
        const t = inMemoryMasterTickets[ti];
        t.complaintIds = (t.complaintIds || []).filter((x) => String(x) !== id);
        t.incidentCount = Math.max(0, (t.incidentCount || 1) - 1);
        if (t.incidentCount === 0 && t.status === 'unassigned') inMemoryMasterTickets.splice(ti, 1);
      }
    }
    res.json({ success: true });
  } catch (err) {
    console.error('[reports] delete failed:', err.message);
    res.status(500).json({ error: 'Could not remove the report. Please try again.' });
  }
};

/**
 * Called once MongoDB is connected: load the demo tickets into the database the first time,
 * then stop using the in-memory store so every read and write goes to MongoDB.
 */
exports.useDatabase = async () => {
  if ((await MasterTicket.countDocuments()) === 0) {
    await MasterTicket.insertMany(buildDemoTickets());
    console.log('[MongoDB] Demo tickets loaded into the database.');
  }
  inMemoryMasterTickets.length = 0;
  inMemoryComplaints.length = 0;
};

exports.inMemoryComplaints = inMemoryComplaints;
exports.inMemoryMasterTickets = inMemoryMasterTickets;
