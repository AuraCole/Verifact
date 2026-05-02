'use strict';

const express = require('express');
const router = express.Router();
const otpController = require('../controllers/otp.controller');
const { authenticate } = require('../middleware/auth.middleware');

// We require authentication to send/verify OTPs to prevent abuse
router.post('/send', authenticate, otpController.sendOtp);
router.post('/verify', authenticate, otpController.verifyOtp);

module.exports = router;
