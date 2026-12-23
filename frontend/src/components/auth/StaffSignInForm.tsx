import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, Mail, Lock, RotateCcw, MailCheck } from 'lucide-react';
import { staffService } from '@/services/staffService';
import { FieldError, NoticeBox, StepProgress, StepSlider, SubmitButton, type Notice } from './SignInParts';
import { SLIDE_MS, STAFF_ACCENT, inputBase, inputState } from './signInStyles';
const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

const SIGNED_OUT_NOTICES: Record<string, Notice> = {
  expired: { tone: 'info', title: 'Session ended', message: 'Your staff session has expired. Please sign in again.' },
  elsewhere: { tone: 'info', title: 'Signed out', message: 'Your account was signed in on another device, so this session was closed.' },
  signed_out: { tone: 'info', title: 'Signed out', message: 'You have been signed out securely.' },
};

const errorText = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

/** Two steps: staff email + password, then the emailed 6-digit code. */
export default function StaffSignInForm({ onStep }: { onStep?: (step: 1 | 2) => void }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const emailRef = useRef<HTMLInputElement>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [step, setStep] = useState<1 | 2>(1);
  useEffect(() => onStep?.(step), [step, onStep]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [staffId, setStaffId] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [resendCooldown, setResendCooldown] = useState(0);

  const [isLoading, setIsLoading] = useState(false);
  const [fieldError, setFieldError] = useState<{ field: 'email' | 'password' | 'code'; message: string } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(() => SIGNED_OUT_NOTICES[searchParams.get('reason') || ''] || null);

  useEffect(() => {
    const timer = window.setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 50);
    return () => window.clearTimeout(timer);
  }, []);

  // Count down the resend cooldown.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const focusDigit = (index: number, delay = 0) =>
    window.setTimeout(() => otpRefs.current[index]?.focus({ preventScroll: true }), delay);

  const clearCode = () => setOtpDigits(Array(CODE_LENGTH).fill(''));

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setFieldError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return setFieldError({ field: 'email', message: 'Enter the staff email your school registered.' });
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return setFieldError({ field: 'email', message: 'Enter a valid email address.' });
    if (!password) return setFieldError({ field: 'password', message: 'Enter your password.' });

    setIsLoading(true);
    try {
      const result = await staffService.staffLogin(cleanEmail, password);
      setStaffId(result.staffId);
      setMaskedEmail(result.emailMasked || cleanEmail);
      clearCode();
      setStep(2);
      setResendCooldown(RESEND_SECONDS);
      focusDigit(0, SLIDE_MS);
    } catch (err: unknown) {
      setNotice({ tone: 'error', title: 'Sign-in failed', message: errorText(err, 'Invalid email or password. Please try again.') });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const updated = [...otpDigits];
    updated[index] = value.slice(-1);
    setOtpDigits(updated);
    setFieldError(null);
    if (value && index < CODE_LENGTH - 1) focusDigit(index + 1);
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) focusDigit(index - 1);
    if (e.key === 'ArrowLeft' && index > 0) focusDigit(index - 1);
    if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) focusDigit(index + 1);
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const updated = Array(CODE_LENGTH)
      .fill('')
      .map((_, i) => pasted[i] || '');
    setOtpDigits(updated);
    const nextEmpty = updated.findIndex((d) => !d);
    focusDigit(nextEmpty !== -1 ? nextEmpty : CODE_LENGTH - 1);
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const code = otpDigits.join('');
    if (code.length < CODE_LENGTH) return setFieldError({ field: 'code', message: 'Enter all 6 digits of the code.' });
    setIsLoading(true);
    try {
      const result = await staffService.verifyOtp(staffId, code);
      const staffProfile = result.staff || result.student || {};
      staffService.saveStaffSession(result.token, staffProfile, result.institution ?? null);
      // The platform operator has its own console; school staff go to theirs.
      navigate(staffProfile.role === 'superadmin' ? '/platform' : '/staff/dashboard', { replace: true });
    } catch (err: unknown) {
      setFieldError({ field: 'code', message: errorText(err, 'Invalid or expired code. Please try again.') });
      clearCode();
      focusDigit(0, 50);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setNotice(null);
    setFieldError(null);
    setIsLoading(true);
    try {
      await staffService.staffLogin(email.trim().toLowerCase(), password);
      setResendCooldown(RESEND_SECONDS);
      clearCode();
      setNotice({ tone: 'info', title: 'New code sent', message: `Check ${maskedEmail} for a new 6-digit code.` });
      focusDigit(0, 50);
    } catch (err: unknown) {
      setNotice({ tone: 'error', title: 'Could not resend', message: errorText(err, 'Failed to resend the code. Please try again.') });
    } finally {
      setIsLoading(false);
    }
  };

  const backToCredentials = () => {
    setStep(1);
    setNotice(null);
    setFieldError(null);
    clearCode();
    window.setTimeout(() => emailRef.current?.focus({ preventScroll: true }), SLIDE_MS);
  };

  const errorFor = (field: 'email' | 'password' | 'code') => (fieldError?.field === field ? fieldError.message : '');

  const credentialsPane = (
    <>
      <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Staff sign-in</h1>
      <p className="mt-1 text-sm text-black/60">For administrators, lecturers and teachers of partner schools.</p>

      <form onSubmit={handleCredentialsSubmit} noValidate className="mt-5 space-y-4">
        <div className="space-y-1">
          <label htmlFor="staffEmail" className="block text-xs font-semibold text-black/75">
            Staff email
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-slate-400" />
            <input
              ref={emailRef}
              id="staffEmail"
              type="email"
              autoComplete="username"
              disabled={isLoading}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldError?.field === 'email') setFieldError(null);
              }}
              placeholder="your.name@school.ac.rw"
              aria-invalid={Boolean(errorFor('email'))}
              className={`${inputBase} ${inputState(Boolean(errorFor('email')))} pl-9 pr-3`}
            />
          </div>
          {errorFor('email') && (
            <p className="text-[11px]">
              <FieldError message={errorFor('email')} />
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="staffPassword" className="block text-xs font-semibold text-black/75">
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-slate-400" />
            <input
              id="staffPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              disabled={isLoading}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldError?.field === 'password') setFieldError(null);
              }}
              placeholder="Enter your password"
              aria-invalid={Boolean(errorFor('password'))}
              className={`${inputBase} ${inputState(Boolean(errorFor('password')))} pl-9 pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-black hover:bg-slate-100 cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {errorFor('password') && (
            <p className="text-[11px]">
              <FieldError message={errorFor('password')} />
            </p>
          )}
        </div>

        <SubmitButton loading={isLoading} color={STAFF_ACCENT} loadingText="Checking...">
          Continue
        </SubmitButton>
        <p className="text-center text-[11px] text-black/50">We will email you a 6-digit code to finish signing in.</p>
      </form>
    </>
  );

  const codePane = (
    <>
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
        <span className="h-10 w-10 shrink-0 rounded-lg bg-ur-primary-dark/10 text-ur-primary-dark inline-flex items-center justify-center">
          <MailCheck className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-black/55">Code sent to</p>
          <p className="truncate text-sm font-bold">{maskedEmail || email}</p>
        </div>
        <button
          type="button"
          onClick={backToCredentials}
          disabled={isLoading}
          className="shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-ur-primary-dark hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Change
        </button>
      </div>

      <h1 className="mt-5 text-xl sm:text-2xl font-extrabold tracking-tight">Enter your code</h1>
      <p className="mt-1 text-sm text-black/60">Type the 6-digit code from the email. It expires in a few minutes.</p>

      <form onSubmit={handleOtpVerify} noValidate className="mt-4 space-y-3.5">
        <fieldset>
          <legend className="sr-only">Verification code</legend>
          <div className="grid grid-cols-6 gap-2" onPaste={handleOtpPaste}>
            {otpDigits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => {
                  otpRefs.current[i] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                maxLength={1}
                disabled={isLoading}
                value={digit}
                onChange={(e) => handleOtpChange(i, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(i, e)}
                aria-label={`Digit ${i + 1}`}
                aria-invalid={Boolean(errorFor('code'))}
                className={`h-12 w-full text-center text-lg font-bold rounded-lg border bg-white focus:outline-none focus:ring-2 tabular-nums transition-all ${inputState(Boolean(errorFor('code')))}`}
              />
            ))}
          </div>
        </fieldset>
        {errorFor('code') && (
          <p className="text-[11px]">
            <FieldError message={errorFor('code')} />
          </p>
        )}

        <SubmitButton loading={isLoading} disabled={otpDigits.join('').length < CODE_LENGTH} color={STAFF_ACCENT} loadingText="Verifying...">
          Verify and open dashboard
        </SubmitButton>

        <div className="flex items-center justify-center gap-1.5 text-xs">
          <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          {resendCooldown > 0 ? (
            <span className="text-black/50">
              Resend code in <span className="font-bold tabular-nums text-black/70">{resendCooldown}s</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={isLoading}
              className="font-bold text-ur-primary-dark hover:underline cursor-pointer"
            >
              Resend code
            </button>
          )}
        </div>
      </form>
    </>
  );

  return (
    <>
      <div className="px-6 sm:px-10 pt-6">
        <StepProgress step={step} total={2} label={step === 1 ? 'Email and password' : 'Verification code'} color={STAFF_ACCENT} />
        {notice && <NoticeBox notice={notice} />}
      </div>
      <StepSlider step={step} panes={[credentialsPane, codePane]} />
    </>
  );
}
