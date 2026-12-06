import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

const navItems = [
  { path: '/', icon: 'dashboard', label: 'Dashboard' },
  { path: '/transactions', icon: 'transactions', label: 'Transactions' },
  { path: '/budget', icon: 'budget', label: 'Budget' },
  { path: '/investments', icon: 'investments', label: 'Investments' },
  { path: '/savings', icon: 'savings', label: 'Savings' },
  { path: '/analysis', icon: 'analysis', label: 'Analysis' },
  { path: '/buffer', icon: 'buffer', label: 'Buffer' },
  { path: '/sync', icon: 'sync', label: 'Phone sync' },
];

const mobileNavItems = [
  navItems[0],
  navItems[1],
  navItems[2],
  navItems[3],
  navItems[4],
];

function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function Sidebar() {
  const location = useLocation();
  const { user, theme, toggleTheme, setShowProfileModal, logoutUser } = useAuth();

  return (
    <>
      <aside className="main-app-sidebar">
        <div
          className="sidebar-profile-box clickable"
          onClick={() => setShowProfileModal(true)}
          title="Edit profile"
        >
          <div className="sidebar-avatar-circle">{initials(user?.display_name)}</div>
          <div className="sidebar-profile-info">
            <h4 className="sidebar-user-name">{user?.display_name || 'My profile'}</h4>
            <span className="sidebar-user-role">{user?.role_title || 'Smart budgeter'}</span>
          </div>
        </div>

        <span className="sidebar-section-label">Workspace</span>

        <nav className="sidebar-nav-list">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`sidebar-nav-link ${isActive ? 'active-coral-pill' : ''}`}
                title={item.label}
              >
                <Icon name={item.icon} size={17} className="sidebar-link-icon" />
                <span className="sidebar-link-label">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-theme-row">
            <button
              type="button"
              className="sidebar-action-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              className="sidebar-action-btn"
              onClick={logoutUser}
              title="Switch profile"
            >
              <Icon name="switch" size={14} />
              <span>Switch</span>
            </button>
          </div>

          <div className="sidebar-logout-btn">
            <span className="version-tag">v2.0</span>
            <button
              type="button"
              onClick={logoutUser}
              className="sidebar-new-profile"
            >
              New profile
            </button>
          </div>
        </div>
      </aside>

      <nav className="mobile-bottom-nav">
        {mobileNavItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={`mobile-nav-link ${isActive ? 'active-mobile-coral' : ''}`}
            >
              <Icon name={item.icon} size={18} className="mobile-nav-icon" />
              <span className="mobile-nav-label">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          className="mobile-nav-link"
          onClick={() => setShowProfileModal(true)}
          title="Profile"
        >
          <span className="mobile-nav-initials">{initials(user?.display_name)}</span>
          <span className="mobile-nav-label">Profile</span>
        </button>
      </nav>
    </>
  );
}
