// Password hashing (scrypt) and signed session tokens (JWT, HS256) using only Node's crypto.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

// Use JWT_SECRET from .env; otherwise create one once and keep it in server/data
// so sessions stay valid across server restarts.
const loadSecret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(__dirname, '../../data/.jwt-secret');
  try { return fs.readFileSync(file, 'utf8').trim(); } catch {}
  const secret = crypto.randomBytes(48).toString('hex');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, secret);
  return secret;
};
const SECRET = loadSecret();

const b64url = (buf) => Buffer.from(buf).toString('base64url');

exports.hashPassword = (password) => new Promise((resolve, reject) => {
  const salt = crypto.randomBytes(16);
  crypto.scrypt(password, salt, 64, (err, key) => {
    if (err) return reject(err);
    resolve(`scrypt$${salt.toString('hex')}$${key.toString('hex')}`);
  });
});

exports.verifyPassword = (password, stored) => new Promise((resolve) => {
  const [scheme, saltHex, keyHex] = String(stored || '').split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return resolve(false);
  const expected = Buffer.from(keyHex, 'hex');
  crypto.scrypt(password, Buffer.from(saltHex, 'hex'), expected.length, (err, key) => {
    if (err) return resolve(false);
    resolve(crypto.timingSafeEqual(key, expected));
  });
});

exports.signToken = (user) => {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(JSON.stringify({ sub: user._id, role: user.role, iat: now, exp: now + TOKEN_TTL_SECONDS }));
  const sig = crypto.createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
};

/** Returns the token payload, or null if the token is malformed, tampered with or expired. */
exports.verifyToken = (token) => {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SECRET).update(`${header}.${payload}`).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
};
