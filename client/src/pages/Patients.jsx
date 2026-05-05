import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { Pencil, Trash2, Plus } from 'lucide-react';

export default function Patients() {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [form, setForm] = useState({ name: '', age: '', gender: 'Male', contact: '', medical_history: '' });
  const [error, setError] = useState('');

  const canModify = ['Admin', 'Staff'].includes(user?.role);
  const canDelete = user?.role === 'Admin';

  const fetchPatients = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (genderFilter) params.set('gender', genderFilter);
      const data = await api.getPatients(params.toString());
      setPatients(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPatients(); }, [search, genderFilter]);

  const openCreate = () => {
    setEditingPatient(null);
    setForm({ name: '', age: '', gender: 'Male', contact: '', medical_history: '' });
    setError('');
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditingPatient(p);
    setForm({ name: p.name, age: String(p.age), gender: p.gender, contact: p.contact, medical_history: p.medical_history || '' });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name || !form.age || !form.gender || !form.contact) {
      setError('All fields except medical history are required.');
      return;
    }
    try {
      if (editingPatient) {
        await api.updatePatient(editingPatient.patient_id, form);
      } else {
        await api.createPatient(form);
      }
      setShowModal(false);
      fetchPatients();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this patient?')) return;
    try {
      await api.deletePatient(id);
      fetchPatients();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Patients</h1>
          <p className="page-subtitle">Manage patient records</p>
        </div>
        {canModify && <button className="btn btn-primary" onClick={openCreate}><Plus size={15} /> Add Patient</button>}
      </div>

      <div className="filters-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search patients by name, contact, or medical history..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="filter-select" value={genderFilter} onChange={e => setGenderFilter(e.target.value)}>
          <option value="">All Genders</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>
      </div>

      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Name</th><th>Age</th><th>Gender</th><th>Contact</th><th>Medical History</th>
                  {canModify && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {patients.length === 0 ? (
                  <tr><td colSpan={canModify ? 7 : 6} className="empty-row">No patients found</td></tr>
                ) : patients.map(p => (
                  <tr key={p.patient_id}>
                    <td>{p.patient_id}</td>
                    <td className="name-cell">{p.name}</td>
                    <td>{p.age}</td>
                    <td><span className={`badge badge-${p.gender.toLowerCase()}`}>{p.gender}</span></td>
                    <td>{p.contact}</td>
                    <td className="history-cell">{p.medical_history || '—'}</td>
                    {canModify && (
                      <td className="actions-cell">
                        <button className="btn-icon btn-edit" onClick={() => openEdit(p)} title="Edit"><Pencil size={15} /></button>
                        {canDelete && <button className="btn-icon btn-delete" onClick={() => handleDelete(p.patient_id)} title="Delete"><Trash2 size={15} /></button>}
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
            <h2>{editingPatient ? 'Edit Patient' : 'Add Patient'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Name</label>
                <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Age</label>
                  <input type="number" min="1" max="149" value={form.age} onChange={e => setForm({...form, age: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Gender</label>
                  <select value={form.gender} onChange={e => setForm({...form, gender: e.target.value})}>
                    <option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Contact</label>
                <input value={form.contact} onChange={e => setForm({...form, contact: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Medical History</label>
                <textarea rows="3" value={form.medical_history} onChange={e => setForm({...form, medical_history: e.target.value})} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingPatient ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
