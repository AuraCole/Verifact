'use strict';

const mongoose = require('mongoose');

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;

/**
 * Connect to MongoDB with automatic retry logic.
 */
async function connectDB(retries = MAX_RETRIES) {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error('MONGO_URI is not defined in environment variables.');
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅  MongoDB connected: ${mongoose.connection.host}`);
  } catch (err) {
    if (retries === 0) {
      console.error('❌  MongoDB connection failed after max retries:', err.message);
      process.exit(1);
    }
    console.warn(`⚠️   MongoDB connection failed. Retrying in ${RETRY_DELAY_MS / 1000}s... (${retries} retries left)`);
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    return connectDB(retries - 1);
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('⚠️   MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('✅  MongoDB reconnected.');
});

module.exports = connectDB;
