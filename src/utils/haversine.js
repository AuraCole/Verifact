'use strict';

const EARTH_RADIUS_METERS = 6_371_000;

/**
 * Compute the Haversine great-circle distance between two geographic points.
 *
 * @param {number} lat1 - Latitude of point A (decimal degrees)
 * @param {number} lng1 - Longitude of point A (decimal degrees)
 * @param {number} lat2 - Latitude of point B (decimal degrees)
 * @param {number} lng2 - Longitude of point B (decimal degrees)
 * @returns {number} Distance in metres
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c; // metres
}

/**
 * Returns true if the given point lies within `radiusMeters` of the centre.
 *
 * @param {{ lat: number, lng: number }} point
 * @param {{ lat: number, lng: number }} centre
 * @param {number} radiusMeters
 * @returns {{ withinZone: boolean, distanceMeters: number }}
 */
function checkGeofence(point, centre, radiusMeters) {
  const distanceMeters = haversineDistance(
    point.lat,
    point.lng,
    centre.lat,
    centre.lng
  );
  return {
    withinZone: distanceMeters <= radiusMeters,
    distanceMeters: Math.round(distanceMeters),
  };
}

module.exports = { haversineDistance, checkGeofence };
