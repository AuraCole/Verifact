'use strict';

const { Router }       = require('express');
const promoterCtrl     = require('../controllers/promoter.controller');
const { authenticate, requireRole, requireDeviceMatch } = require('../middleware/auth.middleware');

const router = Router();

// All promoter routes require authentication
router.use(authenticate);

// GET /api/v1/promoters/me  — any authenticated user
router.get('/me', requireDeviceMatch, promoterCtrl.getMe);

// GET /api/v1/promoters     — admin / supervisor / brand_manager
router.get('/', requireRole('admin', 'supervisor', 'brand_manager'), promoterCtrl.listPromoters);

// GET /api/v1/promoters/:id — admin / brand_manager
router.get('/:id', requireRole('admin', 'brand_manager'), promoterCtrl.getPromoterById);

module.exports = router;
