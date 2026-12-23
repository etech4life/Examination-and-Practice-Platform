import { Link } from 'react-router-dom';
import { Mail, ArrowUp, ArrowRight } from 'lucide-react';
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

const linkClass = 'text-sm text-slate-400 hover:text-ur-primary-light transition-colors';

export default function LandingFooter() {
  const brand = useBrand();
  const { schools } = useSchools();
  const shown = schools.slice(0, MAX_SCHOOLS);
  const more = schools.length - shown.length;

  return (
    <footer className="dts-rule-top bg-ur-navy text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10 grid grid-cols-2 md:grid-cols-12 gap-x-8 gap-y-10">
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
              className="mt-5 inline-flex items-center gap-2 text-sm text-white hover:text-ur-primary-light transition-colors"
            >
              <Mail className="w-4 h-4 text-ur-primary-light" />
              {brand.supportEmail}
            </a>
          )}
        </div>

        {/* Links */}
        {LINK_GROUPS.map((group) => (
          <nav key={group.title} aria-label={group.title} className="md:col-span-3 lg:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-white">{group.title}</h3>
            <ul className="mt-4 space-y-3">
              {group.links.map((link) => (
                <li key={link.label}>
                  {link.to.includes('#') ? (
                    <a href={link.to} className={linkClass}>
                      {link.label}
                    </a>
                  ) : (
                    <Link to={link.to} className={linkClass}>
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {/* Partner schools: compact logo grid */}
        <div className="col-span-2 md:col-span-6 lg:col-span-4">
          <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-white">Partner schools</h3>
          {shown.length ? (
            <>
              <ul className="mt-4 grid grid-cols-2 gap-2">
                {shown.map((school) => (
                  <li key={school.code}>
                    <Link
                      to={`/login?school=${encodeURIComponent(school.code)}`}
                      title={school.name}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 -mx-2 hover:bg-white/[0.06] transition-colors"
                    >
                      <SchoolLogo institution={school} className="h-7 w-7 text-[9px]" rounded="rounded-md" />
                      <span className="truncate text-sm text-slate-300">{school.shortName || school.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {more > 0 && (
                <Link
                  to="/login"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-ur-primary-light hover:underline"
                >
                  +{more} more schools
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </>
          ) : (
            <p className="mt-4 text-sm">Schools join through the platform team.</p>
          )}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-slate-500">
          <span>
            &copy; {YEAR} {brand.name}. Each school owns its data.
          </span>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-ur-primary-light font-medium transition-colors cursor-pointer"
          >
            Back to top
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
