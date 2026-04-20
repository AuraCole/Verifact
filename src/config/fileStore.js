'use strict';

const fs      = require('fs').promises;
const path    = require('path');
const crypto  = require('crypto');

const DATA_DIR = path.join(process.cwd(), 'data');

/* ─── ID generation ─────────────────────────────────── */
const generateId = () => crypto.randomUUID();

/* ─── File I/O ──────────────────────────────────────── */
async function readCollection(name) {
  const file = path.join(DATA_DIR, `${name}.json`);
  try {
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeCollection(name, docs) {
  const file = path.join(DATA_DIR, `${name}.json`);
  await fs.writeFile(file, JSON.stringify(docs, null, 2), 'utf8');
}

/* ─── Filter engine ─────────────────────────────────── */
function matchValue(docVal, condition) {
  if (condition === null) return docVal == null;
  if (typeof condition !== 'object' || Array.isArray(condition)) {
    return String(docVal) === String(condition);
  }

  if ('$gte' in condition || '$lte' in condition || '$gt' in condition || '$lt' in condition) {
    const d = new Date(docVal);
    if (condition.$gte && d < new Date(condition.$gte)) return false;
    if (condition.$lte && d > new Date(condition.$lte)) return false;
    if (condition.$gt  && d <= new Date(condition.$gt))  return false;
    if (condition.$lt  && d >= new Date(condition.$lt))  return false;
    return true;
  }
  if ('$regex' in condition) {
    const rx = new RegExp(condition.$regex, condition.$options || '');
    return rx.test(docVal);
  }
  if ('$in' in condition) {
    return condition.$in.map(String).includes(String(docVal));
  }
  if ('$ne' in condition) {
    return String(docVal) !== String(condition.$ne);
  }
  return JSON.stringify(docVal) === JSON.stringify(condition);
}

function matches(doc, filter) {
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or')  { if (!val.some(f => matches(doc, f)))  return false; continue; }
    if (key === '$and') { if (!val.every(f => matches(doc, f))) return false; continue; }
    if (!matchValue(doc[key], val)) return false;
  }
  return true;
}

/* ─── Sorting ───────────────────────────────────────── */
function applySort(docs, sortSpec) {
  if (!sortSpec) return docs;
  const entries = Object.entries(sortSpec);
  return [...docs].sort((a, b) => {
    for (const [key, dir] of entries) {
      const av = a[key], bv = b[key];
      if (av < bv) return dir === 1 ? -1 : 1;
      if (av > bv) return dir === 1 ?  1 : -1;
    }
    return 0;
  });
}

/* ─── Populate helper ───────────────────────────────── */
const MODEL_COLLECTION = {
  promoter:   'users',
  supervisor: 'users',
  managedBy:  'users',
  marketZone: 'marketzones',
  project:    'projects',
};

async function populateDoc(doc, field, selectFields) {
  if (!doc || !doc[field]) return doc;
  const collName = MODEL_COLLECTION[field];
  if (!collName) return doc;

  const all  = await readCollection(collName);
  const ref  = String(doc[field]);
  const found = all.find(d => d._id === ref);
  if (!found) return doc;

  // Apply field selection (strip unneeded keys)
  let result = { ...found };
  if (selectFields) {
    const allowed = selectFields.split(' ').filter(Boolean);
    result = Object.fromEntries(
      Object.entries(result).filter(([k]) => allowed.includes(k) || k === '_id')
    );
  }
  delete result.passwordHash;
  delete result.supervisorPinHash;

  return { ...doc, [field]: result };
}

/* ─── Query builder ─────────────────────────────────── */
class Query {
  constructor(data, isSingle = false) {
    // data is a promise or array/object
    this._dataPromise = Promise.resolve(data);
    this._isSingle    = isSingle;
    this._populates   = [];
    this._sortSpec    = null;
    this._skipN       = 0;
    this._limitN      = null;
  }

  select()              { return this; }             // no-op — all fields available
  sort(spec)            { this._sortSpec = spec; return this; }
  skip(n)               { this._skipN  = n;     return this; }
  limit(n)              { this._limitN = n;     return this; }
  populate(field, sel)  { this._populates.push({ field, sel }); return this; }

  async _resolve() {
    let data = await this._dataPromise;

    // Populate
    for (const { field, sel } of this._populates) {
      if (this._isSingle) {
        data = await populateDoc(data, field, sel);
      } else if (Array.isArray(data)) {
        data = await Promise.all(data.map(d => populateDoc(d, field, sel)));
      }
    }

    if (!this._isSingle) {
      data = applySort(data, this._sortSpec);
      if (this._skipN)  data = data.slice(this._skipN);
      if (this._limitN) data = data.slice(0, this._limitN);
    }

    return data;
  }

  then(res, rej) { return this._resolve().then(res, rej); }
  catch(rej)     { return this._resolve().catch(rej); }
}

/* ─── Store initialisation ──────────────────────────── */
async function initFileStore(collections = []) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  for (const name of collections) {
    const file = path.join(DATA_DIR, `${name}.json`);
    try { await fs.access(file); }
    catch { await fs.writeFile(file, '[]', 'utf8'); }
  }
  console.log(`✅  File store ready → ${DATA_DIR}`);
}

module.exports = {
  generateId,
  readCollection,
  writeCollection,
  matches,
  applySort,
  Query,
  initFileStore,
};
