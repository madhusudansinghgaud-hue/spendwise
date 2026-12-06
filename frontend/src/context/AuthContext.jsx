import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, TOKEN_KEY } from '../api';
import toast from 'react-hot-toast';

const AuthContext = createContext();

const PROFILE_KEY = 'spendwise_user_profile';
const USERNAME_KEY = 'spendwise_user';

function clearSessionStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USERNAME_KEY);
  localStorage.removeItem(PROFILE_KEY);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState('dark');
  const [loading, setLoading] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const applyTheme = useCallback((nextTheme) => {
    if (!nextTheme) return;
    setTheme(nextTheme);
    localStorage.setItem('spendwise_theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  }, []);

  const persistSession = useCallback((loggedUser, token) => {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USERNAME_KEY, loggedUser.username);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(loggedUser));
    setUser(loggedUser);
    if (loggedUser.theme) applyTheme(loggedUser.theme);
  }, [applyTheme]);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await authApi.getProfile();
      const profile = res.data;
      localStorage.setItem(USERNAME_KEY, profile.username);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      setUser(profile);
      if (profile.theme) applyTheme(profile.theme);
    } catch (err) {
      if (err.response?.status !== 401) {
        console.error(err);
      }
      clearSessionStorage();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  // Restore theme and validate any saved session token on boot.
  useEffect(() => {
    const savedTheme = localStorage.getItem('spendwise_theme') || 'dark';
    applyTheme(savedTheme);

    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      fetchProfile();
    } else {
      // Drop identity data from the old header-based scheme.
      localStorage.removeItem(USERNAME_KEY);
      localStorage.removeItem(PROFILE_KEY);
      setLoading(false);
    }
  }, [applyTheme, fetchProfile]);

  // A 401 from any request means the token is gone or expired.
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser((current) => {
        if (current) toast.error('Session expired. Please log in again.');
        return null;
      });
      setShowProfileModal(false);
      setShowLoginModal(false);
    };
    window.addEventListener('spendwise:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('spendwise:unauthorized', handleUnauthorized);
  }, []);

  const toggleTheme = async () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);

    if (user) {
      try {
        await authApi.updateProfile({ theme: newTheme });
      } catch (_) {}
    }
  };

  const updateProfile = async (data) => {
    if (!user) return;
    try {
      const res = await authApi.updateProfile(data);
      const updated = res.data.user;
      localStorage.setItem(USERNAME_KEY, updated.username);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
      setUser(updated);
      if (data.theme) applyTheme(data.theme);
      toast.success('Profile updated');
      setShowProfileModal(false);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Failed to update profile');
    }
  };

  const loginUser = async (username, password) => {
    try {
      const res = await authApi.login({ username: username.trim(), password });
      persistSession(res.data.user, res.data.access_token);
      toast.success(`Welcome back, ${res.data.user.display_name}`);
      setShowLoginModal(false);
      return true;
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Login failed');
      return false;
    }
  };

  const onboardUser = async (data) => {
    const res = await authApi.onboard(data);
    persistSession(res.data.user, res.data.access_token);
    toast.success(res.data.message || `Welcome, ${res.data.user.display_name}`);
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      toast.success('Password updated');
      return true;
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not update password');
      return false;
    }
  };

  const logoutUser = () => {
    clearSessionStorage();
    setUser(null);
    setShowProfileModal(false);
    toast('Logged out');
  };

  return (
    <AuthContext.Provider value={{
      user,
      theme,
      loading,
      toggleTheme,
      updateProfile,
      loginUser,
      onboardUser,
      changePassword,
      logoutUser,
      showProfileModal,
      setShowProfileModal,
      showLoginModal,
      setShowLoginModal
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
