import React, { useEffect, useRef, useState } from 'react';
import {
  Camera, Upload, Check, X, AlertTriangle, ArrowRight, FileText, MapPin, ShieldCheck, Sparkles, BellRing, Truck,
} from 'lucide-react';
import LocationPicker from '../components/LocationPicker';
import DetectionOverlay from '../components/DetectionOverlay';
import SubmitProgress from '../components/SubmitProgress';
import LiveActivity from '../components/LiveActivity';
import { CATEGORIES } from '../constants/categories';
import { submitCitizenComplaint, fetchMasterTickets } from '../services/api';
import { saveMyReport, makeThumbnail } from '../services/myReports';
import { getUser, useUser } from '../services/auth';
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
    ctx.fillStyle = '#cfe0ee';
    ctx.fillRect(0, 0, 600, 400);
    ctx.fillStyle = '#d9d2c3';
    ctx.fillRect(0, 60, 600, 220);
    ctx.fillStyle = '#a7a39b';
    ctx.fillRect(0, 280, 600, 40);
    ctx.fillStyle = '#7d828a';
    ctx.fillRect(0, 320, 600, 80);
    ctx.fillStyle = '#2f7d4f';
    ctx.fillRect(250, 150, 110, 140);
    ctx.fillStyle = '#3c4048';
    ctx.beginPath(); ctx.ellipse(220, 285, 60, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#555a63';
    ctx.beginPath(); ctx.ellipse(390, 290, 50, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0a43a';
    ctx.fillRect(285, 120, 26, 36);
    ctx.fillStyle = 'rgba(15,27,45,0.75)';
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
    <span style={{ fontWeight: 600, color: 'var(--text-main)', display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
      <span className="step-num">{n}</span>
      {children}
    </span>
    {hint && <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{hint}</span>}
  </div>
);

export default function CitizenReport({ onNavigate = () => {}, askSignIn = () => {} }) {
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!place) {
      setError('Please choose a location from the suggestions, or tap “Use my location”.');
      return;
    }
    // Reports are tied to an account so citizens can follow them from any device.
    if (!getUser()) {
      askSignIn({ reason: 'Sign in or create a free account to send your report. Your photo and details stay filled in.', onDone: () => send() });
      return;
    }
    send();
  };

  const send = async () => {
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

      // Keep the progress view up briefly so it doesn't just flash when the server is fast.
      const [data] = await Promise.all([submitCitizenComplaint(formData), new Promise((r) => setTimeout(r, 1200))]);
      const thumbnail = await makeThumbnail(previewForThumb);
      saveMyReport({ result: data, category, description, address: place.label, thumbnail });
      setResult({ ...data, thumbnail, photo: previewForThumb });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Submission failed:', err);
      if (err.response?.status === 401) {
        askSignIn({ reason: 'Your session has expired. Please sign in again to send your report.', onDone: () => send() });
        return;
      }
      setError(err.response?.data?.error || 'We couldn’t send your report. Please check that the server is running and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <Hero onNavigate={onNavigate} />
    <div className="page" id="report">
      <section style={{ marginBottom: '1.75rem', maxWidth: 680 }}>
        <p className="eyebrow" style={{ marginBottom: '0.6rem' }}>Report an issue</p>
        <h2 className="display" style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.4rem)' }}>Four quick steps. No paperwork.</h2>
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
                  border: `1.5px dashed ${dragging ? 'var(--primary)' : 'var(--border-strong)'}`,
                  borderRadius: '12px',
                  background: dragging ? 'var(--primary-soft)' : 'var(--bg-inset)',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  transition: 'border-color .15s ease, background .15s ease',
                }}
              >
                <input ref={fileInput} type="file" accept="image/*" capture="environment" onChange={(e) => acceptFile(e.target.files[0])} hidden />
                {previewUrl ? (
                  <div style={{ position: 'relative' }}>
                    <img src={previewUrl} alt="Your photo of the issue" style={{ display: 'block', width: '100%', maxHeight: '300px', objectFit: 'cover' }} />
                    <span className="badge" style={{ position: 'absolute', right: 12, bottom: 12, background: 'rgba(255,255,255,0.95)', color: 'var(--text-main)', boxShadow: '0 2px 8px rgba(15,27,45,0.2)' }}>
                      <Camera size={12} /> Change photo
                    </span>
                  </div>
                ) : (
                  <div style={{ padding: '2.5rem 1rem', textAlign: 'center' }}>
                    <div style={{ width: 48, height: 48, borderRadius: 12, margin: '0 auto 0.85rem', display: 'grid', placeItems: 'center', background: 'var(--primary-soft)' }}>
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
                  <button key={s.label} type="button" className="btn-ghost" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem', border: '1px solid var(--border-glass)', background: '#fff', borderRadius: 999 }} onClick={() => handleSample(s)}>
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
              <div role="alert" style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', padding: '0.75rem 0.9rem', borderRadius: 8, marginBottom: '1rem', background: 'var(--rose-soft)', border: '1px solid #f6c7c1', color: '#b42318', fontSize: '0.88rem' }}>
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
                <div style={{ borderRadius: 10, overflow: 'hidden', boxShadow: '0 0 0 2px var(--accent-emerald)' }}>
                  <GoodPhotoArt />
                </div>
                <figcaption style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.5rem', fontSize: '0.84rem' }}>
                  <span style={{ width: 18, height: 18, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--accent-emerald)' }}><Check size={12} color="#fff" strokeWidth={3} /></span>
                  Close, clear, daylight
                </figcaption>
              </figure>
              <figure style={{ margin: 0 }}>
                <div style={{ borderRadius: 10, overflow: 'hidden', boxShadow: '0 0 0 2px var(--accent-rose)' }}>
                  <BadPhotoArt />
                </div>
                <figcaption style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.5rem', fontSize: '0.84rem' }}>
                  <span style={{ width: 18, height: 18, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--accent-rose)' }}><X size={12} color="#fff" strokeWidth={3} /></span>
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
                  <span className="step-num">{i + 1}</span>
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
      <WhatToReport />
    </div>
    <CommunityBand onNavigate={onNavigate} />
    </>
  );
}

/* ---------- Home page sections ---------- */

function Hero({ onNavigate }) {
  const user = useUser();
  const first = user?.name?.split(' ')[0];
  const toForm = () => document.getElementById('report')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <section className="hero">
      <img className="hero-img" src="/images/hero-city.jpg" alt="" fetchpriority="high" />
      <div className="hero-shade" />
      <div className="hero-inner">
        <div className="hero-copy fade-in">
          <span className="hero-pill"><span className="live-dot" /> <span>{first ? <>Welcome back, <strong style={{ fontWeight: 600 }}>{first}</strong></> : 'Citizen services portal'} · Works in every city</span></span>
          <h1 className="display hero-title">
            Spotted a problem on your street? <em>Report it in a minute.</em>
          </h1>
          <p className="hero-lead">
            Take a photo, tell us where it is, and we’ll make sure the right crew sees it.
            Reports from the same spot are grouped, so every voice raises the priority.
          </p>
          <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap' }}>
            <button className="btn-primary btn-lg" onClick={toForm}><Camera size={18} /> Report an issue</button>
            <button className="btn-on-dark btn-lg" onClick={() => onNavigate('nearby')}><MapPin size={18} /> See issues near you</button>
          </div>
          <ul className="hero-trust">
            <li><ShieldCheck size={16} /> Free for every citizen</li>
            <li><Sparkles size={16} /> Photos checked by AI</li>
            <li><BellRing size={16} /> Track it until it’s fixed</li>
          </ul>
        </div>
        <HeroStatusCard />
      </div>
    </section>
  );
}

/** A real ticket that a crew is working on right now, shown as a floating card on the hero. */
function HeroStatusCard() {
  const [t, setT] = useState(null);
  useEffect(() => {
    fetchMasterTickets('in_progress', 'recency').then((r) => setT(r.tickets?.[0] || null)).catch(() => {});
  }, []);
  if (!t) return null;
  const cat = CATEGORIES.find((c) => c.value === t.primaryCategory);
  const Icon = cat?.icon || MapPin;
  const steps = ['Reported', 'Verified', 'Crew assigned', 'Fixed'];
  return (
    <div className="hero-card fade-in" aria-label="Example of a report being tracked">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
        <span className="eyebrow" style={{ fontSize: '0.68rem' }}>Live update</span>
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{t.ticketNumber}</span>
      </div>
      <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'flex-start' }}>
        <span className="icon-tile"><Icon size={18} /></span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, lineHeight: 1.3 }}>{t.title}</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>{t.centroidLocation?.address}</div>
        </div>
      </div>
      <ol className="mini-timeline">
        {steps.map((s, i) => (
          <li key={s} className={i < 2 ? 'done' : i === 2 ? 'now' : ''}>
            <span />{s}
          </li>
        ))}
      </ol>
      <div className="hero-card-foot">
        <Truck size={16} color="var(--primary)" />
        <span><strong>{t.assignedCrew?.crewName || 'A crew'}</strong> is on the way · {t.incidentCount} citizens reported this</span>
      </div>
    </div>
  );
}

const REPORTABLE = [
  { img: '/images/bins-row.jpg', title: 'Garbage & overflowing bins', text: 'Uncollected waste, full community bins and dumping spots.' },
  { img: '/images/litter.jpg', title: 'Plastic & litter', text: 'Plastic piling up on roadsides, drains, parks and beaches.' },
  { img: '/images/bins.jpg', title: 'Missed segregation', text: 'Wet, dry and hazardous waste thrown together or left out.' },
];

function WhatToReport() {
  return (
    <section style={{ marginTop: '5rem' }}>
      <div style={{ maxWidth: 640, marginBottom: '1.75rem' }}>
        <p className="eyebrow" style={{ marginBottom: '0.6rem' }}>What you can report</p>
        <h2 className="display" style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.4rem)' }}>If it makes your street worse, report it.</h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.6rem' }}>
          Potholes, waste, debris, e-waste and illegal parking all go straight to the team responsible in your city.
        </p>
      </div>
      <div className="photo-tiles">
        {REPORTABLE.map((r) => (
          <figure key={r.title} className="photo-tile">
            <img src={r.img} alt="" loading="lazy" />
            <figcaption>
              <strong>{r.title}</strong>
              <span>{r.text}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function CommunityBand({ onNavigate }) {
  return (
    <section className="community-band">
      <img src="/images/citizens.jpg" alt="" loading="lazy" />
      <div className="community-shade" />
      <div className="community-inner">
        <h2 className="display">Cleaner streets start with one photo.</h2>
        <p>Every report is seen by your city’s team — and when neighbours report the same spot, it moves up the list.</p>
        <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button className="btn-primary btn-lg" onClick={() => document.getElementById('report')?.scrollIntoView({ behavior: 'smooth' })}>
            <Camera size={18} /> Report an issue
          </button>
          <button className="btn-on-dark btn-lg" onClick={() => onNavigate('analytics')}>See the impact <ArrowRight size={18} /></button>
        </div>
      </div>
    </section>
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
