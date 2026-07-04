const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query } = require('../config/database');

const generateTokens = (user) => {
  const payload = {
    sub: user.id,
    org: user.organization_id,
    role: user.role,
  };

  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });

  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });

  return { accessToken, refreshToken };
};

const storeRefreshToken = async (userId, refreshToken) => {
  const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [userId, hash, expiresAt]
  );
};

const verifyRefreshToken = async (refreshToken) => {
  const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');

  const result = await query(
    `SELECT * FROM refresh_tokens WHERE user_id = $1 AND token_hash = $2 AND expires_at > NOW()`,
    [decoded.sub, hash]
  );

  if (!result.rows.length) throw new Error('Refresh token invalid or expired');
  return decoded;
};

const revokeRefreshToken = async (refreshToken) => {
  const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  await query(`DELETE FROM refresh_tokens WHERE token_hash = $1`, [hash]);
};

const hashPassword = (password) =>
  bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS) || 12);

const comparePassword = (password, hash) => bcrypt.compare(password, hash);

module.exports = {
  generateTokens,
  storeRefreshToken,
  verifyRefreshToken,
  revokeRefreshToken,
  hashPassword,
  comparePassword,
};
