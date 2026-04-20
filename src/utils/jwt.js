'use strict';

const jwt = require('jsonwebtoken');

/**
 * Sign a JWT access token.
 *
 * @param {object} payload   - Data to embed (userId, role, promoterId, deviceId)
 * @param {string} [expiresIn] - Override the default expiry
 * @returns {string} Signed JWT string
 */
function signToken(payload, expiresIn) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set in environment variables.');

  return jwt.sign(payload, secret, {
    expiresIn: expiresIn || process.env.JWT_EXPIRES_IN || '8h',
    issuer: 'verifakt-api',
  });
}

/**
 * Verify and decode a JWT.
 *
 * @param {string} token
 * @returns {object} Decoded payload
 * @throws {JsonWebTokenError | TokenExpiredError}
 */
function verifyToken(token) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set in environment variables.');

  return jwt.verify(token, secret, { issuer: 'verifakt-api' });
}

module.exports = { signToken, verifyToken };
