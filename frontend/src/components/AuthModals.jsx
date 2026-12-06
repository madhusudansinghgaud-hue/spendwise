import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { AVATAR_OPTIONS } from '../constants';
import toast from 'react-hot-toast';

export function ProfileModal() {
  const { user, theme, toggleTheme, updateProfile, changePassword, showProfileModal, setShowProfileModal, setShowLoginModal } = useAuth();
  
  const [displayName, setDisplayName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('👨‍💻');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || '');
      setRoleTitle(user.role_title || '');
      setSelectedAvatar(user.avatar || '👨‍💻');
    }
  }, [user, showProfileModal]);

  if (!showProfileModal) return null;

  const handleSave = (e) => {
    e.preventDefault();
    if (!displayName.trim()) return toast.error('Name cannot be empty');
    updateProfile({
      display_name: displayName.trim(),
      role_title: roleTitle.trim(),
      avatar: selectedAvatar
    });
  };

  const handlePasswordChange = async () => {
    if (!currentPassword || !newPassword) {
      toast.error('Enter your current and new password');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    setPasswordBusy(true);
    try {
      const ok = await changePassword(currentPassword, newPassword);
      if (ok) {
        setCurrentPassword('');
        setNewPassword('');
      }
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
      <div className="modal-card profile-modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>Profile</h3>
          <button className="modal-close-btn" onClick={() => setShowProfileModal(false)}>✕</button>
        </div>

        <form onSubmit={handleSave}>
          {/* Active Avatar Preview */}
          <div className="avatar-preview-section">
            <div className="avatar-big-circle">
              <span>{selectedAvatar}</span>
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '17px', color: 'var(--text-dark)' }}>{displayName || 'Your Name'}</h4>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{roleTitle || 'Custom Role'}</span>
            </div>
          </div>

          {/* Avatar Selector Grid */}
          <div className="form-group" style={{ marginTop: '16px' }}>
            <label className="form-label">Pick Your Avatar</label>
            <div className="avatar-picker-grid">
              {AVATAR_OPTIONS.map((av) => (
                <button
                  key={av}
                  type="button"
                  className={`avatar-choice-btn ${selectedAvatar === av ? 'active' : ''}`}
                  onClick={() => setSelectedAvatar(av)}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          {/* Name Field */}
          <div className="form-group">
            <label className="form-label">Display Name</label>
            <input
              type="text"
              className="form-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Ghulam, Hunter, Alex..."
              required
            />
          </div>

          {/* Role / Tagline Field */}
          <div className="form-group">
            <label className="form-label">Title / Role</label>
            <input
              type="text"
              className="form-input"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="e.g. UX UI Designer, Budget Ninja..."
            />
          </div>

          {/* Theme Selector */}
          <div className="form-group theme-setting-group">
            <label className="form-label">App Appearance Theme</label>
            <div className="theme-toggle-pills">
              <button
                type="button"
                className={`theme-pill-btn ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => { if (theme !== 'dark') toggleTheme(); }}
              >
                Dark
              </button>
              <button
                type="button"
                className={`theme-pill-btn ${theme === 'light' ? 'active' : ''}`}
                onClick={() => { if (theme !== 'light') toggleTheme(); }}
              >
                Light
              </button>
            </div>
          </div>

          <div className="form-group" style={{ borderTop: '1px solid var(--hairline)', paddingTop: '14px' }}>
            <label className="form-label">Change password</label>
            <input
              type="password"
              className="form-input"
              placeholder="Current password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <input
              type="password"
              className="form-input"
              style={{ marginTop: '8px' }}
              placeholder="New password (min 8 characters)"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: '10px' }}
              onClick={handlePasswordChange}
              disabled={passwordBusy}
            >
              {passwordBusy ? 'Updating…' : 'Update password'}
            </button>
          </div>

          {/* Actions */}
          <div className="modal-actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              className="btn-link-action"
              style={{ fontSize: '13px' }}
              onClick={() => {
                setShowProfileModal(false);
                setShowLoginModal(true);
              }}
            >
              Switch account
            </button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn-secondary" onClick={() => setShowProfileModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-pill-coral">
                Save profile
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LoginModal() {
  const { loginUser, showLoginModal, setShowLoginModal } = useAuth();
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [busy, setBusy] = useState(false);

  if (!showLoginModal) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!usernameInput.trim()) return toast.error('Username is required');
    if (!passwordInput) return toast.error('Password is required');
    setBusy(true);
    try {
      await loginUser(usernameInput, passwordInput);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => setShowLoginModal(false)}>
      <div className="modal-card profile-modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>Log in</h3>
          <button className="modal-close-btn" onClick={() => setShowLoginModal(false)}>✕</button>
        </div>

        <form onSubmit={handleSubmit} style={{ marginTop: '16px' }}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              type="text"
              className="form-input"
              autoComplete="username"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-input"
              autoComplete="current-password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              required
            />
          </div>

          <div className="modal-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '20px' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowLoginModal(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-pill-coral" disabled={busy}>
              {busy ? 'Logging in…' : 'Log in'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
