'use strict';

const { Router }           = require('express');
const authController       = require('../controllers/auth.controller');
const { loginRateLimiter } = require('../middleware/rateLimit.middleware');

const router = Router();

// POST /api/v1/auth/login
router.post('/login', loginRateLimiter, authController.login);

// POST /api/v1/auth/logout  (requires valid JWT — handled in app.js route mounting)
const { authenticate } = require('../middleware/auth.middleware');
router.post('/logout', authenticate, authController.logout);

module.exports = router;
