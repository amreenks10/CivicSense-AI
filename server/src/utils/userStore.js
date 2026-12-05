// Stores user accounts in MongoDB when it is connected, otherwise in a local JSON
// file (server/data/users.json) so accounts survive restarts in offline demo mode.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');

const DATA_DIR = path.join(__dirname, '../../data');
const FILE = path.join(DATA_DIR, 'users.json');

const mongoReady = () => mongoose.connection.readyState === 1;

const readFile = () => {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; }
};
const writeFile = (users) => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(users, null, 2));
};

const normEmail = (e) => String(e || '').trim().toLowerCase();

exports.findByEmail = async (email) => {
  const e = normEmail(email);
  if (mongoReady()) return User.findOne({ email: e }).lean();
  return readFile().find((u) => u.email === e) || null;
};

exports.findById = async (id) => {
  if (mongoReady()) return User.findById(id).lean();
  return readFile().find((u) => u._id === id) || null;
};

exports.create = async ({ name, email, passwordHash, role = 'citizen' }) => {
  const user = {
    _id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    name: String(name).trim(),
    email: normEmail(email),
    passwordHash,
    role,
    createdAt: new Date().toISOString()
  };
  if (mongoReady()) {
    await User.create(user);
  } else {
    const users = readFile();
    if (users.some((u) => u.email === user.email)) {
      const err = new Error('duplicate'); err.code = 11000; throw err;
    }
    users.push(user);
    writeFile(users);
  }
  return user;
};
