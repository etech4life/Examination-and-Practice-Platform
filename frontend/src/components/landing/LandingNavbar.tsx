import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  FileText,
  LayoutDashboard,
  CheckCircle2,
  Award,
  User,
  LogOut,
  ChevronDown,
  ChevronRight,
  BookOpen,
  BadgeCheck,
  ArrowRight,
} from 'lucide-react';
import { useBrand, useInstitution } from '@/hooks/useBrand';
import { PlatformMark, SchoolLogo } from '@/components/brand/Brand';
import { authService } from '@/services/authService';
import type { Student } from '@/types';

const SCROLL_THRESHOLD = 16;
const SECTION_IDS = ['how-it-works', 'features', 'for-schools'];

/** Animated hamburger that morphs into an X. */
function MenuIcon({ open }: { open: boolean }) {
  const bar = 'absolute left-0 h-[2px] w-full bg-current transition-all duration-300';
  return (
    <span className="relative block w-5 h-4" aria-hidden="true">
      <span className={`${bar} ${open ? 'top-1/2 -translate-y-1/2 rotate-45' : 'top-0'}`} />
      <span className={`${bar} top-1/2 -translate-y-1/2 ${open ? 'opacity-0 scale-x-0' : 'opacity-100'}`} />
      <span className={`${bar} ${open ? 'top-1/2 -translate-y-1/2 -rotate-45' : 'bottom-0'}`} />
    </span>
  );
}

export default function LandingNavbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated());
  const [student, setStudent] = useState<Student | null>(() => authService.getStoredStudent());
  const [headerHeight, setHeaderHeight] = useState(104);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const brand = useBrand();
  const institution = useInstitution();
  // Signed-in students see their own school; visitors see the platform.
  const school = isAuthenticated ? institution : null;

  const dropdownRef = useRef<HTMLDivElement>(null);
  const navBarRef = useRef<HTMLDivElement>(null);
  const scrolledRef = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();
  const onLanding = location.pathname ==='/' && !isAuthenticated;

  // Reserve the header's full (unscrolled) height so content never jumps when
  // the header compacts on scroll.
  useEffect(() => {
    const el = navBarRef.current;
    if (!el) return;
    const updateHeight = () => {
      if (!scrolledRef.current) setHeaderHeight(el.getBoundingClientRect().height);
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

  // Compact header + reading progress.
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const next = y > SCROLL_THRESHOLD;
        scrolledRef.current = next;
        setScrolled(next);
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, y / max) : 0);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Scroll-spy for the landing sections.
  useEffect(() => {
    if (!onLanding || typeof IntersectionObserver === 'undefined') {
      setActiveSection(null);
      return;
    }
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (!sections.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    sections.forEach((section) => observer.observe(section));
    const clearAtTop = () => window.scrollY < 200 && setActiveSection(null);
    window.addEventListener('scroll', clearAtTop, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', clearAtTop);
    };
  }, [onLanding]);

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

  // Close menus on navigation and with Escape.
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsProfileOpen(false);
  }, [location.pathname, location.hash]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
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
    location.pathname ==='/' ||
    location.pathname ==='/dashboard' ||
    location.pathname.startsWith('/dashboard/') ||
    tabRoutes.includes(pathSegment);
  const queryTab = new URLSearchParams(location.search).get('tab');
  const currentTab = isWorkspacePath ? (tabRoutes.includes(pathSegment) ? pathSegment : queryTab || 'overview') : '';
  const useDashboardPrefix = location.pathname.startsWith('/dashboard');
  const tabPath = (tab: string) => {
    if (tab === 'overview') return useDashboardPrefix ? '/dashboard' : '/';
    return useDashboardPrefix ? `/dashboard/${tab}` : `/${tab}`;
  };

  const displayName = authService.getStudentDisplayName(student);
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join('') || 'ME';

  const guestLinks = [
    { key: 'how-it-works', label: 'How it works', href:'/#how-it-works' },
    { key: 'features', label: 'Features', href:'/#features' },
    { key: 'for-schools', label: 'For schools', href:'/#for-schools' },
    { key: 'guidelines', label: 'Guidelines', to:'/guidelines' },
    { key: 'verify', label: 'Verify certificate', to:'/verify' },
  ];
  const guestActive = location.pathname.startsWith('/guidelines')
    ? 'guidelines'
    : location.pathname.startsWith('/verify')
      ? 'verify'
      : activeSection;

  const studentNavItems = [
    { id: 'overview', label: 'Dashboard', to: tabPath('overview'), icon: LayoutDashboard },
    { id: 'modules', label: 'My Modules', to: tabPath('modules'), icon: BookOpen },
    { id: 'remaining', label: 'Past Papers', to: tabPath('remaining'), icon: FileText },
    { id: 'done', label: 'Done Exams', to: tabPath('done'), icon: CheckCircle2 },
    { id: 'certificates', label: 'Certificates', to: tabPath('certificates'), icon: Award },
  ];

  // ---- sliding highlight that follows hover, else the active link ----
  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Record<string, HTMLElement | null>>({});
  const [hovered, setHovered] = useState<string | null>(null);
  const [pill, setPill] = useState<{ left: number; width: number; visible: boolean }>({ left: 0, width: 0, visible: false });
  const activeKey = isAuthenticated ? currentTab : guestActive;
  const target = hovered ?? activeKey ?? null;

  const placePill = useCallback(() => {
    const el = target ? linkRefs.current[target] : null;
    if (!el || !navRef.current) {
      setPill((p) => ({ ...p, visible: false }));
      return;
    }
    setPill({ left: el.offsetLeft, width: el.offsetWidth, visible: true });
  }, [target]);

  useLayoutEffect(() => {
    placePill();
  }, [placePill, isAuthenticated, scrolled]);
  // Re-measure when fonts finish loading or the bar changes size (link widths move).
  useEffect(() => {
    window.addEventListener('resize', placePill);
    document.fonts?.ready.then(placePill).catch(() => undefined);
    const nav = navRef.current;
    const observer = nav && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(placePill) : null;
    if (nav && observer) {
      observer.observe(nav);
      Array.from(nav.children).forEach((child) => observer.observe(child));
    }
    return () => {
      window.removeEventListener('resize', placePill);
      observer?.disconnect();
    };
  }, [placePill]);

  const pillEl = (
    <span
      aria-hidden="true"
      className={`absolute top-1/2 -translate-y-1/2 h-9 bg-ur-primary-soft transition-all duration-300 ease-out ${pill.visible ? 'opacity-100' : 'opacity-0'}`}
      style={{ left: pill.left, width: pill.width }}
    />
  );

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 w-full transition-[background-color,box-shadow] duration-300 ${
          scrolled ? 'bg-white/90' : 'bg-white/95'
        }`}
      >
        <div ref={navBarRef}>
          {/* Top contact bar: folds away once the page scrolls */}
          <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${scrolled ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'}`}>
            <div className="overflow-hidden">
              <div className="bg-ur-primary-dark text-white text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-8 border-b border-white/10">
                <div className="max-w-7xl mx-auto flex flex-row items-center justify-between gap-2">
                  <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                    <span className="font-semibold text-white tracking-wide uppercase text-[11px] sm:text-xs whitespace-nowrap">{brand.name}</span>
                    <span className="text-white/40 hidden sm:inline">|</span>
                    <span className="hidden sm:inline text-white/85 truncate">
                      {school ? school.name : 'Exam practice for universities, TVET colleges and secondary schools'}
                    </span>
                  </div>
                  {brand.supportEmail && (
                    <a
                      href={`mailto:${brand.supportEmail}`}
                      aria-label={`Email support: ${brand.supportEmail}`}
                      title={brand.supportEmail}
                      className="inline-flex items-center gap-1.5 text-white hover:underline shrink-0"
                    >
                      <Mail className="w-3.5 h-3.5 text-white" />
                      <span className="hidden sm:inline">{brand.supportEmail}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Main navigation bar */}
          <div className="relative bg-transparent text-black px-4 sm:px-8 border-b border-slate-200">
            <div className={`max-w-7xl mx-auto flex items-center justify-between gap-4 transition-[min-height] duration-300 ${scrolled ? 'min-h-[62px]' : 'min-h-[72px]'}`}>
              {/* Logo and institution header */}
              <Link to="/" className="group flex items-center gap-3.5 shrink-0">
                {school ? (
                  <span className="bg-white p-1 shrink-0 ring-1 ring-slate-200">
                    <SchoolLogo institution={school} rounded="rounded-none" className={`transition-all duration-300 ${scrolled ? 'h-9 w-9' : 'h-10 w-10 sm:h-11 sm:w-11'}`} />
                  </span>
                ) : (
                  <PlatformMark
                    className={`shrink-0 transition-all duration-300 group-hover:rotate-[-4deg] group-hover:scale-105 ${scrolled ? 'h-10 w-10' : 'h-11 w-11 sm:h-12 sm:w-12'}`}
                  />
                )}
                <div className="flex flex-col min-w-0">
                  <span className="text-base sm:text-lg font-black tracking-tight leading-tight text-ur-primary-dark truncate max-w-[14rem] sm:max-w-xs">
                    {school ? school.name : brand.name}
                  </span>
                  <span
                    className={`text-[10px] sm:text-[11px] text-ur-muted font-semibold uppercase tracking-[0.12em] transition-all duration-300 overflow-hidden ${
                      scrolled ? 'max-h-0 opacity-0' : 'max-h-5 opacity-100 mt-0.5'
                    }`}
                  >
                    {isAuthenticated && student?.department ? student.department : 'Online Exam Practice Platform'}
                  </span>
                </div>
              </Link>

              {isAuthenticated ? (
                /* Authenticated Desktop Navigation */
                <div className="hidden lg:flex items-center gap-1.5">
                  <nav ref={navRef} aria-label="Workspace" className="relative flex items-center gap-1" onMouseLeave={() => setHovered(null)}>
                    {pillEl}
                    {studentNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentTab === item.id;
                      return (
                        <Link
                          key={item.id}
                          ref={(el) => {
                            linkRefs.current[item.id] = el;
                          }}
                          to={item.to}
                          onMouseEnter={() => setHovered(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`relative z-10 inline-flex items-center gap-1.5 px-3 h-9 text-[13px] font-semibold transition-colors ${
                            isActive ? 'text-ur-ink' : 'text-ur-muted hover:text-ur-ink'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </nav>

                  {/* Student Profile Dropdown */}
                  <div className="relative ml-3 pl-3 border-l border-slate-200" ref={dropdownRef}>
                    <button
                      type="button"
                      onClick={() => setIsProfileOpen(!isProfileOpen)}
                      aria-expanded={isProfileOpen}
                      aria-haspopup="menu"
                      className="flex items-center gap-2.5 px-2.5 py-1.5 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                    >
                      <div className="relative w-8 h-8 bg-ur-primary text-white ring-2 ring-ur-primary/25 font-extrabold text-xs flex items-center justify-center shrink-0">
                        <span className="w-full h-full overflow-hidden grid place-items-center">
                          {student?.profilePicture ? <img src={student.profilePicture} alt={displayName} className="w-full h-full object-cover" /> : initials}
                        </span>
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-ur-accent ring-2 ring-white" aria-hidden="true" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-black leading-tight max-w-[140px] truncate">{displayName}</span>
                        <span className="text-[10px] text-ur-muted tabular-nums">{student?.registrationNumber || 'Student'}</span>
                      </div>
                      <ChevronDown className={`w-3.5 h-3.5 text-ur-muted transition-transform duration-300 ${isProfileOpen ? 'rotate-180' : ''}`} />
                    </button>

                    <div
                      role="menu"
                      className={`absolute right-0 mt-2 w-64 origin-top-right bg-white text-black border border-slate-200 p-1.5 z-50 transition-all duration-200 ${
                        isProfileOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-1 pointer-events-none'
                      }`}
                    >
                      <div className="px-3.5 py-3 border-b border-slate-100 flex items-center gap-3">
                        <div className="w-10 h-10 bg-ur-primary text-white font-extrabold text-sm grid place-items-center overflow-hidden shrink-0">
                          {student?.profilePicture ? <img src={student.profilePicture} alt="" className="w-full h-full object-cover" /> : initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-black truncate">{displayName}</p>
                          <p className="text-[11px] text-ur-ink font-semibold mt-0.5 tabular-nums">ID: {student?.registrationNumber}</p>
                          {student?.college && <p className="text-[11px] text-black/60 mt-0.5 truncate">{student.college}</p>}
                        </div>
                      </div>
                      <div className="py-1">
                        {[
                          { to: tabPath('profile'), icon: User, label: 'My Profile' },
                          { to:'/guidelines', icon: FileText, label: 'Exam Guidelines' },
                        ].map(({ to, icon: Icon, label }) => (
                          <Link
                            key={label}
                            to={to}
                            role="menuitem"
                            tabIndex={isProfileOpen ? 0 : -1}
                            onClick={() => setIsProfileOpen(false)}
                            className="group flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-black hover:bg-slate-50 transition-colors"
                          >
                            <Icon className="w-3.5 h-3.5 text-ur-ink" />
                            <span className="flex-1">{label}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-ur-ink group-hover:translate-x-0.5 transition-all" />
                          </Link>
                        ))}
                      </div>
                      <div className="pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          role="menuitem"
                          tabIndex={isProfileOpen ? 0 : -1}
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Guest Desktop Links */
                <div className="hidden lg:flex items-center gap-1">
                  <nav ref={navRef} aria-label="Main" className="relative flex items-center gap-0.5" onMouseLeave={() => setHovered(null)}>
                    {pillEl}
                    {guestLinks.map((link) => {
                      const isActive = guestActive === link.key;
                      const className = `relative z-10 inline-flex items-center h-9 px-3.5 text-sm font-medium tracking-[-0.01em] transition-colors ${
                        isActive ? 'text-ur-ink font-semibold' : 'text-ur-muted hover:text-ur-ink'
                      }`;
                      const common = {
                        ref: (el: HTMLElement | null) => {
                          linkRefs.current[link.key] = el;
                        },
                        onMouseEnter: () => setHovered(link.key),
                        'aria-current': isActive ? ('true' as const) : undefined,
                        className,
                      };
                      return link.to ? (
                        <Link key={link.key} to={link.to} {...common}>
                          {link.label}
                        </Link>
                      ) : (
                        <a key={link.key} href={link.href} {...common}>
                          {link.label}
                        </a>
                      );
                    })}
                  </nav>
                  <span className="mx-2 h-6 w-px bg-slate-200" aria-hidden="true" />
                  <Link to="/staff/login" className="px-3.5 h-9 inline-flex items-center text-sm font-medium tracking-[-0.01em] text-ur-muted hover:text-ur-ink transition-colors">
                    Staff
                  </Link>
                  <Link
                    to="/login"
                    className="group ml-1 relative overflow-hidden inline-flex items-center gap-1.5 px-5 h-10 text-sm font-semibold text-white bg-ur-primary hover:bg-ur-primary-dark transition-colors"
                  >
                    <span className="relative">Sign in</span>
                    <ArrowRight className="relative w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              )}

              {/* Mobile/Tablet Hamburger Button */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden grid place-items-center w-10 h-10 hover:bg-slate-100 text-black cursor-pointer"
                aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-menu"
              >
                <MenuIcon open={isMobileMenuOpen} />
              </button>
            </div>

            {/* Reading progress (landing page) */}
            {onLanding && (
              <span
                aria-hidden="true"
                className="absolute left-0 -bottom-px h-[2px] bg-ur-primary transition-[width] duration-150 ease-out"
                style={{ width: `${progress * 100}%` }}
              />
            )}
          </div>
        </div>

        {/* Mobile Dropdown Drawer (animated) */}
        <div
          id="mobile-menu"
          className={`lg:hidden grid transition-[grid-template-rows] duration-300 ease-out ${isMobileMenuOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
          aria-hidden={!isMobileMenuOpen}
          inert={!isMobileMenuOpen}
        >
          <div className="overflow-hidden">
            <div className="bg-ur-primary-dark text-white border-t border-white/15 px-4 py-4 space-y-3">
              {isAuthenticated ? (
                <>
                  <div className="p-3 bg-white/10 flex items-center gap-3">
                    <div className="w-10 h-10 bg-white text-ur-primary-dark font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                      {student?.profilePicture ? <img src={student.profilePicture} alt={displayName} className="w-full h-full object-cover" /> : initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{displayName}</p>
                      <p className="text-[11px] text-white/75 tabular-nums">ID: {student?.registrationNumber}</p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    {[...studentNavItems, { id: 'profile', label: 'My Profile', to: tabPath('profile'), icon: User }].map((item, i) => {
                      const Icon = item.icon;
                      const isActive = currentTab === item.id;
                      return (
                        <Link
                          key={item.id}
                          to={item.to}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={`flex items-center justify-between p-3 text-sm font-semibold transition-all duration-300 ${
                            isActive ? 'bg-ur-primary text-white' : 'text-white/90 hover:bg-white/10'
                          } ${isMobileMenuOpen ? 'translate-x-0 opacity-100' : '-translate-x-2 opacity-0'}`}
                          style={{ transitionDelay: isMobileMenuOpen ? `${60 + i * 35}ms` : '0ms' }}
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4 text-white shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-white/50" />
                        </Link>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-white/15">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full py-3 px-4 flex items-center justify-center gap-2 text-sm font-bold bg-white text-ur-primary-dark hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-0.5">
                    {guestLinks.map((link, i) => {
                      const Icon = link.key === 'guidelines' ? FileText : link.key === 'verify' ? BadgeCheck : null;
                      const isActive = guestActive === link.key;
                      const className = `flex items-center justify-between p-3 text-sm font-medium transition-all duration-300 ${
                        isActive ? 'bg-white/15 text-white font-semibold' : 'text-white hover:bg-white/10'
                      } ${isMobileMenuOpen ? 'translate-x-0 opacity-100' : '-translate-x-2 opacity-0'}`;
                      const style = { transitionDelay: isMobileMenuOpen ? `${60 + i * 35}ms` : '0ms' };
                      const inner = (
                        <>
                          <span className="flex items-center gap-2.5">
                            {Icon && <Icon className="w-4 h-4 shrink-0" />}
                            {link.label}
                          </span>
                          <ChevronRight className="w-4 h-4 text-white/50" />
                        </>
                      );
                      return link.to ? (
                        <Link key={link.key} to={link.to} onClick={() => setIsMobileMenuOpen(false)} className={className} style={style}>
                          {inner}
                        </Link>
                      ) : (
                        <a key={link.key} href={link.href} onClick={() => setIsMobileMenuOpen(false)} className={className} style={style}>
                          {inner}
                        </a>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-white/15 grid grid-cols-2 gap-2">
                    <Link
                      to="/staff/login"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="py-3 px-3 text-center text-sm font-semibold text-white border border-white/30 hover:bg-white/10 transition-colors"
                    >
                      Staff sign-in
                    </Link>
                    <Link
                      to="/login"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="py-3 px-3 text-center text-sm font-semibold text-white bg-ur-accent hover:bg-ur-accent-hover transition-colors"
                    >
                      Student sign-in
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>
      <div style={{ height: headerHeight }} aria-hidden="true" />
    </>
  );
}
