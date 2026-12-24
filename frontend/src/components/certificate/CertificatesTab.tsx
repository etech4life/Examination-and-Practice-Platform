import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  CircleDashed,
  Clock,
  Copy,
  Download,
  Eye,
  FileBadge,
  Gauge,
  ListChecks,
  Loader2,
  Lock,
  Percent,
  Timer,
  Trophy,
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import CertificateDocument, { type CertificateState } from './CertificateDocument';
import CertificateViewer from './CertificateViewer';
import { printCertificate } from './printCertificate';
import {
  studentService,
  type CertificateEligibility,
  type CertificateMetrics,
  type StudentCredential,
} from '@/services/studentService';
import type { Institution } from '@/services/platformService';
import { verificationUrl } from '@/utils/verifyUrl';

interface StudentInfo {
  fullName: string;
  registrationNumber?: string;
  program?: string;
  yearOfStudy?: number;
  college?: string;
  academicYear?: string;
}

interface Props {
  student: StudentInfo;
  eligibility: CertificateEligibility | null;
  loading: boolean;
  institution: Pick<Institution, 'name' | 'shortName' | 'logo' | 'primaryColor' | 'labels'> | null;
  platformName: string;
  platformUrl?: string;
  claiming: boolean;
  message: { type: 'error' | 'success'; text: string } | null;
  onClaim: () => Promise<void> | void;
  onContinue: () => void;
}

type Row =
  | { kind: 'credential'; key: string; credential: StudentCredential; state: CertificateState; expired: boolean }
  | { kind: 'pending'; key: 'pending'; academicYear: string };

const EMPTY_METRICS: CertificateMetrics = { gradedAttempts: 0, averagePercentage: 0, bestPercentage: 0, passRate: 0, studyMinutes: 0 };

function formatMinutes(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

function ReadinessRing({ met, total }: { met: number; total: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const ratio = total ? met / total : 0;
  const done = met === total;
  return (
    <div className="relative w-[76px] h-[76px] shrink-0" role="img" aria-label={`${met} of ${total} requirements met`}>
      <svg viewBox="0 0 76 76" className="w-full h-full -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="#E2E8F0" strokeWidth="6" />
        <circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke={done ? '#16A34A' : 'var(--color-ur-primary)'}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-base font-extrabold tabular-nums text-ur-primary-dark">
        {met}/{total}
      </span>
    </div>
  );
}

function shortDate(iso?: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

function StatusBadge({ status }: { status: 'issued' | 'revoked' | 'expired' | 'pending' }) {
  const map = {
    issued: { cls: 'bg-green-50 text-green-800 ring-green-200', icon: BadgeCheck, label: 'Issued' },
    revoked: { cls: 'bg-red-50 text-red-700 ring-red-200', icon: ShieldAlert, label: 'Revoked' },
    expired: { cls: 'bg-slate-100 text-slate-600 ring-slate-200', icon: Clock, label: 'Expired' },
    pending: { cls: 'bg-amber-50 text-amber-800 ring-amber-200', icon: CircleDashed, label: 'Pending' },
  }[status];
  const Icon = map.icon;
  return (
    <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-full ring-1 text-[11px] font-bold ${map.cls}`}>
      <Icon className="w-3.5 h-3.5" /> {map.label}
    </span>
  );
}

export default function CertificatesTab({
  student,
  eligibility,
  loading,
  institution,
  platformName,
  platformUrl,
  claiming,
  message,
  onClaim,
  onContinue,
}: Props) {
  const [credentials, setCredentials] = useState<StudentCredential[] | null>(null);
  const [listError, setListError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      setListError('');
      setCredentials(await studentService.getMyCredentials());
    } catch {
      setListError('Your certificates could not be loaded. Refresh the page to try again.');
      setCredentials([]);
    }
  }, []);

  // Reload after a claim (the eligibility object changes when one is issued).
  useEffect(() => {
    void load();
  }, [load, eligibility?.verificationCode]);

  const [now] = useState(() => Date.now());
  const rows: Row[] = useMemo(() => {
    const list: Row[] = (credentials || []).map((credential) => {
      const expired = Boolean(credential.expiresAt && Date.parse(credential.expiresAt) < now);
      return {
        kind: 'credential',
        key: credential.code,
        credential,
        state: credential.status === 'revoked' ? 'revoked' : 'issued',
        expired,
      };
    });
    const year = eligibility?.academicYear || student.academicYear || '';
    const hasThisYear = (credentials || []).some((c) => c.academicYear === year);
    if (eligibility && !eligibility.alreadyIssued && !eligibility.revoked && !hasThisYear) {
      list.unshift({ kind: 'pending', key: 'pending', academicYear: year });
    }
    return list;
  }, [credentials, eligibility, student.academicYear, now]);

  const active = rows.find((row) => row.key === selected) || rows.find((r) => r.kind === 'credential' && r.state === 'issued') || rows[0];

  const counts = {
    total: (credentials || []).length,
    valid: rows.filter((r) => r.kind === 'credential' && r.state === 'issued' && !r.expired).length,
    pending: rows.filter((r) => r.kind === 'pending').length,
    revoked: rows.filter((r) => r.kind === 'credential' && r.state === 'revoked').length,
  };

  const checksMet = eligibility?.checks.filter((c) => c.met).length ?? 0;
  const checksTotal = eligibility?.checks.length ?? 0;

  const docProps = (() => {
    if (active?.kind === 'credential') {
      const c = active.credential;
      const r = c.recipient;
      return {
        fullName: r?.fullName || student.fullName,
        registrationNumber: r?.registrationNumber || student.registrationNumber,
        program: r?.program || student.program,
        yearOfStudy: r?.yearOfStudy ?? student.yearOfStudy,
        college: r?.college || student.college,
        academicYear: c.academicYear,
        code: c.code,
        signature: c.signature,
        issuedAt: c.issuedAt,
        expiresAt: c.expiresAt,
        state: active.state,
        signatory: c.signatory,
      };
    }
    return {
      fullName: student.fullName,
      registrationNumber: student.registrationNumber,
      program: student.program,
      yearOfStudy: student.yearOfStudy,
      college: student.college,
      academicYear: eligibility?.academicYear || student.academicYear,
      state: 'preview' as const,
      signatory: eligibility?.signatory,
    };
  })();

  const activeCode = active?.kind === 'credential' ? active.credential.code : '';
  const verifyHref = activeCode && active?.kind === 'credential' ? verificationUrl(activeCode, platformUrl) : undefined;
  const fileName = activeCode ? `Certificate-${activeCode}` : 'Certificate-preview';
  const evidence = active?.kind === 'credential' ? active.credential.evidence || EMPTY_METRICS : eligibility?.metrics || EMPTY_METRICS;

  const copyLink = async () => {
    if (!verifyHref) return;
    try {
      await navigator.clipboard.writeText(verifyHref);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy the verification link', verifyHref);
    }
  };

  const downloadRow = (key: string) => {
    setSelected(key);
    // Let the viewer render the chosen certificate before printing it.
    window.setTimeout(() => printCertificate(`Certificate-${key}`), 120);
  };

  const card = 'bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a]';
  const rowAction =
    'h-8 px-2.5 rounded-lg text-xs font-bold text-ur-ink hover:bg-white hover:shadow-sm ring-1 ring-transparent hover:ring-ur-border inline-flex items-center gap-1 cursor-pointer';

  const currentYear = eligibility?.academicYear || student.academicYear || '';
  const currentCredential = (credentials || []).find((c) => c.academicYear === currentYear) || null;
  const nextCheck = eligibility?.checks.find((c) => !c.met);

  const hero: {
    icon: typeof Award;
    iconBox: string;
    title: string;
    detail: string;
    showProgress: boolean;
    action: 'claim' | 'practise' | 'issued' | null;
  } = (() => {
    if (!eligibility) {
      return { icon: FileBadge, iconBox: 'bg-slate-100 text-slate-500', title: loading ? 'Checking your record…' : 'Certificate status unavailable', detail: 'Your progress towards this year’s certificate will appear here.', showProgress: false, action: null };
    }
    if (eligibility.revoked) {
      return {
        icon: ShieldAlert,
        iconBox: 'bg-red-50 text-red-600',
        title: 'This year’s certificate was revoked',
        detail: eligibility.revokedReason ? `Reason: ${eligibility.revokedReason}` : 'Contact your school’s examinations office for details.',
        showProgress: false,
        action: null,
      };
    }
    if (eligibility.alreadyIssued) {
      return {
        icon: BadgeCheck,
        iconBox: 'bg-green-50 text-green-600',
        title: 'Your certificate is issued',
        detail: currentCredential ? `Issued ${shortDate(currentCredential.issuedAt)}. Anyone can check it with its verification ID or QR code.` : 'Anyone can check it with its verification ID or QR code.',
        showProgress: false,
        action: 'issued',
      };
    }
    if (eligibility.isEligible) {
      return { icon: Award, iconBox: 'bg-amber-50 text-amber-600', title: 'You’re ready to claim your certificate', detail: 'Every requirement is met. Claim it to get a signed, verifiable certificate.', showProgress: true, action: 'claim' };
    }
    const left = checksTotal - checksMet;
    return {
      icon: CircleDashed,
      iconBox: 'bg-ur-primary-soft text-ur-primary',
      title: `${left} requirement${left === 1 ? '' : 's'} to go`,
      detail: nextCheck ? `Next: ${nextCheck.label.toLowerCase()}.` : 'Keep practising to meet the certificate rules.',
      showProgress: true,
      action: 'practise',
    };
  })();

  return (
    <div className="space-y-6">
      {/* Status hero */}
      <section className={`${card} overflow-hidden`} aria-labelledby="cert-status">
        <div className="grid lg:grid-cols-[1fr_auto]">
          <div className="p-5 sm:p-6 flex gap-4 sm:gap-5">
            <div className={`w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl grid place-items-center ${hero.iconBox}`}>
              <hero.icon className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={1.8} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-black/45">
                Certificate of Exam Readiness{currentYear ? ` · ${currentYear}` : ''}
              </p>
              <h2 id="cert-status" className="mt-1 text-lg sm:text-xl font-extrabold tracking-tight text-ur-primary-dark">
                {hero.title}
              </h2>
              <p className="mt-1 text-sm text-black/60">{hero.detail}</p>

              {hero.showProgress && checksTotal > 0 && (
                <div className="mt-4 max-w-md" aria-hidden>
                  <div className="flex gap-1">
                    {eligibility!.checks.map((c) => (
                      <span key={c.key} title={c.label} className={`h-1.5 flex-1 rounded-full ${c.met ? 'bg-green-600' : 'bg-slate-200'}`} />
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-black/45 tabular-nums">
                    {checksMet} of {checksTotal} requirements met
                  </p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {hero.action === 'claim' && (
                  <button
                    type="button"
                    onClick={() => void onClaim()}
                    disabled={claiming}
                    className="h-10 px-5 bg-ur-accent hover:bg-ur-accent-hover disabled:opacity-60 text-white text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    {claiming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                    {claiming ? 'Issuing…' : 'Claim certificate'}
                  </button>
                )}
                {hero.action === 'practise' && (
                  <button
                    type="button"
                    onClick={onContinue}
                    className="h-10 px-5 bg-ur-primary-dark hover:bg-ur-navy text-white text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    Continue practising <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                {hero.action === 'issued' && currentCredential && (
                  <>
                    <button
                      type="button"
                      onClick={() => downloadRow(currentCredential.code)}
                      className="h-10 px-5 bg-ur-primary-dark hover:bg-ur-navy text-white text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      <Download className="w-4 h-4" /> Download PDF
                    </button>
                    <a
                      href={verificationUrl(currentCredential.code, platformUrl)}
                      target="_blank"
                      rel="noopener"
                      className="h-10 px-4 border border-ur-border hover:bg-slate-50 text-sm font-bold rounded-xl inline-flex items-center gap-2 text-ur-ink"
                    >
                      <ShieldCheck className="w-4 h-4" /> Verify
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-3 lg:grid-cols-1 border-t lg:border-t-0 lg:border-l border-ur-border bg-slate-50/60 lg:w-48 divide-x lg:divide-x-0 lg:divide-y divide-ur-border">
            {[
              { label: 'Issued', value: counts.total },
              { label: 'Valid', value: counts.valid },
              { label: counts.revoked ? 'Revoked' : 'Pending', value: counts.revoked || counts.pending },
            ].map((t) => (
              <div key={t.label} className="px-5 py-3 lg:py-0 lg:flex-1 flex flex-col justify-center">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-black/45">{t.label}</dt>
                <dd className="text-xl font-extrabold tabular-nums text-ur-primary-dark leading-tight">{credentials ? t.value : '…'}</dd>
              </div>
            ))}
          </dl>
        </div>

        {message && (
          <p
            role="status"
            className={`px-5 sm:px-6 py-2.5 text-xs font-semibold border-t ${
              message.type === 'error' ? 'bg-red-50 border-red-100 text-red-700' : 'bg-green-50 border-green-100 text-green-800'
            }`}
          >
            {message.text}
          </p>
        )}
      </section>

      {/* Listing */}
      <section className={`${card} overflow-hidden`} aria-labelledby="cert-list">
        <div className="px-5 sm:px-6 py-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="cert-list" className="text-base font-extrabold text-ur-primary-dark">My certificates</h2>
          <p className="text-xs text-black/50">Select a certificate to open it below.</p>
        </div>
        {listError && <p className="px-5 py-2.5 text-xs font-semibold bg-red-50 text-red-700 border-y border-red-100">{listError}</p>}

        {loading || credentials === null ? (
          <div className="px-5 pb-5 space-y-2">
            {[0, 1].map((k) => (
              <div key={k} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center space-y-2 border-t border-ur-border">
            <FileBadge className="w-10 h-10 text-slate-300 mx-auto" strokeWidth={1.5} />
            <p className="text-sm font-bold">No certificates yet</p>
          </div>
        ) : (
          <ul className="border-t border-ur-border divide-y divide-ur-border">
            {rows.map((row) => {
              const isActive = active?.key === row.key;
              const pending = row.kind === 'pending';
              const c = row.kind === 'credential' ? row.credential : null;
              const status = pending ? 'pending' : row.state === 'revoked' ? 'revoked' : row.expired ? 'expired' : 'issued';
              return (
                <li
                  key={row.key}
                  className={`relative flex flex-wrap md:flex-nowrap items-center gap-x-4 gap-y-3 px-5 sm:px-6 py-4 transition-colors ${
                    isActive ? 'bg-ur-primary-soft/40' : 'hover:bg-slate-50/80'
                  }`}
                >
                  {isActive && <span className="absolute left-0 inset-y-0 w-[3px] bg-ur-primary" aria-hidden />}
                  <button
                    type="button"
                    onClick={() => setSelected(row.key)}
                    aria-current={isActive ? 'true' : undefined}
                    className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-10 h-10 shrink-0 rounded-xl grid place-items-center ${
                        status === 'issued'
                          ? 'bg-ur-primary-dark text-amber-300'
                          : status === 'revoked'
                            ? 'bg-red-50 text-red-600'
                            : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Award className="w-5 h-5" strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-ur-primary-dark truncate">Certificate of Exam Readiness</span>
                      <span className="block text-xs text-black/55 tabular-nums truncate">
                        {pending
                          ? `${row.academicYear || '—'} · ${checksMet}/${checksTotal} requirements met`
                          : `${c!.academicYear} · Issued ${shortDate(c!.issuedAt)}`}
                      </span>
                      {c && row.kind === 'credential' && row.state === 'revoked' && c.revokedReason && (
                        <span className="block text-[11px] font-semibold text-red-700 truncate">Reason: {c.revokedReason}</span>
                      )}
                    </span>
                  </button>

                  <span className="hidden lg:block w-48 shrink-0 font-mono text-[11px] text-black/55 truncate" title={c?.code}>
                    {c ? c.code : <span className="font-sans text-black/40">ID assigned when issued</span>}
                  </span>
                  <span className="w-24 shrink-0"><StatusBadge status={status} /></span>

                  <div className="flex items-center gap-1 shrink-0 ml-auto">
                    <button type="button" onClick={() => setSelected(row.key)} className={rowAction}>
                      <Eye className="w-3.5 h-3.5" /> {pending ? 'Preview' : 'View'}
                    </button>
                    {row.kind === 'credential' && row.state === 'issued' && (
                      <button type="button" onClick={() => downloadRow(row.key)} className={rowAction}>
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                    )}
                    {c && (
                      <a href={verificationUrl(c.code, platformUrl)} target="_blank" rel="noopener" className={rowAction}>
                        <ShieldCheck className="w-3.5 h-3.5" /> Verify
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Preview */}
      {active && (
        <section aria-labelledby="cert-preview" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="cert-preview" className="text-base font-extrabold text-ur-primary-dark">
                {active.kind === 'pending' ? 'Preview' : 'Your certificate'}
              </h2>
              <p className="text-xs text-black/55 mt-0.5">
                {active.kind === 'pending'
                  ? 'How your certificate will look. It gets an ID, signature and QR code once issued.'
                  : <>Verification ID <span className="font-mono text-black/70">{active.credential.code}</span></>}
              </p>
            </div>
            {verifyHref && active.kind === 'credential' && active.state === 'issued' && (
              <button
                type="button"
                onClick={() => void copyLink()}
                className="h-9 px-3 rounded-lg text-xs font-bold text-slate-700 bg-white border border-ur-border hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Link copied' : 'Copy verification link'}
              </button>
            )}
          </div>
          <CertificateViewer
            fileName={fileName}
            verifyHref={verifyHref}
            official={active.kind === 'credential' && active.state === 'issued'}
          >
            <CertificateDocument {...docProps} institution={institution} platformName={platformName} platformUrl={platformUrl} />
          </CertificateViewer>
        </section>
      )}

      {/* Supplementary performance report */}
      <section className={`${card} overflow-hidden`} aria-labelledby="perf-report">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-ur-border">
          <div>
            <h2 id="perf-report" className="text-base font-extrabold text-ur-primary-dark">Performance report</h2>
            <p className="text-xs text-black/55 mt-0.5">
              {active?.kind === 'credential'
                ? 'The record this certificate was issued on.'
                : 'Your results this academic year, measured against the certificate rules.'}
            </p>
          </div>
          {active?.kind === 'credential' ? (
            <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
              <Lock className="w-3.5 h-3.5" /> Frozen · {shortDate(active.credential.issuedAt)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-green-50 text-[11px] font-bold text-green-700">
              <span className="relative flex w-1.5 h-1.5">
                <span className="absolute inset-0 rounded-full bg-green-500 animate-ping opacity-60" />
                <span className="relative w-1.5 h-1.5 rounded-full bg-green-600" />
              </span>
              Live
            </span>
          )}
        </header>

        {/* Key figures */}
        <dl className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-ur-border border-b border-ur-border [&>div:last-child]:max-lg:col-span-2">
          {[
            { label: 'Graded sessions', value: String(evidence.gradedAttempts), icon: ListChecks },
            { label: 'Average score', value: `${evidence.averagePercentage}%`, icon: Gauge },
            { label: 'Best result', value: `${evidence.bestPercentage}%`, icon: Trophy },
            { label: 'Pass rate', value: `${evidence.passRate}%`, icon: Percent },
            { label: 'Timed practice', value: formatMinutes(evidence.studyMinutes), icon: Timer },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="bg-white px-5 sm:px-6 py-4">
              <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-black/45">
                <Icon className="w-3.5 h-3.5 text-ur-primary/70" aria-hidden />
                {label}
              </dt>
              <dd className="mt-1.5 text-2xl font-extrabold tabular-nums tracking-tight text-ur-primary-dark">{value}</dd>
            </div>
          ))}
        </dl>

        {active?.kind !== 'credential' && checksTotal > 0 && (
          <div className="grid lg:grid-cols-[260px_1fr]">
            {/* Readiness summary */}
            <div className="flex lg:flex-col items-center gap-4 lg:gap-3 px-5 sm:px-6 py-5 lg:py-7 border-b lg:border-b-0 lg:border-r border-ur-border lg:text-center">
              <ReadinessRing met={checksMet} total={checksTotal} />
              <div>
                <p className="text-sm font-extrabold text-ur-primary-dark">
                  {checksMet === checksTotal ? 'Ready to claim' : `${checksTotal - checksMet} requirement${checksTotal - checksMet === 1 ? '' : 's'} left`}
                </p>
                <p className="text-xs text-black/55 mt-0.5">
                  {checksMet} of {checksTotal} certificate rules met
                </p>
              </div>
            </div>

            {/* Requirements */}
            <ul className="divide-y divide-ur-border">
              {eligibility!.checks.map((check) => {
                const isPercent = /percentage|passRate/i.test(check.key);
                const unit = isPercent ? '%' : check.key === 'studyMinutes' ? ' min' : '';
                const numeric = typeof check.target === 'number' && typeof check.value === 'number';
                const value = numeric ? (check.value as number) : 0;
                const target = numeric ? (check.target as number) : 0;
                // Percent rules sit on a 0–100 scale; counts and minutes leave headroom past the target.
                const scale = isPercent ? 100 : Math.max(target * 1.25, value, 1);
                const fill = numeric ? Math.min(100, (value / scale) * 100) : check.met ? 100 : 0;
                const tick = numeric ? Math.min(100, (target / scale) * 100) : null;
                return (
                  <li key={check.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 px-5 sm:px-6 py-3.5">
                    {check.met ? (
                      <CheckCircle2 className="w-[18px] h-[18px] text-green-600" aria-label="Met" />
                    ) : (
                      <CircleDashed className="w-[18px] h-[18px] text-slate-400" aria-label="Not yet met" />
                    )}
                    <span className="text-sm font-semibold text-ur-ink leading-snug">{check.label}</span>
                    <span className="text-right tabular-nums whitespace-nowrap">
                      <span className={`text-sm font-extrabold ${check.met ? 'text-ur-primary-dark' : 'text-amber-700'}`}>
                        {numeric ? `${value}${unit}` : String(check.value)}
                      </span>
                      {numeric && <span className="text-xs font-semibold text-black/40"> / {target}{unit}</span>}
                    </span>
                    <div className="col-start-2 col-span-2 relative h-1.5 rounded-full bg-slate-100">
                      <div
                        className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ${check.met ? 'bg-green-600' : 'bg-ur-primary'}`}
                        style={{ width: `${fill}%` }}
                      />
                      {tick !== null && (
                        <span
                          className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-ur-primary-dark/70"
                          style={{ left: `calc(${tick}% - 1px)` }}
                          title={`Required: ${target}${unit}`}
                          aria-hidden
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
