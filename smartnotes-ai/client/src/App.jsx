import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import MaterialsPage from './pages/MaterialsPage';
import MaterialDetailPage from './pages/MaterialDetailPage';
import SmartNotesPage from './pages/SmartNotesPage';
import MindMapsPage from './pages/MindMapsPage';
import HistoryPage from './pages/HistoryPage';
import SettingsPage from './pages/SettingsPage';

function PublicAppPage({ children }) {
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<PublicAppPage>{({ openUpload }) => <DashboardPage openUpload={openUpload} />}</PublicAppPage>} />
            <Route path="/materials" element={<PublicAppPage>{({ openUpload }) => <MaterialsPage openUpload={openUpload} />}</PublicAppPage>} />
            <Route path="/materials/:id" element={<PublicAppPage><MaterialDetailPage /></PublicAppPage>} />
            <Route path="/notes" element={<PublicAppPage><SmartNotesPage /></PublicAppPage>} />
            <Route path="/mindmaps" element={<PublicAppPage><MindMapsPage /></PublicAppPage>} />
            <Route path="/history" element={<PublicAppPage><HistoryPage /></PublicAppPage>} />
            <Route path="/settings" element={<PublicAppPage><SettingsPage /></PublicAppPage>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
