import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, User, Menu, ShieldCheck } from 'lucide-react';
import { SchoolLogo } from '@/components/brand/Brand';
import { useBrand } from '@/hooks/useBrand';
import { staffService } from '@/services/staffService';
import type { Staff } from '@/types';

interface StaffTopNavProps {
  onMenuToggle?: () => void;
}

export default function StaffTopNav({ onMenuToggle }: StaffTopNavProps) {
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const staff: Staff | null = staffService.getStoredStaff();
  const isAdmin = staff?.role === 'admin';
  const school = staffService.getStoredInstitution();
  const brand = useBrand();

  const displayName =
    staff?.fullName ||
    [staff?.firstName, staff?.lastName].filter(Boolean).join(' ') ||
    'Staff User';
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Revokes the token on the server before leaving, so it cannot be reused.
  const handleSignOut = async () => {
    setSigningOut(true);
    await staffService.staffLogout();
    navigate('/staff/login?reason=signed_out', { replace: true });
  };

  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setProfileOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [profileOpen]);

  return (
    <header className="dts-rule fixed top-0 left-0 right-0 z-50 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center px-3 sm:px-5 gap-2.5 sm:gap-4">
      {/* Mobile Menu Button - opens the sidebar drawer on mobile */}
      <button
        type="button"
        onClick={onMenuToggle}
        className="p-1.5 -ml-1 text-black hover:bg-slate-100 rounded-lg transition-colors lg:hidden cursor-pointer"
        aria-label="Open navigation menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* The staff member's school */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <SchoolLogo institution={school} className="h-8 w-8 text-[10px]" rounded="rounded-md" />
        <div className="leading-tight min-w-0">
          <span className="block text-sm font-extrabold text-ur-primary-dark tracking-tight leading-none truncate max-w-[11rem] sm:max-w-xs">
            {school?.name || 'Staff console'}
          </span>
          <span className="block text-[10px] text-ur-muted font-semibold uppercase tracking-[0.1em] leading-none mt-1 truncate">
            Staff console · {brand.name}
          </span>
        </div>
      </div>

      {/* Right controls */}
      <div className="ml-auto flex items-center gap-2 shrink-0">
        <span
          className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.06em] ${
            isAdmin ? 'bg-violet-50 text-violet-700' : 'bg-ur-primary-soft text-ur-ink'
          }`}
        >
          <ShieldCheck className="w-3 h-3" />
          {isAdmin ? 'Administrator' : 'Lecturer'}
        </span>

        {/* Profile dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 pr-1.5 py-1 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            aria-expanded={profileOpen}
          >
            <div className="w-8 h-8 rounded-full bg-ur-primary ring-2 ring-ur-primary/20 flex items-center justify-center shrink-0">
              <span className="text-[10px] font-bold text-white">{initials}</span>
            </div>
            <span className="hidden sm:block text-[13px] font-semibold text-black max-w-[140px] truncate">
              {displayName}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-ur-muted transition-transform ${
                profileOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-[0_10px_30px_#0000001f] p-1.5 z-50">
              <div className="px-3.5 py-2.5 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900 truncate">{displayName}</p>
                <p className="text-[10px] text-slate-500 truncate">{staff?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/staff/dashboard/profile');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-slate-700 hover:bg-ur-primary-soft hover:text-ur-ink transition-colors cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-slate-400" />
                My Profile
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-red-500" />
                {signingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
