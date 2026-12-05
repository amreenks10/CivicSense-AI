import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Locate, Loader2, Check } from 'lucide-react';
import { searchPlaces, reverseGeocode, getCurrentPosition } from '../services/geo';

/**
 * Address field with live suggestions (any city) and a "use my location" button.
 * `value` is { label, city, lat, lng } or null when nothing has been picked yet.
 */
export default function LocationPicker({ value, onChange }) {
  const [text, setText] = useState(value?.label || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [gps, setGps] = useState('idle'); // idle | locating | error
  const [note, setNote] = useState('');
  const boxRef = useRef(null);
  const skipSearch = useRef(false);

  useEffect(() => {
    if (value?.label && value.label !== text) {
      skipSearch.current = true;
      setText(value.label);
    }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounced search (Nominatim allows ~1 req/s)
  useEffect(() => {
    if (skipSearch.current) {
      skipSearch.current = false;
      return undefined;
    }
    if (text.trim().length < 3) {
      setResults([]);
      return undefined;
    }
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchPlaces(text, { signal: ctrl.signal });
        setResults(found);
        setActive(found.length ? 0 : -1);
        setOpen(true);
        setNote(found.length ? '' : 'No matches — try adding the area or city name.');
      } catch (e) {
        if (e.name !== 'AbortError') setNote('Address search is unavailable right now. Use your location instead.');
      } finally {
        setSearching(false);
      }
    }, 650);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [text]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const choose = (place) => {
    skipSearch.current = true;
    setText(place.label);
    setOpen(false);
    setResults([]);
    setNote('');
    onChange(place);
  };

  const useMyLocation = async () => {
    setGps('locating');
    setNote('');
    try {
      const { lat, lng } = await getCurrentPosition();
      let place = { label: `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`, city: '', lat, lng };
      try {
        place = { ...(await reverseGeocode(lat, lng)), lat, lng };
      } catch {
        // keep coordinates-only label
      }
      choose(place);
      setGps('idle');
    } catch {
      setGps('error');
      setNote('We couldn’t get your location. Allow location access, or type the address.');
    }
  };

  const onKeyDown = (e) => {
    if (!open || !results.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % results.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + results.length) % results.length); }
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(results[active]); }
    if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div ref={boxRef}>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <MapPin size={16} color={value ? 'var(--primary)' : 'var(--text-dim)'} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '2.2rem', paddingRight: '2.2rem' }}
            value={text}
            placeholder="Start typing a street, landmark or area…"
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            aria-controls="place-results"
            onChange={(e) => { setText(e.target.value); if (value) onChange(null); }}
            onFocus={() => results.length && setOpen(true)}
            onKeyDown={onKeyDown}
          />
          <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', display: 'flex' }}>
            {searching ? <Loader2 size={15} className="spin" color="var(--text-dim)" /> : value ? <Check size={15} color="var(--accent-emerald)" /> : null}
          </span>

          {open && results.length > 0 && (
            <ul id="place-results" role="listbox" className="fade-in" style={{
              position: 'absolute', zIndex: 40, top: 'calc(100% + 6px)', left: 0, right: 0, listStyle: 'none',
              background: 'var(--bg-elev)', border: '1px solid var(--border-strong)', borderRadius: 8,
              boxShadow: '0 18px 40px -12px rgba(15,27,45,0.25)', overflow: 'hidden',
            }}>
              {results.map((r, i) => (
                <li
                  key={`${r.lat},${r.lng},${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => { e.preventDefault(); choose(r); }}
                  style={{ padding: '0.6rem 0.8rem', cursor: 'pointer', background: i === active ? 'var(--bg-card-hover)' : 'transparent', borderTop: i ? '1px solid var(--border-glass)' : 'none' }}
                >
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-main)' }}>{r.label}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.full}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="button" className="btn-secondary" onClick={useMyLocation} disabled={gps === 'locating'}>
          {gps === 'locating' ? <Loader2 size={16} className="spin" /> : <Locate size={16} />}
          Use my location
        </button>
      </div>
      {value?.city && !note && (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginTop: '0.45rem' }}>
          Will be sent to the <span style={{ color: 'var(--text-muted)' }}>{value.city}</span> municipal team.
        </p>
      )}
      {note && <p style={{ fontSize: '0.8rem', color: 'var(--accent-amber)', marginTop: '0.45rem' }}>{note}</p>}
    </div>
  );
}
