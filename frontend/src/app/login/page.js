'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function LoginPage() {
  const [promoterId, setPromoterId] = useState('');
  const [password, setPassword]     = useState('');
  const [error, setError]           = useState('');
  const [loading, setLoading]       = useState(false);
  const { login } = useAuth();
  const router    = useRouter();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(promoterId.toUpperCase(), password);
      if (user.role === 'admin' || user.role === 'brand_manager') {
        router.push('/dashboard');
      } else {
        router.push('/promoter');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="glass-card login-card fade-in">
        <div className="login-logo">
          <div className="login-logo-icon">✔</div>
          <div>
            <div className="login-logo-name">Veri<span>Fakt</span></div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: 1 }}>FIELD VERIFICATION</div>
          </div>
        </div>

        <h1 className="login-heading">Welcome back</h1>
        <p className="login-subheading">Sign in to your account to continue.</p>

        {error && <div className="alert alert-error" style={{ marginBottom: 20 }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="promoterId">Promoter ID</label>
            <input
              id="promoterId"
              className="input-field"
              type="text"
              placeholder="e.g. ADM-001, PRO-001"
              value={promoterId}
              onChange={e => setPromoterId(e.target.value)}
              required
              autoComplete="username"
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              id="password"
              className="input-field"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>
          <button
            id="login-submit-btn"
            className="btn btn-primary"
            type="submit"
            disabled={loading}
            style={{ width: '100%', justifyContent: 'center', marginTop: 8, padding: '14px 0' }}
          >
            {loading ? <><span className="animate-pulse">Signing in</span>…</> : 'Sign In →'}
          </button>
        </form>

        <div style={{ marginTop: 28, padding: '16px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.8 }}>
          <strong style={{ color: 'var(--text-secondary)' }}>Demo Credentials</strong><br />
          Admin: <code>ADM-001</code> / <code>Admin@1234</code><br />
          Promoter: <code>PRO-001</code> / <code>Promoter@1234</code>
        </div>
      </div>
    </div>
  );
}
