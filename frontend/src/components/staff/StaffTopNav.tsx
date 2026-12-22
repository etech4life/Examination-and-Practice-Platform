import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, User, Menu, ShieldCheck } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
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
    <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-[#004D70] border-b border-[#003852] flex items-center px-3 sm:px-5 gap-2.5 sm:gap-4">
      {/* Mobile Menu Button - opens the sidebar drawer on mobile */}
      <button
        type="button"
        onClick={onMenuToggle}
        className="p-1.5 -ml-1 text-white/90 hover:text-white hover:bg-white/10 rounded-md transition-colors lg:hidden cursor-pointer"
        aria-label="Open navigation menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* UR Brand */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <img src={urLogo} alt="UR" className="h-7 w-7 object-contain" />
        <div className="leading-tight">
          <span className="block text-xs font-bold text-white uppercase tracking-wider leading-none">
            University of Rwanda
          </span>
          <span className="block text-[10px] text-white/70 font-medium leading-none mt-0.5">
            Examination Staff Portal
          </span>
        </div>
      </div>

      {/* Right controls */}
      <div className="ml-auto flex items-center gap-2 shrink-0">
        <span
          className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${
            isAdmin ? 'bg-violet-400/20 border-violet-200/40 text-violet-50' : 'bg-white/10 border-white/25 text-white/85'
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
            className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 pr-1.5 py-1 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
            aria-expanded={profileOpen}
          >
            <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
              <span className="text-[10px] font-bold text-white">{initials}</span>
            </div>
            <span className="hidden sm:block text-xs font-semibold text-white/90 max-w-[120px] truncate">
              {displayName}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-white/60 transition-transform ${
                profileOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-slate-200 rounded-md shadow-lg py-1 z-50">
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
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-slate-400" />
                My Profile
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors cursor-pointer border-t border-slate-100"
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
