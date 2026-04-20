'use strict';

const User     = require('../models/User');
const { signToken } = require('../utils/jwt');
const { getRedisClient, isAvailable } = require('../config/redis');

const SESSION_TTL = parseInt(process.env.SESSION_TTL_SECONDS || '43200', 10);

/**
 * Build the Redis session key for a user.
 */
const sessionKey = (userId) => `session:${userId}`;

/**
 * Login a promoter/supervisor/admin.
 *
 * @param {string} promoterId   - e.g. "PRO-00123"
 * @param {string} password     - Plain-text password
 * @param {string} deviceId     - Unique device fingerprint from client header
 * @param {string} clientIp     - For audit log
 * @returns {{ token: string, user: object }}
 */
async function loginUser(promoterId, password, deviceId, clientIp) {
  // 1. Find user (include passwordHash for comparison)
  const user = await User.findOne({ promoterId: promoterId.toUpperCase() })
    .select('+passwordHash +activeDeviceId +activeDeviceLockedAt');

  if (!user) {
    throw Object.assign(new Error('Invalid Promoter ID or password.'), { statusCode: 401 });
  }

  if (!user.isActive) {
    throw Object.assign(new Error('This account has been deactivated. Contact your supervisor.'), { statusCode: 403 });
  }

  // 2. Verify password
  const passwordOk = await user.verifyPassword(password);
  if (!passwordOk) {
    throw Object.assign(new Error('Invalid Promoter ID or password.'), { statusCode: 401 });
  }

  // 3. Enforce 1-device-per-user session lock
  if (isAvailable()) {
    // Redis path — atomic check & set
    const redis    = getRedisClient();
    const key      = sessionKey(user._id.toString());
    const existing = await redis.get(key);

    if (existing && existing !== deviceId) {
      throw Object.assign(
        new Error('Concurrent login detected. This Promoter ID is already active on another device.'),
        { statusCode: 409 }
      );
    }

    await redis.set(key, deviceId, 'EX', SESSION_TTL);
  } else {
    // MongoDB fallback
    const lockExpiry = new Date(Date.now() - SESSION_TTL * 1000);

    if (
      user.activeDeviceId &&
      user.activeDeviceId !== deviceId &&
      user.activeDeviceLockedAt > lockExpiry
    ) {
      throw Object.assign(
        new Error('Concurrent login detected. This Promoter ID is already active on another device.'),
        { statusCode: 409 }
      );
    }

    // Update device lock in MongoDB
    user.activeDeviceId       = deviceId;
    user.activeDeviceLockedAt = new Date();
  }

  // 4. Update last-login audit fields
  user.lastLoginAt = new Date();
  user.lastLoginIp = clientIp;
  await user.save();

  // 5. Issue JWT
  const token = signToken({
    id:         user._id.toString(),
    promoterId: user.promoterId,
    role:       user.role,
    deviceId,
  });

  return {
    token,
    user: {
      id:         user._id,
      promoterId: user.promoterId,
      name:       user.name,
      phone:      user.phone,
      role:       user.role,
    },
  };
}

/**
 * Logout — clear device session from Redis / MongoDB.
 *
 * @param {string} userId
 * @param {string} deviceId
 */
async function logoutUser(userId, deviceId) {
  if (isAvailable()) {
    const redis = getRedisClient();
    const key   = sessionKey(userId);
    const stored = await redis.get(key);

    // Only clear if this device owns the session
    if (stored === deviceId) {
      await redis.del(key);
    }
  } else {
    await User.findByIdAndUpdate(userId, {
      activeDeviceId:       null,
      activeDeviceLockedAt: null,
    });
  }
}

module.exports = { loginUser, logoutUser };
