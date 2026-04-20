'use strict';

const { generateId, readCollection, writeCollection, matches, Query } = require('../config/fileStore');

const COL = 'projects';

class ProjectDoc {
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

function wrap(raw) { return raw ? new ProjectDoc(raw) : null; }

const Project = {
  findOne(filter) {
    const p = readCollection(COL).then(all => wrap(all.find(d => matches(d, filter)) ?? null));
    return new Query(p, true);
  },
  findById(id) { return Project.findOne({ _id: String(id) }); },

  find(filter = {}) {
    const p = readCollection(COL).then(all => all.filter(d => matches(d, filter)).map(wrap));
    return new Query(p, false);
  },

  async countDocuments(filter = {}) {
    const all = await readCollection(COL);
    return all.filter(d => matches(d, filter)).length;
  },

  async create(data) {
    const now = new Date().toISOString();
    const doc = {
      _id:         generateId(),
      projectId:   (data.projectId || '').toUpperCase(),
      name:        data.name,
      brand:       data.brand || null,
      description: data.description || null,
      startDate:   data.startDate,
      endDate:     data.endDate,
      managedBy:   data.managedBy ? String(data.managedBy) : null,
      isActive:    data.isActive !== false,
      catalogue:   data.catalogue || [],
      createdAt:   now,
      updatedAt:   now,
    };
    const all = await readCollection(COL);
    all.push(doc);
    await writeCollection(COL, all);
    return new ProjectDoc(doc);
  },

  async deleteMany(filter = {}) {
    const all  = await readCollection(COL);
    const keep = all.filter(d => !matches(d, filter));
    await writeCollection(COL, keep);
    return { deletedCount: all.length - keep.length };
  },
};

module.exports = Project;
