const users = require('../utils/userStore');
const { hashPassword, verifyPassword, signToken } = require('../utils/authToken');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

// Simple brute-force protection: max 10 failed sign-ins per email+IP every 15 minutes.
const failures = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const keyFor = (req, email) => `${req.ip}|${email}`;
const isLocked = (key) => {
  const f = failures.get(key);
  if (!f) return false;
  if (Date.now() - f.first > WINDOW_MS) { failures.delete(key); return false; }
  return f.count >= MAX_FAILURES;
};
const recordFailure = (key) => {
  const f = failures.get(key);
  if (!f || Date.now() - f.first > WINDOW_MS) failures.set(key, { count: 1, first: Date.now() });
  else f.count += 1;
};

/** POST /api/auth/register — citizens create an account. */
exports.register = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    if (await users.findByEmail(email)) return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });

    // Public sign-up always creates citizen accounts; staff accounts are provisioned by the city.
    const user = await users.create({ name, email, passwordHash: await hashPassword(password), role: 'citizen' });
    res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });
    console.error('[auth] register failed:', err.message);
    res.status(500).json({ error: 'Could not create your account. Please try again.' });
  }
};

/** POST /api/auth/login */
exports.login = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const key = keyFor(req, email);
    if (isLocked(key)) return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });

    const user = await users.findByEmail(email);
    const ok = user && await verifyPassword(password, user.passwordHash);
    if (!ok) {
      recordFailure(key);
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    failures.delete(key);
    res.json({ success: true, token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error('[auth] login failed:', err.message);
    res.status(500).json({ error: 'Could not sign you in. Please try again.' });
  }
};

/** GET /api/auth/me */
exports.me = (req, res) => res.json({ success: true, user: req.user });

/** Demo citizen account for presentations (override with DEMO_EMAIL / DEMO_PASSWORD). */
const ensureDemoCitizen = async () => {
  const email = (process.env.DEMO_EMAIL || 'user123@gmail.com').toLowerCase();
  const password = process.env.DEMO_PASSWORD || '123456';
  try {
    if (await users.findByEmail(email)) return;
    await users.create({ name: process.env.DEMO_NAME || 'Demo User', email, passwordHash: await hashPassword(password), role: 'citizen' });
    console.log(`[auth] Demo citizen account created: ${email}`);
  } catch (err) {
    console.warn('[auth] Could not create demo account:', err.message);
  }
};

/** Create the municipal staff account (and the demo citizen) on startup if they don't exist yet. */
exports.ensureStaffAccount = async () => {
  await ensureDemoCitizen();
  const email = (process.env.STAFF_EMAIL || 'staff@civicsense.demo').toLowerCase();
  const password = process.env.STAFF_PASSWORD || 'CivicStaff@2026';
  try {
    if (await users.findByEmail(email)) return;
    await users.create({ name: process.env.STAFF_NAME || 'Ward Officer', email, passwordHash: await hashPassword(password), role: 'staff' });
    console.log(`[auth] Staff account created: ${email} (password from STAFF_PASSWORD, default "CivicStaff@2026")`);
  } catch (err) {
    console.warn('[auth] Could not create staff account:', err.message);
  }
};
