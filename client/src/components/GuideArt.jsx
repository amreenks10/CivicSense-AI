import React from 'react';

// Photo-guide examples use a real street photo (public/images). The "bad" example is the
// same scene shot from too far away, tilted and out of focus.
const frame = { position: 'relative', aspectRatio: '3 / 2', overflow: 'hidden', background: '#dfe5ec' };

export function GoodPhotoArt() {
  return (
    <div style={frame} role="img" aria-label="Example of a good photo: the bins are close, centred and clearly lit">
      <img src="/images/bins.jpg" alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%' }} />
      {/* viewfinder corners */}
      <svg viewBox="0 0 240 160" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
        <g stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M22 34 v-16 h16" /><path d="M218 34 v-16 h-16" />
          <path d="M22 126 v16 h16" /><path d="M218 126 v16 h-16" />
        </g>
      </svg>
    </div>
  );
}

export function BadPhotoArt() {
  return (
    <div style={frame} role="img" aria-label="Example of a bad photo: the issue is far away, tilted and blurry">
      <img
        src="/images/bins.jpg"
        alt=""
        loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.35) rotate(-8deg) translate(22%, 18%)', filter: 'blur(3.5px) brightness(0.8) saturate(0.7)' }}
      />
    </div>
  );
}

export function EmptyReportsArt() {
  return (
    <svg viewBox="0 0 220 150" aria-hidden="true" style={{ display: 'block', width: '220px', maxWidth: '100%', height: 'auto', margin: '0 auto' }}>
      {/* map tile */}
      <rect x="20" y="30" width="180" height="100" rx="12" fill="#eef2f7" stroke="#d5dde8" />
      <path d="M20 88 C70 70, 90 110, 140 92 S 190 70, 200 80" stroke="#ffffff" strokeWidth="10" fill="none" />
      <path d="M78 30 L96 130" stroke="#ffffff" strokeWidth="6" />
      <path d="M150 30 L138 130" stroke="#e2e8f0" strokeWidth="4" />
      <rect x="104" y="40" width="26" height="18" rx="3" fill="#dde6d6" />
      <rect x="30" y="40" width="34" height="24" rx="3" fill="#dde6d6" />
      {/* dashed path to pin */}
      <path d="M50 116 C80 110, 90 80, 116 70" stroke="#9aa5b5" strokeWidth="2" strokeDasharray="4 5" fill="none" />
      <circle cx="50" cy="116" r="4" fill="#9aa5b5" />
      {/* pin */}
      <g transform="translate(120 18)">
        <ellipse cx="0" cy="54" rx="9" ry="3" fill="rgba(15,27,45,0.18)" />
        <path d="M0 52 C-18 30, -20 22, -20 18 a20 20 0 0 1 40 0 c0 4 -2 12 -20 34z" fill="#1450c8" />
        <circle cx="0" cy="18" r="7" fill="#fff" />
      </g>
    </svg>
  );
}
