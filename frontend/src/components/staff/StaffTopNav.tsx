import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ChevronDown, LogOut, User, Bell, Menu } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import { staffService } from '@/services/staffService';
import type { Staff } from '@/types';

interface StaffTopNavProps {
  onMenuToggle?: () => void;
}

export default function StaffTopNav({ onMenuToggle }: StaffTopNavProps) {
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const staff: Staff | null = staffService.getStoredStaff();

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

  const handleSignOut = () => {
    staffService.staffLogout();
    navigate('/staff/login');
  };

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

      {/* Global search - 50% border radius (rounded-full) and transparent background */}
      <div className="flex-1 max-w-md mx-auto hidden md:block">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/60 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search modules, students, exams..."
            className="w-full pl-9 pr-4 py-1.5 bg-transparent border border-white/25 rounded-full text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/60 focus:bg-white/5 transition-all"
          />
        </div>
      </div>

      {/* Right controls */}
      <div className="ml-auto flex items-center gap-2 shrink-0">
        {/* Notifications */}
        <button
          type="button"
          className="p-1.5 rounded-md hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
        </button>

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
                <p className="text-[10px] text-slate-500 truncate">
                  {staff?.email || staff?.role || 'Examination Officer'}
                </p>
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
                Staff Profile
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors cursor-pointer border-t border-slate-100"
              >
                <LogOut className="w-3.5 h-3.5 text-red-500" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
