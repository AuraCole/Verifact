'use strict';

const bcrypt = require('bcryptjs');
const { generateId, readCollection, writeCollection, matches, Query } = require('../config/fileStore');

const COL = 'users';

/* ─── Document wrapper ────────────────────────────────────────────── */
class UserDoc {
  constructor(data) { Object.assign(this, data); }

  async verifyPassword(plain) {
    return bcrypt.compare(plain, this.passwordHash || '');
  }
  async verifySupervisorPin(plain) {
    if (!this.supervisorPinHash) return false;
    return bcrypt.compare(String(plain), this.supervisorPinHash);
  }
  async save() {
    this.updatedAt = new Date().toISOString();
    const all = await readCollection(COL);
    const idx = all.findIndex(d => d._id === this._id);
    const raw = { ...this };
    if (idx >= 0) all[idx] = raw; else all.push(raw);
    await writeCollection(COL, all);
    return this;
  }
  toJSON() {
    const obj = { ...this };
    delete obj.passwordHash;
    delete obj.supervisorPinHash;
    delete obj.__v;
    return obj;
  }
}

/* ─── Static helpers ─────────────────────────────────────────────── */
async function hashPassword(plain) {
  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '12', 10);
  return bcrypt.hash(plain, rounds);
}
async function hashPin(plain) {
  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '12', 10);
  return bcrypt.hash(String(plain), rounds);
}

function wrap(raw) { return raw ? new UserDoc(raw) : null; }

/* ─── Model API ──────────────────────────────────────────────────── */
const User = {
  hashPassword,
  hashPin,

  findOne(filter) {
    const p = readCollection(COL).then(all => wrap(all.find(d => matches(d, filter)) ?? null));
    return new Query(p, true);
  },

  findById(id) {
    return User.findOne({ _id: String(id) });
  },

  find(filter = {}) {
    const p = readCollection(COL).then(all =>
      all.filter(d => matches(d, filter)).map(wrap)
    );
    return new Query(p, false);
  },

  async countDocuments(filter = {}) {
    const all = await readCollection(COL);
    return all.filter(d => matches(d, filter)).length;
  },

  async create(data) {
    const rounds = parseInt(process.env.BCRYPT_ROUNDS || '12', 10);
    const now = new Date().toISOString();
    const doc = {
      _id:                  generateId(),
      promoterId:           (data.promoterId || '').toUpperCase(),
      name:                 data.name,
      phone:                data.phone,
      role:                 data.role || 'promoter',
      passwordHash:         data.passwordHash,
      supervisorPinHash:    data.supervisorPinHash || null,
      isActive:             data.isActive !== false,
      activeDeviceId:       null,
      activeDeviceLockedAt: null,
      lastLoginAt:          null,
      lastLoginIp:          null,
      createdAt:            now,
      updatedAt:            now,
    };
    const all = await readCollection(COL);
    all.push(doc);
    await writeCollection(COL, all);
    return new UserDoc(doc);
  },

  async findByIdAndUpdate(id, update) {
    const all = await readCollection(COL);
    const idx = all.findIndex(d => d._id === String(id));
    if (idx < 0) return null;
    Object.assign(all[idx], update, { updatedAt: new Date().toISOString() });
    await writeCollection(COL, all);
    return new UserDoc(all[idx]);
  },

  async deleteMany(filter = {}) {
    const all  = await readCollection(COL);
    const keep = all.filter(d => !matches(d, filter));
    await writeCollection(COL, keep);
    return { deletedCount: all.length - keep.length };
  },
};

module.exports = User;
