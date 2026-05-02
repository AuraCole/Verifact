'use strict';

const { z } = require('zod');
const otpService = require('../services/otp.service');
const { success, error } = require('../utils/apiResponse');

const sendOtpSchema = z.object({
  phone: z.string().regex(/^0[7-9][01]\d{8}$/, 'Phone must be a valid 11-digit Nigerian number'),
});

const verifyOtpSchema = z.object({
  phone: z.string().regex(/^0[7-9][01]\d{8}$/, 'Phone must be a valid 11-digit Nigerian number'),
  code: z.string().length(4, 'OTP must be 4 digits'),
});

async function sendOtp(req, res, next) {
  try {
    const parsed = sendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const result = await otpService.sendOtp(parsed.data.phone);
    return success(res, 200, result.message, { expiresAt: result.expiresAt });
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

async function verifyOtp(req, res, next) {
  try {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const result = await otpService.verifyOtp(parsed.data.phone, parsed.data.code);
    return success(res, 200, 'OTP verified successfully.', result);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

module.exports = { sendOtp, verifyOtp };
