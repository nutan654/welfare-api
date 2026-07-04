const Redis = require('ioredis');
const logger = require('../utils/logger');

const redis = new Redis(process.env.REDIS_URL, {
  retryStrategy: (times) => Math.min(times * 50, 2000),
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

redis.on('connect', () => logger.info('Redis connected'));
redis.on('error', (err) => logger.error('Redis error', { error: err.message }));
redis.on('reconnecting', () => logger.warn('Redis reconnecting...'));


const getJSON = async (key) => {
  const val = await redis.get(key);
  return val ? JSON.parse(val) : null;
};

const setJSON = async (key, value, ttl = null) => {
  const serialized = JSON.stringify(value);
  if (ttl) return redis.set(key, serialized, 'EX', ttl);
  return redis.set(key, serialized);
};

const del = async (key) => redis.del(key);

const delPattern = async (pattern) => {
  const keys = await redis.keys(pattern);
  if (keys.length) await redis.del(...keys);
};

module.exports = { redis, getJSON, setJSON, del, delPattern };
