import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowUp, ArrowRight, ShieldCheck, LogIn, GraduationCap, School, Wrench, type LucideIcon } from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';
import { useSchools } from '@/hooks/useSchools';
import { PlatformMark, SchoolLogo } from '@/components/brand/Brand';
import apiClient from '@/services/api';
import type { SchoolType } from '@/services/platformService';

const YEAR = new Date().getFullYear();
const MAX_SCHOOLS = 6;

const TYPE_ICON: Record<SchoolType, LucideIcon> = { university: GraduationCap, tvet: Wrench, secondary: School };

const LINK_GROUPS = [
  {
    title: 'Learners',
    links: [
      { label: 'Student sign-in', to: '/login' },
      { label: 'Forgot PIN', to: '/forgot-password' },
      { label: 'Exam guidelines', to: '/guidelines' },
      { label: 'How it works', to: '/#how-it-works' },
    ],
  },
  {
    title: 'Schools',
    links: [
      { label: 'Staff sign-in', to: '/staff/login' },
      { label: 'Become a partner', to: '/#for-schools' },
      { label: 'Verify a certificate', to: '/verify' },
      { label: 'Features', to: '/#features' },
    ],
  },
];

const linkClass = 'group inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white transition-colors';

function FooterLink({ to, label }: { to: string; label: string }) {
  const inner = (
    <>
      <span className="relative">
        {label}
        <span className="absolute -bottom-0.5 left-0 h-px w-0 bg-ur-primary-light transition-all duration-300 group-hover:w-full" />
      </span>
      <ArrowRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-ur-primary-light" />
    </>
  );
  return to.includes('#') ? (
    <a href={to} className={linkClass}>
      {inner}
    </a>
  ) : (
    <Link to={to} className={linkClass}>
      {inner}
    </Link>
  );
}

type Health = 'checking' | 'ok' | 'degraded' | 'offline';

/** Reads the real /api/health endpoint; re-checks every minute. */
function useServiceHealth(): Health {
  const [health, setHealth] = useState<Health>('checking');
  useEffect(() => {
    let cancelled = false;
    const check = () =>
      apiClient
        .get('/health', { timeout: 8000 })
        .then((res) => !cancelled && setHealth(res.data?.status === 'ok' ? 'ok' : 'degraded'))
        .catch((error) => !cancelled && setHealth(error?.response?.status === 503 ? 'degraded' : 'offline'));
    check();
    const timer = window.setInterval(check, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);
  return health;
}

const HEALTH_VIEW: Record<Health, { dot: string; text: string }> = {
  checking: { dot: 'bg-slate-500', text: 'Checking service status…' },
  ok: { dot: 'bg-emerald-400', text: 'All systems operational' },
  degraded: { dot: 'bg-amber-400', text: 'Some services are slow' },
  offline: { dot: 'bg-red-400', text: 'Service unreachable' },
};

export default function LandingFooter({ showCta = true }: { showCta?: boolean }) {
  const brand = useBrand();
  const { schools } = useSchools();
  const health = useServiceHealth();
  const shown = schools.slice(0, MAX_SCHOOLS);
  const more = schools.length - shown.length;
  const status = HEALTH_VIEW[health];

  return (
    <footer className="border-t-4 border-ur-primary relative overflow-hidden bg-ur-navy text-slate-400">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Call to action (hidden for signed-in pages) */}
        {showCta && (
          <div className="pt-14">
            <div className="relative border border-white/10 border-l-4 border-l-ur-accent">
              <div className="relative bg-ur-navy-deep px-6 py-8 sm:px-10 sm:py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="relative">
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">Ready for your next exam?</h2>
                  <p className="mt-2 text-sm sm:text-base text-slate-400">Sign in with your school and practise on real past papers today.</p>
                </div>
                <div className="relative flex flex-wrap gap-3">
                  <Link
                    to="/login"
                    className="group h-12 px-6 bg-ur-accent hover:bg-ur-accent-hover text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <LogIn className="w-4 h-4" /> Student sign-in
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    to="/verify"
                    className="h-12 px-6 border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-ur-primary-light" /> Verify a certificate
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Columns */}
        <div className={`${showCta ? 'pt-14 pb-10' : 'pt-14 pb-10'} grid grid-cols-2 md:grid-cols-12 gap-x-8 gap-y-10`}>
          {/* Brand */}
          <div className="col-span-2 md:col-span-12 lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <PlatformMark className="h-10 w-10" />
              <span className="text-xl font-black tracking-tight text-white">{brand.name}</span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed max-w-xs">
              Real past papers, timed tests and step-by-step answers for every learner, at universities, TVET colleges and secondary schools.
            </p>
            {brand.supportEmail && (
              <a
                href={`mailto:${brand.supportEmail}`}
                className="group mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-200 hover:text-white transition-colors"
              >
                <Mail className="w-4 h-4 text-ur-primary-light" />
                <span className="border-b border-white/15 group-hover:border-ur-primary-light transition-colors">{brand.supportEmail}</span>
              </a>
            )}
          </div>

          {/* Links */}
          {LINK_GROUPS.map((group) => (
            <nav key={group.title} aria-label={group.title} className="md:col-span-3 lg:col-span-2">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-300">{group.title}</h3>
              <ul className="mt-5 space-y-3.5">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <FooterLink to={link.to} label={link.label} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Partner schools */}
          <div className="col-span-2 md:col-span-6 lg:col-span-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-300">Partner schools</h3>
              {schools.length > 0 && (
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {schools.length} on {brand.name}
                </span>
              )}
            </div>
            {shown.length ? (
              <>
                <ul className="mt-5 grid grid-cols-2 gap-2">
                  {shown.map((school) => {
                    const TypeIcon = TYPE_ICON[school.type] || GraduationCap;
                    return (
                      <li key={school.code}>
                        <Link
                          to={`/login?school=${encodeURIComponent(school.code)}`}
                          title={school.name}
                          className="group flex items-center gap-2.5 border border-white/[0.07] bg-white/[0.025] px-2.5 py-2 transition-all duration-300 hover:-translate-y-0.5 hover:border-ur-primary-light/30 hover:bg-white/[0.06]"
                        >
                          <SchoolLogo institution={school} className="h-7 w-7 text-[9px]" rounded="rounded-none" />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-200">{school.shortName || school.name}</span>
                          <TypeIcon className="w-3.5 h-3.5 shrink-0 text-slate-500 group-hover:text-ur-primary-light transition-colors" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {more > 0 && (
                  <Link to="/login" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-ur-primary-light hover:text-white transition-colors">
                    See all {schools.length} schools
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </>
            ) : (
              <p className="mt-5 text-sm">Schools join through the platform team.</p>
            )}
          </div>
        </div>
      </div>

      {/* Big outlined wordmark */}
      <div aria-hidden className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 select-none pointer-events-none">
        <p
          className="text-[19vw] lg:text-[13.5rem] font-black leading-[0.8] tracking-[-0.06em] text-transparent text-center translate-y-[12%]"
          style={{ WebkitTextStroke: '1px rgba(255,255,255,0.09)', color: 'transparent' }}
        >
          {brand.name}
        </p>
      </div>

      {/* Bottom bar */}
      <div className="relative border-t border-white/[0.08] bg-ur-navy-deep">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col md:flex-row items-center justify-between gap-4 text-[13px] text-slate-500">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-5">
            <span>
              &copy; {YEAR} {brand.name}. Each school owns its data.
            </span>
            <span className="inline-flex items-center gap-2 text-slate-400" role="status" aria-live="polite">
              <span className="relative flex w-2 h-2">
                {health === 'ok' && <span className="absolute inset-0 bg-emerald-400 animate-ping opacity-60 motion-reduce:hidden" />}
                <span className={`relative w-2 h-2 ${status.dot}`} />
              </span>
              {status.text}
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/guidelines" className="hover:text-slate-300 transition-colors">
              Exam guidelines
            </Link>
            <Link to="/verify" className="hover:text-slate-300 transition-colors">
              Verify
            </Link>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Back to top"
              title="Back to top"
              className="group w-9 h-9 border border-white/10 hover:bg-ur-primary hover:border-ur-primary text-slate-300 hover:text-white grid place-items-center transition-colors cursor-pointer"
            >
              <ArrowUp className="w-4 h-4 transition-transform group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
