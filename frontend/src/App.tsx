import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import {
  IndexPage,
  DashboardPage,
  ExamPage,
  GuidelinesPage,
  LoginPage,
  ForgotPasswordPage,
  StaffLoginPage,
  StaffDashboardPage,
} from '@/pages';
import VerifyCertificatePage from '@/pages/VerifyCertificatePage';

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);

  return null;
}

export default function App() {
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
        <Route path="/staff/login" element={<StaffLoginPage />} />
        <Route path="/staff/dashboard" element={<StaffDashboardPage />} />
        <Route path="/staff/dashboard/:tab" element={<StaffDashboardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
