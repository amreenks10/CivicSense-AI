// Address search + reverse geocoding via OpenStreetMap Nominatim (free, no API key).
// Usage policy: max ~1 request/second, so callers debounce searches.
const NOMINATIM = 'https://nominatim.openstreetmap.org';

const pickCity = (a = {}) =>
  a.city || a.town || a.municipality || a.city_district || a.county || a.state_district || a.village || a.state || '';

// Turn Nominatim's long display_name into something readable: "Road, Area, City".
const shortLabel = (r) => {
  const a = r.address || {};
  const parts = [
    a.amenity || a.shop || a.building || a.tourism || a.leisure,
    [a.house_number, a.road].filter(Boolean).join(' '),
    a.neighbourhood || a.suburb || a.quarter,
    pickCity(a),
  ].filter(Boolean);
  const unique = parts.filter((p, i) => parts.indexOf(p) === i);
  return unique.length >= 2 ? unique.join(', ') : r.display_name;
};

const toPlace = (r) => ({
  label: shortLabel(r),
  full: r.display_name,
  city: pickCity(r.address),
  lat: +(+r.lat).toFixed(6),
  lng: +(+r.lon).toFixed(6),
});

export async function searchPlaces(query, { signal } = {}) {
  const q = query.trim();
  if (q.length < 3) return [];
  const url = `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal, headers: { 'Accept-Language': navigator.language || 'en' } });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  return (await res.json()).map(toPlace);
}

export async function reverseGeocode(lat, lng) {
  const url = `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, { headers: { 'Accept-Language': navigator.language || 'en' } });
  if (!res.ok) throw new Error(`Reverse geocoding failed (${res.status})`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return toPlace(data);
}

export const getCurrentPosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation not supported'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }),
      reject,
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
