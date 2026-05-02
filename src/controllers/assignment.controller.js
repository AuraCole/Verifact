'use strict';

const { z }              = require('zod');
const assignmentService  = require('../services/assignment.service');
const { success, error } = require('../utils/apiResponse');

/* ─── Zod schemas ──────────────────────────────────────────────────── */

const checkInSchema = z.object({
  lat:             z.number().min(-90).max(90),
  lng:             z.number().min(-180).max(180),
  accuracyMeters:  z.number().optional(),
});

const lockStockSchema = z.object({
  supervisorId: z.string().min(1, 'Supervisor ID is required'),
  supervisorPin: z
    .string()
    .length(4, 'Supervisor PIN must be exactly 4 digits')
    .regex(/^\d{4}$/, 'Supervisor PIN must be numeric'),
  stockList: z
    .array(
      z.object({
        itemId:       z.string().min(1),
        itemName:     z.string().min(1),
        category:     z.enum(['sales', 'reward']),
        unit:         z.string().optional(),
        allocatedQty: z.number().int().min(1),
      })
    )
    .min(1, 'Stock list must have at least one item'),
});

const deductSchema = z.object({
  itemId: z.string().min(1, 'Item ID is required'),
  qty:    z.number().int().min(1, 'Quantity must be at least 1'),
});

const engagementSchema = z.object({
  transactionId:   z.string().optional(),
  customerName:    z.string().trim().min(1, 'Customer name is required'),
  customerPhone:   z
    .string()
    .regex(/^0[7-9][01]\d{8}$/, 'Phone must be a valid 11-digit Nigerian number'),
  otpVerifiedAt:   z.string().datetime().optional(),
  salesItem:       z.string().optional(),
  salesQty:        z.number().int().min(1).optional(),
  rewardItem:      z.string().min(1, 'Reward item is required'),
  rewardQty:       z.number().int().min(1, 'Reward quantity must be at least 1'),
  photoUrl:        z.string().url().optional(),
  photoGps:        z.object({ lat: z.number(), lng: z.number() }).optional(),
  photoTakenAt:    z.string().datetime().optional(),
  gps: z.object({
    lat:            z.number().min(-90).max(90),
    lng:            z.number().min(-180).max(180),
    accuracyMeters: z.number().optional(),
  }),
  clientCreatedAt: z.string().datetime().optional(),
});

/* ─── Controllers ──────────────────────────────────────────────────── */

/**
 * GET /api/v1/assignments/today
 */
async function getTodayAssignment(req, res, next) {
  try {
    const assignment = await assignmentService.getTodayAssignment(req.user.id);
    return success(res, 200, "Today's assignment fetched.", assignment);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

/**
 * GET /api/v1/assignments/:id
 */
async function getAssignment(req, res, next) {
  try {
    const assignment = await assignmentService.getAssignmentById(req.params.id);
    return success(res, 200, 'Assignment fetched.', assignment);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

/**
 * POST /api/v1/assignments/:id/check-in
 * Body: { lat, lng, accuracyMeters? }
 */
async function checkIn(req, res, next) {
  try {
    const parsed = checkInSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const { lat, lng, accuracyMeters } = parsed.data;
    const result = await assignmentService.checkIn(
      req.params.id,
      req.user.id,
      lat,
      lng,
      accuracyMeters
    );

    return success(res, 200, `Check-in successful. You are ${result.distanceMeters}m from the market centre.`, result.assignment);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message, err.distanceMeters ? { distanceMeters: err.distanceMeters } : null);
    next(err);
  }
}

/**
 * POST /api/v1/assignments/:id/lock-stock
 * Body: { supervisorId, supervisorPin, stockList[] }
 */
async function lockStock(req, res, next) {
  try {
    const parsed = lockStockSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const { supervisorId, supervisorPin, stockList } = parsed.data;
    const assignment = await assignmentService.lockStock(
      req.params.id,
      req.user.id,
      supervisorId,
      supervisorPin,
      stockList
    );

    return success(res, 200, 'Stock locked successfully. Shift can begin.', assignment);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

/**
 * PATCH /api/v1/assignments/:id/deduct-stock
 * Body: { itemId, qty }
 */
async function deductStock(req, res, next) {
  try {
    const parsed = deductSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const result = await assignmentService.deductStock(
      req.params.id,
      req.user.id,
      parsed.data.itemId,
      parsed.data.qty
    );

    return success(res, 200, 'Stock deducted.', result);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message, err.remaining !== undefined ? { remaining: err.remaining } : null);
    next(err);
  }
}

/**
 * POST /api/v1/assignments/:id/engagements
 * Body: full engagement object
 */
async function addEngagement(req, res, next) {
  try {
    const parsed = engagementSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const result = await assignmentService.addEngagement(
      req.params.id,
      req.user.id,
      parsed.data
    );

    return success(res, 201, 'Engagement recorded.', result);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message, err.remaining !== undefined ? { remaining: err.remaining } : null);
    next(err);
  }
}

/**
 * POST /api/v1/assignments/:id/sync
 * Marks all pending_sync engagements as synced.
 */
async function syncAssignment(req, res, next) {
  try {
    const result = await assignmentService.syncEngagements(req.params.id, req.user.id);
    return success(res, 200, `Sync complete. ${result.syncedCount} engagement(s) synced.`, result);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

/**
 * POST /api/v1/assignments/:id/sync-bulk
 * Body: { engagements: [] }
 */
async function syncBulk(req, res, next) {
  try {
    const { engagements } = req.body;
    if (!engagements || !Array.isArray(engagements)) {
      return error(res, 400, 'Must provide an engagements array.');
    }

    const result = await assignmentService.syncBulkEngagements(req.params.id, req.user.id, engagements);
    return success(res, 200, `Bulk sync complete. ${result.successful} successful, ${result.failed} failed.`, result);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

module.exports = { getTodayAssignment, getAssignment, checkIn, lockStock, deductStock, addEngagement, syncAssignment, syncBulk };
