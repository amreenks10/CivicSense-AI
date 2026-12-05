import axios from 'axios';
import { useSyncExternalStore } from 'react';

// Signed-in session (token + basic profile), kept in localStorage so it survives reloads.
const KEY = 'civicsense.session.v1';
const EVENT = 'civicsense:auth-changed';

const read = () => {
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    return s?.token && s?.user ? s : null;
  } catch {
    return null;
  }
};

let session = read();

const setSession = (next) => {
  session = next;
  try {
    if (next) window.localStorage.setItem(KEY, JSON.stringify(next));
    else window.localStorage.removeItem(KEY);
  } catch { /* storage blocked — session lasts for this tab only */ }
  window.dispatchEvent(new Event(EVENT));
};

export const getUser = () => session?.user || null;
export const getToken = () => session?.token || null;

const subscribe = (fn) => {
  const onStorage = (e) => { if (e.key === KEY) { session = read(); fn(); } };
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', onStorage); };
};
export const onAuthChange = subscribe;

/** React hook: the signed-in user, or null. Re-renders on sign-in / sign-out. */
export const useUser = () => useSyncExternalStore(subscribe, getUser);

// Attach the token to every API call, and drop the session if the server says it's no longer valid.
axios.interceptors.request.use((config) => {
  const token = getToken();
  if (token && String(config.url || '').includes('/api/')) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
axios.interceptors.response.use(undefined, (error) => {
  const sentToken = error.config?.headers?.Authorization;
  if (error.response?.status === 401 && sentToken && sentToken === `Bearer ${getToken()}`) setSession(null);
  return Promise.reject(error);
});

const post = async (path, body) => {
  try {
    return (await axios.post(`/api${path}`, body, { timeout: 6000 })).data;
  } catch (e) {
    if (!backendUnreachable(e)) throw e;
    return (await axios.post(`http://localhost:5001/api${path}`, body, { timeout: 6000 })).data;
  }
};

/**
 * True when the backend never answered: no connection at all, or the dev server's proxy
 * replying with an empty 5xx because nothing is running on port 5001.
 */
export const backendUnreachable = (e) =>
  !e?.response || (e.response.status >= 500 && !e.response.data?.error);

/** Turn an API error into a sentence for the form. */
export const authErrorMessage = (e) => {
  if (e?.response?.data?.error) return e.response.data.error;
  if (backendUnreachable(e)) return 'Can’t reach the Civic Sense server. Start the backend (in the server folder run npm start), then try again.';
  return 'Something went wrong. Please try again.';
};

export const signIn = async (email, password) => {
  const data = await post('/auth/login', { email, password });
  setSession({ token: data.token, user: data.user });
  return data.user;
};

export const signUp = async (name, email, password) => {
  const data = await post('/auth/register', { name, email, password });
  setSession({ token: data.token, user: data.user });
  return data.user;
};

export const signOut = () => setSession(null);
