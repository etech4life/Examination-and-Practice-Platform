import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, CircleHelp, CircleX, Clock, Loader2, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import apiClient from '@/services/api';
import { useBrand } from '@/hooks/useBrand';
import { PlatformMark, SchoolLogo } from '@/components/brand/Brand';
import { labelsOf, type Institution } from '@/services/platformService';

// Public page: employers and institutions confirm a certificate is genuine.
// Every status shown here comes from GET /credentials/verify/:code, which
// re-computes the signature against the stored record on each request.

type Status = 'valid' | 'revoked' | 'expired' | 'invalid' | 'not_found';

interface VerifyResult {
  valid: boolean;
  status?: Status;
  signatureValid?: boolean;
  notRevoked?: boolean;
  notExpired?: boolean;
  checkedAt?: string;
  reason: string;
  credential?: {
    code: string;
    title: string;
    academicYear: string;
    issuedAt: string;
    expiresAt?: string;
    revokedAt?: string | null;
    revokedReason?: string;
    issuer?: { name?: string; platform?: string };
    platform?: string;
    signatory?: { name: string; title: string } | null;
    institution?: Pick<Institution, 'code' | 'name' | 'shortName' | 'type' | 'logo' | 'primaryColor' | 'city' | 'country' | 'labels'> | null;
    student?: { fullName: string; registrationNumber: string; program?: string; yearOfStudy?: number | null; college?: string } | null;
  };
}

const STATUS: Record<Status, { title: string; tone: string; ring: string; icon: typeof BadgeCheck }> = {
  valid: { title: 'Verified · authentic certificate', tone: 'bg-green-50 text-green-900', ring: 'border-green-300', icon: BadgeCheck },
  revoked: { title: 'Revoked', tone: 'bg-red-50 text-red-900', ring: 'border-red-300', icon: ShieldAlert },
  expired: { title: 'Expired', tone: 'bg-amber-50 text-amber-900', ring: 'border-amber-300', icon: Clock },
  invalid: { title: 'Not authentic', tone: 'bg-red-50 text-red-900', ring: 'border-red-300', icon: CircleX },
  not_found: { title: 'No matching certificate', tone: 'bg-slate-100 text-slate-800', ring: 'border-slate-300', icon: CircleHelp },
};

function longDate(iso?: string | null) {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
}

export default function VerifyCertificatePage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const brand = useBrand();
  const [input, setInput] = useState(code);
  // Keyed by the code it answers, so a stale answer never shows for a new code.
  const [outcome, setOutcome] = useState<{ code: string; result: VerifyResult | null; error: string } | null>(null);
  const current = outcome?.code === code ? outcome : null;
  const loading = Boolean(code) && !current;
  const result = current?.result ?? null;
  const error = current?.error ?? '';

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    apiClient
      .get(`/credentials/verify/${encodeURIComponent(code)}`)
      .then((response) => {
        if (!cancelled) setOutcome({ code, result: response.data, error: '' });
      })
      .catch((err) => {
        if (!cancelled) {
          const tooMany = err?.response?.status === 429;
          setOutcome({
            code,
            result: null,
            error: tooMany
              ? 'Too many checks from this connection. Please wait a few minutes and try again.'
              : 'The verification service could not be reached. Please try again.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = input.trim().toUpperCase();
    if (next) navigate(`/verify/${encodeURIComponent(next)}`);
  };

  const credential = result?.credential;
  const school = credential?.institution || null;
  const schoolName = school?.name || credential?.issuer?.name || 'the issuing school';
  const labels = labelsOf(school as Institution | null);
  const status: Status = result?.status || (result?.valid ? 'valid' : credential ? 'invalid' : 'not_found');
  const meta = STATUS[status];
  const Icon = meta.icon;
  const checks = result && credential
    ? [
        { label: 'Signature matches the school record', ok: result.signatureValid },
        { label: 'Not revoked', ok: result.notRevoked },
        { label: 'Within its validity period', ok: result.notExpired },
      ]
    : [];

  return (
    <div className="min-h-screen bg-slate-50 text-black">
      <header className="bg-ur-navy text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
          <PlatformMark className="w-9 h-9" />
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-white/60">{brand.name}</p>
            <h1 className="text-[15px] font-bold">Certificate verification</h1>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <form onSubmit={submit} className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-col sm:flex-row gap-2 shadow-sm">
          <label htmlFor="verify-code" className="sr-only">Certificate ID</label>
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="verify-code"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Certificate ID, e.g. UR-EXAM-2025-2026-…"
              className="w-full h-11 pl-9 pr-3 border border-slate-200 rounded-xl text-sm font-semibold tracking-wide uppercase focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/20"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 bg-ur-primary-dark hover:bg-ur-primary text-white text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" /> Verify
          </button>
        </form>

        {loading && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 flex items-center justify-center gap-3 text-sm text-black/60" role="status">
            <Loader2 className="w-5 h-5 animate-spin text-ur-ink" />
            Checking the issuing school's record…
          </div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-800" role="alert">{error}</div>
        )}

        {!loading && !error && result && (
          <section className={`bg-white border-2 rounded-2xl overflow-hidden ${meta.ring}`} aria-live="polite">
            <div className={`px-5 sm:px-6 py-5 flex items-start gap-4 ${meta.tone}`}>
              <Icon className="w-10 h-10 shrink-0" strokeWidth={1.8} />
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold">{meta.title}</h2>
                <p className="text-sm opacity-85">{result.reason}</p>
                {status === 'revoked' && credential?.revokedAt && (
                  <p className="mt-1 text-sm font-semibold">
                    Revoked on {longDate(credential.revokedAt)}
                    {credential.revokedReason ? `: ${credential.revokedReason}` : ''}
                  </p>
                )}
              </div>
            </div>

            {credential && (
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-3">
                  <SchoolLogo institution={school ? { ...school, logo: school.logo || '' } : null} className="w-12 h-12" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-black/45">Issuing institution</p>
                    <p className="font-extrabold text-ur-primary-dark">{schoolName}</p>
                    <p className="text-xs text-black/55">
                      {[school?.city, school?.country].filter(Boolean).join(', ')}
                      {school?.city || school?.country ? ' · ' : ''}via {credential.platform || brand.name}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 rounded-xl overflow-hidden">
                  {[
                    ['Recipient', credential.student?.fullName],
                    [labels.studentId, credential.student?.registrationNumber],
                    ['Certificate', 'Certificate of Exam Readiness'],
                    [labels.group, [credential.student?.program, credential.student?.yearOfStudy ? `${labels.level} ${credential.student.yearOfStudy}` : ''].filter(Boolean).join(' · ')],
                    [labels.division, credential.student?.college],
                    ['Academic year', credential.academicYear],
                    ['Date of issue', longDate(credential.issuedAt)],
                    ['Valid until', longDate(credential.expiresAt)],
                    ['Signed for the school by', credential.signatory ? `${credential.signatory.name}, ${credential.signatory.title}` : `${school?.shortName || schoolName} Examinations Office`],
                    ['Verification ID', credential.code],
                  ].map(([label, value], index) => (
                    <div
                      key={label as string}
                      className={`px-4 py-3 border-slate-100 ${index > 1 ? 'border-t' : index === 1 ? 'border-t sm:border-t-0' : ''} ${index % 2 ? 'sm:border-l' : ''}`}
                    >
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-black/45">{label}</dt>
                      <dd className={`mt-0.5 font-semibold text-black break-words ${label === 'Verification ID' ? 'font-mono text-xs' : 'text-sm'}`}>
                        {value || '—'}
                      </dd>
                    </div>
                  ))}
                </dl>

                <ul className="grid gap-1.5 text-sm">
                  {checks.map((check) => (
                    <li key={check.label} className="flex items-center gap-2">
                      {check.ok ? <BadgeCheck className="w-4 h-4 text-green-600" /> : <CircleX className="w-4 h-4 text-red-600" />}
                      <span className={check.ok ? 'text-black/75' : 'text-red-800 font-semibold'}>{check.label}</span>
                    </li>
                  ))}
                </ul>

                <p className="text-xs text-black/50">
                  Checked live against the school's record
                  {result.checkedAt ? ` on ${new Date(result.checkedAt).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}` : ''}.
                  The {labels.studentId.toLowerCase()} is partly hidden to protect the holder's privacy; compare the visible digits
                  with the printed certificate.
                </p>
              </div>
            )}
          </section>
        )}

        {!code && !loading && (
          <p className="text-sm text-black/60 text-center">
            Scan the QR code on the certificate, or enter the certificate ID printed at the bottom of it.
          </p>
        )}

        <p className="text-center text-xs text-black/50">
          <Link to="/" className="font-semibold text-ur-ink hover:underline">{brand.name} home</Link>
        </p>
      </main>
    </div>
  );
}
