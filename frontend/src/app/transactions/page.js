'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, apiFetch } from '@/context/AuthContext';
import Sidebar from '@/components/Sidebar';

export default function TransactionsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [engagements, setEngagements] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [search, setSearch]     = useState('');
  const [flagFilter, setFlagFilter] = useState('all');

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.role !== 'admin' && user.role !== 'brand_manager') { router.push('/promoter'); return; }
    load();
  }, [user, loading]);

  async function load() {
    setDataLoading(true);
    try {
      const res = await apiFetch('/admin/engagements');
      setEngagements(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setDataLoading(false);
    }
  }

  const filtered = engagements.filter(e => {
    const matchSearch = !search || 
      e.customerName?.toLowerCase().includes(search.toLowerCase()) ||
      e.customerPhone?.includes(search) ||
      e.promoterId?.toLowerCase().includes(search.toLowerCase());
    const matchFlag = flagFilter === 'all' ? true : flagFilter === 'flagged' ? e.isFlagged : !e.isFlagged;
    return matchSearch && matchFlag;
  });

  if (loading || dataLoading) {
    return (
      <div className="app-shell">
        <Sidebar />
        <div className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-content">
        <header className="top-header">
          <div>
            <div className="header-title">Transactions</div>
            <div className="header-subtitle">{filtered.length} record(s) found</div>
          </div>
          <div className="header-right">
            <a
              id="export-transactions-btn"
              href="http://localhost:5000/api/v1/admin/engagements/export"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost"
              style={{ fontSize: 13 }}
            >
              ⬇ Export CSV
            </a>
          </div>
        </header>

        <div className="page-content">
          <div className="glass-card table-card">
            <div className="table-header">
              <div className="table-title">All Engagements</div>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <input
                  id="transactions-search"
                  className="input-field"
                  style={{ width: 240 }}
                  placeholder="🔍 Search name, phone, promoter…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
                <select
                  id="transactions-flag-filter"
                  className="input-field"
                  style={{ width: 150 }}
                  value={flagFilter}
                  onChange={e => setFlagFilter(e.target.value)}
                >
                  <option value="all">All Records</option>
                  <option value="flagged">Flagged Only</option>
                  <option value="clean">Clean Only</option>
                </select>
                <button id="transactions-refresh-btn" className="btn btn-ghost" onClick={load} style={{ fontSize: 13 }}>↻</button>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📭</div>
                <div className="empty-state-text">No transactions found matching your filters</div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Promoter</th>
                      <th>Zone</th>
                      <th>Shift Date</th>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th>Sales Item</th>
                      <th>Reward</th>
                      <th>GPS Var (m)</th>
                      <th>Status</th>
                      <th>Photo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((e, i) => (
                      <tr key={i} style={{ background: e.isFlagged ? 'rgba(239,68,68,0.04)' : undefined }}>
                        <td>
                          <strong>{e.promoterId}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{e.promoterName}</div>
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>{e.zone}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {e.shiftDate ? new Date(e.shiftDate).toLocaleDateString() : '—'}
                        </td>
                        <td>{e.customerName}</td>
                        <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{e.customerPhone}</td>
                        <td style={{ fontSize: 13 }}>{e.salesItem || '—'} ×{e.salesQty || 0}</td>
                        <td style={{ fontSize: 13 }}>{e.rewardItem} ×{e.rewardQty}</td>
                        <td style={{ fontSize: 13, color: e.gpsVarianceMeters > 500 ? 'var(--accent-red)' : 'var(--accent-green)' }}>
                          {e.gpsVarianceMeters ?? '—'}
                        </td>
                        <td>
                          {e.isFlagged ? (
                            <span className="badge badge-red" title={e.flagReason}>🚩 Flagged</span>
                          ) : (
                            <span className="badge badge-green">✔ Clean</span>
                          )}
                        </td>
                        <td>
                          {e.photoUrl ? (
                            <a href={e.photoUrl} target="_blank" rel="noopener noreferrer" className="badge badge-blue">📷 View</a>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
