const jwt = require('jsonwebtoken');

function verifyShopkeeper(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ error: 'Server JWT configuration is missing.' });
  }

  try {
    const decoded = jwt.verify(token, secret);
    if (decoded.role !== 'shopkeeper') {
      return res.status(403).json({ error: 'Access denied.' });
    }
    req.admin = decoded;
    return next();
  } catch (_err) {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

module.exports = verifyShopkeeper;
