const { query } = require('../config/database');
const { success, created, notFound, badRequest } = require('../utils/response');
const { getJSON, setJSON, del } = require('../config/redis');

/**
 * POST /volunteers
 * Admin/Dispatcher: create a volunteer profile
 */
const createVolunteer = async (req, res, next) => {
  try {
    const { name, phone, skills, latitude, longitude, user_id } = req.body;
    const organization_id = req.user.organization_id;

    let sql, params;
    if (latitude && longitude) {
      sql = `INSERT INTO volunteers (organization_id, user_id, name, phone, skills, location)
             VALUES ($1,$2,$3,$4,$5, ST_SetSRID(ST_MakePoint($6,$7),4326))
             RETURNING id, name, phone, skills, is_available, created_at`;
      params = [organization_id, user_id || null, name, phone, skills || [], longitude, latitude];
    } else {
      sql = `INSERT INTO volunteers (organization_id, user_id, name, phone, skills)
             VALUES ($1,$2,$3,$4,$5)
             RETURNING id, name, phone, skills, is_available, created_at`;
      params = [organization_id, user_id || null, name, phone, skills || []];
    }

    const result = await query(sql, params);
    await del(`org:${organization_id}:volunteers`);
    return created(res, { volunteer: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /volunteers
 * Returns volunteers for the authenticated user's org (cached)
 */
const listVolunteers = async (req, res, next) => {
  try {
    const { organization_id } = req.user;
    const { available } = req.query;

    const cacheKey = `org:${organization_id}:volunteers:${available || 'all'}`;
    const cached = await getJSON(cacheKey);
    if (cached) return success(res, { volunteers: cached, cached: true });

    let sql = `SELECT id, name, phone, skills, is_available, last_seen_at, created_at
               FROM volunteers WHERE organization_id = $1`;
    const params = [organization_id];

    if (available !== undefined) {
      sql += ` AND is_available = $2`;
      params.push(available === 'true');
    }
    sql += ' ORDER BY created_at DESC';

    const result = await query(sql, params);
    await setJSON(cacheKey, result.rows, 30); 
    return success(res, { volunteers: result.rows, total: result.rowCount, cached: false });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /volunteers/:id
 */
const getVolunteer = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT v.*, u.email FROM volunteers v
       LEFT JOIN users u ON u.id = v.user_id
       WHERE v.id = $1 AND v.organization_id = $2`,
      [req.params.id, req.user.organization_id]
    );
    if (!result.rows.length) return notFound(res, 'Volunteer not found');
    return success(res, { volunteer: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /volunteers/:id/availability
 */
const updateAvailability = async (req, res, next) => {
  try {
    const { is_available } = req.body;
    const { organization_id } = req.user;

    const result = await query(
      `UPDATE volunteers SET is_available = $1, last_seen_at = NOW()
       WHERE id = $2 AND organization_id = $3
       RETURNING id, name, is_available`,
      [is_available, req.params.id, organization_id]
    );
    if (!result.rows.length) return notFound(res, 'Volunteer not found');

    // Bust cache
    await del(`org:${organization_id}:volunteers:all`);
    await del(`org:${organization_id}:volunteers:true`);
    await del(`org:${organization_id}:volunteers:false`);

    return success(res, { volunteer: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /volunteers/:id/location
 * Update volunteer's live GPS location
 */
const updateLocation = async (req, res, next) => {
  try {
    const { latitude, longitude } = req.body;
    const result = await query(
      `UPDATE volunteers
       SET location = ST_SetSRID(ST_MakePoint($1,$2),4326), last_seen_at = NOW()
       WHERE id = $3 AND organization_id = $4
       RETURNING id, name, last_seen_at`,
      [longitude, latitude, req.params.id, req.user.organization_id]
    );
    if (!result.rows.length) return notFound(res, 'Volunteer not found');
    return success(res, { volunteer: result.rows[0] }, 'Location updated');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /volunteers/nearest?lat=&lng=&radius_km=5
 * 🌍 GEOSPATIAL: find nearest available volunteers within radius
 */
const findNearest = async (req, res, next) => {
  try {
    const { lat, lng, radius_km = 5 } = req.query;
    if (!lat || !lng) return badRequest(res, 'lat and lng query params required');

    const radiusMeters = parseFloat(radius_km) * 1000;

    const result = await query(
      `SELECT
         id, name, phone, skills, is_available, last_seen_at,
         ST_Distance(location::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography) AS distance_meters
       FROM volunteers
       WHERE organization_id = $3
         AND is_available = TRUE
         AND location IS NOT NULL
         AND ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, $4)
       ORDER BY distance_meters ASC
       LIMIT 20`,
      [parseFloat(lng), parseFloat(lat), req.user.organization_id, radiusMeters]
    );

    return success(res, {
      volunteers: result.rows.map((v) => ({
        ...v,
        distance_km: (v.distance_meters / 1000).toFixed(2),
      })),
      search: { lat, lng, radius_km },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createVolunteer,
  listVolunteers,
  getVolunteer,
  updateAvailability,
  updateLocation,
  findNearest,
};
