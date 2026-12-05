import React from 'react';

// Hand-drawn inline SVG illustrations. No external images, so they always load.

const Street = ({ id }) => (
  <>
    <defs>
      <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a2f38" />
        <stop offset="1" stopColor="#1c1f25" />
      </linearGradient>
    </defs>
    <rect width="240" height="160" fill={`url(#sky-${id})`} />
    {/* building wall + windows */}
    <rect x="0" y="22" width="240" height="88" fill="#23262d" />
    {[18, 70, 122, 174].map((x) => (
      <rect key={x} x={x} y="36" width="34" height="26" rx="2" fill="#2d313a" />
    ))}
    {/* pavement + road */}
    <rect x="0" y="110" width="240" height="18" fill="#3a3d44" />
    <rect x="0" y="128" width="240" height="32" fill="#1a1c20" />
    {[10, 70, 130, 190].map((x) => (
      <rect key={x} x={x} y="142" width="34" height="3" rx="1.5" fill="#55585f" />
    ))}
  </>
);

const Bin = ({ x = 0, y = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {/* spilled bags */}
    <ellipse cx="-30" cy="58" rx="20" ry="13" fill="#4a4f58" />
    <ellipse cx="34" cy="60" rx="17" ry="11" fill="#555a63" />
    <path d="M-44 66 q8 -6 18 0" stroke="#c9f26b" strokeWidth="2" fill="none" opacity=".6" />
    {/* bin body */}
    <path d="M-24 6 h48 l-5 60 h-38 z" fill="#4c7a5a" />
    <rect x="-27" y="0" width="54" height="8" rx="2" fill="#5f9470" />
    <rect x="-16" y="18" width="4" height="38" rx="2" fill="#3f6a4c" />
    <rect x="12" y="18" width="4" height="38" rx="2" fill="#3f6a4c" />
    {/* overflow */}
    <ellipse cx="-8" cy="-4" rx="16" ry="11" fill="#5d626c" />
    <ellipse cx="12" cy="-8" rx="13" ry="10" fill="#6a707a" />
    <rect x="-2" y="-20" width="9" height="13" rx="2" fill="#f2b45c" transform="rotate(14)" />
  </g>
);

export function GoodPhotoArt() {
  return (
    <svg viewBox="0 0 240 160" role="img" aria-label="Example of a good photo: the overflowing bin is close, centred and clearly lit" style={{ display: 'block', width: '100%', height: 'auto' }}>
      <Street id="good" />
      <circle cx="205" cy="16" r="9" fill="#f2d98a" opacity=".9" />
      <Bin x={120} y={58} s={1.05} />
      {/* viewfinder corners */}
      <g stroke="#c9f26b" strokeWidth="2.5" fill="none" strokeLinecap="round">
        <path d="M62 34 v-12 h12" /><path d="M178 34 v-12 h-12" />
        <path d="M62 140 v12 h12" /><path d="M178 140 v12 h-12" />
      </g>
    </svg>
  );
}

export function BadPhotoArt() {
  return (
    <svg viewBox="0 0 240 160" role="img" aria-label="Example of a bad photo: the issue is far away, tilted and blurry" style={{ display: 'block', width: '100%', height: 'auto' }}>
      <defs>
        <filter id="blur-bad"><feGaussianBlur stdDeviation="2.6" /></filter>
      </defs>
      <g filter="url(#blur-bad)" transform="rotate(-7 120 80)">
        <Street id="bad" />
        <Bin x={196} y={95} s={0.32} />
      </g>
      <rect width="240" height="160" fill="#000" opacity=".35" />
    </svg>
  );
}

export function EmptyReportsArt() {
  return (
    <svg viewBox="0 0 220 150" aria-hidden="true" style={{ display: 'block', width: '220px', maxWidth: '100%', height: 'auto', margin: '0 auto' }}>
      {/* map tile */}
      <rect x="20" y="30" width="180" height="100" rx="10" fill="#16171a" stroke="#2c2e33" />
      <path d="M20 88 C70 70, 90 110, 140 92 S 190 70, 200 80" stroke="#2c2e33" strokeWidth="10" fill="none" />
      <path d="M78 30 L96 130" stroke="#2c2e33" strokeWidth="6" />
      <path d="M150 30 L138 130" stroke="#24262a" strokeWidth="4" />
      {/* dashed path to pin */}
      <path d="M50 116 C80 110, 90 80, 116 70" stroke="#6c6d74" strokeWidth="2" strokeDasharray="4 5" fill="none" />
      <circle cx="50" cy="116" r="4" fill="#6c6d74" />
      {/* pin */}
      <g transform="translate(120 18)">
        <path d="M0 52 C-18 30, -20 22, -20 18 a20 20 0 0 1 40 0 c0 4 -2 12 -20 34z" fill="#c9f26b" />
        <circle cx="0" cy="18" r="7" fill="#11140a" />
      </g>
    </svg>
  );
}
