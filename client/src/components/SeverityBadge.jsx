import React from 'react';
import { AlertTriangle, AlertCircle, Info, CheckCircle2 } from 'lucide-react';

export default function SeverityBadge({ score, label, type = 'pui' }) {
  let badgeClass = 'badge-low';
  let Icon = CheckCircle2;
  let text = label || `PUI: ${score}`;

  if (type === 'pui') {
    if (score >= 20.0) {
      badgeClass = 'badge-critical';
      Icon = AlertTriangle;
      text = label || `CRITICAL PUI (${score})`;
    } else if (score >= 12.0) {
      badgeClass = 'badge-high';
      Icon = AlertCircle;
      text = label || `HIGH URGENCY (${score})`;
    } else if (score >= 6.0) {
      badgeClass = 'badge-medium';
      Icon = Info;
      text = label || `MODERATE (${score})`;
    } else {
      badgeClass = 'badge-low';
      Icon = CheckCircle2;
      text = label || `LOW PRIORITY (${score})`;
    }
  } else if (type === 'vsi') {
    text = `VSI Score: ${score}/10`;
    if (score >= 7.5) badgeClass = 'badge-critical';
    else if (score >= 5.0) badgeClass = 'badge-high';
    else badgeClass = 'badge-medium';
  }

  return (
    <span className={`badge ${badgeClass}`}>
      <Icon size={12} />
      {text}
    </span>
  );
}
