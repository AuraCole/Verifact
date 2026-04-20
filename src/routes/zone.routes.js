'use strict';

const { Router } = require('express');
const zoneCtrl   = require('../controllers/zone.controller');
const { authenticate, requireRole, requireDeviceMatch } = require('../middleware/auth.middleware');

const router = Router();

router.use(authenticate);

// POST /api/v1/zones           — admin only
router.post('/', requireRole('admin'), zoneCtrl.createZone);

// GET  /api/v1/zones           — admin, supervisor, brand_manager
router.get('/', requireRole('admin', 'supervisor', 'brand_manager'), zoneCtrl.listZones);

// GET  /api/v1/zones/:zoneId   — admin, supervisor
router.get('/:zoneId', requireRole('admin', 'supervisor'), zoneCtrl.getZone);

// POST /api/v1/zones/:zoneId/validate  — promoter validates their GPS
router.post('/:zoneId/validate', requireDeviceMatch, zoneCtrl.validateGps);

module.exports = router;
