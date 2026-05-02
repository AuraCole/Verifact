'use strict';

const Assignment = require('../models/Assignment');
const { parse } = require('json2csv');

/**
 * Get aggregated dashboard statistics.
 */
async function getCampaignStats() {
  const assignments = await Assignment.find({});

  let totalEngagements = 0;
  let flaggedEngagements = 0;
  let totalStockAllocated = 0;
  let totalStockIssued = 0;
  let syncPending = 0;

  assignments.forEach(assignment => {
    // Stock stats
    if (assignment.stockList && assignment.stockList.length > 0) {
      assignment.stockList.forEach(stock => {
        totalStockAllocated += (stock.allocatedQty || 0);
        totalStockIssued += (stock.issuedQty || 0);
      });
    }

    // Engagement stats
    if (assignment.engagements && assignment.engagements.length > 0) {
      assignment.engagements.forEach(eng => {
        totalEngagements++;
        if (eng.isFlagged) flaggedEngagements++;
        if (eng.status === 'pending_sync') syncPending++;
      });
    }
  });

  return {
    totalEngagements,
    flaggedEngagements,
    syncPending,
    totalStockAllocated,
    totalStockIssued,
    utilizationRate: totalStockAllocated > 0 ? ((totalStockIssued / totalStockAllocated) * 100).toFixed(2) + '%' : '0%'
  };
}

/**
 * Fetch a flattened list of engagements across assignments.
 */
async function getAllEngagements(filters = {}) {
  // Populate assignment fields to get context (like zone, promoter)
  const assignments = await Assignment.find({})
    .populate('promoter', 'promoterId name')
    .populate('marketZone', 'zoneId name');

  let allEngagements = [];

  assignments.forEach(assignment => {
    if (assignment.engagements && assignment.engagements.length > 0) {
      assignment.engagements.forEach(eng => {
        // Apply filters
        if (filters.promoterId && assignment.promoter && assignment.promoter.promoterId !== filters.promoterId) return;
        if (filters.isFlagged && eng.isFlagged !== (filters.isFlagged === 'true')) return;
        
        allEngagements.push({
          assignmentId: assignment._id,
          promoterId: assignment.promoter ? assignment.promoter.promoterId : 'Unknown',
          promoterName: assignment.promoter ? assignment.promoter.name : 'Unknown',
          zone: assignment.marketZone ? assignment.marketZone.name : 'Unknown',
          shiftDate: assignment.shiftDate,
          customerName: eng.customerName,
          customerPhone: eng.customerPhone,
          salesItem: eng.salesItem || 'N/A',
          salesQty: eng.salesQty || 0,
          rewardItem: eng.rewardItem,
          rewardQty: eng.rewardQty || 0,
          isFlagged: !!eng.isFlagged,
          flagReason: eng.flagReason || '',
          gpsVarianceMeters: eng.gpsVarianceMeters || 0,
          photoUrl: eng.photoUrl || '',
          status: eng.status,
          createdAt: eng.clientCreatedAt || eng.createdAt
        });
      });
    }
  });

  // Sort descending by date
  allEngagements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return allEngagements;
}

/**
 * Generate CSV for engagements.
 */
async function exportEngagementsToCSV(filters = {}) {
  const engagements = await getAllEngagements(filters);

  if (engagements.length === 0) {
    return '';
  }

  const fields = [
    'promoterId', 'promoterName', 'zone', 'shiftDate', 
    'customerName', 'customerPhone', 'salesItem', 'salesQty', 
    'rewardItem', 'rewardQty', 'isFlagged', 'flagReason', 
    'gpsVarianceMeters', 'photoUrl', 'status', 'createdAt'
  ];

  const csv = parse(engagements, { fields });
  return csv;
}

module.exports = {
  getCampaignStats,
  getAllEngagements,
  exportEngagementsToCSV
};
