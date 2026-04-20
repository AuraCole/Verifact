'use strict';

const { z }            = require('zod');
const authService      = require('../services/auth.service');
const { success, error } = require('../utils/apiResponse');

/* ─── Zod schemas ──────────────────────────────────────────────────── */
const loginSchema = z.object({
  promoterId: z
    .string()
    .trim()
    .min(5, 'Promoter ID is required')
    .regex(/^[A-Za-z]{2,5}-\d{3,8}$/, 'Format must be XX-00000 (e.g. PRO-00123)'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

/* ─── Controller ───────────────────────────────────────────────────── */

/**
 * POST /api/v1/auth/login
 * Body: { promoterId, password }
 * Header: X-Device-ID (required)
 */
async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return error(res, 422, 'Validation failed.', issues);
    }

    const deviceId = req.headers['x-device-id'];
    if (!deviceId || deviceId.trim().length < 8) {
      return error(res, 400, 'X-Device-ID header is missing or too short (min 8 chars).');
    }

    const clientIp = req.ip || req.headers['x-forwarded-for'] || 'unknown';

    const result = await authService.loginUser(
      parsed.data.promoterId,
      parsed.data.password,
      deviceId.trim(),
      clientIp
    );

    return success(res, 200, 'Login successful.', result);
  } catch (err) {
    if (err.statusCode) {
      return error(res, err.statusCode, err.message);
    }
    next(err);
  }
}

/**
 * POST /api/v1/auth/logout
 * Requires: authenticate middleware
 */
async function logout(req, res, next) {
  try {
    const deviceId = req.headers['x-device-id'] || req.user.deviceId;
    await authService.logoutUser(req.user.id, deviceId);
    return success(res, 200, 'Logged out successfully.');
  } catch (err) {
    next(err);
  }
}

module.exports = { login, logout };
