import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { priorityOf } from './SeverityBadge';

const INDIA_BOUNDS = [[8.0, 68.0], [32.5, 89.5]];

/**
 * Real map of master tickets (OpenStreetMap tiles, darkened to match the UI).
 * Markers are sized/colored by priority; an optional route is drawn as a line.
 */
const STATUS_STYLE = {
  unassigned: { label: 'Reported', color: '#e88a00' },
  in_progress: { label: 'Crew assigned', color: '#2f6fdf' },
  resolved: { label: 'Fixed', color: '#169a5a' },
};

export default function DispatchMap({ tickets = [], selectedId, onSelect, route, height = 560, colorBy = 'priority', me = null }) {
  const el = useRef(null);
  const map = useRef(null);
  const markers = useRef(null);
  const routeLayer = useRef(null);
  const meLayer = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Create the map once
  useEffect(() => {
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, minZoom: 3 });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    // Standard OSM tiles, darkened with a CSS filter (see .cs-dark-tiles in index.css).
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'cs-dark-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    m.fitBounds(INDIA_BOUNDS);
    markers.current = L.layerGroup().addTo(m);
    routeLayer.current = L.layerGroup().addTo(m);
    meLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => m.remove();
  }, []);

  // Redraw markers whenever the visible tickets change, and frame them
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    markers.current.clearLayers();
    const pts = [];
    tickets.forEach((t) => {
      const [lng, lat] = t.centroidLocation?.coordinates || [];
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const p = colorBy === 'status' ? (STATUS_STYLE[t.status] || STATUS_STYLE.unassigned) : priorityOf(t.overallPui);
      const greyOut = colorBy === 'priority' && t.status === 'resolved';
      const marker = L.circleMarker([lat, lng], {
        radius: 7 + Math.min(10, Math.sqrt(t.incidentCount || 1) * 2.2),
        color: greyOut ? '#9aa5b5' : p.color,
        weight: 2,
        fillColor: greyOut ? '#9aa5b5' : p.color,
        fillOpacity: greyOut ? 0.2 : 0.35,
      });
      const esc = (x = '') => String(x).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
      marker.bindTooltip(
        `<strong>${esc(t.ticketNumber)}</strong> · ${p.label}<br/><span>${esc(t.title)}</span>`,
        { direction: 'top', offset: [0, -8], className: 'cs-tooltip' }
      );
      marker.on('click', () => onSelectRef.current?.(t));
      marker.ticketId = t._id;
      marker.addTo(markers.current);
      pts.push([lat, lng]);
    });
    if (me) pts.push([me.lat, me.lng]);
    if (pts.length === 1) m.flyTo(pts[0], 14, { duration: 0.8 });
    else if (pts.length > 1) m.flyToBounds(L.latLngBounds(pts).pad(0.25), { duration: 0.8, maxZoom: 14 });
  }, [tickets, colorBy]); // eslint-disable-line react-hooks/exhaustive-deps

  // "You are here" marker
  useEffect(() => {
    if (!map.current) return;
    meLayer.current.clearLayers();
    if (!me) return;
    L.marker([me.lat, me.lng], {
      icon: L.divIcon({ className: '', html: '<div class="cs-me"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
      interactive: false,
    }).addTo(meLayer.current);
  }, [me]);

  // Highlight + pan to the selected ticket
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    markers.current.eachLayer((layer) => {
      const sel = layer.ticketId === selectedId;
      layer.setStyle({ weight: sel ? 4 : 2, fillOpacity: sel ? 0.7 : 0.35 });
      if (sel) {
        layer.bringToFront();
        m.panTo(layer.getLatLng(), { animate: true });
        layer.openTooltip();
      } else {
        layer.closeTooltip();
      }
    });
  }, [selectedId, tickets]);

  // Draw the planned route
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    routeLayer.current.clearLayers();
    if (!route?.waypoints?.length) return;
    const line = [];
    // Only show the depot if it isn't sitting on top of a stop (e.g. single-stop routes).
    const [fLng, fLat] = route.waypoints[0].coordinates || [];
    const depotIsSeparate = route.depot && (Math.abs(route.depot.lat - fLat) > 0.002 || Math.abs(route.depot.lng - fLng) > 0.002);
    if (depotIsSeparate) {
      line.push([route.depot.lat, route.depot.lng]);
      L.marker([route.depot.lat, route.depot.lng], {
        icon: L.divIcon({ className: '', html: '<div class="cs-depot">Depot</div>', iconSize: [52, 22], iconAnchor: [26, 11] }),
      }).addTo(routeLayer.current);
    }
    route.waypoints.forEach((w) => {
      const [lng, lat] = w.coordinates || [];
      if (!Number.isFinite(lat)) return;
      line.push([lat, lng]);
      L.marker([lat, lng], {
        icon: L.divIcon({ className: '', html: `<div class="cs-stop">${w.sequenceOrder}</div>`, iconSize: [22, 22], iconAnchor: [11, 11] }),
        interactive: false,
      }).addTo(routeLayer.current);
    });
    L.polyline(line, { color: '#1450c8', weight: 3, dashArray: '6 8', opacity: 0.9 }).addTo(routeLayer.current);
    if (line.length > 1) m.flyToBounds(L.latLngBounds(line).pad(0.3), { duration: 0.8, maxZoom: 15 });
  }, [route]);

  return (
    <div className="glass-card" style={{ position: 'relative', overflow: 'hidden', height }}>
      <div ref={el} style={{ position: 'absolute', inset: 0, background: 'var(--bg-inset)' }} />
      <div style={{
        position: 'absolute', left: 12, bottom: 12, zIndex: 500, display: 'flex', gap: '0.85rem', flexWrap: 'wrap',
        padding: '0.45rem 0.7rem', borderRadius: 8, fontSize: '0.74rem', color: 'var(--text-muted)',
        background: 'rgba(255,255,255,0.94)', border: '1px solid var(--border-glass)', boxShadow: '0 2px 8px rgba(15,27,45,0.12)',
      }}>
        {(colorBy === 'status'
          ? Object.values(STATUS_STYLE).map((x) => [x.label, x.color])
          : [['Critical', '#d92d20'], ['High', '#e88a00'], ['Moderate', '#2f6fdf'], ['Low', '#169a5a']]
        ).map(([l, c]) => (
          <span key={l} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />{l}
          </span>
        ))}
      </div>
    </div>
  );
}
