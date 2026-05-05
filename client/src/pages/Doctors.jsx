import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { Pencil, Trash2, Plus } from 'lucide-react';

export default function Doctors() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [specFilter, setSpecFilter] = useState('');
  const [specializations, setSpecializations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [form, setForm] = useState({ name: '', specialization: '', contact: '', availability: 'Available' });
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'Admin';

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (specFilter) params.set('specialization', specFilter);
      const data = await api.getDoctors(params.toString());
      setDoctors(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    api.getSpecializations().then(setSpecializations).catch(console.error);
  }, []);
  useEffect(() => { fetchDoctors(); }, [search, specFilter]);

  const openCreate = () => {
    setEditingDoctor(null);
    setForm({ name: '', specialization: '', contact: '', availability: 'Available' });
    setError('');
    setShowModal(true);
  };

  const openEdit = (d) => {
    setEditingDoctor(d);
    setForm({ name: d.name, specialization: d.specialization, contact: d.contact, availability: d.availability || 'Available' });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name || !form.specialization || !form.contact) {
      setError('Name, specialization, and contact are required.');
      return;
    }
    try {
      if (editingDoctor) {
        await api.updateDoctor(editingDoctor.doctor_id, form);
      } else {
        await api.createDoctor(form);
      }
      setShowModal(false);
      fetchDoctors();
    } catch (err) { setError(err.message); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this doctor?')) return;
    try { await api.deleteDoctor(id); fetchDoctors(); }
    catch (err) { alert(err.message); }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Doctors</h1>
          <p className="page-subtitle">Manage doctor profiles and specializations</p>
        </div>
        {isAdmin && <button className="btn btn-primary" onClick={openCreate}><Plus size={15} /> Add Doctor</button>}
      </div>

      <div className="filters-bar">
        <input type="text" className="search-input" placeholder="Search doctors..."
          value={search} onChange={e => setSearch(e.target.value)} />
        <select className="filter-select" value={specFilter} onChange={e => setSpecFilter(e.target.value)}>
          <option value="">All Specializations</option>
          {specializations.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr><th>ID</th><th>Name</th><th>Specialization</th><th>Contact</th><th>Availability</th>
                {isAdmin && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {doctors.length === 0 ? (
                  <tr><td colSpan={isAdmin ? 6 : 5} className="empty-row">No doctors found</td></tr>
                ) : doctors.map(d => (
                  <tr key={d.doctor_id}>
                    <td>{d.doctor_id}</td>
                    <td className="name-cell">{d.name}</td>
                    <td><span className="badge badge-spec">{d.specialization}</span></td>
                    <td>{d.contact}</td>
                    <td><span className={`badge badge-${d.availability === 'Available' ? 'scheduled' : 'cancelled'}`}>{d.availability}</span></td>
                    {isAdmin && (
                      <td className="actions-cell">
                        <button className="btn-icon btn-edit" onClick={() => openEdit(d)} title="Edit"><Pencil size={15} /></button>
                        <button className="btn-icon btn-delete" onClick={() => handleDelete(d.doctor_id)} title="Delete"><Trash2 size={15} /></button>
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
            <h2>{editingDoctor ? 'Edit Doctor' : 'Add Doctor'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Name</label>
                <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Specialization</label>
                <input value={form.specialization} onChange={e => setForm({...form, specialization: e.target.value})} required />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Contact</label>
                  <input value={form.contact} onChange={e => setForm({...form, contact: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Availability</label>
                  <select value={form.availability} onChange={e => setForm({...form, availability: e.target.value})}>
                    <option>Available</option><option>On Leave</option><option>Unavailable</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingDoctor ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
