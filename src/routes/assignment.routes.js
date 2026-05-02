'use strict';

const { Router }   = require('express');
const assignCtrl   = require('../controllers/assignment.controller');
const { authenticate, requireDeviceMatch, requireRole } = require('../middleware/auth.middleware');

const router = Router();

// All assignment routes require JWT + matching device
router.use(authenticate, requireDeviceMatch);

// GET  /api/v1/assignments/today
router.get('/today', assignCtrl.getTodayAssignment);

// GET  /api/v1/assignments/:id
router.get('/:id', assignCtrl.getAssignment);

// POST /api/v1/assignments/:id/check-in
router.post('/:id/check-in', assignCtrl.checkIn);

// POST /api/v1/assignments/:id/lock-stock
router.post('/:id/lock-stock', assignCtrl.lockStock);

// PATCH /api/v1/assignments/:id/deduct-stock
router.patch('/:id/deduct-stock', assignCtrl.deductStock);

// POST /api/v1/assignments/:id/engagements
router.post('/:id/engagements', assignCtrl.addEngagement);

// POST /api/v1/assignments/:id/sync
router.post('/:id/sync', assignCtrl.syncAssignment);

// POST /api/v1/assignments/:id/sync-bulk
router.post('/:id/sync-bulk', assignCtrl.syncBulk);

module.exports = router;
