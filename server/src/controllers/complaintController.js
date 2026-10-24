const Complaint = require('../models/Complaint');
const MasterTicket = require('../models/MasterTicket');
const { analyzeImageAndText } = require('./aiBridge');
const path = require('path');

// In-memory dataset fallback for standalone operation without local MongoDB
const inMemoryComplaints = [];
const inMemoryMasterTickets = [];
let complaintIdCounter = 1;
let ticketIdCounter = 101;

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
    const { title, description, category, longitude, latitude, address, reportedBy } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ error: 'An image submission is required.' });
    }

    const lng = parseFloat(longitude) || 77.5946; // Default to Bangalore center if not provided
    const lat = parseFloat(latitude) || 12.9716;
    const imageUrl = `/uploads/${req.file.filename}`;
    const imagePath = req.file.path;

    // 1. Analyze via AI Microservice
    const aiResult = await analyzeImageAndText(imagePath, description, category);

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
        _id: `cmp_${complaintIdCounter++}`,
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
          maskUrl: aiResult.maskUrl || null
        },
        status: 'deduplicated',
        masterTicketId: masterTicket._id,
        reportedBy: reportedBy || 'Anonymous Citizen',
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
      const ticketNum = `TKT-${ticketIdCounter++}`;
      const newMasterTicketData = {
        _id: `tkt_${ticketIdCounter}`,
        ticketNumber: ticketNum,
        title: title || `${(category || 'Civic Issue').replace('_', ' ').toUpperCase()} Incident`,
        primaryCategory: category || 'other',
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
            maskUrl: aiResult.maskUrl || null
          },
          status: 'pending',
          masterTicketId: mongoMaster._id,
          reportedBy: reportedBy || 'Anonymous Citizen',
          createdAt: new Date()
        });
        await complaintObj.save();

        mongoMaster.complaintIds.push(complaintObj._id);
        await mongoMaster.save();
      } catch (dbErr) {
        // In-memory fallback
        masterTicket = newMasterTicketData;
        complaintObj = {
          _id: `cmp_${complaintIdCounter++}`,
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
            maskUrl: aiResult.maskUrl || null
          },
          status: 'pending',
          masterTicketId: masterTicket._id,
          reportedBy: reportedBy || 'Anonymous Citizen',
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

// Seed sample data for immediate presentation demo
exports.seedSampleData = () => {
  if (inMemoryMasterTickets.length > 0) return;

  const sampleTickets = [
    {
      _id: 'tkt_101',
      ticketNumber: 'TKT-101',
      title: 'OVERFLOWING DUMPSTER - MG ROAD INTERSECTION',
      primaryCategory: 'overflowing_bin',
      centroidLocation: { type: 'Point', coordinates: [77.5946, 12.9716], address: 'MG Road Metro Station, Bangalore' },
      complaintIds: ['cmp_1', 'cmp_2', 'cmp_3', 'cmp_4'],
      incidentCount: 14,
      averageVsi: 8.4,
      overallPui: 24.2,
      status: 'unassigned',
      createdAt: new Date(Date.now() - 3600000 * 5)
    },
    {
      _id: 'tkt_102',
      ticketNumber: 'TKT-102',
      title: 'CONSTRUCTION DEBRIS BLOCKING SIDEWALK',
      primaryCategory: 'construction_debris',
      centroidLocation: { type: 'Point', coordinates: [77.6092, 12.9352], address: 'Koramangala 5th Block, Bangalore' },
      complaintIds: ['cmp_5', 'cmp_6'],
      incidentCount: 6,
      averageVsi: 6.8,
      overallPui: 15.3,
      status: 'in_progress',
      assignedCrew: { crewId: 'CREW-04', crewName: 'South Zone Sanitation Crew 4', assignedAt: new Date() },
      createdAt: new Date(Date.now() - 3600000 * 12)
    },
    {
      _id: 'tkt_103',
      ticketNumber: 'TKT-103',
      title: 'ILLEGAL ELECTRONIC WASTE DUMP',
      primaryCategory: 'hazardous_e-waste',
      centroidLocation: { type: 'Point', coordinates: [77.6387, 12.9784], address: 'Indiranagar 100ft Road, Bangalore' },
      complaintIds: ['cmp_7', 'cmp_8', 'cmp_9'],
      incidentCount: 9,
      averageVsi: 9.1,
      overallPui: 28.7,
      status: 'unassigned',
      createdAt: new Date(Date.now() - 3600000 * 2)
    },
    {
      _id: 'tkt_104',
      ticketNumber: 'TKT-104',
      title: 'PLASTIC LITTER ACCUMULATION NEAR LAKE',
      primaryCategory: 'litter_plastic',
      centroidLocation: { type: 'Point', coordinates: [77.5802, 12.9248], address: 'Lalbagh West Gate, Bangalore' },
      complaintIds: ['cmp_10'],
      incidentCount: 2,
      averageVsi: 4.5,
      overallPui: 7.6,
      status: 'resolved',
      resolutionProof: { imageUrl: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b', resolvedAt: new Date(), notes: 'Cleared by eco-patrol' },
      createdAt: new Date(Date.now() - 3600000 * 24)
    }
  ];

  inMemoryMasterTickets.push(...sampleTickets);
};

exports.inMemoryComplaints = inMemoryComplaints;
exports.inMemoryMasterTickets = inMemoryMasterTickets;
