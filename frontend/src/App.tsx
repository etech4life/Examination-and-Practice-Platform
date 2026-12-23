import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import {
  IndexPage,
  DashboardPage,
  ExamPage,
  GuidelinesPage,
  LoginPage,
  ForgotPasswordPage,
  StaffDashboardPage,
} from '@/pages';
import VerifyCertificatePage from '@/pages/VerifyCertificatePage';
import PlatformConsolePage from '@/pages/PlatformConsolePage';
import { platformService } from '@/services/platformService';

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);

  return null;
}

export default function App() {
  // The platform name is a server setting (APP_NAME), so the tab title follows it.
  useEffect(() => {
    platformService.getBrand().then((brand) => {
      document.title = `${brand.name} · Digital exam practice`;
    });
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<IndexPage />} />
        <Route path="/remaining" element={<DashboardPage />} />
        <Route path="/done" element={<DashboardPage />} />
        <Route path="/certificates" element={<DashboardPage />} />
        <Route path="/profile" element={<DashboardPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/:tab" element={<DashboardPage />} />
        <Route path="/modules" element={<DashboardPage />} />
        <Route path="/exam/assessment/:assessmentId" element={<ExamPage />} />
        <Route path="/exam/session/:sessionId" element={<ExamPage />} />
        <Route path="/exam/:examId" element={<ExamPage />} />
        <Route path="/guidelines" element={<GuidelinesPage />} />
        <Route path="/verify" element={<VerifyCertificatePage />} />
        <Route path="/verify/:code" element={<VerifyCertificatePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/staff/login" element={<LoginPage />} />
        <Route path="/staff/dashboard" element={<StaffDashboardPage />} />
        <Route path="/staff/dashboard/:tab" element={<StaffDashboardPage />} />
        <Route path="/platform" element={<PlatformConsolePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
