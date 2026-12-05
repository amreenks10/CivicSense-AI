import React, { useEffect, useRef } from 'react';
import { X, CheckCircle2, AlertTriangle } from 'lucide-react';

/** Accessible modal dialog (replaces window.prompt / alert). */
export function Modal({ open, title, children, onClose, width = 460 }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    (ref.current?.querySelector('input, select, textarea') || ref.current?.querySelector('button'))?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(12,35,64,0.45)', backdropFilter: 'blur(3px)', display: 'grid', placeItems: 'center', padding: '1rem' }}
    >
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="glass-card fade-in" style={{ width: '100%', maxWidth: width, padding: '1.75rem', background: 'var(--bg-elev)', boxShadow: 'var(--shadow-lift)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '1.1rem' }}>{title}</h3>
          <button className="btn-ghost" style={{ padding: '0.3rem' }} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Small toast in the bottom-right corner. `toast` = { kind: 'ok' | 'error', text } | null */
export function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(onDone, 3500);
    return () => clearTimeout(id);
  }, [toast, onDone]);

  if (!toast) return null;
  const ok = toast.kind !== 'error';
  return (
    <div role="status" className="fade-in" style={{
      position: 'fixed', right: 20, bottom: 20, zIndex: 1100, maxWidth: 360,
      display: 'flex', gap: '0.6rem', alignItems: 'flex-start',
      padding: '0.8rem 1rem', borderRadius: 10, fontSize: '0.88rem',
      background: 'var(--bg-elev)', border: `1px solid ${ok ? '#bfe3cc' : '#f6c7c1'}`,
      boxShadow: 'var(--shadow-lift)',
    }}>
      {ok ? <CheckCircle2 size={18} color="var(--accent-emerald)" style={{ flexShrink: 0 }} /> : <AlertTriangle size={18} color="var(--accent-rose)" style={{ flexShrink: 0 }} />}
      <span>{toast.text}</span>
    </div>
  );
}
