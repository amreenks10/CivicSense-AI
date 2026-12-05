const mongoose = require('mongoose');

const MasterTicketSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // e.g. tkt_101 (same ids as the in-memory store)
  ticketNumber: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  primaryCategory: { type: String, required: true },
  city: { type: String, default: '' },
  centroidLocation: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    },
    address: { type: String, default: '' }
  },
  complaintIds: [{
    type: String,
    ref: 'Complaint'
  }],
  incidentCount: { type: Number, default: 1 },        // Citizen Recurrence Factor (CRF)
  averageVsi: { type: Number, default: 0 },           // Average Visual Severity Index
  overallPui: { type: Number, default: 0 },           // Priority Urgency Index
  status: {
    type: String,
    enum: ['unassigned', 'in_progress', 'resolved'],
    default: 'unassigned'
  },
  assignedCrew: {
    crewId: { type: String, default: '' },
    crewName: { type: String, default: '' },
    assignedBy: { type: String, default: '' },
    assignedAt: { type: Date }
  },
  resolutionProof: {
    imageUrl: String,
    resolvedAt: Date,
    notes: String,
    resolvedBy: String
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

MasterTicketSchema.index({ centroidLocation: '2dsphere' });

module.exports = mongoose.model('MasterTicket', MasterTicketSchema);
