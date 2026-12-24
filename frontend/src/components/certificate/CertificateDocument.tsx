import type { ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { initialsOf, labelsOf, type Institution } from '@/services/platformService';
import type { CertificateSignatory } from '@/services/studentService';
import { SchoolLogo } from '@/components/brand/Brand';
import { publicAppUrl, verificationUrl } from '@/utils/verifyUrl';

// Formal exam-readiness certificate, issued in the name of the learner's school
// and powered by the platform. Every size is in container-width units (cqw),
// so the layout is identical at any zoom, in full screen and on an A4
// landscape print (the PDF is the browser's vector print, not a screenshot).
//
// The certificate states only what the record holds: the school's own
// signatory is printed only when the school has named one, and performance
// figures live in the separate performance report, not on the award.
//
// Authenticity features: a QR code and public HTTPS link to the verification
// page, the certificate ID, a fingerprint of the server's HMAC signature, and a
// microtext line that does not survive photocopying.

export type CertificateState = 'preview' | 'issued' | 'revoked';

export interface CertificateDocumentProps {
  fullName: string;
  registrationNumber?: string;
  program?: string;
  yearOfStudy?: number | string | null;
  college?: string;
  academicYear?: string;
  code?: string;
  /** HMAC signature of the issued record; a short fingerprint is printed. */
  signature?: string;
  issuedAt?: string;
  expiresAt?: string;
  state: CertificateState;
  signatory?: CertificateSignatory | null;
  /** Issuing school (name, logo, wording). */
  institution: Pick<Institution, 'name' | 'shortName' | 'logo' | 'primaryColor' | 'labels'> | null;
  /** Platform name, printed as "powered by". */
  platformName: string;
  /** Configured public URL of the platform (APP_URL). */
  platformUrl?: string;
}

const NAVY = '#0B2545';
const NAVY_SOFT = '#1E3A5F';
const GOLD = '#A8823A';
const INK = '#14213D';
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

/** Long names step down in size instead of being cut off. */
function nameSize(name: string): string {
  const n = name.length;
  if (n > 44) return 'text-[2.6cqw]';
  if (n > 34) return 'text-[3.1cqw]';
  if (n > 26) return 'text-[3.6cqw]';
  return 'text-[4.2cqw]';
}

function Seal({ active, schoolName, shortName, logo, platformName }: { active: boolean; schoolName: string; shortName: string; logo: string; platformName: string }) {
  const ring = `${shortName.toUpperCase()} \u2022 ${platformName.toUpperCase()} \u2022 VERIFIED RECORD \u2022 `;
  const stroke = active ? GOLD : '#94A3B8';
  const teeth = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    const r = i % 2 ? 56 : 59;
    return `${60 + r * Math.cos(a)},${60 + r * Math.sin(a)}`;
  }).join(' ');
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" role="img" aria-label={`${schoolName} seal`}>
      <defs>
        <path id="cert-seal-ring" d="M60,60 m-42,0 a42,42 0 1,1 84,0 a42,42 0 1,1 -84,0" />
      </defs>
      <polygon points={teeth} fill={active ? '#FBF5E6' : '#F1F5F9'} stroke={stroke} strokeWidth="1" />
      <circle cx="60" cy="60" r="51" fill="none" stroke={stroke} strokeWidth="1.5" />
      <circle cx="60" cy="60" r="33" fill="#fff" stroke={stroke} strokeWidth="0.8" />
      <text fill={active ? NAVY : '#64748B'} fontSize="7.6" fontWeight="700" letterSpacing="1.4" fontFamily="Inter, sans-serif">
        <textPath href="#cert-seal-ring" textLength="258" lengthAdjust="spacingAndGlyphs">{ring}</textPath>
      </text>
      {logo ? (
        <image href={logo} x="38" y="38" width="44" height="44" opacity={active ? 1 : 0.5} />
      ) : (
        <text x="60" y="66" textAnchor="middle" fontSize="16" fontWeight="800" fill={active ? NAVY : '#64748B'} fontFamily="Inter, sans-serif">
          {initialsOf(schoolName)}
        </text>
      )}
    </svg>
  );
}

// Border drawn on the A4 sheet itself (viewBox in millimetres): a navy outer
// rule and two gold rules with concave corners, each corner holding a small
// diamond, the way a print designer builds a certificate frame.
const W = 297;
const H = 210;
function concaveRect(i: number, r: number) {
  return [
    `M ${i + r} ${i}`,
    `H ${W - i - r}`,
    `A ${r} ${r} 0 0 0 ${W - i} ${i + r}`,
    `V ${H - i - r}`,
    `A ${r} ${r} 0 0 0 ${W - i - r} ${H - i}`,
    `H ${i + r}`,
    `A ${r} ${r} 0 0 0 ${i} ${H - i - r}`,
    `V ${i + r}`,
    `A ${r} ${r} 0 0 0 ${i + r} ${i}`,
    'Z',
  ].join(' ');
}

function Frame() {
  const corners: Array<[number, number]> = [
    [9.6, 9.6],
    [W - 9.6, 9.6],
    [W - 9.6, H - 9.6],
    [9.6, H - 9.6],
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <rect x="5" y="5" width={W - 10} height={H - 10} fill="none" stroke={NAVY} strokeWidth="1.1" />
      <path d={concaveRect(7.4, 6)} fill="none" stroke={GOLD} strokeWidth="0.45" />
      <path d={concaveRect(8.6, 4.8)} fill="none" stroke={GOLD} strokeWidth="0.18" />
      {corners.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x - 1.1} y={y - 1.1} width="2.2" height="2.2" fill={GOLD} transform={`rotate(45 ${x} ${y})`} />
          <rect x={x - 0.45} y={y - 0.45} width="0.9" height="0.9" fill="#fff" transform={`rotate(45 ${x} ${y})`} />
        </g>
      ))}
      {/* small centre marks on each side */}
      {[
        [W / 2, 7.4],
        [W / 2, H - 7.4],
        [7.4, H / 2],
        [W - 7.4, H / 2],
      ].map(([x, y]) => (
        <rect key={`m-${x}-${y}`} x={x - 0.8} y={y - 0.8} width="1.6" height="1.6" fill={GOLD} transform={`rotate(45 ${x} ${y})`} />
      ))}
    </svg>
  );
}

function Block({ children, label, sub, person }: { children: ReactNode; label: string; sub?: string; person?: boolean }) {
  return (
    <div className="min-w-0 text-center">
      <div className="h-[4.2cqw] flex items-end justify-center">{children}</div>
      <div className="mt-[0.4cqw] h-[0.1cqw] w-full" style={{ background: `${NAVY}70` }} />
      <p
        className={person ? 'mt-[0.45cqw] font-semibold text-[1.3cqw] leading-tight' : 'mt-[0.55cqw] uppercase tracking-[0.14em] font-bold text-[0.85cqw] leading-tight'}
        style={{ color: NAVY, fontFamily: person ? SERIF : undefined }}
      >
        {label}
      </p>
      <p className="mt-[0.15cqw] text-[0.85cqw] text-black/55 leading-snug">{sub || '\u00a0'}</p>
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
  code,
  signature,
  issuedAt,
  expiresAt,
  state,
  signatory,
  institution,
  platformName,
  platformUrl,
}: CertificateDocumentProps) {
  const schoolName = institution?.name || 'Partner institution';
  const shortName = institution?.shortName || schoolName;
  const labels = labelsOf(institution as Institution | null);
  const official = state !== 'preview' && Boolean(code);
  const verifyLink = official && code ? verificationUrl(code, platformUrl) : '';
  const verifyHost = publicAppUrl(platformUrl).replace(/^https?:\/\//, '');
  const print = fingerprint(signature);
  const microtext = `${schoolName.toUpperCase()} \u00b7 ${official ? code : 'PREVIEW'} \u00b7 ${platformName.toUpperCase()} \u00b7 `.repeat(14);
  const recipientLine = [
    registrationNumber ? `${labels.studentId} ${registrationNumber}` : '',
    program || '',
    yearOfStudy ? `${labels.level} ${yearOfStudy}` : '',
  ].filter(Boolean);
  const hasSignatory = Boolean(signatory?.name && signatory?.title);

  return (
    <div className="@container w-full">
      <article
        className="relative w-full aspect-[297/210] bg-white text-black overflow-hidden select-text"
        style={{ textRendering: 'geometricPrecision', WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale', fontKerning: 'normal' }}
        aria-label={`${state === 'preview' ? 'Preview of the ' : ''}Certificate of Exam Readiness for ${fullName}`}
      >
        <Frame />

        {/* Status marks: a preview or revoked certificate can never pass as a live one */}
        {state !== 'issued' && (
          <>
            <div className="absolute top-[3.05cqw] inset-x-0 z-30 flex justify-center pointer-events-none">
              <span
                className={`px-[1.2cqw] py-[0.3cqw] uppercase font-bold tracking-[0.28em] text-[0.8cqw] bg-white ${
                  state === 'revoked' ? 'text-red-700' : 'text-amber-700'
                }`}
                style={{ boxShadow: `inset 0 0 0 0.1cqw ${state === 'revoked' ? '#B91C1C' : '#B45309'}` }}
              >
                {state === 'revoked' ? 'Revoked · no longer valid' : 'Preview · not an issued certificate'}
              </span>
            </div>
            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none" aria-hidden="true">
              <span
                className={`-rotate-[16deg] font-extrabold tracking-[0.35em] text-[4.4cqw] ${
                  state === 'revoked' ? 'text-red-700/12' : 'text-slate-500/10'
                }`}
              >
                {state === 'revoked' ? 'REVOKED' : 'PREVIEW'}
              </span>
            </div>
          </>
        )}

        <div
          className={`relative z-10 h-full flex flex-col items-center text-center px-[7cqw] pb-[3.9cqw] ${state === 'issued' ? 'pt-[4.6cqw]' : 'pt-[5.9cqw]'}`}
        >
          {/* A. Institution */}
          <SchoolLogo institution={institution} className="w-[6.4cqw] h-[6.4cqw] text-[2.3cqw]" rounded="rounded-full" />
          <p className="mt-[0.8cqw] font-bold uppercase tracking-[0.28em] leading-tight text-[1.6cqw]" style={{ color: NAVY }}>
            {schoolName}
          </p>
          {college && (
            <p className="mt-[0.35cqw] text-[1.2cqw] italic leading-snug" style={{ fontFamily: SERIF, color: NAVY_SOFT }}>
              {college}
            </p>
          )}

          {/* B. Title */}
          <h2 className="mt-[1.6cqw] font-semibold leading-none text-[4cqw]" style={{ fontFamily: SERIF, color: NAVY, letterSpacing: '0.01em' }}>
            Certificate of Exam Readiness
          </h2>
          {academicYear && (
            <p className="mt-[0.7cqw] uppercase tracking-[0.32em] font-semibold text-[0.85cqw]" style={{ color: GOLD }}>
              Academic year {academicYear}
            </p>
          )}

          {/* C. Recipient */}
          <p className="mt-[1.3cqw] italic text-[1.45cqw] text-black/60" style={{ fontFamily: SERIF }}>
            This is to certify that
          </p>
          <p
            className={`mt-[0.3cqw] font-bold leading-[1.1] max-w-[78cqw] break-words ${nameSize(fullName)}`}
            style={{ fontFamily: SERIF, color: INK }}
          >
            {fullName}
          </p>
          <div className="mt-[0.6cqw] h-[0.08cqw] w-[30cqw]" style={{ background: GOLD }} aria-hidden="true" />
          {recipientLine.length > 0 && (
            <p className="mt-[0.7cqw] font-semibold text-[1.1cqw] leading-snug tabular-nums max-w-[76cqw]" style={{ color: NAVY_SOFT }}>
              {recipientLine.join('  \u00b7  ')}
            </p>
          )}

          {/* D. What was completed */}
          <p className="mt-[0.9cqw] max-w-[64cqw] leading-[1.55] text-[1.3cqw] text-black/75" style={{ fontFamily: SERIF }}>
            has completed the module practice, mock and final-simulation assessments of the {shortName} digital
            examination programme under timed, server-controlled and integrity-monitored conditions, and has met
            every readiness criterion set by the institution{academicYear ? ` for the academic year ${academicYear}` : ''}.
          </p>

          {/* E. Authentication */}
          <div className="mt-auto w-full grid grid-cols-[1fr_auto_1fr] items-end gap-[4cqw] px-[2cqw]">
            <Block
              person={hasSignatory}
              label={hasSignatory ? signatory!.name : `${shortName} Examinations Office`}
              sub={hasSignatory ? signatory!.title : 'Issued digitally on the school record'}
            >
              {hasSignatory && signatory?.signatureImage && official ? (
                <img src={signatory.signatureImage} alt={`Signature of ${signatory.name}`} className="max-h-full max-w-[70%] object-contain" />
              ) : (
                <span className="text-[1.05cqw] italic text-black/40" style={{ fontFamily: SERIF }}>
                  {official ? 'Digitally signed' : '\u00a0'}
                </span>
              )}
            </Block>

            <div className="w-[10.5cqw] h-[10.5cqw] mb-[0.4cqw]">
              <Seal active={state === 'issued'} schoolName={schoolName} shortName={shortName} logo={institution?.logo || ''} platformName={platformName} />
            </div>

            <Block label="Date of issue" sub={official && expiresAt ? `Valid until ${longDate(expiresAt)}` : undefined}>
              <span className="text-[1.6cqw] leading-none" style={{ fontFamily: SERIF, color: NAVY }}>
                {official ? longDate(issuedAt) : '\u00a0'}
              </span>
            </Block>
          </div>

          {/* F. Footer: identity, verification, digital authenticity */}
          <footer
            className="mt-[1.6cqw] w-full grid grid-cols-[1fr_auto] items-center gap-[2.4cqw] pt-[1.1cqw] border-t text-left"
            style={{ borderColor: `${GOLD}66` }}
          >
            <div className="grid grid-cols-2 gap-x-[2.4cqw] gap-y-[0.5cqw] min-w-0">
              <div className="min-w-0">
                <p className="uppercase tracking-[0.16em] font-bold text-[0.78cqw] text-black/45">Certificate ID</p>
                <p className="font-bold tabular-nums tracking-wide text-[1.05cqw] break-all" style={{ color: NAVY }}>
                  {official ? code : 'Not issued'}
                </p>
              </div>
              <div className="min-w-0">
                <p className="uppercase tracking-[0.16em] font-bold text-[0.78cqw] text-black/45">Verify online</p>
                <p className="font-semibold text-[0.95cqw] break-all leading-snug" style={{ color: NAVY }}>
                  {verifyLink ? verifyLink.replace(/^https?:\/\//, '') : `${verifyHost}/verify`}
                </p>
              </div>
              <div className="min-w-0">
                <p className="uppercase tracking-[0.16em] font-bold text-[0.78cqw] text-black/45">Issued by</p>
                <p className="font-semibold text-[0.95cqw] leading-snug text-black/70">
                  {schoolName} · powered by {platformName}
                </p>
              </div>
              <div className="min-w-0">
                <p className="uppercase tracking-[0.16em] font-bold text-[0.78cqw] text-black/45">Digital signature</p>
                <p className="font-mono text-[0.88cqw] leading-snug text-black/65 tabular-nums">
                  {official && print ? `HMAC-SHA256 ${print}` : 'Added when issued'}
                </p>
              </div>
            </div>
            <div className="w-[8.4cqw] h-[8.4cqw] p-[0.45cqw] bg-white shrink-0" style={{ boxShadow: `0 0 0 0.1cqw ${NAVY}55` }}>
              {verifyLink ? (
                <QRCodeSVG
                  value={verifyLink}
                  level="M"
                  marginSize={0}
                  fgColor={NAVY}
                  bgColor="#FFFFFF"
                  style={{ width: '100%', height: '100%' }}
                  title={`Verify certificate ${code}`}
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center text-center text-[0.78cqw] font-bold uppercase tracking-wider text-slate-400 leading-tight"
                  style={{ background: 'repeating-linear-gradient(45deg, #F1F5F9 0 0.4cqw, #fff 0.4cqw 0.8cqw)' }}
                >
                  QR when
                  <br />
                  issued
                </div>
              )}
            </div>
          </footer>

          <p
            className="mt-[0.7cqw] w-full whitespace-nowrap overflow-hidden text-[0.48cqw] tracking-[0.12em] font-semibold leading-none select-none"
            style={{ color: GOLD }}
            aria-hidden="true"
          >
            {microtext}
          </p>
        </div>
      </article>
    </div>
  );
}
