const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

let ephemeralJwtSecret = null;
let cachedPlaintextSource = null;
let cachedPasswordHash = null;

function getJwtSecret() {
  const configured = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
  if (configured) return configured;
  if (!ephemeralJwtSecret) {
    ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralJwtSecret;
}

function getAdminPasswordHash() {
  const envHash = process.env.ADMIN_PASSWORD_HASH && process.env.ADMIN_PASSWORD_HASH.trim();
  if (envHash) return envHash;

  const envPassword = process.env.ADMIN_PASSWORD;
  if (!envPassword || !String(envPassword).trim()) {
    return null;
  }

  if (cachedPlaintextSource !== envPassword || !cachedPasswordHash) {
    cachedPlaintextSource = envPassword;
    cachedPasswordHash = bcrypt.hashSync(String(envPassword), 10);
  }
  return cachedPasswordHash;
}

async function verifyAdminPassword(candidatePassword) {
  if (typeof candidatePassword !== 'string' || !candidatePassword) {
    return false;
  }
  const hash = getAdminPasswordHash();
  if (!hash) {
    throw new Error('Admin credentials are not configured on the server');
  }
  return bcrypt.compare(candidatePassword, hash);
}

function signAdminToken() {
  return jwt.sign({ role: 'admin' }, getJwtSecret(), { expiresIn: '8h' });
}

function adminAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!bearerToken) {
    return res.status(401).json({ error: 'Admin authentication required' });
  }

  try {
    const decoded = jwt.verify(bearerToken, getJwtSecret());
    if (!decoded || decoded.role !== 'admin') {
      return res.status(401).json({ error: 'Invalid admin token' });
    }
    req.admin = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired admin token' });
  }
}

module.exports = {
  adminAuth,
  signAdminToken,
  verifyAdminPassword,
  getAdminPasswordHash,
  getJwtSecret,
};
