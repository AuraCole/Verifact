'use strict';

const { generateId, readCollection, writeCollection, matches, Query } = require('../config/fileStore');

const COL = 'assignments';

class AssignmentDoc {
  constructor(data) { Object.assign(this, data); }

  get totalEngagements() { return this.engagements ? this.engagements.length : 0; }
  get isStockLocked() { return !!this.stockLockedAt; }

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

function wrap(raw) { return raw ? new AssignmentDoc(raw) : null; }

const Assignment = {
  findOne(filter) {
    const p = readCollection(COL).then(all => wrap(all.find(d => matches(d, filter)) ?? null));
    return new Query(p, true);
  },
  findById(id) { return Assignment.findOne({ _id: String(id) }); },

  find(filter = {}) {
    const p = readCollection(COL).then(all => all.filter(d => matches(d, filter)).map(wrap));
    return new Query(p, false);
  },

  async create(data) {
    const now = new Date().toISOString();
    const doc = {
      _id:           generateId(),
      promoter:      data.promoter ? String(data.promoter) : null,
      supervisor:    data.supervisor ? String(data.supervisor) : null,
      marketZone:    data.marketZone ? String(data.marketZone) : null,
      project:       data.project ? String(data.project) : null,
      shiftDate:     data.shiftDate,
      status:        data.status || 'pending',
      stockList:     data.stockList || [],
      stockLockedAt: data.stockLockedAt || null,
      stockLockedBy: data.stockLockedBy ? String(data.stockLockedBy) : null,
      checkInAt:     data.checkInAt || null,
      checkOutAt:    data.checkOutAt || null,
      checkInGps:    data.checkInGps || null,
      engagements:   data.engagements || [],
      createdAt:     now,
      updatedAt:     now,
    };
    const all = await readCollection(COL);
    all.push(doc);
    await writeCollection(COL, all);
    return new AssignmentDoc(doc);
  },

  async deleteMany(filter = {}) {
    const all  = await readCollection(COL);
    const keep = all.filter(d => !matches(d, filter));
    await writeCollection(COL, keep);
    return { deletedCount: all.length - keep.length };
  },
};

module.exports = Assignment;
