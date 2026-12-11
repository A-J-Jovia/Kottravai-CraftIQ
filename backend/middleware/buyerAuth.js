const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('./adminAuth');

function signBuyerToken(user) {
  return jwt.sign(
    {
      userId: String(user._id),
      email: user.email,
      company_name: user.company_name || '',
      role: 'buyer',
    },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

function parseBuyerBearer(req) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearerToken) return null;

  try {
    const decoded = jwt.verify(bearerToken, getJwtSecret());
    if (!decoded || decoded.role !== 'buyer' || !decoded.userId) return null;
    return decoded;
  } catch {
    return null;
  }
}

function buyerAuth(req, res, next) {
  const decoded = parseBuyerBearer(req);
  if (!decoded) {
    return res.status(401).json({ error: 'Buyer authentication required' });
  }
  req.buyer = decoded;
  return next();
}

function optionalBuyerAuth(req, res, next) {
  const decoded = parseBuyerBearer(req);
  if (decoded) {
    req.buyer = decoded;
  }
  return next();
}

module.exports = {
  signBuyerToken,
  buyerAuth,
  optionalBuyerAuth,
};
