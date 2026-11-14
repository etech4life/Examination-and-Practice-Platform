import { useState } from 'react';
import StaffTopNav from './StaffTopNav';
import StaffSidebar from './StaffSidebar';

interface StaffLayoutProps {
  children: React.ReactNode;
}

export default function StaffLayout({ children }: StaffLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <StaffTopNav
        onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
        sidebarOpen={sidebarOpen}
      />
      <StaffSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main
        className={`pt-14 transition-all duration-200 ease-in-out ${
          sidebarOpen ? 'lg:pl-56' : 'lg:pl-0'
        }`}
      >
        <div className="p-5 lg:p-6 min-h-[calc(100vh-3.5rem)]">{children}</div>
      </main>
    </div>
  );
}
