'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

const NAV = [
  { href: '/dashboard',      icon: '⬛', label: 'Dashboard' },
  { href: '/transactions',   icon: '⚡', label: 'Transactions' },
  { href: '/promoters',      icon: '👥', label: 'Promoters' },
  { href: '/campaign',       icon: '📋', label: 'Campaign Setup' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">✔</div>
        <div className="sidebar-logo-text">Veri<span>Fakt</span></div>
      </div>

      <span className="sidebar-section-label">Main</span>
      {NAV.map(({ href, icon, label }) => (
        <Link
          key={href}
          href={href}
          className={`sidebar-nav-item ${pathname === href || pathname.startsWith(href + '/') ? 'active' : ''}`}
        >
          <span className="nav-icon" style={{ fontSize: 16 }}>{icon}</span>
          {label}
        </Link>
      ))}

      <div className="sidebar-footer">
        <div style={{ padding: '12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, marginBottom: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{user?.name || '—'}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{user?.role?.replace('_', ' ')}</div>
        </div>
        <button className="sidebar-nav-item btn-ghost" onClick={logout} style={{ width: '100%', cursor: 'pointer' }}>
          <span>↩</span> Sign Out
        </button>
      </div>
    </aside>
  );
}
