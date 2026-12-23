import { useState, useEffect } from 'react';
import {
  LandingNavbar,
  HeroSection,
  HowItWorksSection,
  ReadinessPillarsSection,
  LandingFooter,
  PartnerSchoolsStrip,
  ForSchoolsSection,
  VerifyCertificateBand,
} from '@/components/landing';
import { StudentDashboard } from '@/components/dashboard';
import { authService } from '@/services/authService';

export default function IndexPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated());

  useEffect(() => {
    const syncAuth = () => {
      setIsAuthenticated(authService.isAuthenticated());
    };

    window.addEventListener('auth-change', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('auth-change', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-white text-black font-sans flex flex-col justify-between">
      <div className="w-full min-w-0">
        <LandingNavbar />
        {isAuthenticated ? (
          <main className="w-full min-w-0">
            <StudentDashboard />
          </main>
        ) : (
          <main className="w-full min-w-0">
            <HeroSection />
            <PartnerSchoolsStrip />
            <HowItWorksSection />
            <ReadinessPillarsSection />
            <ForSchoolsSection />
            <VerifyCertificateBand />
          </main>
        )}
      </div>
      <LandingFooter />
    </div>
  );
}
