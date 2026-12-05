import React from 'react';
import { AlertTriangle, AlertCircle, Info, CheckCircle2 } from 'lucide-react';

// Priority Urgency Index (PUI) bands, in plain words.
export const priorityOf = (pui = 0) => {
  if (pui >= 20) return { key: 'critical', label: 'Critical', color: '#d92d20', badge: 'badge-critical', Icon: AlertTriangle };
  if (pui >= 12) return { key: 'high', label: 'High', color: '#e88a00', badge: 'badge-high', Icon: AlertCircle };
  if (pui >= 6) return { key: 'moderate', label: 'Moderate', color: '#2f6fdf', badge: 'badge-medium', Icon: Info };
  return { key: 'low', label: 'Low', color: '#169a5a', badge: 'badge-low', Icon: CheckCircle2 };
};

export default function SeverityBadge({ score = 0, label, type = 'pui' }) {
  if (type === 'vsi') {
    const badge = score >= 7.5 ? 'badge-critical' : score >= 5 ? 'badge-high' : 'badge-medium';
    return <span className={`badge ${badge}`}>Severity {Number(score).toFixed(1)}/10</span>;
  }
  const p = priorityOf(score);
  return (
    <span className={`badge ${p.badge}`} title={`Priority Urgency Index: ${score}`}>
      <p.Icon size={12} />
      {label || p.label}
      <span className="mono" style={{ opacity: 0.75 }}>{Number(score).toFixed(1)}</span>
    </span>
  );
}
