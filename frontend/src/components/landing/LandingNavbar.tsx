import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Mail,
  FileText,
  LayoutDashboard,
  CheckCircle2,
  Award,
  User,
  LogOut,
  ChevronDown,
  BookOpen,
  BadgeCheck,
  ArrowRight,
} from 'lucide-react';
import { useBrand, useInstitution } from '@/hooks/useBrand';
import { PlatformMark, SchoolLogo } from '@/components/brand/Brand';
import { authService } from '@/services/authService';
import type { Student } from '@/types';

export default function LandingNavbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated());
  const [student, setStudent] = useState<Student | null>(() => authService.getStoredStudent());
  const [headerHeight, setHeaderHeight] = useState(104);
  const brand = useBrand();
  const institution = useInstitution();
  // Signed-in students see their own school; visitors see the platform.
  const school = isAuthenticated ? institution : null;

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
  const pathSegment = location.pathname.replace(/\/+$/, '').split('/').pop() || '';
  const tabRoutes = ['modules', 'remaining', 'done', 'certificates', 'profile'];
  const isWorkspacePath =
    location.pathname === '/' ||
    location.pathname === '/dashboard' ||
    location.pathname.startsWith('/dashboard/') ||
    tabRoutes.includes(pathSegment);
  const queryTab = new URLSearchParams(location.search).get('tab');
  const currentTab = isWorkspacePath
    ? tabRoutes.includes(pathSegment)
      ? pathSegment
      : queryTab || 'overview'
    : '';
  const useDashboardPrefix = location.pathname.startsWith('/dashboard');
  const tabPath = (tab: string) => {
    if (tab === 'overview') return useDashboardPrefix ? '/dashboard' : '/';
    return useDashboardPrefix ? `/dashboard/${tab}` : `/${tab}`;
  };

  const displayName = authService.getStudentDisplayName(student);
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('') || 'ME';

  const guestLinks = [
    { label: 'How it works', href: '/#how-it-works' },
    { label: 'Features', href: '/#features' },
    { label: 'For schools', href: '/#for-schools' },
  ];

  const studentNavItems = [
    { id: 'overview', label: 'Dashboard', to: tabPath('overview'), icon: LayoutDashboard },
    { id: 'modules', label: 'My Modules', to: tabPath('modules'), icon: BookOpen },
    { id: 'remaining', label: 'Past Papers', to: tabPath('remaining'), icon: FileText },
    { id: 'done', label: 'Done Exams', to: tabPath('done'), icon: CheckCircle2 },
    { id: 'certificates', label: 'Certificates', to: tabPath('certificates'), icon: Award },
  ];

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 w-full bg-white/95 backdrop-blur-md shadow-[0_8px_24px_-14px_#14285138]">
        <div ref={navBarRef}>
          {/* Top contact bar */}
      <div className="bg-ur-primary-dark text-white text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-8 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <span className="font-semibold text-white tracking-wide uppercase text-[11px] sm:text-xs whitespace-nowrap">
              {brand.name}
            </span>
            <span className="text-white/40 hidden sm:inline">|</span>
            <span className="hidden sm:inline text-white/85 truncate">
              {school ? school.name : 'Exam practice for universities and secondary schools'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {brand.supportEmail && (
              <a
                href={`mailto:${brand.supportEmail}`}
                aria-label={`Email support: ${brand.supportEmail}`}
                title={brand.supportEmail}
                className="inline-flex items-center gap-1.5 text-white hover:underline transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-white" />
                <span className="hidden sm:inline">{brand.supportEmail}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="dts-rule bg-transparent text-black px-4 sm:px-8 border-b border-slate-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 min-h-[72px]">
          {/* Logo and institution header */}
          <Link to="/" className="flex items-center gap-3.5 shrink-0">
            {school ? (
              <span className="rounded-lg bg-white p-1 shrink-0 ring-1 ring-slate-200">
                <SchoolLogo institution={school} className="h-10 w-10 sm:h-11 sm:w-11" />
              </span>
            ) : (
              <PlatformMark className="h-11 w-11 sm:h-12 sm:w-12 shrink-0" />
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-base sm:text-lg font-black tracking-tight leading-tight text-ur-primary-dark truncate max-w-[14rem] sm:max-w-xs">
                {school ? school.name : brand.name}
              </span>
              <span className="text-[10px] sm:text-[11px] text-ur-muted font-semibold uppercase tracking-[0.12em] mt-0.5">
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
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold rounded-lg transition-colors ${
                      isActive
                        ? 'bg-ur-primary-soft text-ur-ink'
                        : 'text-ur-muted hover:text-ur-ink hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {/* Student Profile Dropdown */}
              <div className="relative ml-3 pl-3 border-l border-slate-200" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer text-left"
                >
                  <div className="w-8 h-8 rounded-full bg-ur-primary text-white ring-2 ring-ur-primary/25 font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                    {student?.profilePicture ? (
                      <img
                        src={student.profilePicture}
                        alt={displayName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-black leading-tight max-w-[140px] truncate">
                      {displayName}
                    </span>
                    <span className="text-[10px] text-ur-muted tabular-nums">
                      {student?.registrationNumber || 'Student'}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-ur-muted transition-transform ${
                      isProfileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isProfileOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white text-black shadow-[0_10px_30px_#0000001f] border border-slate-200 rounded-xl p-1.5 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-xs font-bold text-black truncate">{displayName}</p>
                      <p className="text-[11px] text-ur-ink font-semibold mt-0.5">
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
                        to={tabPath('profile')}
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-black hover:bg-slate-50 transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-ur-ink" />
                        <span>My Profile</span>
                      </Link>
                      <Link
                        to="/guidelines"
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-black hover:bg-slate-50 transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-ur-ink" />
                        <span>Exam Guidelines</span>
                      </Link>
                    </div>

                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-black hover:bg-slate-50 transition-colors cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5 text-ur-primary-dark" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Guest Desktop Links */
            <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
              {guestLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="px-3.5 py-2 text-sm font-medium tracking-[-0.01em] text-ur-muted hover:text-ur-ink rounded-md transition-colors"
                >
                  {link.label}
                </a>
              ))}
              <Link
                to="/guidelines"
                className="px-3.5 py-2 text-sm font-medium tracking-[-0.01em] text-ur-muted hover:text-ur-ink rounded-md transition-colors"
              >
                Guidelines
              </Link>
              <Link
                to="/verify"
                className="px-3.5 py-2 text-sm font-medium tracking-[-0.01em] text-ur-muted hover:text-ur-ink rounded-md transition-colors"
              >
                Verify certificate
              </Link>
              <span className="mx-2 h-6 w-px bg-slate-200" aria-hidden="true" />
              <Link
                to="/staff/login"
                className="px-3.5 py-2 text-sm font-medium tracking-[-0.01em] text-ur-muted hover:text-ur-ink rounded-md transition-colors"
              >
                Staff
              </Link>
              <Link
                to="/login"
                className="ml-1 inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-ur-primary hover:bg-ur-primary-hover hover:-translate-y-px hover:shadow-[0_4px_12px_#23a8de59] rounded-lg transition-all"
              >
                Sign in
                <ArrowRight className="w-4 h-4" />
              </Link>
            </nav>
          )}

          {/* Mobile/Tablet Hamburger Button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-black cursor-pointer"
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>
        </div>

      {/* Mobile Dropdown Drawer */}
      {isMobileMenuOpen && (
        <div
          className={`lg:hidden bg-ur-primary-dark text-white border-t border-white/15 px-4 py-3.5 space-y-3 shadow-lg`}
        >
          {isAuthenticated ? (
            /* Authenticated Mobile Drawer */
            <>
              <div className="p-3 bg-white/10 rounded-lg flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white text-ur-primary-dark font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                  {student?.profilePicture ? (
                    <img
                      src={student.profilePicture}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{displayName}</p>
                  <p className="text-[11px] text-white/80 tabular-nums">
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
                      className={`flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold transition-colors ${
                        isActive ? 'bg-ur-primary text-white' : 'text-white/90 hover:bg-white/10'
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
                  to={tabPath('profile')}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold transition-colors ${
                    currentTab === 'profile' ? 'bg-ur-primary text-white' : 'text-white/90 hover:bg-white/10'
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
                  className="w-full py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-bold bg-white text-ur-primary-dark rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          ) : (
            /* Guest Mobile Drawer */
            <>
              <div className="space-y-0.5">
                {guestLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block p-2.5 rounded-lg text-sm font-medium text-white hover:bg-white/10 transition-colors"
                  >
                    {link.label}
                  </a>
                ))}
                <Link
                  to="/guidelines"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-2 p-2.5 rounded-lg text-sm font-medium text-white hover:bg-white/10 transition-colors"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  Exam guidelines
                </Link>
                <Link
                  to="/verify"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-2 p-2.5 rounded-lg text-sm font-medium text-white hover:bg-white/10 transition-colors"
                >
                  <BadgeCheck className="w-4 h-4 shrink-0" />
                  Verify a certificate
                </Link>
              </div>

              <div className="pt-3 border-t border-white/15 grid grid-cols-2 gap-2">
                <Link
                  to="/staff/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2.5 px-3 text-center text-sm font-semibold text-white border border-white/30 rounded-lg hover:bg-white/10 transition-colors"
                >
                  Staff sign-in
                </Link>
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="py-2.5 px-3 text-center text-sm font-semibold text-white bg-ur-accent rounded-lg hover:bg-ur-accent-hover transition-colors"
                >
                  Student sign-in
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
