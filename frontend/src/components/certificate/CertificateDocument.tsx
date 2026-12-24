import { QRCodeSVG } from 'qrcode.react';
import type { CertificateMetrics } from '@/services/studentService';
import { initialsOf, labelsOf, type Institution } from '@/services/platformService';
import { SchoolLogo } from '@/components/brand/Brand';

// Formal exam-readiness certificate, issued in the name of the learner's school
// and powered by the platform. Every size is in container-width units (cqw),
// so the layout is identical in the dashboard preview and on an A4 landscape
// print. Before issue it renders as a watermarked specimen without a QR code.
//
// Anti-forgery features printed on the document:
//  - a QR code that opens the public verification page for this code
//  - the verification code and a fingerprint of the server's HMAC signature
//  - a microtext security line and a guilloche band, which photocopy badly

export interface CertificateDocumentProps {
  fullName: string;
  registrationNumber?: string;
  program?: string;
  yearOfStudy?: number | string;
  college?: string;
  academicYear?: string;
  metrics: CertificateMetrics;
  code?: string;
  /** HMAC signature of the issued record; a short fingerprint is printed. */
  signature?: string;
  issuedAt?: string;
  expiresAt?: string;
  issued: boolean;
  /** Issuing school (name, logo, wording). */
  institution: Pick<Institution, 'name' | 'shortName' | 'logo' | 'primaryColor' | 'labels'> | null;
  /** Platform name, printed as "powered by". */
  platformName: string;
}

const NAVY = '#0B2545';
const NAVY_2 = '#13315C';
const GOLD = '#B8913A';
const GOLD_LIGHT = '#E3C77A';
const INK = '#1F2937';
const SERIF = "'Cormorant Garamond', 'Times New Roman', Georgia, serif";

function longDate(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function fingerprint(signature?: string): string {
  if (!signature) return '';
  const hex = signature.replace(/[^a-f0-9]/gi, '').toUpperCase().slice(0, 16);
  return hex.match(/.{1,4}/g)?.join(' ') ?? '';
}

function Seal({ issued, schoolName, shortName, logo, platformName }: { issued: boolean; schoolName: string; shortName: string; logo: string; platformName: string }) {
  const ring = `${shortName.toUpperCase()} \u2022 ${platformName.toUpperCase()} \u2022 VERIFIED RECORD \u2022 `;
  const stroke = issued ? GOLD : '#94A3B8';
  // Alternating points around the rim give the seal a stamped, rosette edge.
  const teeth = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const r = i % 2 ? 56 : 59;
    return `${60 + r * Math.cos(a)},${60 + r * Math.sin(a)}`;
  }).join(' ');
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" role="img" aria-label={`${schoolName} seal`}>
      <defs>
        <path id="cert-seal-ring" d="M60,60 m-42,0 a42,42 0 1,1 84,0 a42,42 0 1,1 -84,0" />
        <radialGradient id="cert-seal-fill" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor={issued ? '#FFF8E6' : '#F8FAFC'} />
          <stop offset="100%" stopColor={issued ? '#F3E3B5' : '#E2E8F0'} />
        </radialGradient>
      </defs>
      <polygon points={teeth} fill="url(#cert-seal-fill)" stroke={stroke} strokeWidth="1" />
      <circle cx="60" cy="60" r="51" fill="none" stroke={stroke} strokeWidth="1.6" />
      <circle cx="60" cy="60" r="33" fill="#fff" stroke={stroke} strokeWidth="0.8" />
      <text fill={issued ? NAVY : '#64748B'} fontSize="7.6" fontWeight="700" letterSpacing="1.4" fontFamily="Inter, sans-serif">
        <textPath href="#cert-seal-ring" textLength="258" lengthAdjust="spacingAndGlyphs">{ring}</textPath>
      </text>
      {logo ? (
        <image href={logo} x="38" y="38" width="44" height="44" opacity={issued ? 1 : 0.5} />
      ) : (
        <text x="60" y="66" textAnchor="middle" fontSize="16" fontWeight="800" fill={issued ? NAVY : '#64748B'} fontFamily="Inter, sans-serif">
          {initialsOf(schoolName)}
        </text>
      )}
    </svg>
  );
}

function SignatureLine({ top, label, sub }: { top: string; label: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <p className="h-[2.4cqw] flex items-end text-[1.55cqw] leading-none truncate" style={{ fontFamily: SERIF, color: NAVY, fontStyle: 'italic' }}>
        {top || '\u00a0'}
      </p>
      <div className="mt-[0.4cqw] h-[0.1cqw] w-full" style={{ background: `${NAVY}80` }} />
      <p className="mt-[0.5cqw] uppercase tracking-[0.14em] font-bold text-[0.85cqw]" style={{ color: NAVY }}>
        {label}
      </p>
      <p className="mt-[0.1cqw] h-[1.2cqw] text-[0.85cqw] text-black/55 truncate">{sub || '\u00a0'}</p>
    </div>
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
  signature,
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
  const print = fingerprint(signature);
  const microtext = `${schoolName.toUpperCase()} \u00b7 ${code || 'SPECIMEN'} \u00b7 ${platformName.toUpperCase()} \u00b7 `.repeat(12);
  const details = [
    { label: labels.studentId, value: registrationNumber || '—' },
    { label: labels.group, value: program || '—' },
    { label: labels.level, value: yearOfStudy ? `${labels.level} ${yearOfStudy}` : '—' },
    { label: labels.division, value: college || '—' },
    { label: 'Institution', value: schoolName },
    { label: 'Academic year', value: academicYear || '—' },
    { label: 'Issued', value: issued && issuedAt ? longDate(issuedAt) : 'On approval' },
    { label: 'Valid until', value: issued && expiresAt ? longDate(expiresAt) : '—' },
  ];
  const evidence = [
    { label: 'Graded sessions', value: String(metrics.gradedAttempts) },
    { label: 'Average score', value: `${metrics.averagePercentage}%` },
    { label: 'Pass rate', value: `${metrics.passRate}%` },
    { label: 'Timed practice', value: `${Math.floor(metrics.studyMinutes / 60)}h ${metrics.studyMinutes % 60}m` },
  ];

  return (
    <div className="@container w-full">
      <article
        className="relative w-full aspect-[297/210] bg-white text-black overflow-hidden select-text flex"
        style={{ boxShadow: `inset 0 0 0 0.25cqw ${GOLD}` }}
        aria-label={`Certificate of Exam Readiness awarded to ${fullName}`}
      >
        {/* ---------- Left band: issuer, seal ---------- */}
        <aside
          className="relative w-[27%] h-full shrink-0 flex flex-col items-center text-center text-white px-[2.4cqw] pt-[4cqw] pb-[3.2cqw] overflow-hidden"
          style={{ background: `linear-gradient(160deg, ${NAVY_2} 0%, ${NAVY} 70%)` }}
        >
          {/* guilloche */}
          <div
            className="absolute inset-0 opacity-[0.12] pointer-events-none"
            style={{
              backgroundImage: `repeating-radial-gradient(circle at 0% 100%, ${GOLD_LIGHT} 0 0.06cqw, transparent 0.06cqw 0.9cqw), repeating-radial-gradient(circle at 100% 0%, #ffffff 0 0.05cqw, transparent 0.05cqw 1.1cqw)`,
            }}
            aria-hidden="true"
          />
          <div className="absolute right-0 inset-y-0 w-[0.5cqw]" style={{ background: `linear-gradient(${GOLD_LIGHT}, ${GOLD})` }} aria-hidden="true" />

          <div className="relative w-[9cqw] h-[9cqw] rounded-full bg-white flex items-center justify-center shadow-[0_0_0_0.35cqw_rgba(255,255,255,0.15)]">
            <SchoolLogo institution={institution} className="w-[7cqw] h-[7cqw] text-[2.4cqw]" rounded="rounded-full" />
          </div>
          <p className="relative mt-[1.6cqw] font-extrabold uppercase tracking-[0.16em] leading-snug text-[1.25cqw]">{schoolName}</p>
          {college && <p className="relative mt-[0.4cqw] text-[0.85cqw] text-white/70 leading-snug">{college}</p>}
          <div className="relative mt-[1.4cqw] h-px w-[8cqw]" style={{ background: GOLD_LIGHT }} aria-hidden="true" />
          {academicYear && (
            <p className="relative mt-[1.2cqw] uppercase tracking-[0.22em] text-[0.8cqw] text-white/60">
              Academic year
              <span className="block mt-[0.2cqw] text-[1.25cqw] tracking-[0.08em] font-bold text-white">{academicYear}</span>
            </p>
          )}

          <div className="relative mt-auto w-[13cqw] h-[13cqw]">
            <Seal issued={issued} schoolName={schoolName} shortName={shortName} logo={institution?.logo || ''} platformName={platformName} />
          </div>
          <p className="relative mt-[1.2cqw] uppercase tracking-[0.2em] text-[0.7cqw] text-white/55">Powered by {platformName}</p>
        </aside>

        {/* ---------- Right: the award ---------- */}
        <section className="relative flex-1 min-w-0 h-full flex flex-col px-[4.6cqw] pt-[3.6cqw] pb-[1.6cqw]">
          {institution?.logo && (
            <img
              src={institution.logo}
              alt=""
              aria-hidden="true"
              className="absolute right-[5cqw] top-[42%] -translate-y-1/2 w-[26cqw] opacity-[0.035] pointer-events-none"
            />
          )}
          {!issued && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20" aria-hidden="true">
              <span className="-rotate-[18deg] border-[0.3cqw] border-slate-400/35 text-slate-400/35 font-extrabold tracking-[0.4em] px-[3cqw] py-[0.6cqw] text-[6cqw]">
                SPECIMEN
              </span>
            </div>
          )}

          {/* Title + number */}
          <div className="relative flex items-start justify-between gap-[2cqw]">
            <div>
              <p className="uppercase tracking-[0.45em] font-bold text-[1.05cqw]" style={{ color: GOLD }}>
                Certificate of
              </p>
              <h2 className="mt-[0.4cqw] font-semibold leading-[0.95] text-[4.2cqw]" style={{ fontFamily: SERIF, color: NAVY }}>
                Exam Readiness
              </h2>
            </div>
            <div className="text-right shrink-0 pt-[0.3cqw]">
              <p className="uppercase tracking-[0.18em] font-bold text-[0.8cqw] text-black/45">Certificate no.</p>
              <p className="mt-[0.2cqw] font-bold tabular-nums tracking-wider text-[1.2cqw]" style={{ color: NAVY }}>
                {code || 'Assigned on issue'}
              </p>
            </div>
          </div>

          {/* Recipient */}
          <p className="relative mt-[2cqw] italic text-[1.5cqw] text-black/55" style={{ fontFamily: SERIF }}>
            This certifies that
          </p>
          <p className="relative mt-[0.2cqw] font-bold leading-[1.05] text-[4.1cqw] truncate" style={{ fontFamily: SERIF, color: INK }}>
            {fullName}
          </p>
          <div className="relative mt-[0.5cqw] h-[0.2cqw] w-[16cqw]" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} aria-hidden="true" />
          <p className="relative mt-[1cqw] max-w-[56cqw] leading-[1.55] text-[1.3cqw] text-black/75" style={{ fontFamily: SERIF }}>
            has completed the module practice, mock and final-simulation assessments under timed,
            server-controlled and integrity-monitored conditions, meeting every readiness criterion set by {shortName}.
          </p>

          {/* Student record */}
          <dl
            className="relative mt-[1.8cqw] grid grid-cols-4 rounded-[0.5cqw] overflow-hidden"
            style={{ boxShadow: `inset 0 0 0 0.1cqw ${GOLD}55`, background: '#FBF8F1' }}
          >
            {details.map((item, index) => (
              <div
                key={item.label}
                className="px-[1.3cqw] py-[0.85cqw] min-w-0"
                style={{
                  borderLeft: index % 4 ? `0.1cqw solid ${GOLD}33` : undefined,
                  borderTop: index >= 4 ? `0.1cqw solid ${GOLD}33` : undefined,
                }}
              >
                <dt className="uppercase tracking-[0.12em] font-bold text-[0.78cqw] text-black/45 truncate">{item.label}</dt>
                <dd className="mt-[0.2cqw] font-bold text-[1.1cqw] leading-snug truncate tabular-nums" style={{ color: NAVY }}>
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Performance */}
          <div className="relative mt-[1.4cqw] flex items-center gap-[1.6cqw]">
            <p className="uppercase tracking-[0.16em] font-bold text-[0.8cqw] shrink-0" style={{ color: GOLD }}>
              Performance record
            </p>
            <span className="h-px flex-1" style={{ background: `${GOLD}55` }} aria-hidden="true" />
          </div>
          <dl className="relative mt-[0.7cqw] grid grid-cols-4">
            {evidence.map((item, index) => (
              <div key={item.label} className={index ? 'pl-[1.4cqw] border-l' : ''} style={{ borderColor: `${GOLD}55` }}>
                <dd className="font-extrabold tabular-nums text-[1.75cqw] leading-tight" style={{ color: NAVY }}>
                  {item.value}
                </dd>
                <dt className="uppercase tracking-wider font-semibold text-[0.78cqw] text-black/50">{item.label}</dt>
              </div>
            ))}
          </dl>

          {/* Footer: signatures + verification */}
          <footer
            className="relative mt-auto pt-[1.4cqw] grid grid-cols-[1fr_1fr_auto] items-end gap-[2.6cqw] border-t"
            style={{ borderColor: `${NAVY}1f` }}
          >
            <SignatureLine
              top={issued ? `${shortName} Examinations Office` : ''}
              label="Head of Examinations"
              sub={schoolName}
            />
            <SignatureLine
              top={issued ? longDate(issuedAt) : ''}
              label="Date of issue"
              sub={issued && expiresAt ? `Valid until ${longDate(expiresAt)}` : `Issued by ${shortName}`}
            />

            <div className="flex items-end gap-[1.2cqw]">
              <div className="text-right">
                <p className="uppercase tracking-[0.16em] font-bold text-[0.85cqw]" style={{ color: NAVY }}>
                  Scan to verify
                </p>
                <p className="mt-[0.25cqw] text-[0.85cqw] text-black/60 leading-snug max-w-[15cqw] break-all">
                  {verifyUrl ? verifyUrl.replace(/^https?:\/\//, '') : `${window.location.host}/verify`}
                </p>
                <p className="mt-[0.25cqw] text-[0.78cqw] text-black/50 font-mono tabular-nums leading-snug">
                  {print ? `HMAC-SHA256 ${print}` : 'Digitally signed on issue'}
                </p>
              </div>
              <div
                className="w-[8.6cqw] h-[8.6cqw] p-[0.5cqw] bg-white rounded-[0.4cqw] shrink-0"
                style={{ boxShadow: `0 0 0 0.12cqw ${NAVY}40` }}
              >
                {verifyUrl && issued ? (
                  <QRCodeSVG
                    value={verifyUrl}
                    level="M"
                    marginSize={0}
                    fgColor={NAVY}
                    bgColor="#FFFFFF"
                    style={{ width: '100%', height: '100%' }}
                    title={`Verify certificate ${code}`}
                  />
                ) : (
                  <div
                    className="w-full h-full rounded-[0.2cqw] flex items-center justify-center text-center text-[0.8cqw] font-bold uppercase tracking-wider text-slate-400 leading-tight"
                    style={{ background: 'repeating-linear-gradient(45deg, #F1F5F9 0 0.4cqw, #fff 0.4cqw 0.8cqw)' }}
                  >
                    QR on
                    <br />
                    issue
                  </div>
                )}
              </div>
            </div>
          </footer>

          {/* Microtext security line */}
          <p
            className="relative mt-[1cqw] whitespace-nowrap overflow-hidden text-[0.5cqw] tracking-[0.12em] font-semibold leading-none select-none"
            style={{ color: GOLD }}
            aria-hidden="true"
          >
            {microtext}
          </p>
        </section>
      </article>
    </div>
  );
}
