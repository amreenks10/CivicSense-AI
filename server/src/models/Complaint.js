const mongoose = require('mongoose');

// Readable, unique complaint id (also used by the in-memory store).
const newComplaintId = () => `cmp_${new mongoose.Types.ObjectId().toString()}`;

const ComplaintSchema = new mongoose.Schema({
  _id: { type: String, default: newComplaintId },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  imageUrl: { type: String, required: true },
  category: { 
    type: String, 
    enum: ['overflowing_bin', 'litter_plastic', 'construction_debris', 'hazardous_e-waste', 'illegal_parking', 'pothole', 'other'],
    default: 'other'
  },
  location: {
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
  aiAnalysis: {
    detectedObjects: [{
      label: String,
      confidence: Number,
      bbox: [Number]
    }],
    vsiScore: { type: Number, default: 0 },         // Visual Severity Index (0 - 10)
    mccvScore: { type: Number, default: 1.0 },       // Multimodal Cross-Consistency Score (0 - 1)
    priorityIndex: { type: Number, default: 0 },    // PUI
    maskUrl: { type: String, default: '' },
    source: { type: String, enum: ['ai', 'estimate'], default: 'ai' },
    frameResolution: [Number]
  },
  status: {
    type: String,
    enum: ['pending', 'deduplicated', 'assigned', 'resolved', 'flagged_spam'],
    default: 'pending'
  },
  masterTicketId: {
    type: String,
    ref: 'MasterTicket',
    default: null
  },
  reportedBy: { type: String, default: 'Anonymous Citizen' },
  reporterId: { type: String, default: null, index: true },
  createdAt: { type: Date, default: Date.now }
});

// Enable 2dsphere index for fast Haversine/GeoNear spatial queries
ComplaintSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Complaint', ComplaintSchema);
module.exports.newComplaintId = newComplaintId;
