'use strict';

require('dotenv').config();

const express  = require('express');
const helmet   = require('helmet');
const cors     = require('cors');
const morgan   = require('morgan');

const { apiRateLimiter }  = require('./middleware/rateLimit.middleware');
const { error }           = require('./utils/apiResponse');

// Routes
const authRoutes       = require('./routes/auth.routes');
const promoterRoutes   = require('./routes/promoter.routes');
const assignmentRoutes = require('./routes/assignment.routes');
const zoneRoutes       = require('./routes/zone.routes');
const adminRoutes      = require('./routes/admin.routes');
const otpRoutes        = require('./routes/otp.routes');
const uploadRoutes     = require('./routes/upload.routes');

const app = express();

/* ─── Security & utility middleware ───────────────────────────────── */
app.use(helmet());

app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-ID'],
}));

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '2mb' }));         // 2 MB limit for photo payloads
app.use(express.urlencoded({ extended: true }));

/* ─── Static files (for uploads) ──────────────────────────────────── */
const path = require('path');
app.use('/uploads', express.static(path.join(process.cwd(), 'data', 'uploads')));

/* ─── Global rate limiter ─────────────────────────────────────────── */
app.use('/api', apiRateLimiter);

/* ─── Health check ────────────────────────────────────────────────── */
app.get('/health', (req, res) => {
  res.json({
    status:    'ok',
    service:   'verifakt-api',
    timestamp: new Date().toISOString(),
    env:       process.env.NODE_ENV,
  });
});

/* ─── API Routes ──────────────────────────────────────────────────── */
const API = '/api/v1';

app.use(`${API}/auth`,        authRoutes);
app.use(`${API}/promoters`,   promoterRoutes);
app.use(`${API}/assignments`, assignmentRoutes);
app.use(`${API}/zones`,       zoneRoutes);
app.use(`${API}/admin`,       adminRoutes);
app.use(`${API}/otp`,         otpRoutes);
app.use(`${API}/upload`,      uploadRoutes);

/* ─── 404 handler ─────────────────────────────────────────────────── */
app.use((req, res) => {
  error(res, 404, `Cannot ${req.method} ${req.originalUrl}`);
});

/* ─── Global error handler ────────────────────────────────────────── */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('🔥 Unhandled error:', err);

  // Mongoose validation errors
  if (err.name === 'ValidationError') {
    const issues = Object.values(err.errors).map((e) => ({
      field:   e.path,
      message: e.message,
    }));
    return error(res, 422, 'Validation failed.', issues);
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return error(res, 409, `Duplicate value for field: ${field}.`);
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    return error(res, 400, `Invalid value for field "${err.path}".`);
  }

  // Generic
  const statusCode = err.statusCode || 500;
  const message    = process.env.NODE_ENV === 'production' && statusCode === 500
    ? 'Internal server error.'
    : err.message || 'Internal server error.';

  return error(res, statusCode, message);
});

module.exports = app;
