import { Navigate } from 'react-router-dom';
import { LandingNavbar, LandingFooter } from '@/components/landing';
import { StudentDashboard } from '@/components/dashboard';
import { authService } from '@/services/authService';

export default function DashboardPage() {
  // The dashboard needs a real student session from /auth/student/login.
  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-white text-black font-sans flex flex-col justify-between">
      <div className="w-full min-w-0">
        <LandingNavbar />
        <main className="w-full min-w-0">
          <StudentDashboard />
        </main>
      </div>
      <LandingFooter showCta={false} />
    </div>
  );
}
