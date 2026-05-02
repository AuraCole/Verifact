'use strict';

const { Router } = require('express');
const adminCtrl  = require('../controllers/admin.controller');
const { authenticate, requireRole } = require('../middleware/auth.middleware');

const router = Router();

// All admin routes: must be authenticated + be an admin or brand_manager
router.use(authenticate, requireRole('admin', 'brand_manager'));

// ── Users ──────────────────────────────────────────────
// POST /api/v1/admin/users
router.post('/users', adminCtrl.createUser);

// GET  /api/v1/admin/users
router.get('/users', adminCtrl.listUsers);

// PATCH /api/v1/admin/users/:id/toggle-active
router.patch('/users/:id/toggle-active', adminCtrl.toggleUserActive);

// ── Assignments ─────────────────────────────────────────
// POST /api/v1/admin/assignments
router.post('/assignments', adminCtrl.createAssignment);

// ── Projects ────────────────────────────────────────────
// POST /api/v1/admin/projects
router.post('/projects', adminCtrl.createProject);

// GET  /api/v1/admin/projects
router.get('/projects', adminCtrl.listProjects);

// ── Dashboard & Reporting ───────────────────────────────
// GET /api/v1/admin/dashboard/stats
router.get('/dashboard/stats', adminCtrl.getDashboardStats);

// GET /api/v1/admin/engagements
router.get('/engagements', adminCtrl.listEngagements);

// GET /api/v1/admin/engagements/export
router.get('/engagements/export', adminCtrl.exportEngagements);

module.exports = router;
