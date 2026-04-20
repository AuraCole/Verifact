'use strict';

const rateLimit = require('express-rate-limit');
const { error } = require('../utils/apiResponse');

/**
 * Rate limiter for the login endpoint.
 * Max 10 attempts per IP per 15-minute window.
 */
const loginRateLimiter = rateLimit({
  windowMs: parseInt(process.env.LOGIN_RATE_WINDOW_MS || '900000', 10),  // 15 min
  max:      parseInt(process.env.LOGIN_RATE_MAX        || '10', 10),
  standardHeaders: true,
  legacyHeaders:   false,
  handler(req, res) {
    return error(
      res,
      429,
      'Too many login attempts from this IP. Please try again after 15 minutes.'
    );
  },
});

/**
 * General API rate limiter — 200 req / 15 min per IP.
 */
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    return error(res, 429, 'Rate limit exceeded. Please slow down.');
  },
});

module.exports = { loginRateLimiter, apiRateLimiter };
