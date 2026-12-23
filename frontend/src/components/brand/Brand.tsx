import { initialsOf, type Institution } from '@/services/platformService';
import { useInstitution } from '@/hooks/useBrand';

// Platform mark: a neutral, school-agnostic emblem (a checked answer sheet).
export function PlatformMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="10" fill="#142851" />
      <path d="M12 11h12l5 5v13a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z" fill="#fff" opacity="0.95" />
      <path d="M24 11v5h5" fill="#cfe3f0" />
      <path d="M14 18h7M14 22h5" stroke="#142851" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="26" cy="27" r="6.5" fill="#F2B233" />
      <path d="M23.2 27.1l2 2 3.8-4" fill="none" stroke="#142851" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlatformLogo({
  name,
  tagline,
  tone = 'dark',
  className = '',
}: {
  name: string;
  tagline?: string;
  tone?: 'dark' | 'light';
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <PlatformMark className="h-9 w-9 shrink-0" />
      <span className="min-w-0 leading-tight">
        <span className={`block text-base font-extrabold tracking-tight ${tone === 'light' ? 'text-white' : 'text-slate-900'}`}>
          {name}
        </span>
        {tagline && (
          <span className={`block truncate text-[11px] font-medium ${tone === 'light' ? 'text-white/75' : 'text-slate-500'}`}>
            {tagline}
          </span>
        )}
      </span>
    </span>
  );
}

/** A school's logo, or its initials on its brand colour when it has none. */
export function SchoolLogo({
  institution,
  className = 'h-10 w-10',
  rounded = 'rounded-lg',
}: {
  institution: Pick<Institution, 'name' | 'logo' | 'primaryColor'> | null | undefined;
  className?: string;
  rounded?: string;
}) {
  if (!institution) return <PlatformMark className={className} />;
  if (institution.logo) {
    return <img src={institution.logo} alt="" className={`${className} ${rounded} object-contain shrink-0`} />;
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} ${rounded} shrink-0 inline-flex items-center justify-center font-extrabold text-white text-[0.8em] tracking-wide`}
      style={{ backgroundColor: institution.primaryColor || '#142851' }}
    >
      {initialsOf(institution.name)}
    </span>
  );
}

/** The signed-in learner's school logo on a white disc, for dark headers. */
export function CurrentSchoolMark({ className = 'w-9 h-9' }: { className?: string }) {
  const institution = useInstitution();
  return (
    <span className={`${className} rounded-full bg-white p-0.5 shrink-0 inline-flex items-center justify-center overflow-hidden`}>
      <SchoolLogo institution={institution} className="w-full h-full text-[0.7rem]" rounded="rounded-full" />
    </span>
  );
}
