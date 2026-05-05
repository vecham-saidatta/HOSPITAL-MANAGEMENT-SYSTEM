import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { Pencil, Trash2, Plus } from 'lucide-react';

export default function Appointments() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAppt, setEditingAppt] = useState(null);
  const [form, setForm] = useState({ patient_id: '', doctor_id: '', date: '', time: '', status: 'Scheduled' });
  const [error, setError] = useState('');

  const canModify = ['Admin', 'Staff'].includes(user?.role);
  const canDelete = user?.role === 'Admin';

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (dateFilter) params.set('date', dateFilter);
      const data = await api.getAppointments(params.toString());
      setAppointments(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    api.getPatients().then(setPatients).catch(console.error);
    api.getDoctors().then(setDoctors).catch(console.error);
  }, []);
  useEffect(() => { fetchAppointments(); }, [search, statusFilter, dateFilter]);

  const openCreate = () => {
    setEditingAppt(null);
    setForm({ patient_id: '', doctor_id: '', date: '', time: '', status: 'Scheduled' });
    setError('');
    setShowModal(true);
  };

  const openEdit = (a) => {
    setEditingAppt(a);
    setForm({ patient_id: String(a.patient_id), doctor_id: String(a.doctor_id), date: a.date, time: a.time, status: a.status });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.patient_id || !form.doctor_id || !form.date || !form.time) {
      setError('Patient, doctor, date, and time are required.');
      return;
    }
    try {
      if (editingAppt) {
        await api.updateAppointment(editingAppt.appointment_id, form);
      } else {
        await api.createAppointment(form);
      }
      setShowModal(false);
      fetchAppointments();
    } catch (err) { setError(err.message); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this appointment?')) return;
    try { await api.deleteAppointment(id); fetchAppointments(); }
    catch (err) { alert(err.message); }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Appointments</h1>
          <p className="page-subtitle">Schedule and manage appointments</p>
        </div>
        {canModify && <button className="btn btn-primary" onClick={openCreate}><Plus size={15} /> Book Appointment</button>}
      </div>

      <div className="filters-bar">
        <input type="text" className="search-input" placeholder="Search by patient or doctor name..."
          value={search} onChange={e => setSearch(e.target.value)} />
        <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="Scheduled">Scheduled</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        <input type="date" className="filter-input" value={dateFilter}
          onChange={e => setDateFilter(e.target.value)} />
      </div>

      {loading ? <div className="page-loader">Loading...</div> : (
        <div className="card">
          <div className="table-wrapper">
            <table>
              <thead>
                <tr><th>ID</th><th>Patient</th><th>Doctor</th><th>Specialization</th><th>Date</th><th>Time</th><th>Status</th>
                {canModify && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {appointments.length === 0 ? (
                  <tr><td colSpan={canModify ? 8 : 7} className="empty-row">No appointments found</td></tr>
                ) : appointments.map(a => (
                  <tr key={a.appointment_id}>
                    <td>{a.appointment_id}</td>
                    <td className="name-cell">{a.patient_name}</td>
                    <td className="name-cell">{a.doctor_name}</td>
                    <td><span className="badge badge-spec">{a.specialization}</span></td>
                    <td>{a.date}</td>
                    <td>{a.time}</td>
                    <td><span className={`badge badge-${a.status.toLowerCase()}`}>{a.status}</span></td>
                    {canModify && (
                      <td className="actions-cell">
                        <button className="btn-icon btn-edit" onClick={() => openEdit(a)} title="Edit"><Pencil size={15} /></button>
                        {canDelete && <button className="btn-icon btn-delete" onClick={() => handleDelete(a.appointment_id)} title="Delete"><Trash2 size={15} /></button>}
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
            <h2>{editingAppt ? 'Edit Appointment' : 'Book Appointment'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Patient</label>
                  <select value={form.patient_id} onChange={e => setForm({...form, patient_id: e.target.value})} required>
                    <option value="">Select Patient</option>
                    {patients.map(p => <option key={p.patient_id} value={p.patient_id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Doctor</label>
                  <select value={form.doctor_id} onChange={e => setForm({...form, doctor_id: e.target.value})} required>
                    <option value="">Select Doctor</option>
                    {doctors.map(d => <option key={d.doctor_id} value={d.doctor_id}>{d.name} ({d.specialization})</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Date</label>
                  <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Time</label>
                  <input type="time" value={form.time} onChange={e => setForm({...form, time: e.target.value})} required />
                </div>
              </div>
              {editingAppt && (
                <div className="form-group">
                  <label>Status</label>
                  <select value={form.status} onChange={e => setForm({...form, status: e.target.value})}>
                    <option>Scheduled</option><option>Completed</option><option>Cancelled</option>
                  </select>
                </div>
              )}
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingAppt ? 'Update' : 'Book'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
