require('dotenv').config();
const jwt = require('jsonwebtoken');

/**
 * Verify Supabase JWT sent in Authorization header.
 * The token is signed with the JWT_SECRET defined in .env.
 * On success, req.user = { uid, role }.
 */
function verifyJwt(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Missing Authorization header' });
  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Malformed Authorization header' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // Supabase includes "sub" (user id) and "role" claim.
    req.user = { uid: payload.sub, role: payload.role };
    next();
  } catch (err) {
    console.error('JWT verification error:', err);
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = { verifyJwt };