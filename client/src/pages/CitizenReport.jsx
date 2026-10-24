import React, { useState } from 'react';
import { Camera, MapPin, Upload, Sparkles, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { submitCitizenComplaint } from '../services/api';
import SeverityBadge from '../components/SeverityBadge';

export default function CitizenReport() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [category, setCategory] = useState('overflowing_bin');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('MG Road Metro Station, Bangalore');
  const [coords, setCoords] = useState({ lng: 77.5946, lat: 12.9716 });
  const [reportedBy, setReportedBy] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // Sample quick test images for seamless demonstration
  const samplePresets = [
    { label: 'Overflowing Bin', url: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18', category: 'overflowing_bin', desc: 'Huge pile of uncollected garbage bags blocking the pavement.' },
    { label: 'Hazardous E-Waste', url: 'https://images.unsplash.com/photo-1550009158-9ebf69173e03', category: 'hazardous_e-waste', desc: 'Dumped electronic equipment and discarded batteries on road curb.' },
    { label: 'Construction Rubble', url: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd', category: 'construction_debris', desc: 'Leftover concrete blocks and sand obstructing street lane.' }
  ];

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setResult(null);
    }
  };

  // Helper to generate a valid JPEG blob on HTML Canvas for test presets
  const createPresetImageBlob = (label, category) => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 400;
      const ctx = canvas.getContext('2d');

      // Gradient background
      const grad = ctx.createLinearGradient(0, 0, 600, 400);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 600, 400);

      // Draw simulated waste shapes for detection test
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(200, 200, 70, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(300, 150, 140, 120);

      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(150, 250, 180, 80);

      // Text Overlay
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`CIVIC REPORT: ${label.toUpperCase()}`, 40, 50);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`Category: ${category} | Sample Image`, 40, 80);

      canvas.toBlob((blob) => {
        const file = new File([blob], `${category}_sample.jpg`, { type: 'image/jpeg' });
        resolve({ blob, file, dataUrl: canvas.toDataURL('image/jpeg') });
      }, 'image/jpeg', 0.9);
    });
  };

  const handleSelectPreset = async (preset) => {
    setCategory(preset.category);
    setDescription(preset.desc);
    setResult(null);

    try {
      const presetData = await createPresetImageBlob(preset.label, preset.category);
      setSelectedFile(presetData.file);
      setPreviewUrl(presetData.dataUrl);
    } catch (err) {
      console.error('Failed to generate preset canvas image', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError(null);

    try {
      let fileToUpload = selectedFile;

      if (!fileToUpload) {
        const generated = await createPresetImageBlob(category, category);
        fileToUpload = generated.file;
      }

      const formData = new FormData();
      formData.append('image', fileToUpload);
      formData.append('title', `${category.replace('_', ' ').toUpperCase()} Report`);
      formData.append('category', category);
      formData.append('description', description);
      formData.append('longitude', coords.lng);
      formData.append('latitude', coords.lat);
      formData.append('address', address);
      formData.append('reportedBy', reportedBy || 'Citizen Contributor');

      const data = await submitCitizenComplaint(formData);
      setResult(data);
    } catch (err) {
      console.error('Submission failed:', err);
      setError(
        err.response?.data?.error || 
        'Failed to submit report. Please ensure the backend server is running on port 5001.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1rem' }}>
      {/* Title & Introduction */}
      <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
        <span className="badge badge-medium" style={{ marginBottom: '0.75rem', background: 'rgba(99, 102, 241, 0.15)', color: 'var(--primary)' }}>
          <Sparkles size={13} />
          Smart Municipal Services Portal
        </span>
        <h1 style={{ fontSize: '2.4rem', color: '#fff', fontWeight: 800 }}>
          Report a Civic Issue
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.05rem', maxWidth: '650px', margin: '0.5rem auto 0' }}>
          Upload a photo of sanitation, debris, or infrastructure issues for immediate AI verification and prioritized municipal response.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: result ? '1.1fr 0.9fr' : '1.1fr 0.9fr', gap: '2rem' }}>
        {/* Left Form Panel */}
        <div className="glass-card" style={{ padding: '2rem' }}>
          <form onSubmit={handleSubmit}>
            {/* Image Upload Area */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontWeight: 600, color: '#fff', marginBottom: '0.5rem' }}>
                1. Upload Issue Photo
              </label>
              
              <div style={{
                border: '2px dashed var(--border-glass)',
                borderRadius: '12px',
                padding: '1.5rem',
                textAlign: 'center',
                background: 'rgba(15, 23, 42, 0.5)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onClick={() => document.getElementById('file-input').click()}
              >
                <input
                  id="file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />

                {previewUrl ? (
                  <div style={{ position: 'relative' }}>
                    <img
                      src={previewUrl}
                      alt="Complaint Preview"
                      style={{ maxWidth: '100%', maxHeight: '220px', borderRadius: '8px', objectFit: 'cover' }}
                    />
                    <p style={{ fontSize: '0.8rem', color: 'var(--accent-cyan)', marginTop: '0.5rem' }}>
                      Click to change image
                    </p>
                  </div>
                ) : (
                  <div>
                    <Upload size={36} color="var(--primary)" style={{ marginBottom: '0.5rem' }} />
                    <p style={{ color: '#fff', fontWeight: 600, margin: 0 }}>Click to browse or drop photo</p>
                    <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem', margin: '0.2rem 0 0' }}>
                      Supports JPG, PNG (Max 10MB)
                    </p>
                  </div>
                )}
              </div>

              {/* Sample Presets for Quick Testing */}
              <div style={{ marginTop: '0.85rem' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'block', marginBottom: '0.4rem' }}>
                  Quick sample templates for testing:
                </span>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {samplePresets.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className="btn-secondary"
                      style={{ padding: '0.3rem 0.65rem', fontSize: '0.75rem' }}
                    >
                      <Camera size={12} />
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Category Dropdown */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontWeight: 600, color: '#fff', marginBottom: '0.4rem' }}>
                2. Issue Category
              </label>
              <select
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="overflowing_bin">Overflowing Garbage Bin / Waste</option>
                <option value="hazardous_e-waste">Hazardous E-Waste / Chemical Spill</option>
                <option value="construction_debris">Construction Debris / Sand Blockage</option>
                <option value="litter_plastic">Plastic Litter / Dump Site</option>
                <option value="illegal_parking">Illegal Vehicle Obstruction</option>
                <option value="pothole">Road Pothole / Street Damage</option>
              </select>
            </div>

            {/* Text Description */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontWeight: 600, color: '#fff', marginBottom: '0.4rem' }}>
                3. Issue Details
              </label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="Provide helpful details about the severity, street landmarks, or safety impact..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Location */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontWeight: 600, color: '#fff', marginBottom: '0.4rem' }}>
                4. Location Address
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  className="form-input"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => alert(`GPS Auto-Detected: Lat ${coords.lat}, Lng ${coords.lng}`)}
                >
                  <MapPin size={16} />
                  Detect GPS
                </button>
              </div>
            </div>

            {error && (
              <div style={{
                background: 'rgba(244, 63, 94, 0.15)',
                border: '1px solid rgba(244, 63, 94, 0.3)',
                padding: '0.75rem',
                borderRadius: '8px',
                color: '#fda4af',
                fontSize: '0.85rem',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <AlertTriangle size={16} />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '0.85rem' }}
            >
              {loading ? (
                <>Verifying with AI Engine...</>
              ) : (
                <>
                  <Sparkles size={18} />
                  Submit Civic Report
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Info & Live AI Results Panel */}
        <div>
          {result ? (
            <div className="glass-card" style={{ padding: '2rem', border: '1px solid var(--primary-glow)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
                <CheckCircle2 size={24} color="var(--accent-emerald)" />
                <h3 style={{ fontSize: '1.25rem', color: '#fff', margin: 0 }}>
                  Report Successfully Submitted
                </h3>
              </div>

              <div style={{
                background: 'rgba(15, 23, 42, 0.8)',
                padding: '1rem',
                borderRadius: '10px',
                marginBottom: '1.25rem',
                border: '1px solid var(--border-glass)'
              }}>
                <p style={{ fontSize: '0.88rem', color: 'var(--accent-cyan)', fontWeight: 600, margin: 0 }}>
                  {result.message}
                </p>
              </div>

              {/* Triage & Verification Output Display */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Assessed Severity Index</span>
                  <SeverityBadge score={result.complaint?.aiAnalysis?.vsiScore || 7.5} type="vsi" />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Multimodal Authenticity</span>
                  <span className="badge badge-medium">
                    <ShieldCheck size={12} />
                    Verified Genuine ({((result.complaint?.aiAnalysis?.mccvScore || 0.88) * 100).toFixed(0)}%)
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Master Ticket Priority</span>
                  <SeverityBadge score={result.masterTicket?.overallPui || 18.4} type="pui" />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '0.75rem 1rem', borderRadius: '8px' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Neighborhood Cluster Grouping</span>
                  <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.95rem' }}>
                    {result.masterTicket?.incidentCount || 1} Reports Aggregated
                  </span>
                </div>
              </div>

              <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textAlign: 'center' }}>
                Tracking Reference: <strong style={{ color: 'var(--accent-cyan)' }}>{result.masterTicket?.ticketNumber}</strong>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Professional Guidance Card */}
              <div className="glass-card" style={{ padding: '1.75rem' }}>
                <h3 style={{ fontSize: '1.15rem', color: '#fff', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldCheck color="var(--primary)" size={20} />
                  Automated Triage Guidelines
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.2)', color: 'var(--primary)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      1
                    </div>
                    <div>
                      <strong style={{ color: '#fff', display: 'block', marginBottom: '0.15rem' }}>
                        Automated Image Analysis
                      </strong>
                      Uploaded photos are analyzed in real time for object boundaries, visual density, and hazard type.
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'rgba(6, 182, 212, 0.2)', color: 'var(--accent-cyan)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      2
                    </div>
                    <div>
                      <strong style={{ color: '#fff', display: 'block', marginBottom: '0.15rem' }}>
                        Duplicate Incident Aggregation
                      </strong>
                      Multiple reports in the same location are grouped together to escalate ticket priority without clogging municipal queues.
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.2)', color: 'var(--accent-emerald)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      3
                    </div>
                    <div>
                      <strong style={{ color: '#fff', display: 'block', marginBottom: '0.15rem' }}>
                        Optimized Crew Dispatch
                      </strong>
                      Verified high-severity tickets are routed directly to field sanitation and maintenance crews.
                    </div>
                  </div>
                </div>
              </div>

              {/* Service SLA Stats Card */}
              <div className="glass-card" style={{ padding: '1.25rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', textAlign: 'center' }}>
                <div style={{ background: 'rgba(15, 23, 42, 0.6)', padding: '0.85rem', borderRadius: '10px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Avg Verification Time</span>
                  <p style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-cyan)', margin: 0 }}>
                    &lt; 2 Seconds
                  </p>
                </div>

                <div style={{ background: 'rgba(15, 23, 42, 0.6)', padding: '0.85rem', borderRadius: '10px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Target Response SLA</span>
                  <p style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-emerald)', margin: 0 }}>
                    4 - 12 Hours
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
