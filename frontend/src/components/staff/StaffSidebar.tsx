import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  UploadCloud,
  ShieldCheck,
  Activity,
  Users,
  X,
} from 'lucide-react';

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
];

interface StaffSidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function StaffSidebar({ open, onClose }: StaffSidebarProps) {
  const location = useLocation();
  const currentTab = location.pathname.split('/').pop() || 'overview';

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={`fixed left-0 top-14 bottom-0 z-40 w-56 bg-[#003852] flex flex-col transition-transform duration-200 ease-in-out ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Mobile close button */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 lg:hidden">
          <span className="text-xs font-bold uppercase tracking-wider text-white/60">Navigation</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-white/60 hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section label */}
        <div className="px-4 pt-4 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/35">
            Management
          </span>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 px-2 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ label, icon: Icon, tab }) => {
            const isActive =
              tab === 'overview'
                ? location.pathname === '/staff/dashboard' || currentTab === 'overview'
                : currentTab === tab;

            return (
              <NavLink
                key={tab}
                to={tab === 'overview' ? '/staff/dashboard' : `/staff/dashboard/${tab}`}
                onClick={() => { if (window.innerWidth < 1024) onClose(); }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[2px] text-sm font-medium transition-colors group ${
                  isActive
                    ? 'bg-[#004D70] text-white'
                    : 'text-white/65 hover:bg-white/8 hover:text-white/90'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? 'text-white' : 'text-white/50 group-hover:text-white/80'
                  }`}
                />
                <span>{label}</span>
                {tab === 'monitor' && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/10 shrink-0">
          <p className="text-[10px] text-white/35 leading-snug">
            UR Examination System
            <br />
            Staff Management Console
          </p>
        </div>
      </aside>
    </>
  );
}
