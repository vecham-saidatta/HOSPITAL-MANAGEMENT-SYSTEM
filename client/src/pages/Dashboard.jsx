import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import {
  Users, UserCog, CalendarDays, Clock, DollarSign, FileText,
  AlertTriangle, CheckCircle2, Crown, Stethoscope, ClipboardList,
  CreditCard, TrendingUp, Banknote, CalendarClock, UserPlus
} from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.dashboard().then(setData).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-loader">Loading dashboard...</div>;
  if (!data) return <div className="page-error">Failed to load dashboard data.</div>;

  // Route to role-specific dashboard
  if (data.role === 'Admin') return <AdminDashboard data={data} />;
  if (data.role === 'Doctor') return <DoctorDashboard data={data} />;
  if (data.role === 'Staff') return <StaffDashboard data={data} />;

  return <div className="page-error">Unknown role.</div>;
}

/* ═══════════════ ADMIN DASHBOARD ═══════════════ */
function AdminDashboard({ data }) {
  const { stats, recentAppointments, recentPatients, doctorsBySpecialization, pendingBillsList } = data;

  const statCards = [
    { label: 'Total Patients', value: stats.totalPatients, icon: <Users size={24} />, color: 'var(--accent-blue)' },
    { label: 'Total Doctors', value: stats.totalDoctors, icon: <UserCog size={24} />, color: 'var(--accent-teal)' },
    { label: 'Appointments', value: stats.totalAppointments, icon: <CalendarDays size={24} />, color: 'var(--accent-purple)' },
    { label: 'Scheduled', value: stats.scheduledAppointments, icon: <Clock size={24} />, color: 'var(--accent-amber)' },
    { label: 'Revenue Collected', value: `₹${stats.totalRevenue.toLocaleString()}`, icon: <DollarSign size={24} />, color: 'var(--accent-green)' },
    { label: 'Pending Bills', value: stats.pendingBills, icon: <FileText size={24} />, color: 'var(--accent-orange)' },
    { label: 'Overdue Bills', value: stats.overdueBills, icon: <AlertTriangle size={24} />, color: 'var(--accent-red)' },
    { label: 'Completed', value: stats.completedAppointments, icon: <CheckCircle2 size={24} />, color: 'var(--accent-green)' },
  ];

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="page-subtitle">Complete hospital overview and analytics</p>
        </div>
        <span className="role-badge role-admin"><Crown size={14} /> Administrator</span>
      </div>

      <div className="stat-grid">
        {statCards.map((card, i) => (
          <div className="stat-card" key={i} style={{ '--card-accent': card.color }}>
            <div className="stat-icon">{card.icon}</div>
            <div className="stat-info">
              <span className="stat-value">{card.value}</span>
              <span className="stat-label">{card.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <h3 className="card-title">Recent Appointments</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th></tr></thead>
              <tbody>
                {recentAppointments.map(a => (
                  <tr key={a.appointment_id}>
                    <td className="name-cell">{a.patient_name}</td>
                    <td>{a.doctor_name}</td>
                    <td>{a.date}</td>
                    <td>{a.time}</td>
                    <td><span className={`badge badge-${a.status.toLowerCase()}`}>{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Recent Patients</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Name</th><th>Age</th><th>Gender</th><th>Contact</th></tr></thead>
              <tbody>
                {recentPatients.map(p => (
                  <tr key={p.patient_id}>
                    <td className="name-cell">{p.name}</td>
                    <td>{p.age}</td>
                    <td>{p.gender}</td>
                    <td>{p.contact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Pending / Overdue Bills</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Patient</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {pendingBillsList && pendingBillsList.map(b => (
                  <tr key={b.bill_id}>
                    <td className="name-cell">{b.patient_name}</td>
                    <td className="amount-cell">₹{b.amount.toLocaleString()}</td>
                    <td><span className={`badge badge-${b.payment_status.toLowerCase()}`}>{b.payment_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Doctors by Specialization</h3>
          <div className="spec-list">
            {doctorsBySpecialization.map((s, i) => (
              <div className="spec-item" key={i}>
                <span className="spec-name">{s.specialization}</span>
                <span className="spec-count">{s.count}</span>
                <div className="spec-bar">
                  <div className="spec-bar-fill" style={{ width: `${(s.count / stats.totalDoctors) * 100}%` }}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════ DOCTOR DASHBOARD ═══════════════ */
function DoctorDashboard({ data }) {
  if (!data.linked) {
    return (
      <div className="dashboard-page">
        <div className="page-header">
          <h1>Doctor Dashboard</h1>
          <span className="role-badge role-doctor"><Stethoscope size={14} /> Doctor</span>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '60px' }}>
          <div style={{ marginBottom: '16px' }}><AlertTriangle size={48} color="var(--accent-amber)" /></div>
          <h2 style={{ color: 'var(--accent-amber)', marginBottom: '8px' }}>Account Not Linked</h2>
          <p style={{ color: 'var(--text-muted)' }}>{data.message}</p>
        </div>
      </div>
    );
  }

  const { stats, doctorProfile, myUpcoming, myRecentPatients } = data;

  const statCards = [
    { label: 'My Appointments', value: stats.myTotalAppointments, icon: <CalendarDays size={24} />, color: 'var(--accent-blue)' },
    { label: 'Upcoming', value: stats.myScheduled, icon: <CalendarClock size={24} />, color: 'var(--accent-amber)' },
    { label: 'Completed', value: stats.myCompleted, icon: <CheckCircle2 size={24} />, color: 'var(--accent-green)' },
    { label: 'My Patients', value: stats.myPatientCount, icon: <Users size={24} />, color: 'var(--accent-purple)' },
  ];

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h1>Welcome, {doctorProfile.name}</h1>
          <p className="page-subtitle">{doctorProfile.specialization} • Your personal schedule & patients</p>
        </div>
        <span className="role-badge role-doctor"><Stethoscope size={14} /> Doctor</span>
      </div>

      <div className="stat-grid">
        {statCards.map((card, i) => (
          <div className="stat-card" key={i} style={{ '--card-accent': card.color }}>
            <div className="stat-icon">{card.icon}</div>
            <div className="stat-info">
              <span className="stat-value">{card.value}</span>
              <span className="stat-label">{card.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <h3 className="card-title"><ClipboardList size={16} style={{marginRight: 6, verticalAlign: 'middle'}} /> My Upcoming Appointments</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Patient</th><th>Age</th><th>Gender</th><th>Contact</th><th>Date</th><th>Time</th><th>Status</th></tr></thead>
              <tbody>
                {myUpcoming.length === 0 ? (
                  <tr><td colSpan="7" className="empty-row">No upcoming appointments</td></tr>
                ) : myUpcoming.map(a => (
                  <tr key={a.appointment_id}>
                    <td className="name-cell">{a.patient_name}</td>
                    <td>{a.age}</td>
                    <td>{a.gender}</td>
                    <td>{a.contact}</td>
                    <td>{a.date}</td>
                    <td>{a.time}</td>
                    <td><span className={`badge badge-${a.status.toLowerCase()}`}>{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <h3 className="card-title"><UserPlus size={16} style={{marginRight: 6, verticalAlign: 'middle'}} /> My Recent Patients</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Name</th><th>Age</th><th>Gender</th><th>Contact</th><th>Medical History</th></tr></thead>
              <tbody>
                {myRecentPatients.length === 0 ? (
                  <tr><td colSpan="5" className="empty-row">No patients yet</td></tr>
                ) : myRecentPatients.map(p => (
                  <tr key={p.patient_id}>
                    <td className="name-cell">{p.name}</td>
                    <td>{p.age}</td>
                    <td>{p.gender}</td>
                    <td>{p.contact}</td>
                    <td className="history-cell">{p.medical_history || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════ STAFF DASHBOARD ═══════════════ */
function StaffDashboard({ data }) {
  const { stats, todayAppointments, recentPatients, pendingBillsList } = data;

  const statCards = [
    { label: 'Total Patients', value: stats.totalPatients, icon: <Users size={24} />, color: 'var(--accent-blue)' },
    { label: 'Scheduled Appts', value: stats.scheduledAppointments, icon: <CalendarDays size={24} />, color: 'var(--accent-amber)' },
    { label: 'Pending Bills', value: stats.pendingBills, icon: <FileText size={24} />, color: 'var(--accent-orange)' },
    { label: 'Overdue Bills', value: stats.overdueBills, icon: <AlertTriangle size={24} />, color: 'var(--accent-red)' },
    { label: 'Revenue Collected', value: `₹${stats.totalRevenue.toLocaleString()}`, icon: <DollarSign size={24} />, color: 'var(--accent-green)' },
    { label: 'Pending Amount', value: `₹${stats.totalPendingAmount.toLocaleString()}`, icon: <Banknote size={24} />, color: 'var(--accent-orange)' },
  ];

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h1>Staff Dashboard</h1>
          <p className="page-subtitle">Daily operations — patients, appointments & billing</p>
        </div>
        <span className="role-badge role-staff"><ClipboardList size={14} /> Staff</span>
      </div>

      <div className="stat-grid">
        {statCards.map((card, i) => (
          <div className="stat-card" key={i} style={{ '--card-accent': card.color }}>
            <div className="stat-icon">{card.icon}</div>
            <div className="stat-info">
              <span className="stat-value">{card.value}</span>
              <span className="stat-label">{card.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <h3 className="card-title"><CalendarDays size={16} style={{marginRight: 6, verticalAlign: 'middle'}} /> Upcoming Appointments</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th></tr></thead>
              <tbody>
                {todayAppointments.length === 0 ? (
                  <tr><td colSpan="5" className="empty-row">No upcoming appointments</td></tr>
                ) : todayAppointments.map(a => (
                  <tr key={a.appointment_id}>
                    <td className="name-cell">{a.patient_name}</td>
                    <td>{a.doctor_name}</td>
                    <td>{a.date}</td>
                    <td>{a.time}</td>
                    <td><span className={`badge badge-${a.status.toLowerCase()}`}>{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title"><Users size={16} style={{marginRight: 6, verticalAlign: 'middle'}} /> Recent Patients</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Name</th><th>Age</th><th>Gender</th><th>Contact</th></tr></thead>
              <tbody>
                {recentPatients.map(p => (
                  <tr key={p.patient_id}>
                    <td className="name-cell">{p.name}</td>
                    <td>{p.age}</td>
                    <td>{p.gender}</td>
                    <td>{p.contact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <h3 className="card-title"><CreditCard size={16} style={{marginRight: 6, verticalAlign: 'middle'}} /> Pending / Overdue Bills</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Patient</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {pendingBillsList && pendingBillsList.length === 0 ? (
                  <tr><td colSpan="3" className="empty-row">All bills are paid!</td></tr>
                ) : pendingBillsList.map(b => (
                  <tr key={b.bill_id}>
                    <td className="name-cell">{b.patient_name}</td>
                    <td className="amount-cell">₹{b.amount.toLocaleString()}</td>
                    <td><span className={`badge badge-${b.payment_status.toLowerCase()}`}>{b.payment_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
