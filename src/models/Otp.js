'use strict';

const { generateId, readCollection, writeCollection, matches, Query } = require('../config/fileStore');

const COL = 'otps';

class OtpDoc {
  constructor(data) { Object.assign(this, data); }
  
  async save() {
    this.updatedAt = new Date().toISOString();
    const all = await readCollection(COL);
    const idx = all.findIndex(d => d._id === this._id);
    const raw = { ...this };
    if (idx >= 0) all[idx] = raw; else all.push(raw);
    await writeCollection(COL, all);
    return this;
  }
}

function wrap(raw) { return raw ? new OtpDoc(raw) : null; }

const Otp = {
  findOne(filter) {
    const p = readCollection(COL).then(all => wrap(all.find(d => matches(d, filter)) ?? null));
    return new Query(p, true);
  },
  
  async create(data) {
    const now = new Date().toISOString();
    const doc = {
      _id: generateId(),
      phone: data.phone,
      code: data.code,
      expiresAt: data.expiresAt,
      verifiedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const all = await readCollection(COL);
    all.push(doc);
    await writeCollection(COL, all);
    return new OtpDoc(doc);
  }
};

module.exports = Otp;
