import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Palette,
  Lock,
  Upload,
  Eye,
  SlidersHorizontal,
  BarChart3,
  BadgeCheck,
  GraduationCap,
  School,
} from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';

const SCHOOL_FEATURES = [
  { icon: Palette, title: 'Your brand', text: 'Name, logo, ID format and terms.' },
  { icon: Lock, title: 'Private data', text: 'Each school’s records stay separate.' },
  { icon: Upload, title: 'Question banks', text: 'Write or import in one step.' },
  { icon: Eye, title: 'Live monitoring', text: 'Watch exams and tab switches live.' },
  { icon: SlidersHorizontal, title: 'Your rules', text: 'Strike limits set per school.' },
  { icon: BarChart3, title: 'Results', text: 'Scores, weak topics, certificates.' },
];

/** Same platform, each school's own sign-in wording: an illustration, not live data. */
function WordingPreview() {
  const cards = [
    { icon: GraduationCap, kind: 'University', id: 'Registration number', sample: '223452022', tags: ['Year 2', 'Programme'], color: '#23A8DE' },
    { icon: School, kind: 'Secondary school', id: 'Student code', sample: 'S5-0142', tags: ['Senior 5', 'Combination'], color: '#39B24C' },
  ];
  return (
    <div className="relative hidden sm:grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" aria-hidden="true">
      {cards.map(({ icon: Icon, kind, id, sample, tags, color }, i) => (
        <div
          key={kind}
          className={`rounded-2xl bg-white text-black p-5 shadow-[0_20px_40px_-12px_#0000004d] ring-1 ring-white/10 ${
            i === 1 ? 'xl:translate-y-8' : ''
          }`}
          style={{ borderTop: `3px solid ${color}` }}
        >
          <div className="flex items-center gap-2">
            <Icon className="w-5 h-5" style={{ color }} strokeWidth={1.8} />
            <span className="text-sm font-bold">{kind}</span>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-ur-muted">{id}</span>
              <span className="mt-1 flex items-center h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 tabular-nums">
                {sample}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-ur-muted">PIN</span>
              <span className="mt-1 flex items-center h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs tracking-[0.3em] text-slate-400">
                ••••
              </span>
            </div>
            <span
              className="flex items-center justify-center h-9 rounded-lg text-xs font-semibold text-white"
              style={{ backgroundColor: color }}
            >
              Sign in
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span key={tag} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {tag}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ForSchoolsSection() {
  const brand = useBrand();
  const contact = brand.supportEmail
    ? `mailto:${brand.supportEmail}?subject=${encodeURIComponent(`Partner school enquiry: ${brand.name}`)}`
    : '';

  return (
    <section
      id="for-schools"
      className="scroll-mt-28 relative overflow-hidden bg-gradient-to-br from-ur-navy-deep via-ur-primary-dark to-ur-royal text-white py-16 sm:py-20 lg:py-24"
    >
      <div aria-hidden="true" className="absolute -top-40 -right-32 h-96 w-96 rounded-full bg-ur-primary/30 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-48 -left-32 h-96 w-96 rounded-full bg-ur-accent/15 blur-3xl" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ur-primary-light">For schools and universities</p>
          <h2 className="mt-2 text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-[-0.03em] leading-[1.1]">
            Bring your school onto <span className="dts-gradient-text">{brand.name}</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-white/70 max-w-xl">
            Your own space on a shared platform, with a staff console for your team.
          </p>

          <ul className="mt-9 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-7">
            {SCHOOL_FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon className="w-7 h-7 text-ur-primary-light" strokeWidth={1.6} aria-hidden="true" />
                <span className="mt-2.5 block text-sm font-bold">{title}</span>
                <span className="mt-0.5 block text-[13px] text-white/60 leading-snug">{text}</span>
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-col sm:flex-row gap-3">
            {contact && (
              <a
                href={contact}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-ur-accent text-white font-semibold text-sm hover:bg-ur-accent-hover hover:-translate-y-px transition-all"
              >
                Become a partner school
                <ArrowRight className="w-4 h-4" />
              </a>
            )}
            <Link
              to="/staff/login"
              className="inline-flex items-center justify-center px-6 py-3 rounded-lg border-[1.5px] border-white/40 text-white font-semibold text-sm hover:bg-white hover:text-ur-primary-dark transition-colors"
            >
              Staff sign-in
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 xl:pb-8">
          <WordingPreview />
        </div>
      </div>
    </section>
  );
}

export function VerifyCertificateBand() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const trimmed = code.trim().toUpperCase();

  return (
    <section className="bg-white py-12 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-sky-50 to-white p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 flex gap-4">
            <span className="h-12 w-12 shrink-0 rounded-xl bg-emerald-600 text-white inline-flex items-center justify-center">
              <BadgeCheck className="w-6 h-6" />
            </span>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">Check a readiness certificate</h2>
              <p className="mt-1.5 text-sm text-black/70 leading-relaxed">
                Employers and schools can confirm a certificate is genuine using the code printed on it.
              </p>
            </div>
          </div>
          <form
            className="lg:col-span-6 flex flex-col sm:flex-row gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(trimmed ? `/verify/${encodeURIComponent(trimmed)}` : '/verify');
            }}
          >
            <label htmlFor="verify-code" className="sr-only">
              Certificate code
            </label>
            <input
              id="verify-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Certificate code, e.g. UR-EXAM-…"
              spellCheck={false}
              autoCapitalize="characters"
              className="flex-1 min-w-0 rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-mono tracking-wide placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/15"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-ur-primary hover:bg-ur-primary-dark text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Verify
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
