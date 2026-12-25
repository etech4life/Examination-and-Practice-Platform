import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, GraduationCap, School, Wrench, type LucideIcon } from 'lucide-react';
import { useSchools } from '@/hooks/useSchools';
import { SchoolLogo } from '@/components/brand/Brand';
import { schoolTypeName, type Institution, type SchoolType } from '@/services/platformService';

/** Below this many schools the cards stay still instead of scrolling. */
const MARQUEE_MIN = 6;

const TYPE_ICON: Record<SchoolType, LucideIcon> = { university: GraduationCap, tvet: Wrench, secondary: School };
const TYPE_COLOR: Record<SchoolType, string> = { university: 'text-violet-600', tvet: 'text-orange-600', secondary: 'text-emerald-600' };

function useReducedMotion() {
  const [reduced] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
  return reduced;
}

/** Counts from 0 to `value` once `active` turns true. */
function useCountUp(value: number, active: boolean, reduced: boolean) {
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (!active) return;
    if (reduced) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const duration = 1100;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, active, reduced]);
  return shown;
}

function Stat({ icon: Icon, value, label, active, reduced }: { icon: LucideIcon; value: number; label: string; active: boolean; reduced: boolean }) {
  const shown = useCountUp(value, active, reduced);
  return (
    <div className="px-4 first:pl-0 sm:px-6">
      <dt className="sr-only">{label}</dt>
      <dd className="flex items-center gap-2">
        <Icon className="w-5 h-5 text-ur-primary" strokeWidth={1.7} aria-hidden="true" />
        <span className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-ur-primary-dark tabular-nums">{shown}</span>
      </dd>
      <dd className="mt-1 text-xs text-ur-muted leading-snug whitespace-nowrap">{label}</dd>
    </div>
  );
}

function SchoolCard({ school, hidden }: { school: Institution; hidden?: boolean }) {
  const TypeIcon = TYPE_ICON[school.type] || GraduationCap;
  return (
    <li aria-hidden={hidden || undefined} className="shrink-0 py-2">
      <Link
        to={`/login?school=${encodeURIComponent(school.code)}`}
        tabIndex={hidden ? -1 : undefined}
        title={`Sign in to ${school.name}`}
        className="group flex items-center gap-3 border border-slate-200 bg-white pl-2.5 pr-4 py-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-ur-primary/40"
      >
        <SchoolLogo institution={school} className="h-11 w-11 text-xs" rounded="rounded-none" />
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-sm font-bold text-black whitespace-nowrap group-hover:text-ur-ink transition-colors">
            {school.shortName || school.name}
            <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-ur-ink" aria-hidden="true" />
          </span>
          <span className="flex items-center gap-1 text-[11px] text-ur-muted whitespace-nowrap">
            <TypeIcon className={`w-3 h-3 ${TYPE_COLOR[school.type] || TYPE_COLOR.university}`} aria-hidden="true" />
            {schoolTypeName(school.type)}
            {school.city ? ` · ${school.city}` : ''}
          </span>
        </span>
      </Link>
    </li>
  );
}

function MarqueeRow({ schools, reverse, duration }: { schools: Institution[]; reverse?: boolean; duration: number }) {
  return (
    <ul
      className="flex w-max gap-3 animate-marquee"
      style={{ ['--marquee-duration' as string]: `${duration}s`, animationDirection: reverse ? 'reverse' : undefined }}
      aria-label={reverse ? undefined : 'Partner schools'}
      aria-hidden={reverse || undefined}
    >
      {schools.map((school) => (
        <SchoolCard key={school.code} school={school} hidden={reverse} />
      ))}
      {/* Second copy makes the loop seamless; hidden from assistive tech */}
      {schools.map((school) => (
        <SchoolCard key={`${school.code}-copy`} school={school} hidden />
      ))}
    </ul>
  );
}

/** Partner schools with real counts from the platform (hidden until loaded). */
export default function PartnerSchoolsStrip() {
  const { schools, loading } = useSchools();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setInView(true), { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loading]);

  if (loading || !schools.length) return null;

  const count = (type: SchoolType) => schools.filter((s) => s.type === type).length;
  const universities = count('university');
  const tvet = count('tvet');
  const secondary = count('secondary');
  const stats = [
    { icon: Building2, value: schools.length, label: schools.length === 1 ? 'Partner school' : 'Partner schools' },
    { icon: GraduationCap, value: universities, label: universities === 1 ? 'University' : 'Universities' },
    ...(tvet ? [{ icon: Wrench, value: tvet, label: tvet === 1 ? 'TVET college' : 'TVET colleges' }] : []),
    { icon: School, value: secondary, label: secondary === 1 ? 'Secondary school' : 'Secondary schools' },
  ];
  const scrolls = schools.length >= MARQUEE_MIN;
  // Second row starts half-way through so the two rows never line up.
  const shifted = [...schools.slice(Math.ceil(schools.length / 2)), ...schools.slice(0, Math.ceil(schools.length / 2))];

  return (
    <section ref={ref} aria-labelledby="partners-title" className="relative bg-white border-b border-ur-border py-12 sm:py-14 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ur-ink">Learning on the platform</p>
          <h2 id="partners-title" className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-black">
            Trusted by schools across Rwanda
          </h2>
        </div>
        <dl className="flex divide-x divide-ur-border">
          {stats.map((stat) => (
            <Stat key={stat.label} {...stat} active={inView} reduced={reduced} />
          ))}
        </dl>
      </div>

      {scrolls ? (
        <div className="mt-8 space-y-1 marquee-pause motion-reduce:overflow-x-auto overflow-hidden">
          <MarqueeRow schools={schools} duration={schools.length * 5} />
          <MarqueeRow schools={shifted} duration={schools.length * 6} reverse />
        </div>
      ) : (
        <ul className="mt-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap gap-3" aria-label="Partner schools">
          {schools.map((school) => (
            <SchoolCard key={school.code} school={school} />
          ))}
        </ul>
      )}
    </section>
  );
}
