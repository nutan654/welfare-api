const { query } = require('../config/database');
const { success, created, badRequest, unauthorized, error } = require('../utils/response');
const {
  generateTokens,
  storeRefreshToken,
  verifyRefreshToken,
  revokeRefreshToken,
  hashPassword,
  comparePassword,
} = require('../services/authService');
const logger = require('../utils/logger');


const register = async (req, res, next) => {
  try {
    const { name, email, password, organization_id } = req.body;

   
    const orgRes = await query(
      'SELECT id FROM organizations WHERE id = $1 AND is_active = TRUE',
      [organization_id]
    );
    if (!orgRes.rows.length) return badRequest(res, 'Organization not found or inactive');

    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length) return badRequest(res, 'Email already registered');

    const countRes = await query(
      'SELECT COUNT(*) FROM users WHERE organization_id = $1',
      [organization_id]
    );
    const role = parseInt(countRes.rows[0].count) === 0 ? 'admin' : 'volunteer';

    const password_hash = await hashPassword(password);
    const result = await query(
      `INSERT INTO users (organization_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, created_at`,
      [organization_id, name, email, password_hash, role]
    );

    const user = result.rows[0];
    logger.info('User registered', { userId: user.id, role });
    return created(res, { user }, 'Registration successful');
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await query(
      `SELECT u.*, o.name AS org_name FROM users u
       JOIN organizations o ON o.id = u.organization_id
       WHERE u.email = $1`,
      [email]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) return unauthorized(res, 'Invalid credentials');

    const valid = await comparePassword(password, user.password_hash);
    if (!valid) return unauthorized(res, 'Invalid credentials');

    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);

    const { accessToken, refreshToken } = generateTokens(user);
    await storeRefreshToken(user.id, refreshToken);

    logger.info('User logged in', { userId: user.id });

    return success(res, {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: process.env.JWT_EXPIRES_IN || '15m',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organization_id: user.organization_id,
        org_name: user.org_name,
      },
    });
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) return badRequest(res, 'Refresh token required');

    const decoded = await verifyRefreshToken(refresh_token);
    await revokeRefreshToken(refresh_token); // rotate

    const userRes = await query(
      'SELECT * FROM users WHERE id = $1 AND is_active = TRUE',
      [decoded.sub]
    );
    if (!userRes.rows.length) return unauthorized(res, 'User not found');

    const { accessToken, refreshToken: newRefresh } = generateTokens(userRes.rows[0]);
    await storeRefreshToken(userRes.rows[0].id, newRefresh);

    return success(res, { access_token: accessToken, refresh_token: newRefresh });
  } catch (err) {
    if (err.name?.includes('Token')) return unauthorized(res, 'Invalid or expired refresh token');
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (refresh_token) await revokeRefreshToken(refresh_token);
    return success(res, {}, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
};

const me = async (req, res) => {
  const { password_hash, ...safeUser } = req.user;
  return success(res, { user: req.user });
};

module.exports = { register, login, refresh, logout, me };
