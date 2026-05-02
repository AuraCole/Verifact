'use strict';

const { success, error } = require('../utils/apiResponse');

async function uploadPhoto(req, res, next) {
  try {
    if (!req.file) {
      return error(res, 400, 'No photo uploaded.');
    }

    const host = req.get('host');
    const protocol = req.protocol;
    const photoUrl = `${protocol}://${host}/uploads/${req.file.filename}`;

    return success(res, 201, 'Photo uploaded successfully', { photoUrl });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadPhoto };
