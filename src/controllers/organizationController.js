const { query } = require('../config/database');
const { success, created, notFound, badRequest } = require('../utils/response');
const { delPattern } = require('../config/redis');

/**
 * POST /organizations
 * Public: create a new organization (onboarding)
 */
const createOrganization = async (req, res, next) => {
  try {
    const { name, slug, address, city, state, email, phone, latitude, longitude } = req.body;

    let locationSql = null;
    const params = [name, slug, address, city, state, email, phone];

    let sql = `INSERT INTO organizations (name, slug, address, city, state, email, phone)
               VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`;

    if (latitude && longitude) {
      sql = `INSERT INTO organizations (name, slug, address, city, state, email, phone, location)
             VALUES ($1,$2,$3,$4,$5,$6,$7, ST_SetSRID(ST_MakePoint($8,$9),4326)) RETURNING *`;
      params.push(longitude, latitude);
    }

    const result = await query(sql, params);
    return created(res, { organization: result.rows[0] }, 'Organization created');
  } catch (err) {
    if (err.code === '23505') return badRequest(res, 'Slug already taken');
    next(err);
  }
};

/**
 * GET /organizations  (superadmin only)
 */
const listOrganizations = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, slug, city, state, email, is_active, created_at
       FROM organizations ORDER BY created_at DESC`
    );
    return success(res, { organizations: result.rows, total: result.rowCount });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /organizations/:id
 */
const getOrganization = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, slug, address, city, state, email, phone, is_active, created_at
       FROM organizations WHERE id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return notFound(res, 'Organization not found');
    return success(res, { organization: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /organizations/:id/stats  (dashboard summary, cached)
 */
const getOrgStats = async (req, res, next) => {
  try {
    const { getJSON, setJSON } = require('../config/redis');
    const cacheKey = `org:${req.params.id}:stats`;
    const cached = await getJSON(cacheKey);
    if (cached) return success(res, { stats: cached, cached: true });

    const [caseStats, volStats] = await Promise.all([
      query(
        `SELECT status, COUNT(*) as count FROM cases
         WHERE organization_id = $1 GROUP BY status`,
        [req.params.id]
      ),
      query(
        `SELECT is_available, COUNT(*) as count FROM volunteers
         WHERE organization_id = $1 GROUP BY is_available`,
        [req.params.id]
      ),
    ]);

    const stats = {
      cases: Object.fromEntries(caseStats.rows.map((r) => [r.status, parseInt(r.count)])),
      volunteers: {
        available: parseInt(volStats.rows.find((r) => r.is_available)?.count || 0),
        unavailable: parseInt(volStats.rows.find((r) => !r.is_available)?.count || 0),
      },
    };

    await setJSON(cacheKey, stats, 60); // cache 60 seconds
    return success(res, { stats, cached: false });
  } catch (err) {
    next(err);
  }
};

module.exports = { createOrganization, listOrganizations, getOrganization, getOrgStats };
