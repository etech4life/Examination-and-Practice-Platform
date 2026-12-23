import type { CertificateMetrics } from '@/services/studentService';
import { initialsOf, labelsOf, type Institution } from '@/services/platformService';
import { SchoolLogo } from '@/components/brand/Brand';

// Formal exam-readiness certificate, issued in the name of the learner's school
// and powered by the platform. Every size is in container-width units
// (cqw), so the layout is identical in the dashboard preview and on an A4
// landscape print. Before issue it renders as a watermarked specimen.

export interface CertificateDocumentProps {
  fullName: string;
  registrationNumber?: string;
  program?: string;
  yearOfStudy?: number | string;
  college?: string;
  academicYear?: string;
  metrics: CertificateMetrics;
  code?: string;
  issuedAt?: string;
  expiresAt?: string;
  issued: boolean;
  /** Issuing school (name, logo, wording). */
  institution: Pick<Institution, 'name' | 'shortName' | 'logo' | 'primaryColor' | 'labels'> | null;
  /** Platform name, printed as "powered by". */
  platformName: string;
}

const NAVY = '#003852';
const BLUE = '#00618B';
const GOLD = '#B08D3C';
const SERIF = "'Cormorant Garamond', 'Times New Roman', Georgia, serif";

function longDate(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function Corner({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 40" className={`absolute w-[5cqw] h-[5cqw] ${className}`} aria-hidden="true">
      <path d="M2 38 V2 H38" fill="none" stroke={GOLD} strokeWidth="2.2" />
      <path d="M8 38 V8 H38" fill="none" stroke={GOLD} strokeWidth="0.8" />
      <rect x="0" y="0" width="7" height="7" fill={GOLD} transform="rotate(45 3.5 3.5) translate(1 -2)" />
    </svg>
  );
}

function Seal({ issued, schoolName, shortName, logo, platformName }: { issued: boolean; schoolName: string; shortName: string; logo: string; platformName: string }) {
  const ring = `${shortName.toUpperCase()} \u2022 ${platformName.toUpperCase()} \u2022 VERIFIED RECORD \u2022 `;
  return (
    <svg viewBox="0 0 120 120" className="w-[11cqw] h-[11cqw]" role="img" aria-label={`${schoolName} seal`}>
      <defs>
        <path id="cert-seal-ring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="none" stroke={issued ? GOLD : '#94A3B8'} strokeWidth="2.5" />
      <circle cx="60" cy="60" r="52" fill="none" stroke={issued ? GOLD : '#94A3B8'} strokeWidth="0.8" />
      <circle cx="60" cy="60" r="35" fill="none" stroke={issued ? GOLD : '#94A3B8'} strokeWidth="0.8" />
      <text fill={issued ? NAVY : '#64748B'} fontSize="8.4" fontWeight="700" letterSpacing="1.6" fontFamily="Inter, sans-serif">
        {/* textLength keeps any school or platform name on one full ring */}
        <textPath href="#cert-seal-ring" textLength="272" lengthAdjust="spacingAndGlyphs">{ring}</textPath>
      </text>
      {logo ? (
        <image href={logo} x="36" y="36" width="48" height="48" opacity={issued ? 1 : 0.5} />
      ) : (
        <text x="60" y="66" textAnchor="middle" fontSize="17" fontWeight="800" fill={issued ? NAVY : '#64748B'} fontFamily="Inter, sans-serif">
          {initialsOf(schoolName)}
        </text>
      )}
    </svg>
  );
}

export default function CertificateDocument({
  fullName,
  registrationNumber,
  program,
  yearOfStudy,
  college,
  academicYear,
  metrics,
  code,
  issuedAt,
  expiresAt,
  issued,
  institution,
  platformName,
}: CertificateDocumentProps) {
  const schoolName = institution?.name || 'Partner institution';
  const shortName = institution?.shortName || schoolName;
  const labels = labelsOf(institution as Institution | null);
  const verifyUrl = code ? `${window.location.origin}/verify/${code}` : '';
  const evidence = [
    { label: 'Graded sessions', value: String(metrics.gradedAttempts) },
    { label: 'Average score', value: `${metrics.averagePercentage}%` },
    { label: 'Pass rate', value: `${metrics.passRate}%` },
    { label: 'Timed practice', value: `${Math.floor(metrics.studyMinutes / 60)}h ${metrics.studyMinutes % 60}m` },
  ];

  return (
    <div className="@container w-full">
      <article
        className="relative w-full aspect-[297/210] bg-[#FFFDF8] text-black overflow-hidden select-text"
        style={{ boxShadow: `inset 0 0 0 0.9cqw ${NAVY}, inset 0 0 0 1.15cqw #FFFDF8, inset 0 0 0 1.3cqw ${GOLD}` }}
        aria-label={`Certificate of Exam Readiness awarded to ${fullName}`}
      >
        {/* Background: guilloche-like rings and a faint crest */}
        <div
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage: `repeating-radial-gradient(circle at 50% 55%, ${BLUE} 0 0.08cqw, transparent 0.08cqw 1.1cqw)`,
          }}
          aria-hidden="true"
        />
        {institution?.logo && (
          <img
            src={institution.logo}
            alt=""
            aria-hidden="true"
            className="absolute left-1/2 top-[55%] -translate-x-1/2 -translate-y-1/2 w-[34cqw] opacity-[0.045] pointer-events-none"
          />
        )}

        <Corner className="top-[2.2cqw] left-[2.2cqw]" />
        <Corner className="top-[2.2cqw] right-[2.2cqw] rotate-90" />
        <Corner className="bottom-[2.2cqw] right-[2.2cqw] rotate-180" />
        <Corner className="bottom-[2.2cqw] left-[2.2cqw] -rotate-90" />

        {!issued && (
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
            aria-hidden="true"
          >
            <span
              className="-rotate-[18deg] border-[0.3cqw] border-slate-400/40 text-slate-400/40 font-extrabold tracking-[0.4em] px-[3cqw] py-[0.6cqw] text-[6cqw]"
            >
              SPECIMEN
            </span>
          </div>
        )}

        <div className="relative z-10 h-full flex flex-col items-center text-center px-[8cqw] pt-[4.4cqw] pb-[3.6cqw]">
          {/* Institution */}
          <SchoolLogo institution={institution} className="w-[7cqw] h-[7cqw] text-[2.6cqw]" rounded="rounded-[0.6cqw]" />
          <p className="mt-[0.9cqw] font-extrabold uppercase tracking-[0.32em] text-[1.75cqw]" style={{ color: NAVY }}>
            {schoolName}
          </p>
          <p className="mt-[0.2cqw] font-semibold uppercase tracking-[0.18em] text-[0.95cqw]" style={{ color: BLUE }}>
            {college ? <>{college} &nbsp;&middot;&nbsp; </> : null}Powered by {platformName}
          </p>

          {/* Title */}
          <div className="mt-[1.8cqw] flex items-center gap-[1.4cqw]" aria-hidden="true">
            <span className="h-px w-[9cqw]" style={{ background: GOLD }} />
            <span className="w-[0.7cqw] h-[0.7cqw] rotate-45" style={{ background: GOLD }} />
            <span className="h-px w-[9cqw]" style={{ background: GOLD }} />
          </div>
          <h2
            className="mt-[1cqw] font-semibold leading-none text-[4.6cqw]"
            style={{ fontFamily: SERIF, color: NAVY, letterSpacing: '0.02em' }}
          >
            Certificate of Exam Readiness
          </h2>
          <p className="mt-[0.7cqw] uppercase tracking-[0.3em] font-semibold text-[0.95cqw] text-black/55">
            Digital Examination Programme{academicYear ? ` \u00b7 Academic Year ${academicYear}` : ''}
          </p>

          {/* Recipient */}
          <p className="mt-[2cqw] italic text-[1.55cqw] text-black/65" style={{ fontFamily: SERIF }}>
            This is to certify that
          </p>
          <p
            className="mt-[0.4cqw] font-bold leading-tight text-[4.1cqw] px-[3cqw] border-b"
            style={{ fontFamily: SERIF, color: '#111827', borderColor: `${GOLD}99` }}
          >
            {fullName}
          </p>
          <p className="mt-[0.7cqw] font-semibold tabular-nums text-[1.1cqw]" style={{ color: BLUE }}>
            {labels.studentId} {registrationNumber || '—'}
            {program ? ` \u00b7 ${program}` : ''}
            {yearOfStudy ? ` \u00b7 ${labels.level} ${yearOfStudy}` : ''}
          </p>
          <p className="mt-[1.1cqw] max-w-[62cqw] leading-relaxed text-[1.3cqw] text-black/75" style={{ fontFamily: SERIF }}>
            has demonstrated sustained readiness for computer-based examinations by completing the
            module practice, mock and final-simulation assessments under timed, server-controlled and
            integrity-monitored conditions, meeting every criterion set by {shortName}.
          </p>

          {/* Evidence */}
          <dl className="mt-[1.5cqw] grid grid-cols-4 border-y" style={{ borderColor: `${GOLD}80` }}>
            {evidence.map((item, index) => (
              <div
                key={item.label}
                className={`px-[2.2cqw] py-[0.7cqw] ${index ? 'border-l' : ''}`}
                style={{ borderColor: `${GOLD}55` }}
              >
                <dd className="font-extrabold tabular-nums text-[1.7cqw]" style={{ color: NAVY }}>
                  {item.value}
                </dd>
                <dt className="uppercase tracking-wider font-semibold text-[0.75cqw] text-black/55">{item.label}</dt>
              </div>
            ))}
          </dl>

          {/* Signatures, seal, verification */}
          <div className="mt-auto w-full grid grid-cols-3 items-end gap-[3cqw]">
            <div className="text-left">
              <p className="text-[1.15cqw] font-semibold" style={{ fontFamily: SERIF, color: NAVY }}>
                {issued ? longDate(issuedAt) : '\u00a0'}
              </p>
              <div className="mt-[0.3cqw] h-px w-full" style={{ background: NAVY }} />
              <p className="mt-[0.4cqw] uppercase tracking-wider font-bold text-[0.8cqw]" style={{ color: NAVY }}>
                Date of issue
              </p>
              <p className="text-[0.8cqw] text-black/55">
                {issued && expiresAt ? `Valid until ${longDate(expiresAt)}` : `Issued by ${shortName}`}
              </p>
            </div>

            <div className="flex justify-center">
              <Seal issued={issued} schoolName={schoolName} shortName={shortName} logo={institution?.logo || ''} platformName={platformName} />
            </div>

            <div className="text-right">
              <p className="font-bold tabular-nums tracking-wide text-[1.05cqw]" style={{ color: NAVY }}>
                {code || 'Assigned on issue'}
              </p>
              <div className="mt-[0.3cqw] h-px w-full" style={{ background: NAVY }} />
              <p className="mt-[0.4cqw] uppercase tracking-wider font-bold text-[0.8cqw]" style={{ color: NAVY }}>
                Verification code
              </p>
              <p className="text-[0.8cqw] text-black/55 break-all">
                {verifyUrl ? verifyUrl.replace(/^https?:\/\//, '') : 'Verifiable online once issued'}
              </p>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
