'use strict';

/**
 * Send a standardised JSON success response.
 *
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {*} [data]
 * @param {object} [meta]  - Pagination, counts, etc.
 */
function success(res, statusCode, message, data = null, meta = null) {
  const body = { success: true, message };
  if (data !== null)  body.data = data;
  if (meta !== null)  body.meta = meta;
  return res.status(statusCode).json(body);
}

/**
 * Send a standardised JSON error response.
 *
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {*} [errors]  - Validation errors, details, etc.
 */
function error(res, statusCode, message, errors = null) {
  const body = { success: false, message };
  if (errors !== null) body.errors = errors;
  return res.status(statusCode).json(body);
}

module.exports = { success, error };
