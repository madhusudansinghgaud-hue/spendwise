import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProfileModal, LoginModal } from './components/AuthModals';
import InstallPwaModal from './components/InstallPwaModal';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import CategoryAdjuster from './pages/CategoryAdjuster';
import Savings from './pages/Savings';
import MonthlyAnalysis from './pages/MonthlyAnalysis';
import BufferSpace from './pages/BufferSpace';
import Investments from './pages/Investments';
import PhoneSync from './pages/PhoneSync';
import AuthOnboarding from './pages/AuthOnboarding';
import './index.css';

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="app-boot">
        <span className="app-boot-mark">SW</span>
        <p className="app-boot-label">Loading workspace</p>
        <span className="app-boot-bar"><span /></span>
      </div>
    );
  }

  // If no user session, show Onboarding / Login Questionnaire screen first!
  if (!user) {
    return <AuthOnboarding />;
  }

  // Authenticated workspace
  return (
    <div className="app-frame-container">
      {/* Profile & Login Modals */}
      <ProfileModal />
      <LoginModal />

      <Sidebar />
      <main className="app-main-canvas">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/expenses" element={<Transactions />} />
          <Route path="/budget" element={<CategoryAdjuster />} />
          <Route path="/categories" element={<CategoryAdjuster />} />
          <Route path="/savings" element={<Savings />} />
          <Route path="/analysis" element={<MonthlyAnalysis />} />
          <Route path="/analytics" element={<MonthlyAnalysis />} />
          <Route path="/investments" element={<Investments />} />
          <Route path="/buffer" element={<BufferSpace />} />
          <Route path="/sync" element={<PhoneSync />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Mobile PWA Install Prompt & Instructions */}
      <InstallPwaModal />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'var(--card-bg)',
              color: 'var(--text-dark)',
              border: '1px solid var(--hairline)',
              boxShadow: 'none',
              borderRadius: '8px',
              fontSize: '13px',
              fontFamily: 'var(--font-body)',
              fontWeight: 400
            }
          }}
        />
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
