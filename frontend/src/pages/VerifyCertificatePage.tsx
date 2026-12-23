import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, CircleX, Loader2, Search, ShieldCheck } from 'lucide-react';
import apiClient from '@/services/api';
import { useBrand } from '@/hooks/useBrand';
import { PlatformMark, SchoolLogo } from '@/components/brand/Brand';
import { labelsOf, type Institution } from '@/services/platformService';

// Public page: employers and institutions confirm a certificate is genuine.
// Backed by GET /credentials/verify/:code, which recomputes the signature.

interface VerifyResult {
  valid: boolean;
  signatureValid?: boolean;
  notRevoked?: boolean;
  notExpired?: boolean;
  reason: string;
  credential?: {
    code: string;
    title: string;
    academicYear: string;
    level?: string;
    issuedAt: string;
    expiresAt?: string;
    issuer?: { name?: string; platform?: string };
    platform?: string;
    institution?: Pick<Institution, 'code' | 'name' | 'shortName' | 'type' | 'logo' | 'primaryColor' | 'city' | 'country' | 'labels'> | null;
    evidence?: { gradedAttempts?: number; averagePercentage?: number; passRate?: number; bestPercentage?: number };
    student?: { fullName: string; registrationNumber: string; program?: string; yearOfStudy?: number; college?: string } | null;
  };
}

function longDate(iso?: string) {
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
      .catch(() => {
        if (!cancelled) {
          setOutcome({ code, result: null, error: 'The verification service could not be reached. Please try again.' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = input.trim().toUpperCase();
    if (next) navigate(`/verify/${next}`);
  };

  const credential = result?.credential;
  const school = credential?.institution || null;
  const schoolName = school?.name || credential?.issuer?.name || 'the issuing school';
  const labels = labelsOf(school as Institution | null);
  const checks = result
    ? [
        { label: 'Signature matches the issued record', ok: result.signatureValid },
        { label: 'Not revoked', ok: result.notRevoked },
        { label: 'Within its validity period', ok: result.notExpired },
      ]
    : [];

  return (
    <div className="min-h-screen bg-slate-50 text-black">
      <header className="bg-ur-navy text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <PlatformMark className="w-10 h-10" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">{brand.name}</p>
            <h1 className="text-sm sm:text-base font-extrabold">Certificate Verification</h1>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <form onSubmit={submit} className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row gap-3">
          <label htmlFor="verify-code" className="sr-only">Verification code</label>
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="verify-code"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="e.g. UR-EXAM-2025-2026-1A2B3C4D"
              className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm font-semibold tracking-wide uppercase focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/20"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-ur-primary hover:bg-ur-primary-dark text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            Verify
          </button>
        </form>

        {loading && (
          <div className="bg-white border border-slate-200 rounded-lg p-8 flex items-center justify-center gap-3 text-sm text-black/60">
            <Loader2 className="w-5 h-5 animate-spin text-ur-ink" />
            Checking the issuing school’s record...
          </div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 border-l-4 border-l-red-600 rounded-lg p-4 text-sm text-red-800">{error}</div>
        )}

        {!loading && !error && result && (
          <section
            className={`bg-white border rounded-lg overflow-hidden ${result.valid ? 'border-green-300' : 'border-red-300'}`}
            aria-live="polite"
          >
            <div className={`p-5 sm:p-6 flex items-start gap-4 ${result.valid ? 'bg-green-50' : 'bg-red-50'}`}>
              {result.valid ? (
                <BadgeCheck className="w-10 h-10 text-green-700 shrink-0" />
              ) : (
                <CircleX className="w-10 h-10 text-red-700 shrink-0" />
              )}
              <div>
                <h2 className={`text-lg font-extrabold ${result.valid ? 'text-green-900' : 'text-red-900'}`}>
                  {result.valid ? 'Authentic certificate' : 'This certificate could not be verified'}
                </h2>
                <p className={`text-sm ${result.valid ? 'text-green-800' : 'text-red-800'}`}>{result.reason}</p>
              </div>
            </div>

            {credential && (
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <SchoolLogo institution={school ? { ...school, logo: school.logo || '' } : null} className="w-11 h-11" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-black/50">Issued by</p>
                    <p className="font-extrabold text-black truncate">{schoolName}</p>
                    <p className="text-[11px] text-black/55">
                      {[school?.city, school?.country].filter(Boolean).join(', ')}
                      {school?.city || school?.country ? ' · ' : ''}Verified on {credential.platform || brand.name}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  {[
                    ['Holder', credential.student?.fullName],
                    [labels.studentId, credential.student?.registrationNumber],
                    [labels.group, [credential.student?.program, credential.student?.yearOfStudy && `${labels.level} ${credential.student.yearOfStudy}`].filter(Boolean).join(' · ')],
                    [labels.division, credential.student?.college],
                    ['Certificate', credential.title],
                    ['Code', credential.code],
                    ['Issued', longDate(credential.issuedAt)],
                    ['Valid until', longDate(credential.expiresAt)],
                  ].map(([label, value]) => (
                    <div key={label as string}>
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-black/50">{label}</dt>
                      <dd className="font-semibold text-black break-words">{value || '—'}</dd>
                    </div>
                  ))}
                </dl>

                {credential.evidence && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                    {[
                      ['Graded sessions', credential.evidence.gradedAttempts],
                      ['Average', `${credential.evidence.averagePercentage ?? 0}%`],
                      ['Pass rate', `${credential.evidence.passRate ?? 0}%`],
                      ['Best result', `${credential.evidence.bestPercentage ?? 0}%`],
                    ].map(([label, value]) => (
                      <div key={label as string} className="bg-white p-3 text-center">
                        <p className="text-lg font-extrabold tabular-nums text-ur-navy">{value}</p>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-black/50">{label}</p>
                      </div>
                    ))}
                  </div>
                )}

                <ul className="space-y-1.5 text-sm">
                  {checks.map((check) => (
                    <li key={check.label} className="flex items-center gap-2">
                      {check.ok ? (
                        <BadgeCheck className="w-4 h-4 text-green-600" />
                      ) : (
                        <CircleX className="w-4 h-4 text-red-600" />
                      )}
                      <span className={check.ok ? 'text-black/80' : 'text-red-800 font-semibold'}>{check.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {!code && !loading && (
          <p className="text-sm text-black/60 text-center">
            Enter the verification code printed at the bottom right of an Exam Readiness Certificate issued on {brand.name}.
          </p>
        )}

        <p className="text-center text-xs text-black/50">
          <Link to="/" className="font-semibold text-ur-ink hover:underline">{brand.name} home</Link>
        </p>
      </main>
    </div>
  );
}
