'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, apiFetch } from '@/context/AuthContext';
import Sidebar from '@/components/Sidebar';

const steps = ['Project', 'Market Zone', 'Assignment'];

export default function CampaignPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [activeStep, setActiveStep] = useState(0);
  const [projects, setProjects]   = useState([]);
  const [users, setUsers]         = useState([]);
  const [zones, setZones]         = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [success, setSuccess]     = useState('');
  const [error, setError]         = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forms
  const [projectForm, setProjectForm]     = useState({ projectId:'', name:'', brand:'', startDate:'', endDate:'' });
  const [assignmentForm, setAssignmentForm] = useState({ promoterId:'', supervisorId:'', marketZoneId:'', projectId:'', shiftDate:'' });

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.role !== 'admin' && user.role !== 'brand_manager') { router.push('/promoter'); return; }
    load();
  }, [user, loading]);

  async function load() {
    setLoadingData(true);
    try {
      const [u, z, p] = await Promise.all([
        apiFetch('/admin/users'),
        apiFetch('/zones'),
        apiFetch('/admin/projects'),
      ]);
      setUsers(u.data || []);
      setZones(z.data || []);
      setProjects(p.data || []);
    } catch(err) { console.error(err); }
    finally { setLoadingData(false); }
  }

  function clearMessages() { setSuccess(''); setError(''); }

  async function handleCreateProject(e) {
    e.preventDefault(); clearMessages(); setSubmitting(true);
    try {
      const body = {
        ...projectForm,
        startDate: new Date(projectForm.startDate).toISOString(),
        endDate:   new Date(projectForm.endDate).toISOString(),
      };
      await apiFetch('/admin/projects', { method:'POST', body: JSON.stringify(body) });
      setSuccess('Project created!');
      setProjectForm({ projectId:'', name:'', brand:'', startDate:'', endDate:'' });
      load();
    } catch(err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  async function handleCreateAssignment(e) {
    e.preventDefault(); clearMessages(); setSubmitting(true);
    try {
      const body = {
        ...assignmentForm,
        shiftDate: new Date(assignmentForm.shiftDate).toISOString(),
      };
      await apiFetch('/admin/assignments', { method:'POST', body: JSON.stringify(body) });
      setSuccess('Assignment created successfully!');
      setAssignmentForm({ promoterId:'', supervisorId:'', marketZoneId:'', projectId:'', shiftDate:'' });
    } catch(err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  if (loading || loadingData) {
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
            <div className="header-title">Campaign Setup</div>
            <div className="header-subtitle">Create projects and assign promoters</div>
          </div>
        </header>

        <div className="page-content">
          {success && <div className="alert alert-success" style={{ marginBottom:20 }}>{success}</div>}
          {error   && <div className="alert alert-error"   style={{ marginBottom:20 }}>{error}</div>}

          {/* Step Tabs */}
          <div style={{ display:'flex', gap:8, marginBottom:24 }}>
            {steps.map((s, i) => (
              <button
                key={s}
                id={`campaign-step-${i}-btn`}
                className={`btn ${activeStep === i ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => { setActiveStep(i); clearMessages(); }}
              >
                {i+1}. {s}
              </button>
            ))}
          </div>

          {/* Project Form */}
          {activeStep === 0 && (
            <div className="glass-card" style={{ padding:28 }}>
              <div className="table-title" style={{ marginBottom:20 }}>Create New Project</div>
              <form onSubmit={handleCreateProject}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
                  {[
                    { id:'projectId', label:'Project ID',   ph:'PRJ-XXXXXX' },
                    { id:'name',      label:'Project Name', ph:'Lagos Q2 Activation' },
                    { id:'brand',     label:'Brand',        ph:'e.g. Coca-Cola' },
                  ].map(f => (
                    <div className="form-group" key={f.id}>
                      <label className="form-label" htmlFor={`proj-${f.id}`}>{f.label}</label>
                      <input id={`proj-${f.id}`} className="input-field" type="text" placeholder={f.ph}
                        value={projectForm[f.id]} onChange={e => setProjectForm(p => ({ ...p, [f.id]: e.target.value }))} required={f.id !== 'brand'} />
                    </div>
                  ))}
                  <div className="form-group">
                    <label className="form-label" htmlFor="proj-startDate">Start Date</label>
                    <input id="proj-startDate" className="input-field" type="date"
                      value={projectForm.startDate} onChange={e => setProjectForm(p => ({ ...p, startDate: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="proj-endDate">End Date</label>
                    <input id="proj-endDate" className="input-field" type="date"
                      value={projectForm.endDate} onChange={e => setProjectForm(p => ({ ...p, endDate: e.target.value }))} required />
                  </div>
                </div>
                <button id="create-project-btn" className="btn btn-primary" type="submit" disabled={submitting} style={{ marginTop:8 }}>
                  {submitting ? 'Creating…' : 'Create Project'}
                </button>
              </form>

              {projects.length > 0 && (
                <div style={{ marginTop:28 }}>
                  <div style={{ fontSize:14, fontWeight:600, color:'var(--text-secondary)', marginBottom:12 }}>Existing Projects</div>
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {projects.map(p => (
                      <div key={p._id} className="glass-card" style={{ padding:'12px 16px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                        <div>
                          <strong>{p.name}</strong>
                          <span style={{ marginLeft:8, fontSize:12, color:'var(--text-muted)' }}>{p.projectId}</span>
                        </div>
                        <span className={`badge ${p.isActive ? 'badge-green' : 'badge-red'}`}>{p.isActive ? 'Active' : 'Inactive'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Market Zone info */}
          {activeStep === 1 && (
            <div className="glass-card" style={{ padding:28 }}>
              <div className="table-title" style={{ marginBottom:8 }}>Market Zones</div>
              <div style={{ fontSize:14, color:'var(--text-secondary)', marginBottom:20 }}>
                Market zones are created by an admin via the database seeder. Zones define the GPS geofence boundary where promoters must operate.
              </div>
              {zones.length === 0 ? (
                <div className="empty-state"><div className="empty-state-icon">🗺</div><div className="empty-state-text">No zones found. Run the seed script to create zones.</div></div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                  {zones.map(z => (
                    <div key={z._id} className="glass-card" style={{ padding:'14px 16px' }}>
                      <div style={{ fontWeight:600 }}>{z.name}</div>
                      <div style={{ fontSize:13, color:'var(--text-muted)' }}>{z.zoneId} — Radius: {z.radiusMeters}m — {z.city}, {z.state}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Assignment Form */}
          {activeStep === 2 && (
            <div className="glass-card" style={{ padding:28 }}>
              <div className="table-title" style={{ marginBottom:20 }}>Assign Promoter to Zone</div>
              <form onSubmit={handleCreateAssignment}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="assign-promoter">Promoter</label>
                    <select id="assign-promoter" className="input-field"
                      value={assignmentForm.promoterId} onChange={e => setAssignmentForm(p => ({ ...p, promoterId: e.target.value }))} required>
                      <option value="">Select promoter…</option>
                      {users.filter(u => u.role === 'promoter').map(u => (
                        <option key={u._id} value={u.promoterId}>{u.promoterId} — {u.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="assign-supervisor">Supervisor (optional)</label>
                    <select id="assign-supervisor" className="input-field"
                      value={assignmentForm.supervisorId} onChange={e => setAssignmentForm(p => ({ ...p, supervisorId: e.target.value }))}>
                      <option value="">None</option>
                      {users.filter(u => u.role === 'supervisor').map(u => (
                        <option key={u._id} value={u._id}>{u.promoterId} — {u.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="assign-zone">Market Zone</label>
                    <select id="assign-zone" className="input-field"
                      value={assignmentForm.marketZoneId} onChange={e => setAssignmentForm(p => ({ ...p, marketZoneId: e.target.value }))} required>
                      <option value="">Select zone…</option>
                      {zones.map(z => (
                        <option key={z._id} value={z._id}>{z.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="assign-project">Project</label>
                    <select id="assign-project" className="input-field"
                      value={assignmentForm.projectId} onChange={e => setAssignmentForm(p => ({ ...p, projectId: e.target.value }))} required>
                      <option value="">Select project…</option>
                      {projects.map(p => (
                        <option key={p._id} value={p._id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="assign-date">Shift Date</label>
                    <input id="assign-date" className="input-field" type="date"
                      value={assignmentForm.shiftDate} onChange={e => setAssignmentForm(p => ({ ...p, shiftDate: e.target.value }))} required />
                  </div>
                </div>
                <button id="create-assignment-btn" className="btn btn-primary" type="submit" disabled={submitting} style={{ marginTop:8 }}>
                  {submitting ? 'Creating…' : 'Create Assignment'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
