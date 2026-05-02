const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:5000/api/v1';
const DEVICE_ID = 'e2e-test-device-001';

async function request(endpoint, method = 'GET', body = null, token = null, deviceId = DEVICE_ID) {
  const headers = {
    'Content-Type': 'application/json',
    'X-Device-ID': deviceId,
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const config = { method, headers };
  if (body) config.body = JSON.stringify(body);

  const response = await fetch(`${BASE_URL}${endpoint}`, config);
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(`[${response.status}] ${data.message || JSON.stringify(data)}`);
  }
  return data;
}

async function runTests() {
  console.log('🚀 Starting End-to-End API Test Script...');
  let promoterToken, adminToken, assignmentId, otpCode;
  const testPhone = '08099887766';

  try {
    // 1. Login Promoter
    process.stdout.write('1. Logging in as Promoter (PRO-001)... ');
    const loginRes = await request('/auth/login', 'POST', { promoterId: 'PRO-001', password: 'Promoter@1234' });
    promoterToken = loginRes.data.token;
    console.log('✅ OK');

    // 2. Get Today's Assignment
    process.stdout.write('2. Fetching today\'s assignment... ');
    const assignRes = await request('/assignments/today', 'GET', null, promoterToken);
    assignmentId = assignRes.data._id;
    console.log('✅ OK (ID: ' + assignmentId + ')');

    // 3. Check-In
    process.stdout.write('3. Checking in at the market zone... ');
    // MKT-LAGOS-001 center is roughly [3.3947, 6.4541]
    await request(`/assignments/${assignmentId}/check-in`, 'POST', { lat: 6.4541, lng: 3.3947 }, promoterToken);
    console.log('✅ OK');

    // 4. Lock Stock
    process.stdout.write('4. Locking stock with Supervisor PIN... ');
    await request(`/assignments/${assignmentId}/lock-stock`, 'POST', {
      supervisorId: 'SUP-001',
      supervisorPin: '1234',
      stockList: [
        { itemId: 'PROD-WATER', itemName: 'Water', category: 'sales', allocatedQty: 100 },
        { itemId: 'RWRD-CAP', itemName: 'Cap', category: 'reward', allocatedQty: 50 }
      ]
    }, promoterToken);
    console.log('✅ OK');

    // 5. Send OTP
    process.stdout.write('5. Requesting OTP for customer... ');
    await request('/otp/send', 'POST', { phone: testPhone }, promoterToken);
    console.log('✅ OK');

    // 6. Extract OTP from local data store (since we don't have real SMS)
    process.stdout.write('6. Reading OTP from database... ');
    const otpsData = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/otps.json'), 'utf8'));
    const latestOtp = otpsData.filter(o => o.phone === testPhone).pop();
    otpCode = latestOtp.code;
    console.log(`✅ OK (Code: ${otpCode})`);

    // 7. Verify OTP
    process.stdout.write('7. Verifying OTP... ');
    await request('/otp/verify', 'POST', { phone: testPhone, code: otpCode }, promoterToken);
    console.log('✅ OK');

    // 8. Record Engagement
    process.stdout.write('8. Recording customer engagement... ');
    const txId1 = 'tx-' + Date.now();
    await request(`/assignments/${assignmentId}/engagements`, 'POST', {
      transactionId: txId1,
      customerName: 'Test Customer',
      customerPhone: testPhone,
      salesItem: 'PROD-WATER',
      salesQty: 2,
      rewardItem: 'RWRD-CAP',
      rewardQty: 1,
      gps: { lat: 6.4541, lng: 3.3947 }
    }, promoterToken);
    console.log('✅ OK');

    // 8.b Test Idempotency
    process.stdout.write('8.b Testing idempotency (re-sending same transaction)... ');
    const idempRes = await request(`/assignments/${assignmentId}/engagements`, 'POST', {
      transactionId: txId1,
      customerName: 'Test Customer',
      customerPhone: testPhone,
      salesItem: 'PROD-WATER',
      salesQty: 2,
      rewardItem: 'RWRD-CAP',
      rewardQty: 1,
      gps: { lat: 6.4541, lng: 3.3947 }
    }, promoterToken);
    if (!idempRes.data.idempotentReturn) {
      throw new Error('Did not return idempotently');
    }
    console.log('✅ OK');

    // 8.c Test Duplicate Phone Fraud
    process.stdout.write('8.c Testing duplicate phone fraud detection... ');
    // Request OTP again for same phone to bypass OTP check
    await request('/otp/send', 'POST', { phone: testPhone }, promoterToken);
    const otpsData2 = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/otps.json'), 'utf8'));
    const latestOtp2 = otpsData2.filter(o => o.phone === testPhone).pop();
    await request('/otp/verify', 'POST', { phone: testPhone, code: latestOtp2.code }, promoterToken);

    const dupPhoneRes = await request(`/assignments/${assignmentId}/engagements`, 'POST', {
      transactionId: 'tx-dup-' + Date.now(),
      customerName: 'Test Customer 2',
      customerPhone: testPhone, // Same phone!
      salesItem: 'PROD-WATER',
      salesQty: 1,
      rewardItem: 'RWRD-CAP',
      rewardQty: 1,
      gps: { lat: 6.4541, lng: 3.3947 }
    }, promoterToken);
    if (!dupPhoneRes.data.engagement.isFlagged || !dupPhoneRes.data.engagement.flagReason.includes('Duplicate phone')) {
      throw new Error('Duplicate phone was not flagged');
    }
    console.log('✅ OK (Flagged)');

    // 9. Bulk Sync
    process.stdout.write('9. Testing offline bulk sync... ');
    await request(`/assignments/${assignmentId}/sync-bulk`, 'POST', {
      engagements: [{
        customerName: 'Offline User',
        customerPhone: '08000000000', // This will fail OTP check, which is fine, we test it handles failures
        rewardItem: 'RWRD-CAP',
        rewardQty: 1,
        gps: { lat: 6.4541, lng: 3.3947 }
      }]
    }, promoterToken);
    console.log('✅ OK (Handled offline payload)');

    // 10. Login Admin
    process.stdout.write('10. Logging in as Admin (ADM-001)... ');
    const adminLoginRes = await request('/auth/login', 'POST', { promoterId: 'ADM-001', password: 'Admin@1234' }, null, 'admin-device-999');
    adminToken = adminLoginRes.data.token;
    console.log('✅ OK');

    // 11. Fetch Dashboard Stats
    process.stdout.write('11. Fetching dashboard stats... ');
    const statsRes = await request('/admin/dashboard/stats', 'GET', null, adminToken, 'admin-device-999');
    console.log('✅ OK');
    console.log('\n📊 Campaign Stats:');
    console.table(statsRes.data);

    console.log('\n🎉 All End-to-End Tests Passed Successfully!');
  } catch (error) {
    console.log('❌ FAILED');
    console.error('\nError Details:\n', error.message);
  }
}

runTests();
