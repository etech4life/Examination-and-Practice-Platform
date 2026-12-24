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
  ClipboardCheck,
  Award,
} from 'lucide-react';
import { SchoolLogo } from '@/components/brand/Brand';
import { staffService } from '@/services/staffService';

interface NavItem {
  label: string;
  icon: React.ElementType;
  tab: string;
}

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Teaching',
    items: [
      { label: 'Overview', icon: LayoutDashboard, tab: 'overview' },
      { label: 'Assessments', icon: BookOpen, tab: 'exams' },
      { label: 'Question Bank', icon: UploadCloud, tab: 'upload' },
      { label: 'Marking', icon: ClipboardCheck, tab: 'marking' },
    ],
  },
  {
    label: 'Integrity',
    items: [
      { label: 'Live Monitoring', icon: Activity, tab: 'monitor' },
      { label: 'Rules & Security', icon: ShieldCheck, tab: 'rules' },
    ],
  },
  {
    label: 'People',
    items: [
      { label: 'Students', icon: Users, tab: 'students' },
      { label: 'Certificates', icon: Award, tab: 'certificates' },
      { label: 'My Profile', icon: User, tab: 'profile' },
    ],
  },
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
  const staff = staffService.getStoredStaff();
  const school = staffService.getStoredInstitution();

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
        className={`fixed left-0 top-0 lg:top-14 bottom-0 z-50 lg:z-40 w-64 lg:w-48 bg-ur-navy flex flex-col border-r border-ur-navy-deep transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Mobile drawer header with close button (hidden on desktop) */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 lg:hidden">
          <div className="flex items-center gap-2.5">
            <SchoolLogo institution={school} className="h-7 w-7 text-[9px]" rounded="rounded-md" />
            <div className="leading-tight">
              <span className="block text-xs font-bold text-white uppercase tracking-wider">
                Staff Menu
              </span>
              <span className="block text-[10px] text-white/60 truncate max-w-[10rem]">
                {school?.shortName || 'Examination portal'}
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

        {/* Navigation items */}
        <nav className="flex-1 px-3 pb-3 overflow-y-auto" aria-label="Staff console">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 pt-5 pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/35">{group.label}</p>
              <div className="space-y-0.5">
          {group.items.map(({ label, icon: Icon, tab }) => {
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
                className={`relative flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors group ${
                  isActive
                    ? 'bg-white/10 text-white before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-gradient-to-b before:from-ur-primary before:to-ur-accent'
                    : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive
                      ? 'text-ur-primary-light'
                      : 'text-white/45 group-hover:text-white/80'
                  }`}
                />
                <span className="truncate">{label}</span>
                {tab === 'monitor' && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-ur-accent animate-pulse" />
                )}
              </NavLink>
            );
          })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: who is signed in, and with which role */}
        <div className="px-5 py-4 border-t border-white/10 shrink-0">
          <p className="text-[11px] font-semibold text-white/85 truncate">{staff?.fullName || 'Staff member'}</p>
          <p className="text-[10px] text-white/50">
            {staff?.role === 'admin' ? `Administrator · ${school?.shortName || 'whole school'}` : 'Lecturer · own programme'}
          </p>
        </div>
      </aside>
    </>
  );
}
