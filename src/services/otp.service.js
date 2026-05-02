'use strict';

const Otp = require('../models/Otp');

/**
 * Generate a 4-digit OTP.
 */
function generate4DigitCode() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

/**
 * Send OTP (simulated).
 */
async function sendOtp(phone) {
  const existing = await Otp.findOne({ phone, verifiedAt: null });
  const now = new Date();
  
  // Cooldown check (e.g. 30 seconds)
  if (existing) {
    const timeSinceCreated = now.getTime() - new Date(existing.createdAt).getTime();
    if (timeSinceCreated < 30_000) {
      throw Object.assign(new Error('Please wait 30 seconds before requesting another OTP.'), { statusCode: 429 });
    }
    // We can invalidate the old one or just override. With our simple file store, creating a new one is fine.
  }

  const code = generate4DigitCode();
  const expiresAt = new Date(now.getTime() + 5 * 60_000); // 5 mins expiry
  
  const otpRec = await Otp.create({
    phone,
    code,
    expiresAt: expiresAt.toISOString(),
  });

  // MOCK SMS GATEWAY
  console.log(`\n================================`);
  console.log(`📲 [SMS MOCK] To: ${phone}`);
  console.log(`   Your VeriFakt OTP is: ${code}`);
  console.log(`================================\n`);

  return { message: 'OTP sent successfully', expiresAt };
}

/**
 * Verify OTP.
 */
async function verifyOtp(phone, code) {
  // Find the latest unverified OTP for this phone
  // The simplest way is to find one that matches phone and code
  const otpRec = await Otp.findOne({ phone, code, verifiedAt: null });
  
  if (!otpRec) {
    throw Object.assign(new Error('Invalid or expired OTP.'), { statusCode: 400 });
  }

  const now = new Date();
  if (now > new Date(otpRec.expiresAt)) {
    throw Object.assign(new Error('This OTP has expired.'), { statusCode: 400 });
  }

  otpRec.verifiedAt = now.toISOString();
  await otpRec.save();

  return { success: true, verifiedAt: otpRec.verifiedAt };
}

module.exports = { sendOtp, verifyOtp };
