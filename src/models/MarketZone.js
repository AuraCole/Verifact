'use strict';

const { generateId, readCollection, writeCollection, matches, Query } = require('../config/fileStore');

const COL = 'marketzones';

class ZoneDoc {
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
  toJSON() { const o = { ...this }; delete o.__v; return o; }
}

function wrap(raw) { return raw ? new ZoneDoc(raw) : null; }

const MarketZone = {
  findOne(filter) {
    const normalised = {};
    for (const [k, v] of Object.entries(filter)) {
      normalised[k] = typeof v === 'string' ? v.toUpperCase() : v;
    }
    const p = readCollection(COL).then(all =>
      wrap(all.find(d => matches(d, normalised)) ?? null)
    );
    return new Query(p, true);
  },
  findById(id) { return MarketZone.findOne({ _id: String(id) }); },

  find(filter = {}) {
    const p = readCollection(COL).then(all =>
      all.filter(d => matches(d, filter)).map(wrap)
    );
    return new Query(p, false);
  },

  async create(data) {
    const now = new Date().toISOString();
    const doc = {
      _id:          generateId(),
      zoneId:       (data.zoneId || '').toUpperCase(),
      name:         data.name,
      state:        data.state || null,
      city:         data.city  || null,
      center:       data.center,          // { type:'Point', coordinates:[lng,lat] }
      radiusMeters: data.radiusMeters || 500,
      projectId:    data.projectId ? String(data.projectId) : null,
      isActive:     data.isActive !== false,
      createdAt:    now,
      updatedAt:    now,
    };
    const all = await readCollection(COL);
    all.push(doc);
    await writeCollection(COL, all);
    return new ZoneDoc(doc);
  },

  async deleteMany(filter = {}) {
    const all  = await readCollection(COL);
    const keep = all.filter(d => !matches(d, filter));
    await writeCollection(COL, keep);
    return { deletedCount: all.length - keep.length };
  },
};

module.exports = MarketZone;
