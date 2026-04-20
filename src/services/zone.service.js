'use strict';

const MarketZone          = require('../models/MarketZone');
const { checkGeofence }   = require('../utils/haversine');

/**
 * Validate a promoter's GPS position against a market zone's geofence.
 *
 * @param {string} zoneId  - The zone's string ID (e.g. "MKT-LAGOS-001")
 * @param {number} lat
 * @param {number} lng
 * @returns {{ withinZone: boolean, distanceMeters: number, zone: object }}
 */
async function validateGeofence(zoneId, lat, lng) {
  const zone = await MarketZone.findOne({ zoneId: zoneId.toUpperCase(), isActive: true });

  if (!zone) {
    throw Object.assign(new Error(`Market zone "${zoneId}" not found or is inactive.`), { statusCode: 404 });
  }

  const [centreLng, centreLat] = zone.center.coordinates; // GeoJSON: [lng, lat]

  const { withinZone, distanceMeters } = checkGeofence(
    { lat, lng },
    { lat: centreLat, lng: centreLng },
    zone.radiusMeters
  );

  return { withinZone, distanceMeters, zone };
}

/**
 * Create a new market zone. Admin only.
 *
 * @param {object} data
 * @param {string} data.zoneId
 * @param {string} data.name
 * @param {string} [data.state]
 * @param {string} [data.city]
 * @param {number} data.lat           - Latitude of centre
 * @param {number} data.lng           - Longitude of centre
 * @param {number} [data.radiusMeters]
 * @param {string} data.projectId     - MongoDB ObjectId of project
 * @returns {object} Created zone document
 */
async function createZone(data) {
  const { zoneId, name, state, city, lat, lng, radiusMeters, projectId } = data;

  const existing = await MarketZone.findOne({ zoneId: zoneId.toUpperCase() });
  if (existing) {
    throw Object.assign(new Error(`Zone ID "${zoneId}" already exists.`), { statusCode: 409 });
  }

  const zone = await MarketZone.create({
    zoneId,
    name,
    state,
    city,
    center: { type: 'Point', coordinates: [lng, lat] },
    radiusMeters: radiusMeters || 500,
    projectId,
  });

  return zone;
}

/**
 * List all zones for a given project.
 *
 * @param {string} [projectId]  - Filter by project ObjectId
 * @param {boolean} [activeOnly] - Default true
 */
async function listZones(projectId, activeOnly = true) {
  const filter = {};
  if (projectId) filter.projectId = projectId;
  if (activeOnly) filter.isActive = true;

  return MarketZone.find(filter).populate('projectId', 'name projectId').sort({ name: 1 });
}

/**
 * Get a single zone by its string zoneId.
 */
async function getZoneById(zoneId) {
  const zone = await MarketZone.findOne({ zoneId: zoneId.toUpperCase() });
  if (!zone) {
    throw Object.assign(new Error(`Zone "${zoneId}" not found.`), { statusCode: 404 });
  }
  return zone;
}

module.exports = { validateGeofence, createZone, listZones, getZoneById };
