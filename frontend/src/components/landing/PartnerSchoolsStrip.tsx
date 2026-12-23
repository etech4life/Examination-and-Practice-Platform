import { Link } from 'react-router-dom';
import { Building2, GraduationCap, School } from 'lucide-react';
import { useSchools } from '@/hooks/useSchools';
import { SchoolLogo } from '@/components/brand/Brand';
import { schoolTypeName, type Institution } from '@/services/platformService';

/** Below this many schools the row stays still instead of scrolling. */
const MARQUEE_MIN = 6;

function SchoolChip({ school, hidden }: { school: Institution; hidden?: boolean }) {
  return (
    <li aria-hidden={hidden || undefined} className="shrink-0">
      <Link
        to={`/login?school=${encodeURIComponent(school.code)}`}
        tabIndex={hidden ? -1 : undefined}
        title={`Sign in to ${school.name}`}
        className="group flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors hover:bg-ur-primary-soft"
      >
        <SchoolLogo institution={school} className="h-10 w-10 text-xs" rounded="rounded-xl" />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-black whitespace-nowrap group-hover:text-ur-ink transition-colors">
            {school.shortName || school.name}
          </span>
          <span className="block text-[11px] text-ur-muted whitespace-nowrap">
            {schoolTypeName(school.type)}
            {school.city ? ` · ${school.city}` : ''}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Partner schools with real counts from the platform (hidden until loaded). */
export default function PartnerSchoolsStrip() {
  const { schools, loading } = useSchools();
  if (loading || !schools.length) return null;

  const universities = schools.filter((s) => s.type !== 'secondary').length;
  const secondary = schools.length - universities;
  const stats = [
    { icon: Building2, value: schools.length, label: schools.length === 1 ? 'Partner school' : 'Partner schools' },
    { icon: GraduationCap, value: universities, label: universities === 1 ? 'University' : 'Universities' },
    { icon: School, value: secondary, label: secondary === 1 ? 'Secondary school' : 'Secondary schools' },
  ];
  const scrolls = schools.length >= MARQUEE_MIN;

  return (
    <section aria-labelledby="partners-title" className="bg-white border-b border-ur-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-4">
          <h2 id="partners-title" className="text-[11px] font-bold uppercase tracking-[0.12em] text-ur-ink">
            Learning on the platform
          </h2>
          <dl className="mt-4 grid grid-cols-3 divide-x divide-ur-border">
            {stats.map(({ icon: Icon, value, label }, i) => (
              <div key={label} className={i === 0 ? 'pr-4' : 'px-4'}>
                <dt className="sr-only">{label}</dt>
                <dd className="flex items-center gap-2">
                  <Icon className="w-5 h-5 text-ur-primary" strokeWidth={1.7} aria-hidden="true" />
                  <span className="text-3xl font-extrabold tracking-[-0.03em] text-ur-primary-dark tabular-nums">{value}</span>
                </dd>
                <dd className="mt-1 text-xs text-ur-muted leading-snug">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div
          className={`lg:col-span-8 relative overflow-hidden motion-reduce:overflow-x-auto marquee-pause ${
            scrolls
              ? '[mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]'
              : ''
          }`}
        >
          {scrolls ? (
            <ul
              className="flex w-max gap-2 animate-marquee"
              style={{ ['--marquee-duration' as string]: `${schools.length * 4}s` }}
              aria-label="Partner schools"
            >
              {schools.map((school) => (
                <SchoolChip key={school.code} school={school} />
              ))}
              {/* Second copy makes the loop seamless; hidden from assistive tech */}
              {schools.map((school) => (
                <SchoolChip key={`${school.code}-copy`} school={school} hidden />
              ))}
            </ul>
          ) : (
            <ul className="flex flex-wrap gap-2 lg:justify-end" aria-label="Partner schools">
              {schools.map((school) => (
                <SchoolChip key={school.code} school={school} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
