import React, { useRef, useState } from 'react';
import {
  Camera, Upload, Check, X, AlertTriangle, ArrowRight, FileText,
} from 'lucide-react';
import LocationPicker from '../components/LocationPicker';
import DetectionOverlay from '../components/DetectionOverlay';
import SubmitProgress from '../components/SubmitProgress';
import LiveActivity from '../components/LiveActivity';
import { CATEGORIES } from '../constants/categories';
import { submitCitizenComplaint } from '../services/api';
import { saveMyReport, makeThumbnail } from '../services/myReports';
import { GoodPhotoArt, BadPhotoArt } from '../components/GuideArt';

const SAMPLES = [
  { label: 'Overflowing bin', category: 'overflowing_bin', desc: 'Huge pile of uncollected garbage bags blocking the pavement.' },
  { label: 'E-waste dump', category: 'hazardous_e-waste', desc: 'Dumped electronic equipment and discarded batteries on road curb.' },
  { label: 'Rubble', category: 'construction_debris', desc: 'Leftover concrete blocks and sand obstructing street lane.' },
];

// Generates a stand-in JPEG on canvas so the demo works without a real photo.
const createSampleImage = (label, category) =>
  new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1f2126';
    ctx.fillRect(0, 0, 600, 400);
    ctx.fillStyle = '#2b2e35';
    ctx.fillRect(0, 60, 600, 220);
    ctx.fillStyle = '#3a3d44';
    ctx.fillRect(0, 280, 600, 40);
    ctx.fillStyle = '#4c7a5a';
    ctx.fillRect(250, 150, 110, 140);
    ctx.fillStyle = '#5d626c';
    ctx.beginPath(); ctx.ellipse(220, 285, 60, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6a707a';
    ctx.beginPath(); ctx.ellipse(390, 290, 50, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2b45c';
    ctx.fillRect(285, 120, 26, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(`Sample · ${label}`, 24, 36);
    canvas.toBlob((blob) => {
      const file = new File([blob], `${category}_sample.jpg`, { type: 'image/jpeg' });
      resolve({ file, dataUrl: canvas.toDataURL('image/jpeg', 0.9) });
    }, 'image/jpeg', 0.9);
  });

const severityWord = (v) => (v >= 8 ? 'Severe' : v >= 6 ? 'High' : v >= 4 ? 'Moderate' : 'Low');

const Label = ({ n, children, hint }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
    <span style={{ fontWeight: 500, color: 'var(--text-main)' }}>
      <span className="mono" style={{ color: 'var(--text-dim)', marginRight: '0.5rem', fontSize: '0.8rem' }}>0{n}</span>
      {children}
    </span>
    {hint && <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{hint}</span>}
  </div>
);

export default function CitizenReport({ onNavigate = () => {} }) {
  const fileInput = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [category, setCategory] = useState('overflowing_bin');
  const [description, setDescription] = useState('');
  const [place, setPlace] = useState(null); // { label, city, lat, lng }

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const acceptFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
  };

  const handleSample = async (sample) => {
    setCategory(sample.category);
    setDescription(sample.desc);
    setResult(null);
    const { file, dataUrl } = await createSampleImage(sample.label, sample.category);
    setSelectedFile(file);
    setPreviewUrl(dataUrl);
  };

  const resetForm = () => {
    setResult(null);
    setSelectedFile(null);
    setPreviewUrl(null);
    setDescription('');
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!place) {
      setError('Please choose a location from the suggestions, or tap “Use my location”.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      let fileToUpload = selectedFile;
      let previewForThumb = previewUrl;
      if (!fileToUpload) {
        const generated = await createSampleImage(category, category);
        fileToUpload = generated.file;
        previewForThumb = generated.dataUrl;
        setPreviewUrl(generated.dataUrl);
      }

      const formData = new FormData();
      formData.append('image', fileToUpload);
      const catLabel = CATEGORIES.find((c) => c.value === category)?.label || 'Civic issue';
      formData.append('title', `${catLabel} reported${place.city ? ` in ${place.city}` : ''}`);
      formData.append('category', category);
      formData.append('description', description);
      formData.append('longitude', place.lng);
      formData.append('latitude', place.lat);
      formData.append('address', place.label);
      formData.append('city', place.city || '');
      formData.append('reportedBy', 'Citizen Contributor');

      // Keep the progress view up briefly so it doesn't just flash when the server is fast.
      const [data] = await Promise.all([submitCitizenComplaint(formData), new Promise((r) => setTimeout(r, 1200))]);
      const thumbnail = await makeThumbnail(previewForThumb);
      saveMyReport({ result: data, category, description, address: place.label, thumbnail });
      setResult({ ...data, thumbnail, photo: previewForThumb });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Submission failed:', err);
      setError(err.response?.data?.error || 'We couldn’t send your report. Please check that the server is running and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      {/* Hero */}
      <section style={{ marginBottom: '2.75rem', maxWidth: '760px' }}>
        <p className="eyebrow" style={{ marginBottom: '1rem' }}>Citizen services · Works in every city</p>
        <h1 className="display" style={{ fontSize: 'clamp(2.4rem, 5.5vw, 3.9rem)', marginBottom: '1rem' }}>
          Spotted a problem on your street? <em>Report it in a minute.</em>
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.05rem', maxWidth: '600px' }}>
          Take a photo, tell us where it is, and we’ll make sure the right crew sees it.
          Reports from the same spot are grouped, so every voice raises the priority.
        </p>
      </section>

      <div className="report-grid">
        {/* ---------- Left: the form or the confirmation ---------- */}
        {result ? (
          <ReportReceived result={result} category={category} address={place?.label} onNavigate={onNavigate} onAnother={resetForm} />
        ) : loading ? (
          <SubmitProgress previewUrl={previewUrl} />
        ) : (
          <form className="glass-card fade-in" style={{ padding: '1.75rem' }} onSubmit={handleSubmit}>
            {/* 1. Photo */}
            <div style={{ marginBottom: '1.75rem' }}>
              <Label n={1} hint="JPG or PNG, up to 10 MB">Add a photo</Label>
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInput.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); acceptFile(e.dataTransfer.files[0]); }}
                style={{
                  border: `1px dashed ${dragging ? 'var(--primary)' : 'var(--border-strong)'}`,
                  borderRadius: '10px',
                  background: dragging ? 'rgba(201,242,107,0.04)' : 'var(--bg-inset)',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  transition: 'border-color .15s ease, background .15s ease',
                }}
              >
                <input ref={fileInput} type="file" accept="image/*" capture="environment" onChange={(e) => acceptFile(e.target.files[0])} hidden />
                {previewUrl ? (
                  <div style={{ position: 'relative' }}>
                    <img src={previewUrl} alt="Your photo of the issue" style={{ display: 'block', width: '100%', maxHeight: '300px', objectFit: 'cover' }} />
                    <span className="badge" style={{ position: 'absolute', right: 12, bottom: 12, background: 'rgba(13,14,16,0.85)', color: 'var(--text-main)' }}>
                      <Camera size={12} /> Change photo
                    </span>
                  </div>
                ) : (
                  <div style={{ padding: '2.5rem 1rem', textAlign: 'center' }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, margin: '0 auto 0.85rem', display: 'grid', placeItems: 'center', background: 'var(--bg-elev)', border: '1px solid var(--border-glass)' }}>
                      <Upload size={20} color="var(--primary)" />
                    </div>
                    <p style={{ fontWeight: 500 }}>Drop a photo here, or <span style={{ color: 'var(--primary)' }}>browse</span></p>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-dim)', marginTop: '0.2rem' }}>On a phone, this opens your camera.</p>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>No photo handy? Try a sample:</span>
                {SAMPLES.map((s) => (
                  <button key={s.label} type="button" className="btn-ghost" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', border: '1px solid var(--border-glass)' }} onClick={() => handleSample(s)}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Category */}
            <div style={{ marginBottom: '1.75rem' }}>
              <Label n={2}>What’s the problem?</Label>
              <div className="chip-grid">
                {CATEGORIES.map(({ value, label, icon: Icon }) => (
                  <button key={value} type="button" className="chip" aria-pressed={category === value} onClick={() => setCategory(value)}>
                    <Icon size={16} strokeWidth={1.8} />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Location */}
            <div style={{ marginBottom: '1.75rem' }}>
              <Label n={3}>Where is it?</Label>
              <LocationPicker value={place} onChange={setPlace} />
            </div>

            {/* 4. Details */}
            <div style={{ marginBottom: '1.5rem' }}>
              <Label n={4} hint="Optional">Anything we should know?</Label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="e.g. Been here 3 days, blocking the footpath near the bus stop."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {error && (
              <div role="alert" style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', padding: '0.75rem 0.9rem', borderRadius: 8, marginBottom: '1rem', background: 'rgba(242,118,107,0.08)', border: '1px solid rgba(242,118,107,0.28)', color: '#ffb3ab', fontSize: '0.88rem' }}>
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.85rem', fontSize: '0.95rem' }}>
              Submit report <ArrowRight size={18} />
            </button>
          </form>
        )}

        {/* ---------- Right: how-to guide ---------- */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>Quick guide</p>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '1.1rem' }}>What makes a good photo</h3>

            <div className="guide-shots">
              <figure style={{ margin: 0 }}>
                <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(95,211,154,0.35)' }}>
                  <GoodPhotoArt />
                </div>
                <figcaption style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.5rem', fontSize: '0.84rem' }}>
                  <span style={{ width: 18, height: 18, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--accent-emerald)' }}><Check size={12} color="#0d0e10" strokeWidth={3} /></span>
                  Close, clear, daylight
                </figcaption>
              </figure>
              <figure style={{ margin: 0 }}>
                <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(242,118,107,0.35)' }}>
                  <BadPhotoArt />
                </div>
                <figcaption style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.5rem', fontSize: '0.84rem' }}>
                  <span style={{ width: 18, height: 18, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--accent-rose)' }}><X size={12} color="#0d0e10" strokeWidth={3} /></span>
                  Too far or blurry
                </figcaption>
              </figure>
            </div>
          </div>

          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>What happens next</h3>
            <ol style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              {[
                ['We check it', 'Your photo is checked automatically in a couple of seconds.'],
                ['We group it', 'Similar reports nearby are combined, so urgent spots rise to the top.'],
                ['A crew fixes it', 'The local team is assigned. Most issues are handled within 4–12 hours.'],
              ].map(([title, text], i) => (
                <li key={title} style={{ display: 'flex', gap: '0.85rem' }}>
                  <span className="mono" style={{ flexShrink: 0, width: 26, height: 26, borderRadius: 6, display: 'grid', placeItems: 'center', fontSize: '0.78rem', border: '1px solid var(--border-strong)', color: 'var(--text-muted)' }}>
                    {i + 1}
                  </span>
                  <div>
                    <div style={{ fontWeight: 500 }}>{title}</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>{text}</div>
                  </div>
                </li>
              ))}
            </ol>

            <button type="button" className="btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '1.35rem' }} onClick={() => onNavigate('myreports')}>
              <FileText size={16} /> See all my reports
            </button>
          </div>
        </aside>
      </div>

      <LiveActivity onNavigate={onNavigate} />
    </div>
  );
}

function ReportReceived({ result, category, address, onNavigate, onAnother }) {
  const c = result.complaint || {};
  const t = result.masterTicket || {};
  const vsi = c.aiAnalysis?.vsiScore ?? 0;
  const auth = c.aiAnalysis?.mccvScore ?? 0;
  const grouped = t.incidentCount || 1;
  const catLabel = CATEGORIES.find((x) => x.value === category)?.label || category;
  const fromAi = c.aiAnalysis?.source === 'ai';
  const objects = c.aiAnalysis?.detectedObjects || [];

  return (
    <div className="glass-card fade-in" style={{ padding: '1.75rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem' }}>
        <span style={{ width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--primary)' }}>
          <Check size={16} color="var(--primary-ink)" strokeWidth={3} />
        </span>
        <div>
          <h2 style={{ fontSize: '1.35rem' }}>Report received — thank you</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Reference <span className="mono" style={{ color: 'var(--text-main)' }}>{t.ticketNumber || '—'}</span>
          </p>
        </div>
      </div>

      <div style={{ padding: '0.9rem', borderRadius: 8, background: 'var(--bg-inset)', border: '1px solid var(--border-glass)', marginBottom: '1.25rem' }}>
        {result.photo && (
          <div style={{ textAlign: 'center', marginBottom: '0.85rem' }}>
            {fromAi && objects.length ? (
              <DetectionOverlay src={result.photo} objects={objects} frame={c.aiAnalysis?.frameResolution} />
            ) : (
              <img src={result.photo} alt="Your photo" style={{ display: 'inline-block', maxWidth: '100%', maxHeight: 340, borderRadius: 8 }} />
            )}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 500 }}>{catLabel}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{address}</div>
          </div>
          <span className="badge" title={fromAi ? 'Analysed by the YOLOv8 + OpenCV vision service' : 'The vision service was offline, so scores are a quick estimate'}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: fromAi ? 'var(--accent-emerald)' : 'var(--accent-amber)' }} />
            {fromAi ? `AI found ${objects.length} ${objects.length === 1 ? 'object' : 'objects'}` : 'Quick estimate · AI offline'}
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', border: '1px solid var(--border-glass)', borderRadius: 8, marginBottom: '1.25rem' }}>
        {[
          ['Severity', `${severityWord(vsi)}`, `${vsi.toFixed(1)} / 10`],
          ['Photo check', auth >= 0.5 ? 'Looks genuine' : 'Needs review', `${Math.round(auth * 100)}% match`],
          ['Nearby reports', grouped > 1 ? `${grouped} people` : 'You’re first', grouped > 1 ? 'grouped together' : 'new location'],
        ].map(([k, v, sub], i) => (
          <div key={k} style={{ padding: '0.9rem', borderLeft: i ? '1px solid var(--border-glass)' : 'none' }}>
            <div className="eyebrow" style={{ fontSize: '0.66rem', marginBottom: '0.3rem' }}>{k}</div>
            <div style={{ fontWeight: 600 }}>{v}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{sub}</div>
          </div>
        ))}
      </div>

      {result.mode === 'client_simulation_fallback' && (
        <p style={{ fontSize: '0.8rem', color: 'var(--accent-amber)', marginBottom: '1rem' }}>
          The server is offline, so this report was saved on this device only.
        </p>
      )}

      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <button className="btn-primary" onClick={() => onNavigate('myreports')}>
          <FileText size={16} /> View my reports
        </button>
        <button className="btn-secondary" onClick={onAnother}>Report another issue</button>
      </div>
    </div>
  );
}
