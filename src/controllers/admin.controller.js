'use strict';

const { z }              = require('zod');
const User               = require('../models/User');
const Assignment         = require('../models/Assignment');
const Project            = require('../models/Project');
const dashboardService   = require('../services/dashboard.service');
const { success, error } = require('../utils/apiResponse');

/* ─── Zod schemas ──────────────────────────────────────────────────── */

const createUserSchema = z.object({
  promoterId: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2,5}-\d{3,8}$/, 'Format: XX-00000 (e.g. PRO-00123)'),
  name:     z.string().trim().min(2).max(100),
  phone:    z.string().regex(/^0[7-9][01]\d{8}$/, 'Must be a valid 11-digit Nigerian number'),
  role:     z.enum(['promoter', 'supervisor', 'brand_manager', 'admin']),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  supervisorPin: z
    .string()
    .length(4)
    .regex(/^\d{4}$/, 'PIN must be 4 numeric digits')
    .optional(),
});

const createAssignmentSchema = z.object({
  promoterId:  z.string().min(1),
  supervisorId: z.string().optional(),
  marketZoneId: z.string().min(1),
  projectId:   z.string().min(1),
  shiftDate:   z.string().datetime({ offset: true }),
});

const createProjectSchema = z.object({
  projectId:   z.string().trim().regex(/^PRJ-[A-Z0-9]{3,12}$/i, 'Format: PRJ-XXXXXX'),
  name:        z.string().trim().min(2).max(150),
  brand:       z.string().trim().optional(),
  description: z.string().max(500).optional(),
  startDate:   z.string().datetime({ offset: true }),
  endDate:     z.string().datetime({ offset: true }),
  catalogue: z
    .array(
      z.object({
        itemId:   z.string().min(1),
        name:     z.string().min(1),
        category: z.enum(['sales', 'reward']),
        unit:     z.string().optional(),
      })
    )
    .optional(),
});

/* ─── Controllers ──────────────────────────────────────────────────── */

/**
 * POST /api/v1/admin/users
 * Create a new promoter, supervisor, or admin account.
 */
async function createUser(req, res, next) {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const { promoterId, name, phone, role, password, supervisorPin } = parsed.data;

    const existing = await User.findOne({ promoterId: promoterId.toUpperCase() });
    if (existing) {
      return error(res, 409, `Promoter ID "${promoterId.toUpperCase()}" is already registered.`);
    }

    const phoneExists = await User.findOne({ phone });
    if (phoneExists) {
      return error(res, 409, 'A user with this phone number already exists.');
    }

    const passwordHash = await User.hashPassword(password);

    let supervisorPinHash;
    if (role === 'supervisor') {
      if (!supervisorPin) {
        return error(res, 422, 'supervisorPin is required when creating a supervisor account.');
      }
      supervisorPinHash = await User.hashPin(supervisorPin);
    }

    const user = await User.create({
      promoterId,
      name,
      phone,
      role,
      passwordHash,
      supervisorPinHash,
    });

    return success(res, 201, 'User account created.', user);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/users
 * List all users with pagination.
 */
async function listUsers(req, res, next) {
  try {
    const { role, isActive, page = 1, limit = 20, search } = req.query;
    const filter = {};

    if (role)     filter.role     = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search)   filter.name     = { $regex: search, $options: 'i' };

    const skip  = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    return success(res, 200, 'Users fetched.', users, {
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/users/:id/toggle-active
 * Activate or deactivate a user account.
 */
async function toggleUserActive(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return error(res, 404, 'User not found.');

    user.isActive = !user.isActive;
    await user.save();

    return success(res, 200, `Account ${user.isActive ? 'activated' : 'deactivated'}.`, { isActive: user.isActive });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/admin/assignments
 * Create an assignment linking a promoter to a zone for a shift.
 */
async function createAssignment(req, res, next) {
  try {
    const parsed = createAssignmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const { promoterId, supervisorId, marketZoneId, projectId, shiftDate } = parsed.data;

    const promoter = await User.findOne({
      $or: [{ _id: promoterId }, { promoterId: promoterId.toUpperCase() }],
      role: 'promoter',
    });
    if (!promoter) return error(res, 404, 'Promoter not found.');

    const shiftDateObj = new Date(shiftDate);
    const start = new Date(shiftDateObj); start.setUTCHours(0, 0, 0, 0);
    const end   = new Date(shiftDateObj); end.setUTCHours(23, 59, 59, 999);

    const existing = await Assignment.findOne({
      promoter:  promoter._id,
      shiftDate: { $gte: start, $lte: end },
    });
    if (existing) {
      return error(res, 409, 'This promoter already has an assignment on that date.');
    }

    const assignment = await Assignment.create({
      promoter:   promoter._id,
      supervisor: supervisorId || null,
      marketZone: marketZoneId,
      project:    projectId,
      shiftDate:  shiftDateObj,
      status:     'pending',
    });

    return success(res, 201, 'Assignment created.', assignment);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/admin/projects
 * Create a new campaign project.
 */
async function createProject(req, res, next) {
  try {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const existing = await Project.findOne({ projectId: parsed.data.projectId.toUpperCase() });
    if (existing) return error(res, 409, `Project ID "${parsed.data.projectId}" already exists.`);

    const project = await Project.create({
      ...parsed.data,
      managedBy: req.user.id,
    });

    return success(res, 201, 'Project created.', project);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/projects
 */
async function listProjects(req, res, next) {
  try {
    const { isActive, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const skip  = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const total = await Project.countDocuments(filter);
    const projects = await Project.find(filter)
      .populate('managedBy', 'promoterId name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    return success(res, 200, 'Projects fetched.', projects, {
      total, page: parseInt(page, 10), pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/dashboard/stats
 */
async function getDashboardStats(req, res, next) {
  try {
    const stats = await dashboardService.getCampaignStats();
    return success(res, 200, 'Dashboard stats fetched.', stats);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/engagements
 */
async function listEngagements(req, res, next) {
  try {
    const filters = req.query;
    const engagements = await dashboardService.getAllEngagements(filters);
    return success(res, 200, 'Engagements fetched.', engagements);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/engagements/export
 */
async function exportEngagements(req, res, next) {
  try {
    const filters = req.query;
    const csvData = await dashboardService.exportEngagementsToCSV(filters);

    res.header('Content-Type', 'text/csv');
    res.attachment('engagements_export.csv');
    return res.send(csvData);
  } catch (err) {
    next(err);
  }
}

module.exports = { 
  createUser, listUsers, toggleUserActive, 
  createAssignment, createProject, listProjects,
  getDashboardStats, listEngagements, exportEngagements
};
