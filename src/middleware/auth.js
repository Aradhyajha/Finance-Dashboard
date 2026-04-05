const { verifyAccessToken } = require('../utils/jwt');
const { errorResponse } = require('../utils/response');
const { get } = require('../models/database');

function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return errorResponse(res, 'Access token required', 401);
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyAccessToken(token);
    // Verify user still exists and is active
    const user = get(`SELECT id, email, role, status, full_name FROM users WHERE id = ?`, [decoded.id]);
    if (!user) return errorResponse(res, 'User not found', 401);
    if (user.status === 'inactive') return errorResponse(res, 'Account is deactivated', 403);

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return errorResponse(res, 'Access token expired', 401);
    }
    return errorResponse(res, 'Invalid access token', 401);
  }
}

// Role-based access control factory
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return errorResponse(res, 'Authentication required', 401);
    if (!allowedRoles.includes(req.user.role)) {
      return errorResponse(
        res,
        `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}`,
        403
      );
    }
    next();
  };
}

// Specific role shortcuts
const requireViewer = authorize('viewer', 'analyst', 'admin');
const requireAnalyst = authorize('analyst', 'admin');
const requireAdmin = authorize('admin');

// Optional auth (doesn't fail if no token)
function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();
  try {
    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);
    const user = get(`SELECT id, email, role, status, full_name FROM users WHERE id = ?`, [decoded.id]);
    if (user && user.status === 'active') req.user = user;
  } catch (_) {}
  next();
}

module.exports = { authenticate, authorize, requireViewer, requireAnalyst, requireAdmin, optionalAuth };
