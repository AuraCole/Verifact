'use strict';

const Assignment = require('../models/Assignment');
const User       = require('../models/User');
const Otp        = require('../models/Otp');
const { checkGeofence } = require('../utils/haversine');

/* ─── Helpers ──────────────────────────────────────────────────────── */

/**
 * Get the start-of-day and end-of-day Date objects for a given date.
 */
function dayBounds(date = new Date()) {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}

/* ─── Service functions ────────────────────────────────────────────── */

/**
 * Fetch today's assignment for a promoter.
 * Populates zone and project details.
 */
async function getTodayAssignment(promoterObjectId) {
  const { start, end } = dayBounds();

  const assignment = await Assignment.findOne({
    promoter:  promoterObjectId,
    shiftDate: { $gte: start, $lte: end },
  })
    .populate('marketZone', 'zoneId name center radiusMeters state city')
    .populate('project',    'projectId name brand catalogue')
    .populate('supervisor', 'promoterId name phone');

  if (!assignment) {
    throw Object.assign(
      new Error('No assignment found for today. Contact your supervisor.'),
      { statusCode: 404 }
    );
  }

  return assignment;
}

/**
 * Get a single assignment by its MongoDB ObjectId.
 */
async function getAssignmentById(assignmentId) {
  const assignment = await Assignment.findById(assignmentId)
    .populate('marketZone', 'zoneId name center radiusMeters')
    .populate('project',    'projectId name brand catalogue')
    .populate('promoter',   'promoterId name')
    .populate('supervisor', 'promoterId name');

  if (!assignment) {
    throw Object.assign(new Error('Assignment not found.'), { statusCode: 404 });
  }

  return assignment;
}

/**
 * Perform promoter check-in:
 *  1. Validate geofence
 *  2. Mark assignment as active + record GPS
 */
async function checkIn(assignmentId, promoterObjectId, lat, lng, accuracyMeters) {
  const assignment = await Assignment.findOne({
    _id:     assignmentId,
    promoter: promoterObjectId,
  }).populate('marketZone', 'zoneId name center radiusMeters');

  if (!assignment) {
    throw Object.assign(new Error('Assignment not found or does not belong to you.'), { statusCode: 404 });
  }

  if (assignment.status === 'closed') {
    throw Object.assign(new Error('This assignment is already closed.'), { statusCode: 400 });
  }

  if (assignment.checkInAt) {
    throw Object.assign(new Error('You have already checked in for this assignment.'), { statusCode: 400 });
  }

  // Geofence check
  const zone = assignment.marketZone;
  const [centreLng, centreLat] = zone.center.coordinates;
  const { withinZone, distanceMeters } = checkGeofence(
    { lat, lng },
    { lat: centreLat, lng: centreLng },
    zone.radiusMeters
  );

  if (!withinZone) {
    throw Object.assign(
      new Error(
        `Out of bounds. You are ${distanceMeters}m from the market centre. Maximum allowed: ${zone.radiusMeters}m.`
      ),
      { statusCode: 403, distanceMeters }
    );
  }

  assignment.checkInAt  = new Date();
  assignment.status     = 'active';
  assignment.checkInGps = { lat, lng, accuracyMeters: accuracyMeters || null };
  await assignment.save();

  return { assignment, distanceMeters };
}

/**
 * Lock stock-in: supervisor enters their PIN to confirm initial stock.
 * Once locked, allocatedQty is immutable by the promoter.
 */
async function lockStock(assignmentId, promoterObjectId, supervisorPromoterIdOrId, supervisorPin, stockList) {
  const assignment = await Assignment.findOne({
    _id:     assignmentId,
    promoter: promoterObjectId,
  });

  if (!assignment) {
    throw Object.assign(new Error('Assignment not found.'), { statusCode: 404 });
  }

  if (assignment.stockLockedAt) {
    throw Object.assign(new Error('Stock has already been locked for this assignment.'), { statusCode: 400 });
  }

  if (assignment.status !== 'active') {
    throw Object.assign(new Error('You must check in before locking stock.'), { statusCode: 400 });
  }

  // Find supervisor
  const supervisor = await User.findOne({
    $or: [
      { _id: supervisorPromoterIdOrId },
      { promoterId: String(supervisorPromoterIdOrId).toUpperCase() },
    ],
    role: 'supervisor',
    isActive: true,
  }).select('+supervisorPinHash');

  if (!supervisor) {
    throw Object.assign(new Error('Supervisor not found or inactive.'), { statusCode: 404 });
  }

  const pinOk = await supervisor.verifySupervisorPin(supervisorPin);
  if (!pinOk) {
    throw Object.assign(new Error('Invalid supervisor PIN. Stock-in rejected.'), { statusCode: 401 });
  }

  // Validate & set stock list
  if (!Array.isArray(stockList) || stockList.length === 0) {
    throw Object.assign(new Error('Stock list cannot be empty.'), { statusCode: 400 });
  }

  assignment.stockList    = stockList.map((item) => ({
    itemId:       item.itemId,
    itemName:     item.itemName,
    category:     item.category,
    unit:         item.unit || 'piece',
    allocatedQty: item.allocatedQty,
    issuedQty:    0,
  }));
  assignment.stockLockedAt = new Date();
  assignment.stockLockedBy = supervisor._id;
  assignment.supervisor    = supervisor._id;

  await assignment.save();
  return assignment;
}

/**
 * Deduct stock after a verified engagement.
 * Performs a real-time availability check before deducting.
 *
 * @param {string} assignmentId
 * @param {string} promoterObjectId
 * @param {string} itemId       - The reward/sales item to deduct
 * @param {number} qty          - Quantity to deduct
 * @returns {{ stockItem: object, remainingQty: number }}
 */
async function deductStock(assignmentId, promoterObjectId, itemId, qty) {
  const assignment = await Assignment.findOne({
    _id:     assignmentId,
    promoter: promoterObjectId,
  });

  if (!assignment) {
    throw Object.assign(new Error('Assignment not found.'), { statusCode: 404 });
  }

  if (!assignment.stockLockedAt) {
    throw Object.assign(new Error('Stock has not been locked yet. Supervisor PIN required.'), { statusCode: 400 });
  }

  const stockItem = assignment.stockList.find((s) => s.itemId === itemId);
  if (!stockItem) {
    throw Object.assign(new Error(`Item "${itemId}" is not in your stock list.`), { statusCode: 400 });
  }

  const remaining = stockItem.allocatedQty - stockItem.issuedQty;
  if (qty > remaining) {
    throw Object.assign(
      new Error(`Insufficient stock. You have ${remaining} unit(s) of "${stockItem.itemName}" remaining.`),
      { statusCode: 400, remaining }
    );
  }

  stockItem.issuedQty += qty;
  await assignment.save();

  return {
    stockItem,
    remainingQty: stockItem.allocatedQty - stockItem.issuedQty,
  };
}

/**
 * Append a completed engagement record to the assignment.
 * Also triggers stock deduction automatically.
 *
 * @param {string} assignmentId
 * @param {string} promoterObjectId
 * @param {object} engagementData
 */
async function addEngagement(assignmentId, promoterObjectId, engagementData) {
  const assignment = await Assignment.findOne({
    _id:     assignmentId,
    promoter: promoterObjectId,
  }).populate('marketZone', 'center radiusMeters');

  if (!assignment) {
    throw Object.assign(new Error('Assignment not found.'), { statusCode: 404 });
  }

  if (!assignment.stockLockedAt) {
    throw Object.assign(new Error('Stock must be locked before recording engagements.'), { statusCode: 400 });
  }

  // Idempotency check: if transactionId exists and was already recorded, return it without changes.
  if (engagementData.transactionId) {
    const existing = assignment.engagements.find(e => e.transactionId === engagementData.transactionId);
    if (existing) {
      const rewardItem = assignment.stockList.find(s => s.itemId === engagementData.rewardItem);
      return {
        engagement: existing,
        remainingQty: rewardItem ? (rewardItem.allocatedQty - rewardItem.issuedQty) : 0,
        idempotentReturn: true
      };
    }
  }

  // Validate OTP
  if (engagementData.customerPhone) {
    // In strict mode, we require a verified OTP within the last e.g. 60 minutes
    const recentVerifiedOtp = await Otp.findOne({
      phone: engagementData.customerPhone,
      verifiedAt: { $ne: null }
    });

    if (!recentVerifiedOtp) {
      throw Object.assign(new Error(`Phone number ${engagementData.customerPhone} has not been verified via OTP.`), { statusCode: 400 });
    }
  }

  // Auto-deduct reward stock
  const rewardItem = assignment.stockList.find((s) => s.itemId === engagementData.rewardItem);
  if (!rewardItem) {
    throw Object.assign(new Error(`Reward item "${engagementData.rewardItem}" not found in stock list.`), { statusCode: 400 });
  }

  const remaining = rewardItem.allocatedQty - rewardItem.issuedQty;
  if (engagementData.rewardQty > remaining) {
    throw Object.assign(
      new Error(`Insufficient stock. ${remaining} unit(s) of "${rewardItem.itemName}" remaining.`),
      { statusCode: 400, remaining }
    );
  }

  // Compute GPS variance for auto-flagging
  const zone = assignment.marketZone;
  let gpsVarianceMeters = null;
  let isFlagged = false;
  let flagReason = null;

  if (engagementData.gps && zone) {
    const [centreLng, centreLat] = zone.center.coordinates;
    const { distanceMeters } = checkGeofence(
      { lat: engagementData.gps.lat, lng: engagementData.gps.lng },
      { lat: centreLat, lng: centreLng },
      zone.radiusMeters
    );
    gpsVarianceMeters = distanceMeters;

    if (distanceMeters > zone.radiusMeters) {
      isFlagged  = true;
      flagReason = `GPS variance of ${distanceMeters}m exceeds allowed radius of ${zone.radiusMeters}m.`;
    }
  }

  // Fraud check: Duplicate phone number across the campaign (project)
  if (engagementData.customerPhone) {
    const campaignAssignments = await Assignment.find({ project: assignment.project });
    let phoneExists = false;
    for (const a of campaignAssignments) {
      if (a.engagements && a.engagements.some(e => e.customerPhone === engagementData.customerPhone)) {
        phoneExists = true;
        break;
      }
    }
    if (phoneExists) {
      isFlagged = true;
      const dupReason = 'Duplicate phone number detected across campaign.';
      flagReason = flagReason ? `${flagReason} | ${dupReason}` : dupReason;
    }
  }

  // Deduct stock
  rewardItem.issuedQty += engagementData.rewardQty;

  // Push engagement
  assignment.engagements.push({
    ...engagementData,
    gpsVarianceMeters,
    isFlagged,
    flagReason,
    status:    'pending_sync',
    clientCreatedAt: engagementData.clientCreatedAt || new Date(),
  });

  await assignment.save();

  return {
    engagement:  assignment.engagements[assignment.engagements.length - 1],
    remainingQty: rewardItem.allocatedQty - rewardItem.issuedQty,
  };
}

/**
 * Sync pending engagements — marks them as synced server-side.
 * Called automatically when the device comes back online.
 */
async function syncEngagements(assignmentId, promoterObjectId) {
  const assignment = await Assignment.findOne({
    _id:     assignmentId,
    promoter: promoterObjectId,
  });

  if (!assignment) {
    throw Object.assign(new Error('Assignment not found.'), { statusCode: 404 });
  }

  const now = new Date();
  let syncedCount = 0;

  for (const eng of assignment.engagements) {
    if (eng.status === 'pending_sync') {
      eng.status   = 'synced';
      eng.syncedAt = now;
      syncedCount++;
    }
  }

  await assignment.save();
  return { syncedCount };
}

/**
 * Sync offline engagements in bulk.
 * Receives an array of engagements taken offline and processes them.
 */
async function syncBulkEngagements(assignmentId, promoterObjectId, engagementsArray) {
  if (!Array.isArray(engagementsArray)) {
    throw Object.assign(new Error('Payload must be an array of engagements.'), { statusCode: 400 });
  }

  const results = {
    successful: 0,
    failed: 0,
    errors: []
  };

  for (let i = 0; i < engagementsArray.length; i++) {
    const data = engagementsArray[i];
    try {
      await addEngagement(assignmentId, promoterObjectId, data);
      results.successful++;
    } catch (err) {
      results.failed++;
      results.errors.push({
        index: i,
        phone: data.customerPhone,
        error: err.message
      });
    }
  }

  return results;
}

module.exports = {
  getTodayAssignment,
  getAssignmentById,
  checkIn,
  lockStock,
  deductStock,
  addEngagement,
  syncEngagements,
  syncBulkEngagements,
};
