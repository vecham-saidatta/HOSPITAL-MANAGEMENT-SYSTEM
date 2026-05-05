import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutDashboard, Users, UserCog, CalendarDays, CreditCard, Search, LogOut, Hospital, Shield } from 'lucide-react';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const links = [
    { to: '/', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    { to: '/patients', icon: <Users size={18} />, label: 'Patients' },
    { to: '/doctors', icon: <UserCog size={18} />, label: 'Doctors' },
    { to: '/appointments', icon: <CalendarDays size={18} />, label: 'Appointments' },
    { to: '/billing', icon: <CreditCard size={18} />, label: 'Billing' },
    { to: '/life-insurance', icon: <Shield size={18} />, label: 'Life Insurance' },
    { to: '/smart-query', icon: <Search size={18} />, label: 'Smart Query' },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon"><Hospital size={36} /></div>
        <h2>HMS</h2>
        <span className="brand-sub">Hospital Management</span>
      </div>

      <nav className="sidebar-nav">
        {links.map(link => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">{link.icon}</span>
            <span className="nav-label">{link.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <div className="user-avatar">{user?.full_name?.[0] || 'U'}</div>
          <div className="user-details">
            <span className="user-name">{user?.full_name || 'User'}</span>
            <span className="user-role">{user?.role}</span>
          </div>
        </div>
        <button className="logout-btn" onClick={handleLogout} title="Logout">
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}
