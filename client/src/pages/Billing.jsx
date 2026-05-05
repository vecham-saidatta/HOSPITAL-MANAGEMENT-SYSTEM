import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { Pencil, Trash2, Plus } from 'lucide-react';

export default function Billing() {
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [form, setForm] = useState({ patient_id: '', amount: '', payment_status: 'Pending', description: '' });
  const [error, setError] = useState('');

  const canModify = ['Admin', 'Staff'].includes(user?.role);
  const canDelete = user?.role === 'Admin';

  const fetchBills = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('payment_status', statusFilter);
      const data = await api.getBills(params.toString());
      setBills(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    api.getPatients().then(setPatients).catch(console.error);
  }, []);
  useEffect(() => { fetchBills(); }, [search, statusFilter]);

  const openCreate = () => {
    setEditingBill(null);
    setForm({ patient_id: '', amount: '', payment_status: 'Pending', description: '' });
    setError('');
    setShowModal(true);
  };

  const openEdit = (b) => {
    setEditingBill(b);
    setForm({ patient_id: String(b.patient_id), amount: String(b.amount), payment_status: b.payment_status, description: b.description || '' });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.patient_id || !form.amount) {
      setError('Patient and amount are required.');
      return;
    }
    try {
      if (editingBill) {
        await api.updateBill(editingBill.bill_id, form);
      } else {
        await api.createBill(form);
      }
      setShowModal(false);
      fetchBills();
    } catch (err) { setError(err.message); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure?')) return;
    try { await api.deleteBill(id); fetchBills(); }
    catch (err) { alert(err.message); }
  };

  const totalAmount = bills.reduce((s, b) => s + b.amount, 0);
  const paidAmount = bills.filter(b => b.payment_status === 'Paid').reduce((s, b) => s + b.amount, 0);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Billing</h1>
          <p className="page-subtitle">Manage patient bills and payments</p>
        </div>
        {canModify && <button className="btn btn-primary" onClick={openCreate}><Plus size={15} /> Generate Bill</button>}
      </div>

      <div className="billing-summary">
        <div className="billing-stat">
          <span className="billing-stat-label">Total Billed</span>
          <span className="billing-stat-value">₹{totalAmount.toLocaleString()}</span>
        </div>
        <div className="billing-stat">
          <span className="billing-stat-label">Collected</span>
          <span className="billing-stat-value green">₹{paidAmount.toLocaleString()}</span>
        </div>
        <div className="billing-stat">
          <span className="billing-stat-label">Outstanding</span>
          <span className="billing-stat-value orange">₹{(totalAmount - paidAmount).toLocaleString()}</span>
        </div>
      </div>

      <div className="filters-bar">
        <input type="text" className="search-input" placeholder="Search by patient name or description..."
          value={search} onChange={e => setSearch(e.target.value)} />
        <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Paid">Paid</option>
          <option value="Overdue">Overdue</option>
        </select>
      </div>

      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr><th>Bill ID</th><th>Patient</th><th>Amount (₹)</th><th>Status</th><th>Description</th>
                {canModify && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {bills.length === 0 ? (
                  <tr><td colSpan={canModify ? 6 : 5} className="empty-row">No billing records found</td></tr>
                ) : bills.map(b => (
                  <tr key={b.bill_id}>
                    <td>{b.bill_id}</td>
                    <td className="name-cell">{b.patient_name}</td>
                    <td className="amount-cell">₹{b.amount.toLocaleString()}</td>
                    <td><span className={`badge badge-${b.payment_status.toLowerCase()}`}>{b.payment_status}</span></td>
                    <td className="history-cell">{b.description || '—'}</td>
                    {canModify && (
                      <td className="actions-cell">
                        <button className="btn-icon btn-edit" onClick={() => openEdit(b)} title="Edit"><Pencil size={15} /></button>
                        {canDelete && <button className="btn-icon btn-delete" onClick={() => handleDelete(b.bill_id)} title="Delete"><Trash2 size={15} /></button>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>{editingBill ? 'Edit Bill' : 'Generate Bill'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Patient</label>
                <select value={form.patient_id} onChange={e => setForm({...form, patient_id: e.target.value})} required>
                  <option value="">Select Patient</option>
                  {patients.map(p => <option key={p.patient_id} value={p.patient_id}>{p.name}</option>)}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Amount (₹)</label>
                  <input type="number" min="0" step="0.01" value={form.amount}
                    onChange={e => setForm({...form, amount: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Payment Status</label>
                  <select value={form.payment_status} onChange={e => setForm({...form, payment_status: e.target.value})}>
                    <option>Pending</option><option>Paid</option><option>Overdue</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea rows="3" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingBill ? 'Update' : 'Generate'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
