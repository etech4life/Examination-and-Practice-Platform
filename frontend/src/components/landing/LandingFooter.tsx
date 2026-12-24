import { Link } from 'react-router-dom';
import { Mail, ArrowUp, ArrowRight, ShieldCheck, LogIn } from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';
import { useSchools } from '@/hooks/useSchools';
import { PlatformMark, SchoolLogo } from '@/components/brand/Brand';

const YEAR = new Date().getFullYear();
const MAX_SCHOOLS = 6;

const LINK_GROUPS = [
  {
    title: 'Learners',
    links: [
      { label: 'Student sign-in', to: '/login' },
      { label: 'Forgot PIN', to: '/forgot-password' },
      { label: 'Exam guidelines', to: '/guidelines' },
    ],
  },
  {
    title: 'Schools',
    links: [
      { label: 'Staff sign-in', to: '/staff/login' },
      { label: 'Become a partner', to: '/#for-schools' },
      { label: 'Verify a certificate', to: '/verify' },
    ],
  },
];

const linkClass =
  'group inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white transition-colors';

function FooterLink({ to, label }: { to: string; label: string }) {
  const inner = (
    <>
      {label}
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

export default function LandingFooter({ showCta = true }: { showCta?: boolean }) {
  const brand = useBrand();
  const { schools } = useSchools();
  const shown = schools.slice(0, MAX_SCHOOLS);
  const more = schools.length - shown.length;

  return (
    <footer className="dts-rule-top relative overflow-hidden bg-ur-navy text-slate-400">
      {/* Soft glow behind the top of the footer */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[320px] rounded-full bg-ur-primary/10 blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Call to action (hidden for signed-in pages) */}
        {showCta && (
        <div className="pt-12 pb-10 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/[0.08]">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">Ready for your next exam?</h2>
            <p className="mt-1.5 text-sm text-slate-400">Sign in with your school to practise on real past papers.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="h-11 px-5 rounded-xl bg-ur-accent hover:bg-ur-accent-hover text-white text-sm font-bold inline-flex items-center gap-2 shadow-lg shadow-black/20 transition-colors"
            >
              <LogIn className="w-4 h-4" /> Student sign-in
            </Link>
            <Link
              to="/verify"
              className="h-11 px-5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-ur-primary-light" /> Verify a certificate
            </Link>
          </div>
        </div>
        )}

        {/* Columns */}
        <div className={`${showCta ? 'py-12' : 'pt-14 pb-12'} grid grid-cols-2 md:grid-cols-12 gap-x-8 gap-y-10`}>
          {/* Brand */}
          <div className="col-span-2 md:col-span-12 lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <PlatformMark className="h-10 w-10" />
              <span className="text-xl font-black tracking-tight dts-gradient-text">{brand.name}</span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed max-w-xs">
              Real past papers, timed tests and step-by-step answers for every learner.
            </p>
            {brand.supportEmail && (
              <a
                href={`mailto:${brand.supportEmail}`}
                className="mt-6 inline-flex items-center gap-2.5 h-10 pl-1.5 pr-4 rounded-full border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-sm text-slate-200 transition-colors"
              >
                <span className="w-7 h-7 rounded-full bg-ur-primary/15 grid place-items-center">
                  <Mail className="w-3.5 h-3.5 text-ur-primary-light" />
                </span>
                {brand.supportEmail}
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
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">{schools.length} on {brand.name}</span>
              )}
            </div>
            {shown.length ? (
              <>
                <ul className="mt-5 grid grid-cols-2 gap-2">
                  {shown.map((school) => (
                    <li key={school.code}>
                      <Link
                        to={`/login?school=${encodeURIComponent(school.code)}`}
                        title={school.name}
                        className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2 hover:border-white/15 hover:bg-white/[0.06] transition-colors"
                      >
                        <SchoolLogo institution={school} className="h-7 w-7 text-[9px]" rounded="rounded-lg" />
                        <span className="truncate text-sm font-medium text-slate-200">{school.shortName || school.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {more > 0 && (
                  <Link
                    to="/login"
                    className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-ur-primary-light hover:text-white transition-colors"
                  >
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

      {/* Bottom bar */}
      <div className="relative border-t border-white/[0.08] bg-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-slate-500">
          <span>
            &copy; {YEAR} {brand.name}. Each school owns its data.
          </span>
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
              className="w-9 h-9 rounded-full border border-white/10 bg-white/[0.04] hover:bg-ur-primary hover:border-ur-primary text-slate-300 hover:text-white grid place-items-center transition-colors cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
