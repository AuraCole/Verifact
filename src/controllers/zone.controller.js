'use strict';

const { z }              = require('zod');
const zoneService        = require('../services/zone.service');
const { success, error } = require('../utils/apiResponse');

/* ─── Zod schemas ──────────────────────────────────────────────────── */

const createZoneSchema = z.object({
  zoneId:       z.string().trim().regex(/^MKT-[A-Z0-9-]{3,20}$/i, 'Zone ID must follow format MKT-REGION-NNN'),
  name:         z.string().trim().min(2).max(150),
  state:        z.string().trim().optional(),
  city:         z.string().trim().optional(),
  lat:          z.number().min(-90).max(90),
  lng:          z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(50).max(10000).optional(),
  projectId:    z.string().min(1, 'Project ID is required'),
});

const validateGpsSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/* ─── Controllers ──────────────────────────────────────────────────── */

/**
 * POST /api/v1/zones
 */
async function createZone(req, res, next) {
  try {
    const parsed = createZoneSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const zone = await zoneService.createZone(parsed.data);
    return success(res, 201, 'Market zone created.', zone);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

/**
 * GET /api/v1/zones
 * Query: ?projectId=&activeOnly=true
 */
async function listZones(req, res, next) {
  try {
    const { projectId, activeOnly = 'true' } = req.query;
    const zones = await zoneService.listZones(projectId, activeOnly !== 'false');
    return success(res, 200, 'Zones fetched.', zones);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/zones/:zoneId
 */
async function getZone(req, res, next) {
  try {
    const zone = await zoneService.getZoneById(req.params.zoneId);
    return success(res, 200, 'Zone fetched.', zone);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

/**
 * POST /api/v1/zones/:zoneId/validate
 * Body: { lat, lng }
 * Used by the promoter app to check-in gate before starting.
 */
async function validateGps(req, res, next) {
  try {
    const parsed = validateGpsSchema.safeParse(req.body);
    if (!parsed.success) {
      return error(res, 422, 'Validation failed.', parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
    }

    const { lat, lng } = parsed.data;
    const result = await zoneService.validateGeofence(req.params.zoneId, lat, lng);

    const statusMsg = result.withinZone
      ? `You are within zone. Distance to centre: ${result.distanceMeters}m.`
      : `Out of bounds. You are ${result.distanceMeters}m from the centre. Allowed: ${result.zone.radiusMeters}m.`;

    return success(res, result.withinZone ? 200 : 200, statusMsg, {
      withinZone:     result.withinZone,
      distanceMeters: result.distanceMeters,
      radiusMeters:   result.zone.radiusMeters,
      zone: {
        zoneId: result.zone.zoneId,
        name:   result.zone.name,
      },
    });
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    next(err);
  }
}

module.exports = { createZone, listZones, getZone, validateGps };
