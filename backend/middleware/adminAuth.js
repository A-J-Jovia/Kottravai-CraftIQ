const ADMIN_SESSION_TOKEN = 'kottravai-admin-session-2026';

function getExpectedAdminPassword() {
  return process.env.ADMIN_PASSWORD || 'kottravai2026';
}

function adminAuth(req, res, next) {
  const headerPassword = req.headers['x-admin-password'];
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (
    (headerPassword && headerPassword === getExpectedAdminPassword()) ||
    (bearerToken && (bearerToken === ADMIN_SESSION_TOKEN || bearerToken === getExpectedAdminPassword()))
  ) {
    return next();
  }

  return res.status(401).json({ error: 'Admin authentication required' });
}

module.exports = {
  adminAuth,
  ADMIN_SESSION_TOKEN,
  getExpectedAdminPassword,
};
