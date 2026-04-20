'use strict';

const User               = require('../models/User');
const Assignment         = require('../models/Assignment');
const { success, error } = require('../utils/apiResponse');

/**
 * GET /api/v1/promoters/me
 * Returns the logged-in promoter's profile + today's assignment summary.
 */
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return error(res, 404, 'User not found.');

    return success(res, 200, 'Profile fetched.', user);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/promoters/:id   (Admin / Brand Manager only)
 * Get any promoter by their MongoDB _id or string promoterId.
 */
async function getPromoterById(req, res, next) {
  try {
    const { id } = req.params;

    const user = await User.findOne({
      $or: [{ _id: id.match(/^[a-f\d]{24}$/i) ? id : null }, { promoterId: id.toUpperCase() }],
    });

    if (!user) return error(res, 404, 'Promoter not found.');

    return success(res, 200, 'Promoter profile fetched.', user);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/promoters   (Admin / Supervisor / Brand Manager)
 * List all promoters with optional ?role= and ?isActive= filters.
 */
async function listPromoters(req, res, next) {
  try {
    const { role, isActive, page = 1, limit = 20 } = req.query;

    const filter = {};
    if (role)     filter.role     = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const skip  = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    return success(res, 200, 'Users fetched.', users, {
      total,
      page:  parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMe, getPromoterById, listPromoters };
