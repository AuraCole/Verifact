'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, apiFetch } from '@/context/AuthContext';
import Sidebar from '@/components/Sidebar';

export default function PromotersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [users, setUsers]   = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ promoterId:'', name:'', phone:'', role:'promoter', password:'', supervisorPin:'' });
  const [formError, setFormError]     = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.role !== 'admin' && user.role !== 'brand_manager') { router.push('/promoter'); return; }
    load();
  }, [user, loading]);

  async function load() {
    setDataLoading(true);
    try {
      const res = await apiFetch('/admin/users');
      setUsers(res.data || []);
    } catch (err) { console.error(err); }
    finally { setDataLoading(false); }
  }

  async function handleToggleActive(userId, currentState) {
    try {
      await apiFetch(`/admin/users/${userId}/toggle-active`, { method: 'PATCH' });
      setUsers(prev => prev.map(u => u._id === userId ? { ...u, isActive: !currentState } : u));
    } catch (err) { console.error(err); }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setFormError(''); setFormSuccess(''); setFormLoading(true);
    try {
      const payload = { ...formData };
      if (formData.role !== 'supervisor') delete payload.supervisorPin;
      await apiFetch('/admin/users', { method: 'POST', body: JSON.stringify(payload) });
      setFormSuccess(`User ${formData.promoterId} created successfully!`);
      setFormData({ promoterId:'', name:'', phone:'', role:'promoter', password:'', supervisorPin:'' });
      load();
    } catch (err) { setFormError(err.message); }
    finally { setFormLoading(false); }
  }

  const filtered = users.filter(u =>
    !search ||
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.promoterId?.toLowerCase().includes(search.toLowerCase()) ||
    u.role?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading || dataLoading) {
    return (
      <div className="app-shell"><Sidebar />
        <div className="main-content" style={{ display:'flex', alignItems:'center', justifyContent:'center' }}>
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
            <div className="header-title">Promoters & Users</div>
            <div className="header-subtitle">{users.length} users in system</div>
          </div>
          <div className="header-right">
            <button id="add-user-btn" className="btn btn-primary" onClick={() => setShowForm(s => !s)}>
              {showForm ? '✕ Cancel' : '＋ Add User'}
            </button>
          </div>
        </header>

        <div className="page-content">

          {/* Create User Form */}
          {showForm && (
            <div className="glass-card" style={{ padding: 28, marginBottom: 24 }}>
              <div className="table-title" style={{ marginBottom: 20 }}>Create New User</div>
              {formError   && <div className="alert alert-error"   style={{ marginBottom: 16 }}>{formError}</div>}
              {formSuccess && <div className="alert alert-success" style={{ marginBottom: 16 }}>{formSuccess}</div>}
              <form onSubmit={handleCreateUser}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap: 16 }}>
                  {[
                    { id:'promoterId',  label:'Promoter ID',  type:'text',     ph:'PRO-001' },
                    { id:'name',        label:'Full Name',    type:'text',     ph:'John Doe' },
                    { id:'phone',       label:'Phone',        type:'text',     ph:'08099887766' },
                    { id:'password',    label:'Password',     type:'password', ph:'Min 6 chars' },
                  ].map(f => (
                    <div className="form-group" key={f.id}>
                      <label className="form-label" htmlFor={`create-${f.id}`}>{f.label}</label>
                      <input id={`create-${f.id}`} className="input-field" type={f.type} placeholder={f.ph}
                        value={formData[f.id]} onChange={e => setFormData(p => ({ ...p, [f.id]: e.target.value }))} required />
                    </div>
                  ))}
                  <div className="form-group">
                    <label className="form-label" htmlFor="create-role">Role</label>
                    <select id="create-role" className="input-field" value={formData.role} onChange={e => setFormData(p => ({ ...p, role: e.target.value }))}>
                      <option value="promoter">Promoter</option>
                      <option value="supervisor">Supervisor</option>
                      <option value="brand_manager">Brand Manager</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  {formData.role === 'supervisor' && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="create-pin">Supervisor PIN (4 digits)</label>
                      <input id="create-pin" className="input-field" type="text" maxLength={4} placeholder="e.g. 1234"
                        value={formData.supervisorPin} onChange={e => setFormData(p => ({ ...p, supervisorPin: e.target.value }))} />
                    </div>
                  )}
                </div>
                <button id="create-user-submit-btn" className="btn btn-primary" type="submit" disabled={formLoading} style={{ marginTop: 8 }}>
                  {formLoading ? 'Creating…' : 'Create User'}
                </button>
              </form>
            </div>
          )}

          {/* Users Table */}
          <div className="glass-card table-card">
            <div className="table-header">
              <div className="table-title">All Users</div>
              <input
                id="promoters-search"
                className="input-field"
                style={{ width: 260 }}
                placeholder="🔍 Search by name, ID or role…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(u => (
                    <tr key={u._id}>
                      <td><code style={{ fontSize: 13 }}>{u.promoterId}</code></td>
                      <td><strong>{u.name}</strong></td>
                      <td style={{ fontFamily:'monospace', fontSize:13 }}>{u.phone}</td>
                      <td><span className="badge badge-blue" style={{ textTransform:'capitalize' }}>{u.role?.replace('_',' ')}</span></td>
                      <td>
                        {u.isActive
                          ? <span className="badge badge-green">Active</span>
                          : <span className="badge badge-red">Inactive</span>
                        }
                      </td>
                      <td>
                        <button
                          className={`btn ${u.isActive ? 'btn-danger' : 'btn-success'}`}
                          style={{ fontSize: 12, padding: '6px 12px' }}
                          onClick={() => handleToggleActive(u._id, u.isActive)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
