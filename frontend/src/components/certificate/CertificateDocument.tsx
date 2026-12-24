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
      <p className="h-[2.2cqw] flex items-end text-[1.5cqw] leading-none truncate" style={{ fontFamily: SERIF, color: NAVY, fontStyle: 'italic' }}>
        {top || '\u00a0'}
      </p>
      <div className="mt-[0.35cqw] h-px w-full" style={{ background: `${NAVY}66` }} />
      <p className="mt-[0.45cqw] uppercase tracking-[0.14em] font-bold text-[0.72cqw]" style={{ color: NAVY }}>
        {label}
      </p>
      {sub && <p className="text-[0.72cqw] text-black/50 truncate">{sub}</p>}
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
        <section className="relative flex-1 min-w-0 h-full flex flex-col px-[5cqw] pt-[4.2cqw] pb-[2.4cqw]">
          {institution?.logo && (
            <img
              src={institution.logo}
              alt=""
              aria-hidden="true"
              className="absolute right-[6cqw] top-1/2 -translate-y-1/2 w-[30cqw] opacity-[0.035] pointer-events-none"
            />
          )}
          {!issued && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20" aria-hidden="true">
              <span className="-rotate-[18deg] border-[0.3cqw] border-slate-400/40 text-slate-400/40 font-extrabold tracking-[0.4em] px-[3cqw] py-[0.6cqw] text-[6cqw]">
                SPECIMEN
              </span>
            </div>
          )}

          <div className="relative flex items-start justify-between gap-[2cqw]">
            <div>
              <p className="uppercase tracking-[0.45em] font-bold text-[1cqw]" style={{ color: GOLD }}>
                Certificate
              </p>
              <h2 className="mt-[0.5cqw] font-semibold leading-[0.95] text-[4.4cqw]" style={{ fontFamily: SERIF, color: NAVY }}>
                Exam Readiness
              </h2>
              <p className="mt-[0.6cqw] uppercase tracking-[0.28em] font-semibold text-[0.8cqw] text-black/45">
                Digital examination programme
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="uppercase tracking-[0.18em] font-bold text-[0.7cqw] text-black/40">Certificate no.</p>
              <p className="font-bold tabular-nums tracking-wider text-[1.05cqw]" style={{ color: NAVY }}>
                {code || '— — — —'}
              </p>
            </div>
          </div>

          <p className="relative mt-[2.6cqw] italic text-[1.45cqw] text-black/55" style={{ fontFamily: SERIF }}>
            This certifies that
          </p>
          <p className="relative mt-[0.3cqw] font-bold leading-[1.05] text-[4.4cqw] truncate" style={{ fontFamily: SERIF, color: INK }}>
            {fullName}
          </p>
          <div className="relative mt-[0.6cqw] h-[0.2cqw] w-[14cqw]" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} aria-hidden="true" />
          <p className="relative mt-[0.8cqw] font-semibold tabular-nums text-[1.05cqw]" style={{ color: NAVY_2 }}>
            {labels.studentId} {registrationNumber || '—'}
            {program ? ` \u00b7 ${program}` : ''}
            {yearOfStudy ? ` \u00b7 ${labels.level} ${yearOfStudy}` : ''}
          </p>
          <p className="relative mt-[1.3cqw] max-w-[50cqw] leading-relaxed text-[1.2cqw] text-black/70" style={{ fontFamily: SERIF }}>
            has completed the module practice, mock and final-simulation assessments under timed,
            server-controlled and integrity-monitored conditions, meeting every readiness criterion set by {shortName}.
          </p>

          <dl className="relative mt-[1.8cqw] grid grid-cols-4 max-w-[52cqw]">
            {evidence.map((item, index) => (
              <div key={item.label} className={`py-[0.2cqw] ${index ? 'pl-[1.6cqw] border-l' : ''}`} style={{ borderColor: `${GOLD}66` }}>
                <dd className="font-extrabold tabular-nums text-[1.65cqw] leading-tight" style={{ color: NAVY }}>
                  {item.value}
                </dd>
                <dt className="uppercase tracking-wider font-semibold text-[0.68cqw] text-black/45">{item.label}</dt>
              </div>
            ))}
          </dl>

          {/* Signatures + verification */}
          <div className="relative mt-auto grid grid-cols-[1fr_1fr_auto] items-end gap-[3cqw]">
            <SignatureLine
              top={issued ? longDate(issuedAt) : ''}
              label="Date of issue"
              sub={issued && expiresAt ? `Valid until ${longDate(expiresAt)}` : undefined}
            />
            <SignatureLine top={issued ? `${shortName} Examinations` : ''} label="Examinations office" sub={schoolName} />

            <div className="flex items-end gap-[1.1cqw]">
              <div className="text-right space-y-[0.25cqw]">
                <p className="uppercase tracking-[0.16em] font-bold text-[0.68cqw]" style={{ color: NAVY }}>
                  {issued ? 'Scan to verify' : 'Verification'}
                </p>
                <p className="text-[0.72cqw] text-black/55 leading-snug max-w-[13cqw] break-all">
                  {verifyUrl ? verifyUrl.replace(/^https?:\/\//, '') : 'QR code and link added on issue'}
                </p>
                {print && (
                  <p className="text-[0.66cqw] text-black/45 tabular-nums font-mono leading-snug">
                    HMAC-SHA256 · {print}
                  </p>
                )}
              </div>
              <div
                className="w-[8.2cqw] h-[8.2cqw] p-[0.45cqw] bg-white rounded-[0.4cqw] shrink-0"
                style={{ boxShadow: `0 0 0 0.12cqw ${NAVY}33` }}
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
                    className="w-full h-full rounded-[0.2cqw] flex items-center justify-center text-center text-[0.65cqw] font-bold uppercase tracking-wider text-slate-400"
                    style={{ background: 'repeating-linear-gradient(45deg, #F1F5F9 0 0.4cqw, #fff 0.4cqw 0.8cqw)' }}
                  >
                    QR
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Microtext security line */}
          <p
            className="relative mt-[1.4cqw] whitespace-nowrap overflow-hidden text-[0.42cqw] tracking-[0.1em] font-semibold leading-none select-none"
            style={{ color: `${GOLD}` }}
            aria-hidden="true"
          >
            {microtext}
          </p>
        </section>
      </article>
    </div>
  );
}
