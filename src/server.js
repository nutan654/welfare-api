require('dotenv').config();
const app = require('./app');
const { pool } = require('./config/database');
const { redis } = require('./config/redis');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, async () => {
  logger.info(`🚀 Welfare Ops API running on port ${PORT}`);
  logger.info(`📚 Swagger docs at http://localhost:${PORT}/api/docs`);
  logger.info(`❤️  Health check at http://localhost:${PORT}/health`);
  logger.info(`🌍 Environment: ${process.env.NODE_ENV}`);

  // Connect Redis lazily
  try {
    await redis.connect();
  } catch (err) {
    logger.warn('Redis connect warning (may already be connected):', err.message);
  }
});

// ── Graceful Shutdown ────────────────────────────────────────
const shutdown = async (signal) => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await pool.end();
    await redis.quit();
    logger.info('All connections closed. Goodbye 👋');
    process.exit(0);
  });

  // Force kill after 10s
  setTimeout(() => process.exit(1), 10_000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection:', { reason });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', { error: err.message, stack: err.stack });
  process.exit(1);
});
