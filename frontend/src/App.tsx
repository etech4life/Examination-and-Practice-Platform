import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { IndexPage, DashboardPage, ExamPage, GuidelinesPage, LoginPage, RegisterPage } from '@/pages';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<IndexPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/exam/:examId" element={<ExamPage />} />
        <Route path="/guidelines" element={<GuidelinesPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
