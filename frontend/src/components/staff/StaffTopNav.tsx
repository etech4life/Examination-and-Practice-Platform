import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ChevronDown, LogOut, User, Bell, Wifi } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import { staffService } from '@/services/staffService';
import type { Staff } from '@/types';

interface StaffTopNavProps {
  onMenuToggle: () => void;
  sidebarOpen: boolean;
}

export default function StaffTopNav({ onMenuToggle, sidebarOpen }: StaffTopNavProps) {
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const staff: Staff | null = staffService.getStoredStaff();

  const displayName = staff?.fullName || [staff?.firstName, staff?.lastName].filter(Boolean).join(' ') || 'Staff User';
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
    <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-[#004D70] border-b border-[#003852] flex items-center px-4 gap-4">
      {/* Sidebar toggle + brand */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onMenuToggle}
          aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          className="p-1.5 rounded-[2px] hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
        >
          <div className="w-4 h-3.5 flex flex-col justify-between">
            <span className={`block h-0.5 bg-current transition-all ${sidebarOpen ? 'rotate-45 translate-y-1.5' : ''}`} />
            <span className={`block h-0.5 bg-current transition-all ${sidebarOpen ? 'opacity-0' : ''}`} />
            <span className={`block h-0.5 bg-current transition-all ${sidebarOpen ? '-rotate-45 -translate-y-1.5' : ''}`} />
          </div>
        </button>

        <img src={urLogo} alt="UR" className="h-7 w-7 object-contain" />
        <div className="hidden sm:block leading-tight">
          <span className="block text-xs font-bold text-white uppercase tracking-wider leading-none">
            University of Rwanda
          </span>
          <span className="block text-[10px] text-white/60 font-medium leading-none mt-0.5">
            Examination Staff Portal
          </span>
        </div>
      </div>

      {/* Global search */}
      <div className="flex-1 max-w-md mx-auto hidden md:block">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/50 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search modules, students, exams..."
            className="w-full pl-9 pr-4 py-1.5 bg-white/10 border border-white/15 rounded-[2px] text-xs text-white placeholder:text-white/40 focus:outline-none focus:bg-white/15 focus:border-white/30 transition-all"
          />
        </div>
      </div>

      {/* Right controls */}
      <div className="ml-auto flex items-center gap-2 shrink-0">
        {/* Live sync indicator */}
        <div className="hidden sm:flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-400/25 rounded-[2px] px-2.5 py-1">
          <Wifi className="w-3 h-3 text-emerald-400" />
          <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">Live</span>
        </div>

        {/* Notifications */}
        <button
          type="button"
          className="relative p-1.5 rounded-[2px] hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="w-4 h-4" />
        </button>

        {/* Profile dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-[2px] hover:bg-white/10 transition-colors cursor-pointer"
            aria-expanded={profileOpen}
          >
            <div className="w-7 h-7 rounded-full bg-white/20 border border-white/30 flex items-center justify-center">
              <span className="text-[10px] font-bold text-white">{initials}</span>
            </div>
            <span className="hidden sm:block text-xs font-semibold text-white/90 max-w-[120px] truncate">
              {displayName}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-white/60 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-slate-200 rounded-[2px] shadow-lg py-1 z-50">
              <div className="px-3 py-2 border-b border-slate-100">
                <p className="text-xs font-bold text-black truncate">{displayName}</p>
                <p className="text-[10px] text-slate-500 truncate">{staff?.email || staff?.role || 'Examination Officer'}</p>
              </div>
              <button
                type="button"
                onClick={() => { setProfileOpen(false); }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-slate-400" />
                My Profile
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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
