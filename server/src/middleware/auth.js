const { verifyToken } = require('../utils/authToken');
const users = require('../utils/userStore');

// Reads "Authorization: Bearer <token>" and attaches req.user when valid.
const loadUser = async (req) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = await users.findById(payload.sub);
  if (!user) return null;
  return { id: user._id, name: user.name, email: user.email, role: user.role };
};

exports.optionalAuth = async (req, res, next) => {
  try { req.user = await loadUser(req); } catch { req.user = null; }
  next();
};

exports.requireAuth = async (req, res, next) => {
  try { req.user = await loadUser(req); } catch { req.user = null; }
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
};

exports.requireStaff = async (req, res, next) => {
  try { req.user = await loadUser(req); } catch { req.user = null; }
  if (!req.user) return res.status(401).json({ error: 'Staff sign-in required.' });
  if (req.user.role !== 'staff') return res.status(403).json({ error: 'This action is only available to municipal staff.' });
  next();
};
