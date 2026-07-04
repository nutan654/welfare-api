const jwt = require('jsonwebtoken');
const { unauthorized, forbidden } = require('../utils/response');
const { query } = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return unauthorized(res, 'No token provided');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await query(
      'SELECT id, organization_id, name, email, role, is_active FROM users WHERE id = $1',
      [decoded.sub]
    );

    if (!result.rows.length || !result.rows[0].is_active) {
      return unauthorized(res, 'User not found or deactivated');
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') return unauthorized(res, 'Token expired');
    if (err.name === 'JsonWebTokenError') return unauthorized(res, 'Invalid token');
    next(err);
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) {
    return forbidden(res, `Requires one of roles: ${roles.join(', ')}`);
  }
  next();
};

const tenantGuard = (req, res, next) => {
  const orgId = req.params.orgId || req.body.organization_id;
  if (req.user.role === 'superadmin') return next();
  if (orgId && orgId !== req.user.organization_id) {
    return forbidden(res, 'Access to this organization is not allowed');
  }
  next();
};

module.exports = { authenticate, authorize, tenantGuard };
