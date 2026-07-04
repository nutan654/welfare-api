const { query } = require('../config/database');
const logger = require('../utils/logger');

const auditLog = (action, resourceType, resourceIdFn = null) => async (req, res, next) => {
  res.on('finish', async () => {
    if (res.statusCode >= 400) return; 
    try {
      const resourceId = typeof resourceIdFn === 'function' ? resourceIdFn(req, res) : null;
      await query(
        `INSERT INTO audit_logs (organization_id, user_id, action, resource_type, resource_id, ip_address)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          req.user?.organization_id || null,
          req.user?.id || null,
          action,
          resourceType,
          resourceId,
          req.ip,
        ]
      );
    } catch (err) {
      logger.error('Audit log write failed', { error: err.message });
    }
  });
  next();
};

module.exports = auditLog;
