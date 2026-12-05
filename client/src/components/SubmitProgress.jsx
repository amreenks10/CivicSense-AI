import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

const STEPS = [
  'Uploading your photo',
  'Detecting objects in the photo',
  'Matching photo with your description',
  'Looking for similar reports nearby',
];

/**
 * Shown while a report is being checked. Steps advance on a timer while the
 * request is in flight (the last one waits for the server to finish).
 */
export default function SubmitProgress({ previewUrl }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 900);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="glass-card fade-in" style={{ padding: '1.75rem' }} aria-live="polite">
      <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>Checking your report</p>
      <h2 style={{ fontSize: '1.35rem', marginBottom: '1.25rem' }}>This takes a few seconds…</h2>

      {previewUrl && (
        <div className="scan-frame" style={{ marginBottom: '1.5rem' }}>
          <img src={previewUrl} alt="" style={{ display: 'block', width: '100%', maxHeight: 280, objectFit: 'cover' }} />
          <div className="scan-line" />
          <div className="scan-grid" />
        </div>
      )}

      <ol style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        {STEPS.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li key={label} style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', color: done || active ? 'var(--text-main)' : 'var(--text-dim)', transition: 'color .2s' }}>
              <span style={{
                width: 22, height: 22, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0,
                background: done ? 'var(--primary)' : 'transparent',
                border: `1px solid ${done ? 'var(--primary)' : active ? 'var(--text-muted)' : 'var(--border-strong)'}`,
              }}>
                {done ? <Check size={13} color="var(--primary-ink)" strokeWidth={3} /> : active ? <Loader2 size={13} className="spin" /> : null}
              </span>
              <span style={{ fontSize: '0.92rem' }}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
