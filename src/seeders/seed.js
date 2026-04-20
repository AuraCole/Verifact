'use strict';

/**
 * VeriFakt — Development Seed Script
 *
 * Creates:
 *   - 1 Admin
 *   - 1 Brand Manager
 *   - 2 Supervisors (each with a 4-digit PIN)
 *   - 4 Promoters
 *   - 1 Project (with a 4-item catalogue)
 *   - 2 Market Zones (Lagos)
 *   - 4 Assignments (one per promoter, today's date)
 *
 * Run: npm run seed
 */

require('dotenv').config();

const User       = require('../models/User');
const Project    = require('../models/Project');
const MarketZone = require('../models/MarketZone');
const Assignment = require('../models/Assignment');
const { initFileStore } = require('../config/fileStore');

/* ─── Seed data ────────────────────────────────────────────────────── */

const USERS = [
  {
    promoterId: 'ADM-001',
    name:       'System Administrator',
    phone:      '08000000001',
    role:       'admin',
    password:   'Admin@1234',
  },
  {
    promoterId: 'BRM-001',
    name:       'Joshua Eworitsemogha',
    phone:      '08000000002',
    role:       'brand_manager',
    password:   'Brand@1234',
  },
  {
    promoterId: 'SUP-001',
    name:       'Chidi Okafor',
    phone:      '08011111111',
    role:       'supervisor',
    password:   'Supervisor@1234',
    supervisorPin: '1234',
  },
  {
    promoterId: 'SUP-002',
    name:       'Amaka Nwosu',
    phone:      '08022222222',
    role:       'supervisor',
    password:   'Supervisor@1234',
    supervisorPin: '5678',
  },
  {
    promoterId: 'PRO-001',
    name:       'Emeka Eze',
    phone:      '08033333333',
    role:       'promoter',
    password:   'Promoter@1234',
  },
  {
    promoterId: 'PRO-002',
    name:       'Fatima Bello',
    phone:      '08044444444',
    role:       'promoter',
    password:   'Promoter@1234',
  },
  {
    promoterId: 'PRO-003',
    name:       'Tunde Adeyemi',
    phone:      '08055555555',
    role:       'promoter',
    password:   'Promoter@1234',
  },
  {
    promoterId: 'PRO-004',
    name:       'Ngozi Ibe',
    phone:      '08066666666',
    role:       'promoter',
    password:   'Promoter@1234',
  },
];

const PROJECT_SEED = {
  projectId:   'PRJ-LAGOSQ22026',
  name:        'Lagos Q2 2026 Field Activation',
  brand:       'VeriBrand',
  description: 'Q2 field marketing activation across Lagos Island and Mainland markets.',
  startDate:   new Date('2026-04-01'),
  endDate:     new Date('2026-06-30'),
  catalogue: [
    { itemId: 'PROD-SACHET-200ML', name: 'Sachet Water 200ml (Pack)', category: 'sales',  unit: 'pack' },
    { itemId: 'PROD-BOTTLE-500ML', name: 'Bottle Water 500ml',         category: 'sales',  unit: 'bottle' },
    { itemId: 'RWRD-CAP',          name: 'Branded Cap',                 category: 'reward', unit: 'piece' },
    { itemId: 'RWRD-BAG',          name: 'Branded Tote Bag',            category: 'reward', unit: 'piece' },
  ],
};

// Lagos Island & Mainland centre coordinates
const ZONES_SEED = [
  {
    zoneId:       'MKT-LAGOS-001',
    name:         'Balogun Market — Lagos Island',
    state:        'Lagos',
    city:         'Lagos Island',
    lat:           6.4541,
    lng:           3.3947,
    radiusMeters:  500,
  },
  {
    zoneId:       'MKT-LAGOS-002',
    name:         'Oyingbo Market — Lagos Mainland',
    state:        'Lagos',
    city:         'Ebute-Metta',
    lat:           6.4698,
    lng:           3.3894,
    radiusMeters:  500,
  },
];

/* ─── Seed runner ──────────────────────────────────────────────────── */

async function seed() {
  try {
    await initFileStore(['users', 'projects', 'marketzones', 'assignments']);
    console.log('\n🌱  Starting seed...\n');

    // Clear existing seed data
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      MarketZone.deleteMany({}),
      Assignment.deleteMany({}),
    ]);
    console.log('🗑   Cleared existing data.');

    // ── Create users ──────────────────────────────────────────────
    const createdUsers = {};
    for (const u of USERS) {
      const passwordHash = await User.hashPassword(u.password);
      let supervisorPinHash;
      if (u.supervisorPin) {
        supervisorPinHash = await User.hashPin(u.supervisorPin);
      }

      const user = await User.create({
        promoterId:       u.promoterId,
        name:             u.name,
        phone:            u.phone,
        role:             u.role,
        passwordHash,
        supervisorPinHash,
      });

      createdUsers[u.promoterId] = user;
      console.log(`✅  Created ${u.role.padEnd(14)} → ${u.promoterId} (password: ${u.password}${u.supervisorPin ? `, PIN: ${u.supervisorPin}` : ''})`);
    }

    // ── Create project ────────────────────────────────────────────
    const project = await Project.create({
      ...PROJECT_SEED,
      managedBy: createdUsers['BRM-001']._id,
    });
    console.log(`\n✅  Created project       → ${project.projectId}`);

    // ── Create zones ──────────────────────────────────────────────
    const createdZones = {};
    for (const z of ZONES_SEED) {
      const zone = await MarketZone.create({
        zoneId:       z.zoneId,
        name:         z.name,
        state:        z.state,
        city:         z.city,
        center:       { type: 'Point', coordinates: [z.lng, z.lat] },
        radiusMeters: z.radiusMeters,
        projectId:    project._id,
      });
      createdZones[z.zoneId] = zone;
      console.log(`✅  Created market zone   → ${zone.zoneId} (${zone.name})`);
    }

    // ── Create assignments (today) ────────────────────────────────
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const assignmentDefs = [
      { promoter: 'PRO-001', supervisor: 'SUP-001', zone: 'MKT-LAGOS-001' },
      { promoter: 'PRO-002', supervisor: 'SUP-001', zone: 'MKT-LAGOS-001' },
      { promoter: 'PRO-003', supervisor: 'SUP-002', zone: 'MKT-LAGOS-002' },
      { promoter: 'PRO-004', supervisor: 'SUP-002', zone: 'MKT-LAGOS-002' },
    ];

    for (const def of assignmentDefs) {
      const assignment = await Assignment.create({
        promoter:   createdUsers[def.promoter]._id,
        supervisor: createdUsers[def.supervisor]._id,
        marketZone: createdZones[def.zone]._id,
        project:    project._id,
        shiftDate:  today,
        status:     'pending',
      });
      console.log(`✅  Created assignment    → ${def.promoter} @ ${def.zone}`);
    }

    console.log(`
╔══════════════════════════════════════════════════════════╗
║                  Seed Complete ✅                        ║
╠══════════════════════════════════════════════════════════╣
║  Admin        : ADM-001  / Admin@1234                   ║
║  Brand Mgr    : BRM-001  / Brand@1234                   ║
║  Supervisor 1 : SUP-001  / Supervisor@1234  PIN: 1234   ║
║  Supervisor 2 : SUP-002  / Supervisor@1234  PIN: 5678   ║
║  Promoter 1   : PRO-001  / Promoter@1234                ║
║  Promoter 2   : PRO-002  / Promoter@1234                ║
║  Promoter 3   : PRO-003  / Promoter@1234                ║
║  Promoter 4   : PRO-004  / Promoter@1234                ║
╚══════════════════════════════════════════════════════════╝
`);
  } catch (err) {
    console.error('❌  Seed failed:', err);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

seed();
