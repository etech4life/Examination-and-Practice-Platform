import { useEffect, useRef, useState } from 'react';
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
  Wrench,
  Check,
  Loader2,
  ShieldCheck,
  QrCode,
  RefreshCw,
  EyeOff,
} from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';
import { QRCodeSVG } from 'qrcode.react';
import { PlatformMark } from '@/components/brand/Brand';

const SCHOOL_FEATURES = [
  { icon: Palette, title: 'Your brand', text: 'Name, logo, ID format and wording.' },
  { icon: Lock, title: 'Private data', text: 'Each school’s records stay separate.' },
  { icon: Upload, title: 'Question banks', text: 'Write or import in one step.' },
  { icon: Eye, title: 'Live monitoring', text: 'Watch exams and tab switches live.' },
  { icon: SlidersHorizontal, title: 'Your rules', text: 'Strike limits set per school.' },
  { icon: BarChart3, title: 'Results', text: 'Scores, weak topics, certificates.' },
];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

// Geometry of the hub diagram, in viewBox units (480 × 420).
const VB_W = 480;
const VB_H = 420;
const HUB = { x: 40, y: 210 };
const CARD = { x: 196, w: 284, h: 124 };
const HUB_SCHOOLS = [
  { icon: GraduationCap, kind: 'University', id: 'Registration number', sample: '223452022', tags: ['Year 2', 'Programme', 'Semester I'], color: '#23A8DE', top: 4 },
  { icon: Wrench, kind: 'TVET / Polytechnic', id: 'Registration number', sample: '21RP04512', tags: ['Year 1', 'Trade', 'Semester II'], color: '#F59E0B', top: 148 },
  { icon: School, kind: 'Secondary school', id: 'Student code', sample: 'S5-0142', tags: ['Senior 5', 'Combination', 'Term 2'], color: '#39B24C', top: 292 },
];
const linkPath = (cy: number) => `M${HUB.x + 40} ${HUB.y} C ${HUB.x + 100} ${HUB.y}, ${CARD.x - 70} ${cy}, ${CARD.x} ${cy}`;

/**
 * One platform, each school its own structure: an animated illustration (not
 * live data). Lines carry sign-ins and exams out to every school and results
 * back; the highlighted school changes every few seconds.
 */
function SchoolsHub() {
  const reduced = usePrefersReducedMotion();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % HUB_SCHOOLS.length), 2800);
    return () => window.clearInterval(timer);
  }, [reduced]);

  return (
    <div className="hidden sm:block w-full max-w-[480px] mx-auto" aria-hidden="true">
      <div className="relative w-full" style={{ aspectRatio: `${VB_W} / ${VB_H}` }}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="absolute inset-0 w-full h-full overflow-visible">
          {/* Hub pulse squares */}
          {!reduced && (
            <>
              <rect x={HUB.x - 34} y={HUB.y - 34} width="68" height="68" fill="none" stroke="#7DD3FC" strokeWidth="1" className="isz-pulse" />
              <rect x={HUB.x - 34} y={HUB.y - 34} width="68" height="68" fill="none" stroke="#7DD3FC" strokeWidth="1" className="isz-pulse" style={{ animationDelay: '1.3s' }} />
            </>
          )}

          {HUB_SCHOOLS.map((school, i) => {
            const cy = school.top + CARD.h / 2;
            const d = linkPath(cy);
            const on = i === active;
            return (
              <g key={school.kind}>
                {/* Base rail */}
                <path d={d} fill="none" stroke="#FFFFFF" strokeOpacity={on ? 0.28 : 0.12} strokeWidth="2" />
                {/* Flowing dashes */}
                <path
                  d={d}
                  fill="none"
                  stroke={school.color}
                  strokeOpacity={on ? 0.95 : 0.4}
                  strokeWidth={on ? 2.2 : 1.6}
                  strokeDasharray="4 8"
                  className="isz-flow transition-[stroke-opacity] duration-500"
                />
                {/* Connection points */}
                <circle cx={CARD.x} cy={cy} r={on ? 5 : 4} fill="#0B1B3F" stroke={school.color} strokeWidth="2" className="transition-all duration-500" />
                {!reduced && (
                  <>
                    {/* Out: sign-ins and exams */}
                    <circle r={on ? 4 : 3} fill="#E0F2FE" opacity="0">
                      <set attributeName="opacity" to="1" begin={`${i * 0.5}s`} />
                      <animateMotion dur="2.4s" begin={`${i * 0.5}s`} repeatCount="indefinite" path={d} />
                    </circle>
                    {/* Back: results and certificates */}
                    <circle r={on ? 3.5 : 2.5} fill="#4ADE80" opacity="0">
                      <set attributeName="opacity" to="1" begin={`${1.2 + i * 0.5}s`} />
                      <animateMotion dur="2.4s" begin={`${1.2 + i * 0.5}s`} repeatCount="indefinite" path={d} keyPoints="1;0" keyTimes="0;1" calcMode="linear" />
                    </circle>
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Hub */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${(HUB.x / VB_W) * 100}%`, top: `${(HUB.y / VB_H) * 100}%` }}
        >
          <span className="grid place-items-center w-[60px] h-[60px] bg-ur-navy-deep border border-white/25">
            <PlatformMark className="h-9 w-9" />
          </span>
        </div>

        {/* School cards */}
        {HUB_SCHOOLS.map(({ icon: Icon, kind, id, sample, tags, color, top }, i) => {
          const on = i === active;
          return (
            <div
              key={kind}
              className="absolute bg-white text-black px-3.5 py-3 flex flex-col justify-between"
              style={{
                left: `${(CARD.x / VB_W) * 100}%`,
                top: `${(top / VB_H) * 100}%`,
                width: `${(CARD.w / VB_W) * 100}%`,
                height: `${(CARD.h / VB_H) * 100}%`,
                boxShadow: on ? `inset 0 0 0 2px ${color}` : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={2} style={{ color }} />
                  <span className="text-[13px] font-bold truncate">{kind}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-0'}`}
                  style={{ color }}
                >
                  <span className="w-1.5 h-1.5" style={{ backgroundColor: color }} /> Signing in
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.08em] text-ur-muted whitespace-nowrap">{id}</span>
                <span className="flex-1 flex items-center h-7 px-2.5 border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 tabular-nums overflow-hidden">
                  {sample}
                  {on && <span className="ml-0.5 w-px h-3.5 bg-slate-500 animate-pulse" />}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <span key={tag} className="bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-semibold text-white/60">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 bg-sky-100" /> Sign-ins &amp; exams
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 bg-green-400" /> Results &amp; certificates
        </span>
        <span>One platform · each school its own structure</span>
      </div>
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
      className="scroll-mt-28 relative overflow-hidden bg-ur-navy-deep text-white py-12 sm:py-14 lg:py-16"
    >
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ur-primary-light">For universities, TVET colleges and secondary schools</p>
          <h2 className="mt-2 text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-[-0.03em] leading-[1.1]">
            Bring your school onto <span className="text-ur-primary-light">{brand.name}</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-white/70 max-w-xl">
            Your own space on a shared platform, with a staff console for your team.
          </p>

          <ul className="mt-7 grid grid-cols-2 sm:grid-cols-3 gap-px bg-white/10 border border-white/10">
            {SCHOOL_FEATURES.map(({ icon: Icon, title, text }) => (
              <li
                key={title}
                className="group bg-ur-navy-deep px-4 py-3.5 transition-colors duration-200 hover:bg-ur-primary-dark"
              >
                <Icon
                  className="w-5 h-5 text-ur-primary-light"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span className="mt-2 block text-sm font-bold">{title}</span>
                <span className="mt-0.5 block text-[13px] text-white/60 leading-snug">{text}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-col sm:flex-row gap-3">
            {contact && (
              <a
                href={contact}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-ur-accent text-white font-semibold text-sm hover:bg-ur-accent-hover transition-colors"
              >
                Become a partner school
                <ArrowRight className="w-4 h-4" />
              </a>
            )}
            <Link
              to="/staff/login"
              className="inline-flex items-center justify-center px-6 py-3 border-[1.5px] border-white/40 text-white font-semibold text-sm hover:bg-white hover:text-ur-primary-dark transition-colors"
            >
              Staff sign-in
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <SchoolsHub />
        </div>
      </div>
    </section>
  );
}

const VERIFY_CHECKS = ['Digital signature matches', 'Not revoked by the school', 'Within its validity period'];
const CODE_PATTERN = /^[A-Za-z0-9-]{6,80}$/;

/** Animated illustration of a verification (not live data). */
function VerifyAnimation() {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  // 0 = scanning, 1..3 = checks done, 4 = result shown
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible) return;
    const delay = stage === 0 ? 1400 : stage < 4 ? 650 : 2600;
    const timer = window.setTimeout(() => setStage((s) => (s >= 4 ? 0 : s + 1)), delay);
    return () => window.clearTimeout(timer);
  }, [stage, visible, reduced]);

  const current = reduced ? 4 : stage;
  const scanning = current === 0;

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-md" aria-hidden="true">
      {/* Certificate being checked */}
      <div className="relative overflow-hidden border border-slate-200 bg-white p-5">
        <div className="absolute inset-2 border border-[#A8823A]/40 pointer-events-none" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A8823A]">Certificate of</p>
            <p className="font-serif text-lg font-semibold text-[#0B2545] leading-tight" style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}>
              Exam Readiness
            </p>
            <p className="mt-3 text-[10px] text-black/45">Awarded to</p>
            <p className="text-sm font-bold text-[#0B2545]">A. Mugisha</p>
            <p className="mt-3 font-mono text-[10px] text-black/50">ID 9F3A·C21E·77B0·4D18</p>
          </div>
          <QRCodeSVG value="https://isuzuma.onrender.com/verify/SAMPLE" size={64} level="M" fgColor="#0B2545" bgColor="transparent" className="shrink-0" />
        </div>

        {/* Scan line */}
        {!reduced && (
          <div
            className={`absolute inset-x-0 h-16 pointer-events-none transition-opacity duration-300 ${scanning ? 'opacity-100' : 'opacity-0'}`}
            style={{ top: 0, animation: scanning ? 'isz-scan 1.4s ease-in-out infinite' : 'none' }}
          >
            <div className="absolute inset-x-0 top-1/2 h-px bg-ur-primary" />
          </div>
        )}
      </div>

      {/* Connector */}
      <div className="relative mx-auto h-8 w-px bg-slate-300">
        {!reduced && <span className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-ur-primary isz-drop" />}
      </div>

      {/* Checks */}
      <div className="border border-slate-200 bg-white p-4">
        <ul className="space-y-2.5">
          {VERIFY_CHECKS.map((label, i) => {
            const done = current > i;
            const working = !done && current === i && !scanning;
            return (
              <li key={label} className="flex items-center gap-2.5 text-[13px]">
                {done ? (
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={3} />
                ) : working || (scanning && i === 0) ? (
                  <Loader2 className="w-4 h-4 text-ur-primary animate-spin shrink-0" />
                ) : (
                  <span className="w-4 h-4 shrink-0 border-2 border-slate-200" />
                )}
                <span className={`font-semibold transition-colors ${done ? 'text-black/80' : 'text-black/40'}`}>{label}</span>
              </li>
            );
          })}
        </ul>
        <div
          className={`mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 transition-all duration-500 ${
            current >= 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
          }`}
        >
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <span className="text-sm font-extrabold text-emerald-700">Valid certificate</span>
          <span className="ml-auto text-[11px] font-semibold text-black/45">Checked just now</span>
        </div>
      </div>
    </div>
  );
}

export function VerifyCertificateBand() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const trimmed = code.trim().toUpperCase();

  const submit = () => {
    if (trimmed && !CODE_PATTERN.test(trimmed)) {
      setError('Use the ID exactly as printed: letters, digits and dashes.');
      return;
    }
    navigate(trimmed ? `/verify/${encodeURIComponent(trimmed)}` : '/verify');
  };

  return (
    <section id="verify" className="scroll-mt-28 relative overflow-hidden bg-white py-16 sm:py-20">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border border-slate-200 bg-slate-50 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            <BadgeCheck className="w-9 h-9 text-emerald-600" strokeWidth={1.7} aria-hidden="true" />
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-ur-ink">Certificate verification</p>
            <h2 className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-black">
              Is this certificate genuine?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-black/65 leading-relaxed max-w-xl">
              Employers, schools and scholarship offices can check any readiness certificate in seconds, using the ID or the QR code printed on it.
            </p>

            <form
              className="mt-7 max-w-xl"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              noValidate
            >
              <label htmlFor="verify-code" className="block text-xs font-bold text-black/70 mb-1.5">
                Certificate ID
              </label>
              <div
                className={`flex items-center gap-2 border bg-white p-1.5 pl-4 transition-all focus-within:ring-4 ${
                  error ? 'border-red-300 focus-within:ring-red-100' : 'border-slate-300 focus-within:border-ur-primary focus-within:ring-ur-primary/15'
                }`}
              >
                <QrCode className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <input
                  id="verify-code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="e.g. 9F3AC21E77B04D18"
                  spellCheck={false}
                  autoCapitalize="characters"
                  autoComplete="off"
                  aria-invalid={Boolean(error)}
                  aria-describedby="verify-help"
                  className="flex-1 min-w-0 bg-transparent py-2.5 text-sm font-mono tracking-wide placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-5 bg-ur-primary hover:bg-ur-primary-dark text-white font-bold text-sm transition-colors cursor-pointer shrink-0"
                >
                  Verify <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <p id="verify-help" className={`mt-2 text-xs ${error ? 'font-semibold text-red-600' : 'text-black/50'}`}>
                {error || 'Or scan the QR code on the certificate with your phone camera.'}
              </p>
            </form>

            <ul className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl">
              {[
                { icon: ShieldCheck, title: 'Tamper-proof', text: 'Signed digitally when issued.' },
                { icon: RefreshCw, title: 'Always current', text: 'Revoked ones show at once.' },
                { icon: EyeOff, title: 'Private', text: 'Student ID shown masked.' },
              ].map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-2.5">
                  <Icon className="w-5 h-5 text-ur-ink shrink-0 mt-0.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-bold text-black">{title}</span>
                    <span className="block text-xs text-black/55 leading-snug">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5">
            <VerifyAnimation />
          </div>
        </div>
      </div>
    </section>
  );
}
