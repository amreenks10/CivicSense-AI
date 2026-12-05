import { trackReport } from './api';

// Reports submitted from this browser are remembered locally so a citizen can
// always find them again — even when the backend is offline (simulation mode).
const STORAGE_KEY = 'civicsense.myReports.v1';
const CHANGE_EVENT = 'civicsense:reports-changed';

const read = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const write = (list) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked — keep working without persistence.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

export const getMyReports = () => read();

export const onMyReportsChange = (handler) => {
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
};

export const removeMyReport = (id) => write(read().filter((r) => r.id !== id));

/** Downscale an image (File or data URL) into a small JPEG data URL for the report history. */
export const makeThumbnail = (source, size = 240) =>
  new Promise((resolve) => {
    if (!source) return resolve(null);
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, size / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

export const saveMyReport = ({ result, category, description, address, thumbnail }) => {
  const c = result?.complaint || {};
  const t = result?.masterTicket || {};
  const entry = {
    id: c._id || `local_${Date.now()}`,
    serverId: c._id || null,
    ticketNumber: t.ticketNumber || '—',
    ticketStatus: t.status || 'unassigned',
    category,
    description: description || c.description || '',
    address: address || c.location?.address || '',
    severity: c.aiAnalysis?.vsiScore ?? null,
    priority: t.overallPui ?? c.aiAnalysis?.priorityIndex ?? null,
    authenticity: c.aiAnalysis?.mccvScore ?? null,
    groupedWith: t.incidentCount || 1,
    status: c.status || 'pending',
    offline: result?.mode === 'client_simulation_fallback',
    thumbnail,
    createdAt: new Date().toISOString(),
  };
  write([entry, ...read().filter((r) => r.id !== entry.id)]);
  return entry;
};

/** Pull the latest status of each saved report (crew assigned, fixed, …) from the city. */
export const refreshMyReportStatuses = async () => {
  const mine = read();
  const updated = await Promise.all(
    mine.map(async (r) => {
      if (!r.ticketNumber || r.ticketNumber === '—' || r.offline) return r;
      try {
        const t = await trackReport(r.ticketNumber);
        if (!t) return r;
        // The demo server keeps data in memory, so after a restart a reference number can be
        // reused by a newer ticket. A ticket created after our report can't be ours — ignore it.
        if (!r.followed && t.createdAt && new Date(t.createdAt) - new Date(r.createdAt) > 60000) return r;
        return {
          ...r,
          ticketStatus: t.status,
          crewName: t.crewName,
          assignedAt: t.assignedAt,
          resolvedAt: t.resolvedAt,
          resolutionNotes: t.resolutionNotes,
          groupedWith: t.incidentCount,
          checkedAt: new Date().toISOString(),
        };
      } catch {
        return r;
      }
    })
  );
  write(updated);
  return updated;
};

/** Add an issue someone else reported (found via "Track a report") to this list. */
export const followReport = (t) => {
  const entry = {
    id: `follow_${t.ticketNumber}`,
    serverId: null,
    ticketNumber: t.ticketNumber,
    category: t.category,
    description: '',
    address: t.address,
    groupedWith: t.incidentCount,
    status: 'pending',
    ticketStatus: t.status,
    crewName: t.crewName,
    resolvedAt: t.resolvedAt,
    resolutionNotes: t.resolutionNotes,
    followed: true,
    thumbnail: null,
    createdAt: t.createdAt || new Date().toISOString(),
  };
  write([entry, ...read().filter((r) => r.ticketNumber !== t.ticketNumber)]);
};

// "I see this too" — remember which issues this browser already confirmed.
const CONFIRM_KEY = 'civicsense.confirmed.v1';
export const hasConfirmed = (ticketNumber) => {
  try { return JSON.parse(window.localStorage.getItem(CONFIRM_KEY) || '[]').includes(ticketNumber); } catch { return false; }
};
export const markConfirmed = (ticketNumber) => {
  try {
    const list = JSON.parse(window.localStorage.getItem(CONFIRM_KEY) || '[]');
    window.localStorage.setItem(CONFIRM_KEY, JSON.stringify([...new Set([...list, ticketNumber])]));
  } catch { /* ignore */ }
};
