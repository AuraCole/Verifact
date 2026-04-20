'use strict';

const { verifyToken } = require('../utils/jwt');
const { error }       = require('../utils/apiResponse');
const { getRedisClient, isAvailable } = require('../config/redis');
const User            = require('../models/User');

const SESSION_TTL = parseInt(process.env.SESSION_TTL_SECONDS || '43200', 10);

/**
 * Verify JWT from the Authorization header and attach decoded user to req.user.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 401, 'No token provided. Please log in.');
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    // Attach lightweight payload — avoids a DB hit on every request
    req.user = {
      id:         decoded.id,
      promoterId: decoded.promoterId,
      role:       decoded.role,
      deviceId:   decoded.deviceId,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return error(res, 401, 'Session expired. Please log in again.');
    }
    return error(res, 401, 'Invalid token. Please log in.');
  }
}

/**
 * Verify that the X-Device-ID header matches the session-locked device.
 * Checks Redis first, falls back to MongoDB field.
 */
async function requireDeviceMatch(req, res, next) {
  try {
    const incomingDeviceId = req.headers['x-device-id'];

    if (!incomingDeviceId) {
      return error(res, 400, 'X-Device-ID header is required.');
    }

    if (incomingDeviceId !== req.user.deviceId) {
      return error(res, 403, 'Device mismatch. This session belongs to a different device.');
    }

    if (isAvailable()) {
      // Redis is up — check the session key
      const redis = getRedisClient();
      const sessionKey = `session:${req.user.id}`;
      const storedDeviceId = await redis.get(sessionKey);

      if (!storedDeviceId) {
        return error(res, 401, 'Session has expired or was revoked. Please log in again.');
      }

      if (storedDeviceId !== incomingDeviceId) {
        return error(res, 403, 'Concurrent login detected. This session has been superseded.');
      }

      // Slide the TTL on each valid request to keep active users alive
      await redis.expire(sessionKey, SESSION_TTL);
    } else {
      // Redis unavailable — fall back to MongoDB
      const user = await User.findById(req.user.id).select('+activeDeviceId +activeDeviceLockedAt');
      if (!user || !user.activeDeviceId) {
        return error(res, 401, 'Session not found. Please log in again.');
      }
      if (user.activeDeviceId !== incomingDeviceId) {
        return error(res, 403, 'Concurrent login detected. This session has been superseded.');
      }
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Role-based access control factory.
 * Usage: router.get('/admin', authenticate, requireRole('admin', 'brand_manager'), handler)
 *
 * @param {...string} roles  - Allowed roles
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, 401, 'Authentication required.');
    }
    if (!roles.includes(req.user.role)) {
      return error(res, 403, `Access denied. Required role(s): ${roles.join(', ')}.`);
    }
    next();
  };
}

module.exports = { authenticate, requireDeviceMatch, requireRole };
