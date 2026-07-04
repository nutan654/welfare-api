const { query } = require('../config/database');
const { success, created, notFound, badRequest, forbidden } = require('../utils/response');
const { delPattern } = require('../config/redis');

/**
 * POST /cases
 */
const createCase = async (req, res, next) => {
  try {
    const { title, description, category, priority, address, latitude, longitude } = req.body;
    const { organization_id, id: created_by } = req.user;

    let sql, params;
    if (latitude && longitude) {
      sql = `INSERT INTO cases
               (organization_id, created_by, title, description, category, priority, address, location)
             VALUES ($1,$2,$3,$4,$5,$6,$7, ST_SetSRID(ST_MakePoint($8,$9),4326))
             RETURNING *`;
      params = [organization_id, created_by, title, description, category, priority || 'medium', address, longitude, latitude];
    } else {
      sql = `INSERT INTO cases
               (organization_id, created_by, title, description, category, priority, address)
             VALUES ($1,$2,$3,$4,$5,$6,$7)
             RETURNING *`;
      params = [organization_id, created_by, title, description, category, priority || 'medium', address];
    }

    const result = await query(sql, params);
    await delPattern(`org:${organization_id}:cases:*`);
    return created(res, { case: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /cases
 * Supports filters: status, priority, category, page, limit
 */
const listCases = async (req, res, next) => {
  try {
    const { organization_id } = req.user;
    const { status, priority, category, page = 1, limit = 20 } = req.query;

    const conditions = ['c.organization_id = $1'];
    const params = [organization_id];
    let idx = 2;

    if (status) { conditions.push(`c.status = $${idx++}`); params.push(status); }
    if (priority) { conditions.push(`c.priority = $${idx++}`); params.push(priority); }
    if (category) { conditions.push(`c.category = $${idx++}`); params.push(category); }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = conditions.join(' AND ');

    const [dataRes, countRes] = await Promise.all([
      query(
        `SELECT c.*, u.name AS created_by_name, v.name AS assigned_volunteer
         FROM cases c
         LEFT JOIN users u ON u.id = c.created_by
         LEFT JOIN volunteers v ON v.id = c.assigned_to
         WHERE ${where}
         ORDER BY c.created_at DESC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        [...params, parseInt(limit), offset]
      ),
      query(`SELECT COUNT(*) FROM cases c WHERE ${where}`, params),
    ]);

    return success(res, {
      cases: dataRes.rows,
      pagination: {
        total: parseInt(countRes.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(parseInt(countRes.rows[0].count) / parseInt(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /cases/:id
 */
const getCase = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT c.*, u.name AS created_by_name, v.name AS assigned_volunteer
       FROM cases c
       LEFT JOIN users u ON u.id = c.created_by
       LEFT JOIN volunteers v ON v.id = c.assigned_to
       WHERE c.id = $1 AND c.organization_id = $2`,
      [req.params.id, req.user.organization_id]
    );
    if (!result.rows.length) return notFound(res, 'Case not found');
    return success(res, { case: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /cases/:id
 */
const updateCase = async (req, res, next) => {
  try {
    const { title, description, status, priority, category, address } = req.body;
    const { organization_id } = req.user;

    const fields = [];
    const params = [];
    let idx = 1;

    if (title !== undefined) { fields.push(`title = $${idx++}`); params.push(title); }
    if (description !== undefined) { fields.push(`description = $${idx++}`); params.push(description); }
    if (status !== undefined) {
      fields.push(`status = $${idx++}`); params.push(status);
      if (status === 'resolved') { fields.push(`resolved_at = NOW()`); }
    }
    if (priority !== undefined) { fields.push(`priority = $${idx++}`); params.push(priority); }
    if (category !== undefined) { fields.push(`category = $${idx++}`); params.push(category); }
    if (address !== undefined) { fields.push(`address = $${idx++}`); params.push(address); }

    if (!fields.length) return badRequest(res, 'No fields to update');

    params.push(req.params.id, organization_id);
    const result = await query(
      `UPDATE cases SET ${fields.join(', ')} WHERE id = $${idx} AND organization_id = $${idx + 1} RETURNING *`,
      params
    );
    if (!result.rows.length) return notFound(res, 'Case not found');

    await delPattern(`org:${organization_id}:cases:*`);
    return success(res, { case: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /cases/:id/assign
 * Dispatcher/Admin: assign a volunteer to a case
 */
const assignCase = async (req, res, next) => {
  try {
    const { volunteer_id } = req.body;
    const { organization_id } = req.user;

    const volRes = await query(
      'SELECT id FROM volunteers WHERE id = $1 AND organization_id = $2',
      [volunteer_id, organization_id]
    );
    if (!volRes.rows.length) return notFound(res, 'Volunteer not found in your organization');

    const result = await query(
      `UPDATE cases SET assigned_to = $1, status = 'assigned'
       WHERE id = $2 AND organization_id = $3
       RETURNING *`,
      [volunteer_id, req.params.id, organization_id]
    );
    if (!result.rows.length) return notFound(res, 'Case not found');

    await delPattern(`org:${organization_id}:cases:*`);
    return success(res, { case: result.rows[0] }, 'Case assigned successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /cases/:id (admin only, soft approach: sets to 'closed')
 */
const deleteCase = async (req, res, next) => {
  try {
    const result = await query(
      `UPDATE cases SET status = 'closed' WHERE id = $1 AND organization_id = $2 RETURNING id`,
      [req.params.id, req.user.organization_id]
    );
    if (!result.rows.length) return notFound(res, 'Case not found');
    await delPattern(`org:${req.user.organization_id}:cases:*`);
    return success(res, {}, 'Case closed');
  } catch (err) {
    next(err);
  }
};

module.exports = { createCase, listCases, getCase, updateCase, assignCase, deleteCase };
