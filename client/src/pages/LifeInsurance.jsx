import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import {
  Shield, Plus, Pencil, Trash2, Eye, Download, FileSpreadsheet,
  FileText, TrendingUp, AlertCircle, CheckCircle2, Clock, X
} from 'lucide-react';

const POLICY_TYPES = ['Term Life', 'Whole Life', 'Universal Life', 'Endowment', 'Unit Linked'];
const POLICY_STATUSES = ['Active', 'Expired', 'Pending'];

const CHART_COLORS = [
  '#6366f1', '#8b5cf6', '#14b8a6', '#22c55e', '#f59e0b',
  '#f97316', '#ef4444', '#ec4899', '#3b82f6', '#06b6d4'
];

const STATUS_COLORS = {
  Active: '#22c55e',
  Expired: '#ef4444',
  Pending: '#f59e0b'
};

// ═══════════════ MINI CHART COMPONENTS ═══════════════

function PieChart({ data, width = 200, height = 200 }) {
  if (!data || data.length === 0) return null;
  const total = data.reduce((s, d) => s + d.count, 0);
  if (total === 0) return null;

  const cx = width / 2, cy = height / 2, r = Math.min(cx, cy) - 8;
  let cumAngle = -Math.PI / 2;
  const slices = [];

  data.forEach((d, i) => {
    const angle = (d.count / total) * 2 * Math.PI;
    const x1 = cx + r * Math.cos(cumAngle);
    const y1 = cy + r * Math.sin(cumAngle);
    const x2 = cx + r * Math.cos(cumAngle + angle);
    const y2 = cy + r * Math.sin(cumAngle + angle);
    const largeArc = angle > Math.PI ? 1 : 0;

    const pathD = data.length === 1
      ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
      : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

    slices.push(
      <path key={i} d={pathD} fill={STATUS_COLORS[d.policy_status] || CHART_COLORS[i % CHART_COLORS.length]}
        opacity="0.85" stroke="rgba(0,0,0,0.3)" strokeWidth="1">
        <title>{d.policy_status || d.policy_type}: {d.count} ({((d.count / total) * 100).toFixed(1)}%)</title>
      </path>
    );
    cumAngle += angle;
  });

  return (
    <div className="ins-chart-container">
      <svg viewBox={`0 0 ${width} ${height}`} className="ins-pie-svg">
        {slices}
      </svg>
      <div className="ins-chart-legend">
        {data.map((d, i) => (
          <div key={i} className="ins-legend-item">
            <span className="ins-legend-dot" style={{ background: STATUS_COLORS[d.policy_status] || CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="ins-legend-label">{d.policy_status || d.policy_type}</span>
            <span className="ins-legend-value">{d.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BarChart({ data, width = 320, height = 180 }) {
  if (!data || data.length === 0) return null;
  const maxVal = Math.max(...data.map(d => d.count), 1);
  const barWidth = Math.min(40, (width - 40) / data.length - 8);
  const chartH = height - 40;

  return (
    <div className="ins-chart-container">
      <svg viewBox={`0 0 ${width} ${height}`} className="ins-bar-svg">
        {/* Grid lines */}
        {[0.25, 0.5, 0.75, 1].map((f, i) => (
          <line key={i} x1="30" y1={20 + chartH * (1 - f)} x2={width - 10} y2={20 + chartH * (1 - f)}
            stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        ))}
        {data.map((d, i) => {
          const barH = (d.count / maxVal) * chartH;
          const x = 40 + i * ((width - 50) / data.length);
          const y = 20 + chartH - barH;
          return (
            <g key={i}>
              <defs>
                <linearGradient id={`bar-grad-${i}`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity="0.9" />
                  <stop offset="100%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity="0.4" />
                </linearGradient>
              </defs>
              <rect x={x} y={y} width={barWidth} height={barH} rx="4" fill={`url(#bar-grad-${i})`}>
                <title>{d.policy_type}: {d.count}</title>
              </rect>
              <text x={x + barWidth / 2} y={y - 6} textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontWeight="700">
                {d.count}
              </text>
              <text x={x + barWidth / 2} y={height - 4} textAnchor="middle" fill="var(--text-muted)" fontSize="8"
                transform={`rotate(-25, ${x + barWidth / 2}, ${height - 4})`}>
                {d.policy_type.split(' ')[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ═══════════════ EXPORT UTILITIES ═══════════════

function generatePDF(policies) {
  // Build a proper HTML document for printing as PDF
  const rows = policies.map(p => `
    <tr>
      <td>${p.policy_id}</td>
      <td>${p.customer_name}</td>
      <td>${p.age}</td>
      <td>${p.policy_type}</td>
      <td>₹${p.premium_amount.toLocaleString()}</td>
      <td>₹${p.coverage_amount.toLocaleString()}</td>
      <td>${formatDate(p.start_date)}</td>
      <td>${formatDate(p.expiry_date)}</td>
      <td>${p.policy_status}</td>
    </tr>
  `).join('');

  const html = `<!DOCTYPE html>
<html><head><title>Life Insurance Policies Report</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #1a1a2e; }
  h1 { color: #6366f1; font-size: 22px; margin-bottom: 4px; }
  .subtitle { color: #666; font-size: 12px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { background: #6366f1; color: white; padding: 10px 8px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
  td { padding: 8px; border-bottom: 1px solid #e5e7eb; }
  tr:nth-child(even) { background: #f8f9ff; }
  .footer { margin-top: 24px; font-size: 10px; color: #999; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 12px; }
  @media print { body { padding: 0; } }
</style></head><body>
  <h1>🛡️ Life Insurance Policies Report</h1>
  <p class="subtitle">Generated on ${new Date().toLocaleDateString('en-IN', { dateStyle: 'full' })} • Total: ${policies.length} policies</p>
  <table><thead><tr>
    <th>Policy ID</th><th>Customer</th><th>Age</th><th>Type</th><th>Premium</th><th>Coverage</th><th>Start</th><th>Expiry</th><th>Status</th>
  </tr></thead><tbody>${rows}</tbody></table>
  <div class="footer">Hospital Management System — Life Insurance Module</div>
</body></html>`;

  const printWindow = window.open('', '_blank');
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 400);
}

function generateExcel(policies) {
  // Generate CSV (universally opens in Excel)
  const headers = ['Policy ID', 'Customer Name', 'Age', 'Policy Type', 'Premium Amount (₹)', 'Coverage Amount (₹)', 'Start Date', 'Expiry Date', 'Status'];
  const rows = policies.map(p => [
    p.policy_id,
    `"${p.customer_name}"`,
    p.age,
    p.policy_type,
    p.premium_amount,
    p.coverage_amount,
    formatDate(p.start_date),
    formatDate(p.expiry_date),
    p.policy_status
  ]);

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Life_Insurance_Policies_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ═══════════════ VIEW MODAL ═══════════════

function ViewPolicyModal({ policy, onClose }) {
  if (!policy) return null;

  const fields = [
    { label: 'Policy ID', value: policy.policy_id },
    { label: 'Customer Name', value: policy.customer_name },
    { label: 'Age', value: policy.age },
    { label: 'Policy Type', value: policy.policy_type },
    { label: 'Premium Amount', value: `₹${policy.premium_amount.toLocaleString()}` },
    { label: 'Coverage Amount', value: `₹${policy.coverage_amount.toLocaleString()}` },
    { label: 'Start Date', value: formatDate(policy.start_date) },
    { label: 'Expiry Date', value: formatDate(policy.expiry_date) },
    { label: 'Status', value: policy.policy_status },
    { label: 'Created', value: formatDate(policy.created_at) },
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal ins-view-modal" onClick={e => e.stopPropagation()}>
        <div className="ins-view-header">
          <Shield size={22} className="ins-view-icon" />
          <h2>Policy Details</h2>
          <button className="btn-icon" onClick={onClose} style={{ marginLeft: 'auto' }}><X size={18} /></button>
        </div>
        <div className="ins-view-grid">
          {fields.map((f, i) => (
            <div key={i} className="ins-view-field">
              <span className="ins-view-label">{f.label}</span>
              {f.label === 'Status' ? (
                <span className={`badge badge-${policy.policy_status.toLowerCase()}`}>{f.value}</span>
              ) : (
                <span className="ins-view-value">{f.value}</span>
              )}
            </div>
          ))}
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════ MAIN COMPONENT ═══════════════

export default function LifeInsurance() {
  const { user } = useAuth();
  const [policies, setPolicies] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewPolicy, setViewPolicy] = useState(null);
  const [editingPolicy, setEditingPolicy] = useState(null);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  const [form, setForm] = useState({
    customer_name: '', age: '', policy_type: 'Term Life',
    premium_amount: '', coverage_amount: '',
    start_date: '', expiry_date: '', policy_status: 'Pending'
  });

  const canModify = ['Admin', 'Staff'].includes(user?.role);
  const canDelete = user?.role === 'Admin';

  const fetchPolicies = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (typeFilter) params.set('policy_type', typeFilter);
      if (startDateFilter) params.set('start_date', startDateFilter);
      if (endDateFilter) params.set('end_date', endDateFilter);
      const data = await api.getInsurancePolicies(params.toString());
      setPolicies(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [search, statusFilter, typeFilter, startDateFilter, endDateFilter]);

  const fetchSummary = async () => {
    try {
      const data = await api.getInsuranceSummary();
      setSummary(data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchPolicies(); }, [fetchPolicies]);
  useEffect(() => { fetchSummary(); }, []);

  const openCreate = () => {
    setEditingPolicy(null);
    setForm({
      customer_name: '', age: '', policy_type: 'Term Life',
      premium_amount: '', coverage_amount: '',
      start_date: '', expiry_date: '', policy_status: 'Pending'
    });
    setError('');
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditingPolicy(p);
    setForm({
      customer_name: p.customer_name,
      age: String(p.age),
      policy_type: p.policy_type,
      premium_amount: String(p.premium_amount),
      coverage_amount: String(p.coverage_amount),
      start_date: p.start_date,
      expiry_date: p.expiry_date,
      policy_status: p.policy_status
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.customer_name || !form.age || !form.premium_amount || !form.coverage_amount || !form.start_date || !form.expiry_date) {
      setError('All fields are required.');
      return;
    }
    if (new Date(form.expiry_date) <= new Date(form.start_date)) {
      setError('Expiry date must be after start date.');
      return;
    }
    try {
      if (editingPolicy) {
        await api.updateInsurancePolicy(editingPolicy.id, form);
      } else {
        await api.createInsurancePolicy(form);
      }
      setShowModal(false);
      fetchPolicies();
      fetchSummary();
    } catch (err) { setError(err.message); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this policy?')) return;
    try {
      await api.deleteInsurancePolicy(id);
      fetchPolicies();
      fetchSummary();
    } catch (err) { alert(err.message); }
  };

  // Summary stats
  const summaryCards = summary ? [
    { label: 'Total Policies', value: summary.totalPolicies, icon: <Shield size={22} />, color: 'var(--accent-blue)', gradient: 'linear-gradient(135deg, #3b82f6, #6366f1)' },
    { label: 'Active Policies', value: summary.activePolicies, icon: <CheckCircle2 size={22} />, color: 'var(--accent-green)', gradient: 'linear-gradient(135deg, #22c55e, #14b8a6)' },
    { label: 'Expired Policies', value: summary.expiredPolicies, icon: <AlertCircle size={22} />, color: 'var(--accent-red)', gradient: 'linear-gradient(135deg, #ef4444, #f97316)' },
    { label: 'Pending Policies', value: summary.pendingPolicies, icon: <Clock size={22} />, color: 'var(--accent-amber)', gradient: 'linear-gradient(135deg, #f59e0b, #f97316)' },
    { label: 'Total Premium', value: `₹${(summary.totalPremium || 0).toLocaleString()}`, icon: <TrendingUp size={22} />, color: 'var(--accent-purple)', gradient: 'linear-gradient(135deg, #8b5cf6, #6366f1)' },
    { label: 'Total Coverage', value: `₹${(summary.totalCoverage || 0).toLocaleString()}`, icon: <FileText size={22} />, color: 'var(--accent-teal)', gradient: 'linear-gradient(135deg, #14b8a6, #06b6d4)' },
  ] : [];

  return (
    <div className="page" id="life-insurance-page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1><Shield size={28} style={{ verticalAlign: 'middle', marginRight: 10, color: '#6366f1' }} />Life Insurance</h1>
          <p className="page-subtitle">Manage life insurance policies, track status & export data</p>
        </div>
        <div className="ins-header-actions">
          <button className="btn btn-export btn-pdf" onClick={() => generatePDF(policies)} title="Download PDF">
            <Download size={15} /> PDF
          </button>
          <button className="btn btn-export btn-excel" onClick={() => generateExcel(policies)} title="Export to Excel">
            <FileSpreadsheet size={15} /> Excel
          </button>
          {canModify && (
            <button className="btn btn-primary" onClick={openCreate} id="add-policy-btn">
              <Plus size={15} /> Add Policy
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="ins-summary-grid">
          {summaryCards.map((card, i) => (
            <div className="ins-summary-card" key={i} style={{ '--card-accent': card.color }}>
              <div className="ins-summary-icon" style={{ background: card.gradient }}>{card.icon}</div>
              <div className="ins-summary-info">
                <span className="ins-summary-value">{card.value}</span>
                <span className="ins-summary-label">{card.label}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      {summary && (summary.byStatus?.length > 0 || summary.byType?.length > 0) && (
        <div className="ins-charts-row">
          {summary.byStatus?.length > 0 && (
            <div className="card ins-chart-card">
              <h3 className="card-title">
                <Shield size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Policies by Status
              </h3>
              <PieChart data={summary.byStatus} />
            </div>
          )}
          {summary.byType?.length > 0 && (
            <div className="card ins-chart-card">
              <h3 className="card-title">
                <TrendingUp size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Policies by Type
              </h3>
              <BarChart data={summary.byType} />
            </div>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="filters-bar ins-filters">
        <input type="text" className="search-input" placeholder="Search by name or policy ID..."
          value={search} onChange={e => setSearch(e.target.value)} id="insurance-search" />
        <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} id="insurance-status-filter">
          <option value="">All Statuses</option>
          {POLICY_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="filter-select" value={typeFilter} onChange={e => setTypeFilter(e.target.value)} id="insurance-type-filter">
          <option value="">All Types</option>
          {POLICY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <input type="date" className="filter-input" value={startDateFilter}
          onChange={e => setStartDateFilter(e.target.value)} title="Start date from" id="insurance-date-from" />
        <input type="date" className="filter-input" value={endDateFilter}
          onChange={e => setEndDateFilter(e.target.value)} title="End date to" id="insurance-date-to" />
      </div>

      {/* Data Table */}
      {loading ? <div className="page-loader">Loading policies...</div> : (
        <div className="card">
          <div className="table-wrapper">
            <table id="insurance-table">
              <thead>
                <tr>
                  <th>Policy ID</th>
                  <th>Customer Name</th>
                  <th>Age</th>
                  <th>Policy Type</th>
                  <th>Premium (₹)</th>
                  <th>Coverage (₹)</th>
                  <th>Start Date</th>
                  <th>Expiry Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {policies.length === 0 ? (
                  <tr><td colSpan={10} className="empty-row">No insurance policies found</td></tr>
                ) : policies.map(p => (
                  <tr key={p.id}>
                    <td className="ins-policy-id">{p.policy_id}</td>
                    <td className="name-cell">{p.customer_name}</td>
                    <td>{p.age}</td>
                    <td><span className="badge badge-spec">{p.policy_type}</span></td>
                    <td className="amount-cell">₹{p.premium_amount.toLocaleString()}</td>
                    <td className="amount-cell">₹{p.coverage_amount.toLocaleString()}</td>
                    <td>{formatDate(p.start_date)}</td>
                    <td>{formatDate(p.expiry_date)}</td>
                    <td><span className={`badge badge-${p.policy_status.toLowerCase()}`}>{p.policy_status}</span></td>
                    <td className="actions-cell">
                      <button className="btn-icon btn-view" onClick={() => setViewPolicy(p)} title="View">
                        <Eye size={15} />
                      </button>
                      {canModify && (
                        <button className="btn-icon btn-edit" onClick={() => openEdit(p)} title="Edit">
                          <Pencil size={15} />
                        </button>
                      )}
                      {canDelete && (
                        <button className="btn-icon btn-delete" onClick={() => handleDelete(p.id)} title="Delete">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ins-table-footer">
            <span>Showing {policies.length} {policies.length === 1 ? 'policy' : 'policies'}</span>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewPolicy && <ViewPolicyModal policy={viewPolicy} onClose={() => setViewPolicy(null)} />}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal ins-form-modal" onClick={e => e.stopPropagation()}>
            <h2>{editingPolicy ? 'Edit Policy' : 'Add New Policy'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Customer Name</label>
                <input type="text" value={form.customer_name}
                  onChange={e => setForm({ ...form, customer_name: e.target.value })} required id="ins-customer-name" />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Age</label>
                  <input type="number" min="1" max="120" value={form.age}
                    onChange={e => setForm({ ...form, age: e.target.value })} required id="ins-age" />
                </div>
                <div className="form-group">
                  <label>Policy Type</label>
                  <select value={form.policy_type} onChange={e => setForm({ ...form, policy_type: e.target.value })} id="ins-policy-type">
                    {POLICY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Premium Amount (₹)</label>
                  <input type="number" min="0" step="0.01" value={form.premium_amount}
                    onChange={e => setForm({ ...form, premium_amount: e.target.value })} required id="ins-premium" />
                </div>
                <div className="form-group">
                  <label>Coverage Amount (₹)</label>
                  <input type="number" min="0" step="0.01" value={form.coverage_amount}
                    onChange={e => setForm({ ...form, coverage_amount: e.target.value })} required id="ins-coverage" />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Start Date</label>
                  <input type="date" value={form.start_date}
                    onChange={e => setForm({ ...form, start_date: e.target.value })} required id="ins-start-date" />
                </div>
                <div className="form-group">
                  <label>Expiry Date</label>
                  <input type="date" value={form.expiry_date}
                    onChange={e => setForm({ ...form, expiry_date: e.target.value })} required id="ins-expiry-date" />
                </div>
              </div>
              <div className="form-group">
                <label>Policy Status</label>
                <select value={form.policy_status} onChange={e => setForm({ ...form, policy_status: e.target.value })} id="ins-status">
                  {POLICY_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingPolicy ? 'Update Policy' : 'Create Policy'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
