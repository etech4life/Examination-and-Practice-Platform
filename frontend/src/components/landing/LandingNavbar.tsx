import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Phone,
  Mail,
  FileText,
  LayoutDashboard,
  Clock,
  CheckCircle2,
  Award,
  User,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import { authService } from '@/services/authService';
import type { Student } from '@/types';

export default function LandingNavbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated());
  const [student, setStudent] = useState<Student | null>(() => authService.getStoredStudent());
  const [headerHeight, setHeaderHeight] = useState(104);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const navBarRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Measure fixed header bars height so page content starts directly below without overlap
  useEffect(() => {
    const el = navBarRef.current;
    if (!el) return;

    const updateHeight = () => {
      setHeaderHeight(el.getBoundingClientRect().height);
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    window.addEventListener('resize', updateHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateHeight);
    };
  }, [isAuthenticated]);

  // Keep header synced with auth state changes across tabs or components
  useEffect(() => {
    const syncAuth = () => {
      setIsAuthenticated(authService.isAuthenticated());
      setStudent(authService.getStoredStudent());
    };

    window.addEventListener('auth-change', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('auth-change', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
    authService.logout();
    navigate('/');
  };

  // Helper to check active workspace tab
  const searchParams = new URLSearchParams(location.search);
  const isWorkspacePath = location.pathname === '/' || location.pathname === '/dashboard';
  const currentTab = isWorkspacePath ? searchParams.get('tab') || 'overview' : '';
  const tabBase = location.pathname === '/dashboard' ? '/dashboard' : '/';

  const displayName = authService.getStudentDisplayName(student);
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('') || 'UR';

  const studentNavItems = [
    { id: 'overview', label: 'Dashboard', to: tabBase, icon: LayoutDashboard },
    { id: 'remaining', label: 'Remaining Exams', to: `${tabBase}?tab=remaining`, icon: Clock },
    { id: 'done', label: 'Done Exams', to: `${tabBase}?tab=done`, icon: CheckCircle2 },
    { id: 'certificates', label: 'Certificates', to: `${tabBase}?tab=certificates`, icon: Award },
  ];

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 w-full bg-white shadow-xs">
        <div ref={navBarRef}>
          {/* Top contact bar */}
      <div className="bg-[#004D70] text-white text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-8 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <span className="font-semibold text-white tracking-wide uppercase text-[11px] sm:text-xs whitespace-nowrap">
              University of Rwanda
            </span>
            <span className="text-white/40 hidden sm:inline">|</span>
            <a
              href="tel:+250796194401"
              className="hidden sm:inline-flex items-center gap-1.5 text-white hover:underline transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-white" />
              <span>Helpdesk: +250 796 194 401</span>
            </a>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <a
              href="tel:+250796194401"
              aria-label="Call Helpdesk: +250 796 194 401"
              title="Helpdesk: +250 796 194 401"
              className="sm:hidden inline-flex items-center justify-center p-1 rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-white" />
            </a>

            <a
              href="mailto:exams.support@ur.ac.rw"
              aria-label="Email Helpdesk: exams.support@ur.ac.rw"
              title="exams.support@ur.ac.rw"
              className="inline-flex items-center gap-1.5 text-white hover:underline transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-white" />
              <span className="hidden sm:inline">exams.support@ur.ac.rw</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="bg-[#00618B] text-white px-4 sm:px-8 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Logo and institution header */}
          <Link to="/" className="flex items-center gap-3.5 shrink-0">
            <img
              src={urLogo}
              alt="University of Rwanda"
              className="h-12 w-12 sm:h-13 sm:w-13 object-contain shrink-0"
            />
            <div className="flex flex-col">
              <span className="text-sm sm:text-base font-bold tracking-tight uppercase leading-tight text-white">
                University of Rwanda
              </span>
              <span className="text-[11px] sm:text-xs text-white/90 font-medium tracking-wide">
                {isAuthenticated && student?.department
                  ? `${student.department}`
                  : 'Online Exam Practice Platform'}
              </span>
            </div>
          </Link>

          {/* Authenticated Desktop Navigation */}
          {isAuthenticated ? (
            <div className="hidden lg:flex items-center gap-1.5">
              {studentNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[2px] transition-colors ${
                      isActive
                        ? 'bg-[#004D70] text-white'
                        : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {/* Student Profile Dropdown */}
              <div className="relative ml-3 pl-3 border-l border-white/20" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 transition-colors cursor-pointer text-left"
                >
                  <div className="w-8 h-8 rounded-full bg-white text-[#004D70] font-extrabold text-xs flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-white leading-tight max-w-[140px] truncate">
                      {displayName}
                    </span>
                    <span className="text-[10px] text-white/80 font-mono">
                      {student?.registrationNumber || 'Student'}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-white/80 transition-transform ${
                      isProfileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isProfileOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white text-black shadow-xl border border-slate-200 rounded-[2px] py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-xs font-bold text-black truncate">{displayName}</p>
                      <p className="text-[11px] text-[#00618B] font-semibold mt-0.5">
                        ID: {student?.registrationNumber}
                      </p>
                      {student?.college && (
                        <p className="text-[11px] text-black/60 mt-0.5 truncate">
                          {student.college}
                        </p>
                      )}
                    </div>

                    <div className="py-1">
                      <Link
                        to={`${tabBase}?tab=profile`}
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-black hover:bg-slate-50 transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-[#00618B]" />
                        <span>My Profile</span>
                      </Link>
                      <Link
                        to="/guidelines"
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-black hover:bg-slate-50 transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#00618B]" />
                        <span>Exam Guidelines</span>
                      </Link>
                    </div>

                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-black hover:bg-slate-50 transition-colors cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5 text-[#004D70]" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Guest Desktop Links */
            <div className="hidden sm:flex items-center gap-6">
              <Link
                to="/guidelines"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:underline transition-colors"
              >
                <FileText className="w-4 h-4 text-white" />
                <span>Exam Guidelines</span>
              </Link>

              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 rounded-full transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-5 py-2 text-sm font-semibold text-[#004D70] bg-white hover:bg-slate-100 rounded-full shadow-xs transition-colors"
                >
                  Register
                </Link>
              </div>
            </div>
          )}

          {/* Mobile/Tablet Hamburger Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className={`${
              isAuthenticated ? 'lg:hidden' : 'sm:hidden'
            } p-2 rounded-md hover:bg-white/10 text-white cursor-pointer`}
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6 text-white" />
            ) : (
              <Menu className="w-6 h-6 text-white" />
            )}
          </button>
        </div>
      </div>
        </div>

      {/* Mobile Dropdown Drawer */}
      {isMobileMenuOpen && (
        <div
          className={`${
            isAuthenticated ? 'lg:hidden' : 'sm:hidden'
          } bg-[#004D70] text-white border-t border-white/15 px-4 py-3.5 space-y-3 shadow-lg`}
        >
          {isAuthenticated ? (
            /* Authenticated Mobile Drawer */
            <>
              <div className="p-3 bg-white/10 rounded-[2px] flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white text-[#004D70] font-extrabold text-xs flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{displayName}</p>
                  <p className="text-[11px] text-white/80 font-mono">
                    ID: {student?.registrationNumber}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                {studentNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <Link
                      key={item.id}
                      to={item.to}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center justify-between p-2.5 rounded-[2px] text-xs font-semibold transition-colors ${
                        isActive ? 'bg-[#00618B] text-white' : 'text-white/90 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 text-white shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-white/60 text-sm leading-none">&gt;</span>
                    </Link>
                  );
                })}

                <Link
                  to={`${tabBase}?tab=profile`}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between p-2.5 rounded-[2px] text-xs font-semibold transition-colors ${
                    currentTab === 'profile' ? 'bg-[#00618B] text-white' : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <User className="w-4 h-4 text-white shrink-0" />
                    <span>My Profile</span>
                  </span>
                  <span className="text-white/60 text-sm leading-none">&gt;</span>
                </Link>
              </div>

              <div className="pt-2 border-t border-white/15">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-bold bg-white text-[#004D70] rounded-[2px] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          ) : (
            /* Guest Mobile Drawer */
            <>
              <div className="space-y-1">
                <Link
                  to="/guidelines"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-white shrink-0" />
                    <span>Exam Guidelines</span>
                  </span>
                  <span className="text-white/60 font-sans text-sm leading-none">&gt;</span>
                </Link>

                <a
                  href="tel:+250796194401"
                  className="flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-white shrink-0" />
                    <span>Helpdesk: +250 796 194 401</span>
                  </span>
                  <span className="text-white/60 font-sans text-sm leading-none">&gt;</span>
                </a>

                <a
                  href="mailto:exams.support@ur.ac.rw"
                  className="flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-white shrink-0" />
                    <span>exams.support@ur.ac.rw</span>
                  </span>
                  <span className="text-white/60 font-sans text-sm leading-none">&gt;</span>
                </a>
              </div>

              <div className="pt-2 border-t border-white/15 grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2.5 px-3 text-center text-xs font-bold text-white border border-white/30 rounded-full hover:bg-white/10 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2.5 px-3 text-center text-xs font-bold bg-white text-[#004D70] rounded-full hover:bg-slate-100 transition-colors shadow-xs"
                >
                  Register
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </header>
      <div style={{ height: headerHeight }} aria-hidden="true" />
    </>
  );
}
