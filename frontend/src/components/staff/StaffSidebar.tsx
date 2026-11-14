import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  UploadCloud,
  ShieldCheck,
  Activity,
  Users,
  User,
  X,
} from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';

interface NavItem {
  label: string;
  icon: React.ElementType;
  tab: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', icon: LayoutDashboard, tab: 'overview' },
  { label: 'Manage Exams', icon: BookOpen, tab: 'exams' },
  { label: 'Upload & Create', icon: UploadCloud, tab: 'upload' },
  { label: 'Rules & Security', icon: ShieldCheck, tab: 'rules' },
  { label: 'Live Monitoring', icon: Activity, tab: 'monitor' },
  { label: 'Students', icon: Users, tab: 'students' },
  { label: 'Profile', icon: User, tab: 'profile' },
];

interface StaffSidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function StaffSidebar({
  mobileOpen = false,
  onMobileClose,
}: StaffSidebarProps) {
  const location = useLocation();
  const currentTab = location.pathname.split('/').pop() || 'overview';

  return (
    <>
      {/* Mobile backdrop overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar - static on desktop, slide-out drawer on mobile */}
      <aside
        className={`fixed left-0 top-0 lg:top-14 bottom-0 z-50 lg:z-40 w-64 lg:w-48 bg-[#003852] flex flex-col border-r border-[#002738] transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Mobile drawer header with close button (hidden on desktop) */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 lg:hidden">
          <div className="flex items-center gap-2.5">
            <img src={urLogo} alt="UR" className="h-6 w-6 object-contain" />
            <div className="leading-tight">
              <span className="block text-xs font-bold text-white uppercase tracking-wider">
                Staff Menu
              </span>
              <span className="block text-[10px] text-white/60">
                Examination Portal
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onMobileClose}
            className="p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section label */}
        <div className="px-3.5 pt-4 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
            Management
          </span>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 px-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ label, icon: Icon, tab }) => {
            const isActive =
              tab === 'overview'
                ? location.pathname === '/staff/dashboard' || currentTab === 'overview'
                : currentTab === tab;

            return (
              <NavLink
                key={tab}
                to={
                  tab === 'overview'
                    ? '/staff/dashboard'
                    : `/staff/dashboard/${tab}`
                }
                onClick={() => {
                  if (onMobileClose) {
                    onMobileClose();
                  }
                }}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors group ${
                  isActive
                    ? 'bg-[#004D70] text-white shadow-xs'
                    : 'text-white/70 hover:bg-white/8 hover:text-white'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-white/50 group-hover:text-white/80'
                  }`}
                />
                <span className="truncate">{label}</span>
                {tab === 'monitor' && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-3.5 py-3 border-t border-white/10 shrink-0">
          <p className="text-[10px] text-white/40 leading-snug">
            UR Examination
            <br />
            Staff Console
          </p>
        </div>
      </aside>
    </>
  );
}
