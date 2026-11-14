import { useState } from 'react';
import StaffTopNav from './StaffTopNav';
import StaffSidebar from './StaffSidebar';

interface StaffLayoutProps {
  children: React.ReactNode;
}

export default function StaffLayout({ children }: StaffLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 font-sans antialiased text-slate-800 selection:bg-[#004D70] selection:text-white">
      <StaffTopNav onMenuToggle={() => setMobileMenuOpen((prev) => !prev)} />
      <StaffSidebar
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />
      <main className="pt-14 lg:pl-48 transition-all duration-200 ease-in-out">
        <div className="p-4 sm:p-5 lg:p-6 min-h-[calc(100vh-3.5rem)]">{children}</div>
      </main>
    </div>
  );
}
