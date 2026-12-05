import React, { useState } from 'react';

const COLORS = ['#c9f26b', '#8ab4f8', '#f2b45c', '#f2766b', '#5fd39a'];
const pretty = (s = '') => s.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/**
 * Draws the AI's bounding boxes on top of the submitted photo.
 * Boxes come in source-image pixels ([x1, y1, x2, y2]); we convert them to
 * percentages using the image's real size so they line up at any display size.
 */
export default function DetectionOverlay({ src, objects = [], frame, maxHeight = 340 }) {
  const [size, setSize] = useState(frame?.length === 2 ? { w: frame[0], h: frame[1] } : null);

  const boxes = size
    ? objects
        .filter((o) => Array.isArray(o.bbox) && o.bbox.length === 4)
        .slice(0, 8)
        .map((o, i) => {
          const [x1, y1, x2, y2] = o.bbox;
          return {
            ...o,
            color: COLORS[i % COLORS.length],
            left: (Math.max(0, x1) / size.w) * 100,
            top: (Math.max(0, y1) / size.h) * 100,
            width: ((Math.min(size.w, x2) - Math.max(0, x1)) / size.w) * 100,
            height: ((Math.min(size.h, y2) - Math.max(0, y1)) / size.h) * 100,
          };
        })
        .filter((b) => b.width > 0 && b.height > 0)
    : [];

  return (
    <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%', lineHeight: 0, borderRadius: 8, overflow: 'hidden' }}>
      <img
        src={src}
        alt="Your photo with the objects the AI detected"
        onLoad={(e) => !frame && setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
        style={{ display: 'block', maxWidth: '100%', maxHeight, width: 'auto', height: 'auto' }}
      />
      {boxes.map((b, i) => (
        <div
          key={i}
          className="det-box"
          style={{
            left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%`,
            borderColor: b.color, animationDelay: `${0.15 + i * 0.12}s`,
          }}
        >
          <span style={{ background: b.color }}>
            {pretty(b.label)} {Math.round((b.confidence || 0) * 100)}%
          </span>
        </div>
      ))}
    </div>
  );
}
