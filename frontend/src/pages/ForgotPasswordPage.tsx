import { useState, useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Lock, Eye, EyeOff, CheckCircle2, ShieldCheck, KeyRound, Check } from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';
import { PlatformLogo } from '@/components/brand/Brand';
import { PhotoSlideshow } from '@/components/auth/SignInSidePanel';
import { NoticeBox, StepProgress, SubmitButton } from '@/components/auth/SignInParts';
import { inputBase, inputState } from '@/components/auth/signInStyles';
import { authService } from '@/services/authService';
import PasswordChecklist from '@/components/auth/PasswordChecklist';
import { getPasswordValidationError } from '@/utils/passwordValidation';

const ACCENT = '#0E7FB5';
const YEAR = new Date().getFullYear();
type RecoveryStep = 'email' | 'otp' | 'newPassword' | 'done';

const OTP_LENGTH = 6;

export default function ForgotPasswordPage() {
  const brand = useBrand();
  const [step, setStep] = useState<RecoveryStep>('email');

  const [email, setEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [resetToken, setResetToken] = useState<string | undefined>(undefined);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const extractErrorMessage = (err: unknown, fallback: string) => {
    const errorObj = err as { response?: { data?: { message?: string } }; message?: string };
    return errorObj?.response?.data?.message || fallback;
  };

  // Screen 1: Submit email to request 6-character OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Please enter a valid student email address.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await authService.requestPasswordResetOtp(cleanEmail);
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setResendCooldown(60);
      setStatusMessage(
        result.message || `If ${cleanEmail} belongs to an active student account, a 6-digit code has been sent to it.`
      );
      setStep('otp');
    } catch (err: unknown) {
      setErrorMessage(
        extractErrorMessage(
          err,
          'Unable to reach examination servers. Please check your network connection and try again.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Resend OTP code from Screen 2
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isLoading) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setIsLoading(true);

    try {
      const result = await authService.requestPasswordResetOtp(email.trim());
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setResendCooldown(60);
      setStatusMessage(result.message || 'A new 6-digit code has been sent to your email.');
      otpInputRefs.current[0]?.focus();
    } catch (err: unknown) {
      setErrorMessage(
        extractErrorMessage(err, 'Unable to resend verification code. Please try again later.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Handle single character input across the 6 OTP boxes
  const handleOtpChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    const next = [...otpDigits];
    const chars = cleaned.slice(0, OTP_LENGTH - index).split('');
    chars.forEach((ch, offset) => {
      next[index + offset] = ch;
    });
    setOtpDigits(next);

    const nextFocusIndex = Math.min(index + chars.length, OTP_LENGTH - 1);
    otpInputRefs.current[nextFocusIndex]?.focus();
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, OTP_LENGTH);

    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    otpInputRefs.current[focusIndex]?.focus();
  };

  // Screen 2: Verify 6-character OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const otpCode = otpDigits.join('');
    if (otpCode.length !== OTP_LENGTH) {
      setErrorMessage('Please enter all 6 digits of your verification code.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await authService.verifyPasswordResetOtp(email.trim(), otpCode);
      setResetToken(result.resetToken);
      setStep('newPassword');
    } catch (err: unknown) {
      setErrorMessage(
        extractErrorMessage(err, 'Invalid or expired verification code. Please check and try again.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Screen 3: Submit new password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const validationError = getPasswordValidationError(newPassword, confirmPassword);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsLoading(true);
    try {
      await authService.resetPasswordWithOtp({
        email: email.trim(),
        otp: otpDigits.join(''),
        newPassword,
        resetToken,
      });
      setStep('done');
    } catch (err: unknown) {
      setErrorMessage(
        extractErrorMessage(
          err,
          'Unable to reset your password right now. Please verify your code or try again.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const stepNumber = step === 'email' ? 1 : step === 'otp' ? 2 : step === 'newPassword' ? 3 : 4;
  const STEPS = [
    { num: 1, label: 'Your email', note: 'The one on your student account' },
    { num: 2, label: '6-digit code', note: 'Sent to your inbox' },
    { num: 3, label: 'New PIN', note: 'Strong, and only yours' },
  ];
  const HEADINGS: Record<RecoveryStep, { title: string; text: React.ReactNode }> = {
    email: { title: 'Reset your PIN', text: 'We will email you a 6-digit code.' },
    otp: {
      title: 'Enter the code',
      text: (
        <>
          Sent to <strong className="text-black break-all">{email}</strong>
        </>
      ),
    },
    newPassword: { title: 'Choose a new PIN', text: 'Use it next time you sign in.' },
    done: { title: 'PIN updated', text: 'Sign in with your student ID and new PIN.' },
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-ur-bg text-black font-sans flex flex-col">
      <header className="sticky top-0 z-20 w-full bg-white/90 border-b border-slate-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 min-h-[68px]">
          <Link to="/" aria-label={`${brand.name} home`}>
            <PlatformLogo name={brand.name} tagline="Online exam practice" />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-ur-muted hover:text-ur-ink transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to sign in
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-start md:items-center justify-center px-4 sm:px-6 pb-8 pt-6 md:py-10">
        <div className="w-full max-w-[1040px]">
          <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] bg-white ring-1 ring-ur-border overflow-hidden md:min-h-[520px]">
            {/* Context panel: where the learner is in the reset */}
            <aside className="relative hidden md:flex flex-col overflow-hidden p-10 text-white bg-ur-navy-deep">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <PhotoSlideshow />
                <div className="absolute inset-0 bg-ur-navy-deep/85" />
                <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: ACCENT }} />
              </div>

              <span className="relative inline-flex w-fit items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
                <KeyRound className="w-3.5 h-3.5" />
                PIN reset
              </span>

              <div className="relative my-auto py-8">
                <h2 className="text-[2rem] font-extrabold leading-[1.1] tracking-[-0.03em] text-white">
                  Back in, in <span className="text-ur-primary-light">three steps.</span>
                </h2>
                <ol className="mt-7 divide-y divide-white/10 border-y border-white/10">
                  {STEPS.map((item) => {
                    const done = stepNumber > item.num;
                    const current = stepNumber === item.num;
                    return (
                      <li key={item.num} className="flex items-center gap-4 py-3.5">
                        <span
                          className={`w-7 h-7 shrink-0 inline-flex items-center justify-center text-xs font-extrabold transition-colors ${
                            done
                              ? 'bg-ur-primary-light text-ur-navy-deep'
                              : current
                              ? 'bg-white text-ur-navy-deep'
                              : 'border border-white/25 text-white/50'
                          }`}
                        >
                          {done ? <Check className="w-4 h-4" strokeWidth={3} /> : item.num}
                        </span>
                        <span className="min-w-0">
                          <span className={`block text-sm font-bold ${current || done ? 'text-white' : 'text-white/55'}`}>
                            {item.label}
                          </span>
                          <span className="block text-xs text-white/50">{item.note}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <p className="relative text-[11px] text-white/55">
                Email not recognised? Your school’s exams office can update it.
              </p>
            </aside>

            {/* Form column */}
            <section className="flex flex-col min-w-0">
              <div className="h-1 md:hidden" style={{ backgroundColor: ACCENT }} />

              <div className="flex-1 flex flex-col justify-center px-6 sm:px-12 py-8 sm:py-10">
                <div className="w-full max-w-sm mx-auto">
                  {step !== 'done' && (
                    <StepProgress step={stepNumber} total={3} label={STEPS[stepNumber - 1].label} color={ACCENT} />
                  )}

                  {step === 'done' && (
                    <CheckCircle2 className="w-12 h-12 text-emerald-600" strokeWidth={1.75} />
                  )}

                  <div key={step} className="mt-6 animate-[fadeIn_.3s_ease-out] motion-reduce:animate-none">
                    <h1 className="text-2xl font-extrabold tracking-tight text-black">{HEADINGS[step].title}</h1>
                    <p className="mt-1.5 text-sm text-black/60">{HEADINGS[step].text}</p>

                    {errorMessage && (
                      <NoticeBox notice={{ tone: 'error', title: 'Something went wrong', message: errorMessage }} />
                    )}
                    {statusMessage && !errorMessage && step === 'otp' && (
                      <NoticeBox notice={{ tone: 'info', title: 'Code sent', message: statusMessage }} />
                    )}

                    {step === 'email' && (
                      <form onSubmit={handleRequestOtp} className="mt-6 space-y-5">
                        <label className="block">
                          <span className="block mb-1.5 text-xs font-bold text-black/75">Email</span>
                          <span className="relative block">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <input
                              id="resetEmail"
                              type="email"
                              autoComplete="email"
                              autoFocus
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="your.name@school.ac.rw"
                              required
                              className={`${inputBase} ${inputState(false)} pl-10 pr-4`}
                            />
                          </span>
                        </label>
                        <SubmitButton loading={isLoading} color={ACCENT} loadingText="Sending…">
                          Send code
                        </SubmitButton>
                      </form>
                    )}

                    {step === 'otp' && (
                      <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
                        <div className="grid grid-cols-6 gap-2">
                          {otpDigits.map((digit, index) => (
                            <input
                              key={index}
                              ref={(el) => {
                                otpInputRefs.current[index] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              autoComplete={index === 0 ? 'one-time-code' : 'off'}
                              autoFocus={index === 0}
                              maxLength={OTP_LENGTH}
                              value={digit}
                              onChange={(e) => handleOtpChange(index, e.target.value)}
                              onKeyDown={(e) => handleOtpKeyDown(index, e)}
                              onPaste={handleOtpPaste}
                              aria-label={`Digit ${index + 1}`}
                              className={`w-full h-14 text-center text-xl font-extrabold tabular-nums border bg-white focus:outline-none focus:ring-2 transition-all ${
                                digit ? 'border-slate-500' : 'border-slate-300'
                              } focus:border-ur-primary focus:ring-ur-primary/15`}
                            />
                          ))}
                        </div>

                        <SubmitButton
                          loading={isLoading}
                          disabled={otpDigits.join('').length !== OTP_LENGTH}
                          color={ACCENT}
                          loadingText="Checking…"
                        >
                          Verify
                        </SubmitButton>

                        <div className="flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMessage(null);
                              setStatusMessage(null);
                              setStep('email');
                            }}
                            className="font-semibold text-black/60 hover:text-black cursor-pointer"
                          >
                            Change email
                          </button>
                          <button
                            type="button"
                            onClick={handleResendOtp}
                            disabled={resendCooldown > 0 || isLoading}
                            className="font-bold text-ur-ink hover:underline disabled:text-black/35 disabled:no-underline cursor-pointer disabled:cursor-not-allowed tabular-nums"
                          >
                            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                          </button>
                        </div>
                      </form>
                    )}

                    {step === 'newPassword' && (
                      <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
                        <label className="block">
                          <span className="block mb-1.5 text-xs font-bold text-black/75">New PIN</span>
                          <span className="relative block">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <input
                              id="newResetPassword"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              autoFocus
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              required
                              className={`${inputBase} ${inputState(false)} pl-10 pr-11`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-black cursor-pointer"
                              aria-label={showPassword ? 'Hide PIN' : 'Show PIN'}
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </span>
                        </label>

                        <label className="block">
                          <span className="block mb-1.5 text-xs font-bold text-black/75">Repeat PIN</span>
                          <span className="relative block">
                            <ShieldCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                            <input
                              id="confirmResetPassword"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              required
                              className={`${inputBase} ${inputState(Boolean(confirmPassword) && confirmPassword !== newPassword)} pl-10 pr-4`}
                            />
                          </span>
                        </label>

                        <PasswordChecklist password={newPassword} />

                        <SubmitButton loading={isLoading} color={ACCENT} loadingText="Saving…">
                          Save new PIN
                        </SubmitButton>
                      </form>
                    )}

                    {step === 'done' && (
                      <Link
                        to="/login"
                        className="mt-6 w-full h-12 text-white font-bold text-sm inline-flex items-center justify-center hover:brightness-110"
                        style={{ backgroundColor: ACCENT }}
                      >
                        Sign in
                      </Link>
                    )}
                  </div>

                  {step !== 'done' && (
                    <p className="mt-8 pt-5 border-t border-slate-100 text-center text-xs text-black/55">
                      Remembered it?{' '}
                      <Link to="/login" className="font-bold text-ur-ink hover:underline">
                        Sign in
                      </Link>
                    </p>
                  )}
                </div>
              </div>
            </section>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-2 px-1 text-xs text-black/45">
            <span>
              &copy; {YEAR} {brand.name}
            </span>
            {brand.supportEmail && (
              <a
                href={`mailto:${brand.supportEmail}`}
                className="inline-flex items-center gap-1.5 font-semibold text-black/65 hover:text-black hover:underline"
              >
                <Mail className="w-3.5 h-3.5" />
                {brand.supportEmail}
              </a>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
