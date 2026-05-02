'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Sidebar from '@/components/Sidebar';
import { apiFetch } from '@/context/AuthContext';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  ArcElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Legend, Filler);

function StatCard({ icon, label, value, color, suffix = '' }) {
  return (
    <div className={`glass-card stat-card ${color} fade-in`}>
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div className="stat-value">{value !== null && value !== undefined ? value + suffix : '—'}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stats, setStats]           = useState(null);
  const [engagements, setEngagements] = useState([]);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.role !== 'admin' && user.role !== 'brand_manager') { router.push('/promoter'); return; }
    load();
  }, [user, loading]);

  async function load() {
    try {
      const [s, e] = await Promise.all([
        apiFetch('/admin/dashboard/stats'),
        apiFetch('/admin/engagements'),
      ]);
      setStats(s.data);
      setEngagements(e.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setStatsLoading(false);
    }
  }

  // Build chart data from engagements per day
  const engByDay = {};
  (engagements).forEach(e => {
    const day = e.createdAt ? new Date(e.createdAt).toLocaleDateString('en-NG', { day: '2-digit', month: 'short' }) : 'Unknown';
    engByDay[day] = (engByDay[day] || 0) + 1;
  });
  const days   = Object.keys(engByDay).slice(-7);
  const counts = days.map(d => engByDay[d]);

  const lineChartData = {
    labels: days.length ? days : ['Today'],
    datasets: [{
      label: 'Engagements',
      data: counts.length ? counts : [0],
      fill: true,
      borderColor: 'rgba(59,130,246,1)',
      backgroundColor: 'rgba(59,130,246,0.1)',
      tension: 0.4,
      pointBackgroundColor: 'rgba(59,130,246,1)',
      pointRadius: 4,
    }],
  };

  const flagged    = stats?.flaggedEngagements  || 0;
  const total      = stats?.totalEngagements    || 0;
  const cleanCount = total - flagged;

  const donutData = {
    labels: ['Clean', 'Flagged'],
    datasets: [{
      data: [cleanCount, flagged],
      backgroundColor: ['rgba(16,185,129,0.8)', 'rgba(239,68,68,0.8)'],
      borderColor:     ['rgba(16,185,129,1)',    'rgba(239,68,68,1)'],
      borderWidth: 2,
    }],
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { labels: { color: '#94a3b8', font: { family: 'Outfit' } } },
      tooltip: { backgroundColor: '#0f1629', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 },
    },
    scales: {
      x: { ticks: { color: '#475569' }, grid: { color: 'rgba(255,255,255,0.04)' } },
      y: { ticks: { color: '#475569' }, grid: { color: 'rgba(255,255,255,0.04)' }, beginAtZero: true },
    },
  };
  const donutOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#94a3b8', font: { family: 'Outfit' } } },
      tooltip: { backgroundColor: '#0f1629', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 },
    },
  };

  if (loading || statsLoading) {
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
            <div className="header-title">Campaign Dashboard</div>
            <div className="header-subtitle">Real-time field intelligence</div>
          </div>
          <div className="header-right">
            <button id="dashboard-refresh-btn" className="btn btn-ghost" onClick={load} style={{ fontSize: 13 }}>↻ Refresh</button>
            <div className="header-avatar">{user?.name?.[0] || 'A'}</div>
          </div>
        </header>

        <div className="page-content">

          {/* ── Stat Cards ── */}
          <div className="stats-grid">
            <StatCard icon="⚡" label="Total Engagements" value={stats?.totalEngagements}   color="blue" />
            <StatCard icon="🚩" label="Flagged Records"   value={stats?.flaggedEngagements} color="red" />
            <StatCard icon="📦" label="Stock Issued"       value={stats?.totalStockIssued}   color="green" />
            <StatCard icon="📊" label="Utilization Rate"   value={stats?.utilizationRate}    color="amber" />
          </div>

          {/* ── Charts ── */}
          <div className="charts-grid">
            <div className="glass-card chart-card">
              <div className="chart-title">📈 Engagement Trend</div>
              <Line data={lineChartData} options={chartOptions} />
            </div>
            <div className="glass-card chart-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div className="chart-title">🎯 Clean vs Flagged</div>
              <Doughnut data={donutData} options={donutOptions} />
            </div>
          </div>

          {/* ── Recent Engagements ── */}
          <div className="glass-card table-card">
            <div className="table-header">
              <div className="table-title">🔥 Recent Transactions</div>
              <a
                id="export-csv-btn"
                href="http://localhost:5000/api/v1/admin/engagements/export"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost"
                style={{ fontSize: 13 }}
              >
                ⬇ Export CSV
              </a>
            </div>
            {engagements.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📭</div>
                <div className="empty-state-text">No transactions recorded yet</div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Promoter</th>
                      <th>Zone</th>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th>Reward</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {engagements.slice(0, 20).map((e, i) => (
                      <tr key={i}>
                        <td><strong>{e.promoterId}</strong><br /><span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{e.promoterName}</span></td>
                        <td style={{ color: 'var(--text-secondary)' }}>{e.zone}</td>
                        <td>{e.customerName}</td>
                        <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{e.customerPhone}</td>
                        <td>{e.rewardQty}× {e.rewardItem}</td>
                        <td>
                          {e.isFlagged
                            ? <span className="badge badge-red" title={e.flagReason}>🚩 Flagged</span>
                            : <span className="badge badge-green">✔ Clean</span>
                          }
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
