'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, apiFetch } from '@/context/AuthContext';

const STEPS = ['check-in', 'lock-stock', 'otp', 'engagement', 'done'];

export default function PromoterPage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  const [step, setStep]           = useState(0);
  const [assignment, setAssignment] = useState(null);
  const [error, setError]         = useState('');
  const [info, setInfo]           = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Check-in state
  const [gpsStatus, setGpsStatus] = useState('idle'); // idle | loading | ok | error
  const [coords, setCoords]       = useState(null);

  // Lock stock state
  const [supervisorId, setSupervisorId]   = useState('');
  const [supervisorPin, setSupervisorPin] = useState('');
  const [stockList, setStockList]         = useState([
    { itemId: 'PROD-WATER', itemName: 'Water 50cl', category: 'sales', allocatedQty: 100 },
    { itemId: 'RWRD-CAP',   itemName: 'Branded Cap', category: 'reward', allocatedQty: 50 },
  ]);

  // OTP state
  const [customerPhone, setCustomerPhone] = useState('');
  const [otpCode, setOtpCode]             = useState('');
  const [otpSent, setOtpSent]             = useState(false);

  // Engagement state
  const [engData, setEngData] = useState({
    customerName: '', customerPhone: '', salesItem: 'PROD-WATER', salesQty: 1,
    rewardItem: 'RWRD-CAP', rewardQty: 1,
  });
  const [photoFile, setPhotoFile]     = useState(null);
  const [uploadedUrl, setUploadedUrl] = useState('');

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.role === 'admin' || user.role === 'brand_manager') { router.push('/dashboard'); return; }
    loadAssignment();
  }, [user, loading]);

  async function loadAssignment() {
    try {
      const res = await apiFetch('/assignments/today');
      setAssignment(res.data);
      if (res.data.checkInAt)     setStep(1);
      if (res.data.stockLockedAt) setStep(2);
    } catch(err) {
      setError('No assignment found for today. Contact your supervisor.');
    }
  }

  function clear() { setError(''); setInfo(''); }

  /* ─── Step 0: GPS Check-in ─── */
  async function handleCheckIn() {
    clear(); setGpsStatus('loading');
    try {
      const pos = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 })
      );
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      setCoords({ lat, lng });
      setGpsStatus('ok');
      setSubmitting(true);
      await apiFetch(`/assignments/${assignment._id}/check-in`, {
        method: 'POST',
        body: JSON.stringify({ lat, lng, accuracyMeters: accuracy }),
      });
      setInfo('Check-in successful! You are within the market zone.');
      setStep(1);
    } catch(err) {
      setGpsStatus('error');
      setError(err.message || 'GPS check failed. Ensure you are within the market zone.');
    } finally { setSubmitting(false); }
  }

  /* ─── Step 1: Lock Stock ─── */
  async function handleLockStock(e) {
    e.preventDefault(); clear(); setSubmitting(true);
    try {
      await apiFetch(`/assignments/${assignment._id}/lock-stock`, {
        method: 'POST',
        body: JSON.stringify({ supervisorId, supervisorPin, stockList }),
      });
      setInfo('Stock locked successfully!');
      setStep(2);
    } catch(err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  /* ─── Step 2: OTP ─── */
  async function handleSendOtp() {
    clear(); setSubmitting(true);
    try {
      await apiFetch('/otp/send', { method:'POST', body: JSON.stringify({ phone: customerPhone }) });
      setOtpSent(true);
      setInfo(`OTP sent to ${customerPhone}. Ask customer for the code.`);
    } catch(err) { setError(err.message); }
    finally { setSubmitting(false); }
  }
  async function handleVerifyOtp() {
    clear(); setSubmitting(true);
    try {
      await apiFetch('/otp/verify', { method:'POST', body: JSON.stringify({ phone: customerPhone, code: otpCode }) });
      setInfo('OTP verified! Proceed to record the engagement.');
      setEngData(p => ({ ...p, customerPhone }));
      setStep(3);
    } catch(err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  /* ─── Step 3: Upload Photo + Record Engagement ─── */
  async function handleUploadPhoto() {
    if (!photoFile) return;
    const formData = new FormData();
    formData.append('photo', photoFile);
    const token = localStorage.getItem('vf_token');
    const res = await fetch('http://localhost:5000/api/v1/upload/photo', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}`, 'X-Device-ID': 'web-promoter-001' },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    setUploadedUrl(data.data.url);
    setInfo('Photo uploaded!');
  }

  async function handleSubmitEngagement(e) {
    e.preventDefault(); clear(); setSubmitting(true);
    try {
      if (photoFile && !uploadedUrl) await handleUploadPhoto();
      const pos = coords || { lat: 6.4541, lng: 3.3947 };
      await apiFetch(`/assignments/${assignment._id}/engagements`, {
        method: 'POST',
        body: JSON.stringify({
          transactionId: 'web-' + Date.now(),
          ...engData,
          gps: pos,
          ...(uploadedUrl ? { photoUrl: uploadedUrl } : {}),
        }),
      });
      setStep(4);
    } catch(err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  if (loading) {
    return (
      <div className="promoter-shell" style={{ alignItems:'center', justifyContent:'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="promoter-shell">
      <div className="promoter-header">
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ width:32, height:32, background:'linear-gradient(135deg,#3b82f6,#8b5cf6)', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:14 }}>V</div>
          <div style={{ fontWeight:700, letterSpacing:-0.5 }}>VeriFakt</div>
        </div>
        <div style={{ fontSize:14, color:'var(--text-secondary)' }}>{user?.name}</div>
        <button className="btn btn-ghost" style={{ fontSize:13 }} onClick={logout}>Sign Out</button>
      </div>

      {/* Step dots */}
      <div className="step-indicator">
        {['GPS', 'Stock', 'OTP', 'Record', '✔'].map((s, i) => (
          <div key={s} style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div className={`step-dot ${i === step ? 'active' : i < step ? 'done' : ''}`} title={s} />
            {i < 4 && <div style={{ width:20, height:1, background:'var(--glass-border)' }} />}
          </div>
        ))}
      </div>

      <div className="promoter-body">
        {error && <div className="alert alert-error" style={{ marginBottom:16 }}>{error}</div>}
        {info  && <div className="alert alert-info"  style={{ marginBottom:16 }}>{info}</div>}

        {/* STEP 0: CHECK-IN */}
        {step === 0 && (
          <div className="glass-card step-card fade-in">
            <div className="step-title">📍 GPS Check-in</div>
            <div className="step-subtitle">
              {assignment
                ? `You are assigned to ${assignment.marketZone?.name || 'your market zone'}. You must be within ${assignment.marketZone?.radiusMeters || 500}m to check in.`
                : 'Loading your assignment…'
              }
            </div>
            {gpsStatus === 'ok' && coords && (
              <div className="alert alert-success" style={{ marginBottom:16 }}>
                📍 Location acquired: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </div>
            )}
            <button
              id="checkin-btn"
              className="btn btn-primary"
              style={{ width:'100%', justifyContent:'center', padding:'14px 0' }}
              onClick={handleCheckIn}
              disabled={submitting || gpsStatus === 'loading' || !assignment}
            >
              {gpsStatus === 'loading' ? '🔄 Getting GPS…' : submitting ? 'Checking in…' : '📍 Check In Now'}
            </button>
          </div>
        )}

        {/* STEP 1: LOCK STOCK */}
        {step === 1 && (
          <div className="glass-card step-card fade-in">
            <div className="step-title">🔒 Lock Stock</div>
            <div className="step-subtitle">Ask your supervisor to enter their ID and PIN to confirm your starting stock.</div>
            <form onSubmit={handleLockStock}>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-id">Supervisor ID</label>
                <input id="sup-id" className="input-field" placeholder="e.g. SUP-001" value={supervisorId} onChange={e => setSupervisorId(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-pin">Supervisor PIN</label>
                <input id="sup-pin" className="input-field otp-input" type="password" maxLength={4} placeholder="• • • •" value={supervisorPin} onChange={e => setSupervisorPin(e.target.value)} required />
              </div>
              <button id="lock-stock-btn" className="btn btn-primary" type="submit" disabled={submitting} style={{ width:'100%', justifyContent:'center', padding:'14px 0' }}>
                {submitting ? 'Locking…' : '🔒 Lock Stock'}
              </button>
            </form>
          </div>
        )}

        {/* STEP 2: OTP */}
        {step === 2 && (
          <div className="glass-card step-card fade-in">
            <div className="step-title">📱 Customer OTP</div>
            <div className="step-subtitle">Enter the customer's phone number to send them a one-time code.</div>
            <div className="form-group">
              <label className="form-label" htmlFor="cust-phone">Customer Phone</label>
              <input id="cust-phone" className="input-field" type="tel" placeholder="08099887766" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
            </div>
            {!otpSent ? (
              <button id="send-otp-btn" className="btn btn-primary" style={{ width:'100%', justifyContent:'center', padding:'14px 0' }} onClick={handleSendOtp} disabled={submitting || !customerPhone}>
                {submitting ? 'Sending…' : '📤 Send OTP'}
              </button>
            ) : (
              <>
                <div className="form-group" style={{ marginTop:16 }}>
                  <label className="form-label" htmlFor="otp-code">Enter OTP Code</label>
                  <input id="otp-code" className="input-field otp-input" type="text" maxLength={4} placeholder="_ _ _ _" value={otpCode} onChange={e => setOtpCode(e.target.value)} />
                </div>
                <div style={{ display:'flex', gap:12 }}>
                  <button id="verify-otp-btn" className="btn btn-primary" style={{ flex:1, justifyContent:'center', padding:'14px 0' }} onClick={handleVerifyOtp} disabled={submitting || otpCode.length < 4}>
                    {submitting ? 'Verifying…' : '✔ Verify OTP'}
                  </button>
                  <button id="resend-otp-btn" className="btn btn-ghost" onClick={() => setOtpSent(false)}>Resend</button>
                </div>
              </>
            )}
          </div>
        )}

        {/* STEP 3: ENGAGEMENT */}
        {step === 3 && (
          <div className="glass-card step-card fade-in">
            <div className="step-title">📝 Record Sale</div>
            <div className="step-subtitle">Enter the customer details and products distributed.</div>
            <form onSubmit={handleSubmitEngagement}>
              <div className="form-group">
                <label className="form-label" htmlFor="eng-name">Customer Name</label>
                <input id="eng-name" className="input-field" placeholder="Full name" value={engData.customerName} onChange={e => setEngData(p => ({ ...p, customerName: e.target.value }))} required />
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
                <div className="form-group">
                  <label className="form-label">Sales Qty</label>
                  <input className="input-field" type="number" min={1} value={engData.salesQty} onChange={e => setEngData(p => ({ ...p, salesQty: parseInt(e.target.value) }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Reward Qty</label>
                  <input className="input-field" type="number" min={1} value={engData.rewardQty} onChange={e => setEngData(p => ({ ...p, rewardQty: parseInt(e.target.value) }))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="eng-photo">📷 Customer Photo</label>
                <input id="eng-photo" className="input-field" type="file" accept="image/*" capture="environment"
                  onChange={e => setPhotoFile(e.target.files?.[0] || null)} style={{ paddingTop:8 }} />
                {uploadedUrl && <div style={{ fontSize:12, color:'var(--accent-green)', marginTop:6 }}>✔ Photo uploaded</div>}
              </div>
              <button id="submit-engagement-btn" className="btn btn-success" type="submit" disabled={submitting} style={{ width:'100%', justifyContent:'center', padding:'14px 0', marginTop:8 }}>
                {submitting ? 'Submitting…' : '✔ Submit Engagement'}
              </button>
            </form>
          </div>
        )}

        {/* STEP 4: DONE */}
        {step === 4 && (
          <div className="glass-card step-card fade-in" style={{ textAlign:'center' }}>
            <div style={{ fontSize:64, marginBottom:16 }}>🎉</div>
            <div className="step-title">Engagement Recorded!</div>
            <div className="step-subtitle">Transaction saved successfully and verified by the system.</div>
            <button className="btn btn-primary" style={{ marginTop:8 }} onClick={() => { setStep(2); clear(); setEngData(d => ({ ...d, customerName:'' })); setCustomerPhone(''); setOtpCode(''); setOtpSent(false); setPhotoFile(null); setUploadedUrl(''); }}>
              ＋ New Customer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
