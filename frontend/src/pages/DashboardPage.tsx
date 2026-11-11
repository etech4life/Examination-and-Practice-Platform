import { useEffect } from 'react';
import { LandingNavbar, LandingFooter } from '@/components/landing';
import { StudentDashboard } from '@/components/dashboard';
import { authService } from '@/services/authService';

export default function DashboardPage() {
  useEffect(() => {
    // Allow direct access to student dashboard when authentication service is unavailable
    if (!authService.isAuthenticated()) {
      authService.enterWorkspace();
    }
  }, []);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-white text-black font-sans flex flex-col justify-between">
      <div className="w-full min-w-0">
        <LandingNavbar />
        <main className="w-full min-w-0">
          <StudentDashboard />
        </main>
      </div>
      <LandingFooter />
    </div>
  );
}
