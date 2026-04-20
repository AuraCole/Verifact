'use strict';

const Redis = require('ioredis');

let client = null;
let isRedisAvailable = false;

/**
 * Initialise and return the Redis client.
 * Gracefully degrades if Redis is unavailable — the app will still run
 * but device-session locking will fall back to the MongoDB-based fallback.
 */
function getRedisClient() {
  if (client) return client;

  const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

  client = new Redis(url, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => {
      if (times > 3) {
        console.warn('⚠️   Redis unavailable — device session locking will use MongoDB fallback.');
        isRedisAvailable = false;
        return null; // stop retrying
      }
      return Math.min(times * 200, 2000);
    },
  });

  client.on('connect', () => {
    isRedisAvailable = true;
    console.log('✅  Redis connected.');
  });

  client.on('error', (err) => {
    // Suppress repetitive noise after initial failure
    if (isRedisAvailable) {
      console.warn('⚠️   Redis error:', err.message);
    }
    isRedisAvailable = false;
  });

  return client;
}

async function connectRedis() {
  const c = getRedisClient();
  try {
    await c.connect();
  } catch {
    // errors already handled in event listeners
  }
}

function isAvailable() {
  return false; // Force fallback to DB/file store
}

module.exports = { getRedisClient, connectRedis, isAvailable };
