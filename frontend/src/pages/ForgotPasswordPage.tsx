import { useState, useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  AlertCircle,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import campusImage from '@/assets/image/image_1.jpg';
import { authService } from '@/services/authService';
import PasswordChecklist from '@/components/auth/PasswordChecklist';
import { getPasswordValidationError } from '@/utils/passwordValidation';

type RecoveryStep = 'email' | 'otp' | 'newPassword' | 'done';

const OTP_LENGTH = 6;

export default function ForgotPasswordPage() {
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
        result.message || `A 6-character verification code has been sent to ${cleanEmail}.`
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
      setStatusMessage(result.message || 'A new 6-character code has been sent to your email.');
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
    const cleaned = rawValue.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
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
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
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
      setErrorMessage('Please enter all 6 characters of your verification code.');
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

  const stepNumber = step === 'email' ? 1 : step === 'otp' ? 2 : 3;

  return (
    <div className="min-h-screen lg:h-screen w-full max-w-full bg-white text-black font-sans flex flex-col lg:flex-row overflow-x-hidden lg:overflow-hidden">
      {/* Left side: Institutional visual banner */}
      <div className="relative lg:w-3/5 bg-[#004D70] text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between shrink-0 overflow-hidden">
        <img
          src={campusImage}
          alt="University of Rwanda Campus"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#002738]/95 via-[#004D70]/88 to-[#002738]/70" />

        {/* Top brand header */}
        <div className="relative z-10 flex items-center gap-3">
          <img
            src={urLogo}
            alt="University of Rwanda Emblem"
            className="h-11 w-11 sm:h-12 sm:w-12 object-contain"
          />
          <div>
            <span className="text-sm sm:text-base font-bold uppercase tracking-wider block text-white leading-tight">
              University of Rwanda
            </span>
            <span className="text-xs text-white/80 font-medium">
              Online Exam Practice Platform
            </span>
          </div>
        </div>

        {/* Center narrative */}
        <div className="relative z-10 my-auto py-4 space-y-3 max-w-xl">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white leading-tight">
            Recover Your
            <br />
            Student Account.
          </h2>
          <p className="text-xs sm:text-sm text-white/90 leading-relaxed font-normal">
            Verify your registered University of Rwanda email with a 6-character code to set a new
            password and continue preparing with your module past papers.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-white/90">
            <span>Email Verification</span>
            <span>-</span>
            <span>6-Character OTP</span>
            <span>-</span>
            <span>Secure Password Reset</span>
          </div>
        </div>

        {/* Bottom helpdesk direct line */}
        <div className="relative z-10 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-white/80">
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-white" />
            <span>+250 796 194 401</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-white" />
            <span>exams.support@ur.ac.rw</span>
          </div>
        </div>
      </div>

      {/* Right side: 3-screen password recovery panel */}
      <div className="lg:w-2/5 h-full px-5 py-6 sm:px-8 sm:py-6 lg:px-8 lg:py-5 flex flex-col justify-between overflow-hidden bg-white">
        {/* Top navigation */}
        <div className="flex items-center justify-between pb-2 lg:pb-1.5 shrink-0">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm sm:text-xs font-bold text-[#00618B] hover:text-[#004D70] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
          <span className="text-[11px] text-black/60 font-semibold uppercase tracking-wider">
            Password Reset
          </span>
        </div>

        {/* Form content */}
        <div className="max-w-md lg:max-w-sm w-full mx-auto space-y-4 lg:space-y-3 my-auto">
          {step !== 'done' && (
            <div className="flex items-center gap-2 text-[11px] font-bold">
              {[
                { num: 1, label: 'Email' },
                { num: 2, label: '6-Char OTP' },
                { num: 3, label: 'New Password' },
              ].map((item, idx) => {
                const isActive = stepNumber === item.num;
                const isCompleted = stepNumber > item.num;
                return (
                  <div key={item.num} className="flex items-center gap-1.5">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold ${
                        isActive
                          ? 'bg-[#00618B] text-white'
                          : isCompleted
                          ? 'bg-[#004D70] text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {item.num}
                    </span>
                    <span
                      className={
                        isActive
                          ? 'text-[#00618B]'
                          : isCompleted
                          ? 'text-[#004D70]'
                          : 'text-black/45'
                      }
                    >
                      {item.label}
                    </span>
                    {idx < 2 && <span className="text-slate-300 mx-0.5">/</span>}
                  </div>
                );
              })}
            </div>
          )}

          {/* Error banner */}
          {errorMessage && (
            <div className="p-3 lg:p-2.5 rounded-lg bg-red-50 border-l-4 border-red-600 text-xs text-red-900 space-y-0.5">
              <div className="flex items-center gap-1.5 font-bold text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>Error</span>
              </div>
              <p className="leading-relaxed text-red-700">{errorMessage}</p>
            </div>
          )}

          {/* Status info banner */}
          {statusMessage && !errorMessage && step !== 'done' && (
            <div className="p-3 lg:p-2.5 rounded-lg bg-slate-50 border-l-4 border-[#00618B] text-xs text-black space-y-0.5">
              <p className="leading-relaxed text-[#004D70] font-medium">{statusMessage}</p>
            </div>
          )}

          {/* SCREEN 1: Enter Email */}
          {step === 'email' && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl lg:text-xl xl:text-2xl font-extrabold text-black tracking-tight">
                  Reset Your Password
                </h1>
                <p className="text-xs sm:text-sm lg:text-xs text-black/70 leading-relaxed">
                  Enter your student email address and we will send a 6-character verification code.
                </p>
              </div>

              <form onSubmit={handleRequestOtp} className="space-y-4 lg:space-y-3">
                <div className="space-y-1.5 lg:space-y-0.5">
                  <label
                    htmlFor="resetEmail"
                    className="block text-xs lg:text-[11px] font-bold text-black uppercase tracking-wider"
                  >
                    Student Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute left-3.5 lg:left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      id="resetEmail"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. student@ur.ac.rw"
                      required
                      className="w-full pl-10 lg:pl-9 pr-4 lg:pr-3.5 py-3 sm:py-2.5 lg:py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm lg:placeholder:text-xs placeholder:text-slate-400 transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 lg:mt-1 py-3 lg:py-2.5 rounded-full bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-300 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Sending Code...</span>
                    </>
                  ) : (
                    <span>Send Verification Code</span>
                  )}
                </button>
              </form>
            </>
          )}

          {/* SCREEN 2: Enter 6-Character OTP */}
          {step === 'otp' && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl lg:text-xl xl:text-2xl font-extrabold text-black tracking-tight">
                  Enter Verification Code
                </h1>
                <p className="text-xs sm:text-sm lg:text-xs text-black/70 leading-relaxed">
                  Enter the 6-character code sent to{' '}
                  <strong className="text-black break-all">{email}</strong>.
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="space-y-4 lg:space-y-3">
                <div className="space-y-1.5">
                  <label className="block text-xs lg:text-[11px] font-bold text-black uppercase tracking-wider">
                    6-Character OTP Code
                  </label>
                  <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpInputRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="text"
                        autoCapitalize="characters"
                        maxLength={OTP_LENGTH}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={handleOtpPaste}
                        aria-label={`Verification code character ${index + 1}`}
                        className="w-full h-12 sm:h-11 text-center font-bold uppercase text-lg sm:text-base rounded-lg border border-slate-300 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-black transition-all"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setStatusMessage(null);
                      setStep('email');
                    }}
                    className="font-semibold text-black/70 hover:text-black hover:underline cursor-pointer"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0 || isLoading}
                    className="font-bold text-[#00618B] hover:text-[#004D70] disabled:text-slate-400 hover:underline cursor-pointer disabled:cursor-not-allowed"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || otpDigits.join('').length !== OTP_LENGTH}
                  className="w-full mt-2 lg:mt-1 py-3 lg:py-2.5 rounded-full bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-300 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verifying Code...</span>
                    </>
                  ) : (
                    <span>Verify Code</span>
                  )}
                </button>
              </form>
            </>
          )}

          {/* SCREEN 3: Write New Password */}
          {step === 'newPassword' && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl lg:text-xl xl:text-2xl font-extrabold text-black tracking-tight">
                  Create New Password
                </h1>
                <p className="text-xs sm:text-sm lg:text-xs text-black/70 leading-relaxed">
                  Enter a new password for your University of Rwanda exam account.
                </p>
              </div>

              <form onSubmit={handleResetPassword} className="space-y-4 lg:space-y-3">
                <div className="space-y-1.5 lg:space-y-0.5">
                  <label
                    htmlFor="newResetPassword"
                    className="block text-xs lg:text-[11px] font-bold text-black uppercase tracking-wider"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <div className="absolute left-3.5 lg:left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      id="newResetPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      required
                      className="w-full pl-10 lg:pl-9 pr-11 lg:pr-10 py-3 sm:py-2.5 lg:py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm lg:placeholder:text-xs placeholder:text-slate-400 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-black cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 lg:space-y-0.5">
                  <label
                    htmlFor="confirmResetPassword"
                    className="block text-xs lg:text-[11px] font-bold text-black uppercase tracking-wider"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <div className="absolute left-3.5 lg:left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <input
                      id="confirmResetPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      required
                      className="w-full pl-10 lg:pl-9 pr-4 lg:pr-3.5 py-3 sm:py-2.5 lg:py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm lg:placeholder:text-xs placeholder:text-slate-400 transition-all"
                    />
                  </div>
                </div>

                <PasswordChecklist password={newPassword} />

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 lg:mt-1 py-3 lg:py-2.5 rounded-full bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-300 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <span>Reset Password</span>
                  )}
                </button>
              </form>
            </>
          )}

          {/* COMPLETION SCREEN */}
          {step === 'done' && (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#00618B] text-white flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl font-extrabold text-black tracking-tight">
                  Password Updated Successfully
                </h1>
                <p className="text-xs text-black/70 leading-relaxed">
                  Your password has been reset. You can now sign in with your registration number
                  and new password.
                </p>
              </div>
              <Link
                to="/login"
                className="w-full py-3 lg:py-2.5 rounded-full bg-[#00618B] hover:bg-[#004D70] text-white font-bold text-sm shadow-sm transition-colors inline-flex items-center justify-center"
              >
                Sign In Now
              </Link>
            </div>
          )}

          {/* Switch link */}
          {step !== 'done' && (
            <div className="pt-1 text-center text-xs text-black">
              <span>Remembered your password? </span>
              <Link
                to="/login"
                className="font-bold text-[#00618B] hover:text-[#004D70] hover:underline"
              >
                Sign in here
              </Link>
            </div>
          )}
        </div>

        {/* Bottom institutional regulation footer */}
        <div className="pt-1.5 text-center text-[10px] text-black/60 shrink-0">
          Official Examination Portal · Managed under University of Rwanda Academic Regulations.
        </div>
      </div>
    </div>
  );
}
