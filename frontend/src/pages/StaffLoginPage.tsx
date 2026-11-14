import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, AlertCircle, Mail, Lock, RotateCcw } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import campusImage from '@/assets/image/image_1.jpg';
import { staffService } from '@/services/staffService';

type Screen = 'credentials' | 'otp';

export default function StaffLoginPage() {
  const navigate = useNavigate();

  // Screen state
  const [screen, setScreen] = useState<Screen>('credentials');

  // Credentials screen state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP screen state
  const [staffId, setStaffId] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Shared state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Count down OTP resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMessage('Please enter your staff email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await staffService.staffLogin(cleanEmail, password);
      setStaffId(result.staffId);
      setMaskedEmail(result.emailMasked || cleanEmail);
      setScreen('otp');
      setResendCooldown(60);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } } };
      const serverMsg = errorObj?.response?.data?.message;
      setErrorMessage(serverMsg || 'Invalid email or password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const updated = [...otpDigits];
    updated[index] = value.slice(-1);
    setOtpDigits(updated);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const updated = [...otpDigits];
    pasted.split('').forEach((char, i) => {
      if (i < 6) updated[i] = char;
    });
    setOtpDigits(updated);
    const nextEmpty = updated.findIndex((d) => !d);
    otpRefs.current[nextEmpty !== -1 ? nextEmpty : 5]?.focus();
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const code = otpDigits.join('');
    if (code.length < 6) {
      setErrorMessage('Please enter all 6 digits of the verification code.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await staffService.verifyOtp(staffId, code);
      const staffProfile = result.staff || result.student || {};
      staffService.saveStaffSession(result.token, staffProfile);
      navigate('/staff/dashboard');
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } } };
      const serverMsg = errorObj?.response?.data?.message;
      setErrorMessage(serverMsg || 'Invalid or expired verification code. Please try again.');
      setOtpDigits(['', '', '', '', '', '']);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      await staffService.staffLogin(cleanEmail, password);
      setResendCooldown(60);
      setOtpDigits(['', '', '', '', '', '']);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } } };
      setErrorMessage(errorObj?.response?.data?.message || 'Failed to resend code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen w-full bg-white font-sans flex flex-col lg:flex-row overflow-x-hidden lg:overflow-hidden">
      {/* Left panel: institutional visual */}
      <div className="relative lg:w-3/5 bg-[#003852] text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between shrink-0 overflow-hidden">
        <img
          src={campusImage}
          alt="University of Rwanda Campus"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#001E2E]/97 via-[#003852]/92 to-[#001E2E]/75" />

        {/* Top brand */}
        <div className="relative z-10 flex items-center gap-3">
          <img src={urLogo} alt="University of Rwanda" className="h-11 w-11 object-contain" />
          <div>
            <span className="text-sm font-bold uppercase tracking-wider block text-white leading-tight">
              University of Rwanda
            </span>
            <span className="text-xs text-white/75 font-medium">Examination Management System</span>
          </div>
        </div>

        {/* Center content */}
        <div className="relative z-10 my-auto py-4 space-y-4 max-w-xl">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white leading-tight">
            Examination
            <br />
            Staff Portal.
          </h2>
          <p className="text-sm text-white/80 leading-relaxed max-w-sm">
            Authorised examination officers and academic staff access the management console to upload,
            schedule, and monitor university examinations.
          </p>
        </div>

        {/* Bottom notice */}
        <div className="relative z-10 pt-3 border-t border-white/15 text-xs text-white/60">
          Restricted access — University of Rwanda examination staff only.
        </div>
      </div>

      {/* Right panel: form */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-8 lg:p-10 bg-white min-h-[60vh] lg:min-h-0 overflow-y-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-6 shrink-0">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#004D70] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {screen === 'credentials' ? 'Staff Sign In' : 'Verification'}
          </span>
        </div>

        {/* Form area */}
        <div className="flex-1 flex flex-col justify-center max-w-sm w-full mx-auto">
          {screen === 'credentials' ? (
            <>
              <div className="mb-6">
                <h1 className="text-xl sm:text-2xl font-extrabold text-black leading-tight mb-1">
                  Staff Sign In
                </h1>
                <p className="text-xs text-slate-500">
                  Enter your institutional email and staff password to continue.
                </p>
              </div>

              {errorMessage && (
                <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-[2px] px-3.5 py-3 mb-4">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <p className="text-xs font-medium text-red-700">{errorMessage}</p>
                </div>
              )}

              <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-black uppercase tracking-wider">
                    Staff Email
                  </label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@ur.ac.rw"
                      required
                      className="w-full pl-10 pr-4 py-2.5 rounded-[2px] border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] focus:ring-2 focus:ring-[#004D70]/12 text-sm text-black placeholder:text-slate-400 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-black uppercase tracking-wider">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className="w-full pl-10 pr-11 py-2.5 rounded-[2px] border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] focus:ring-2 focus:ring-[#004D70]/12 text-sm text-black placeholder:text-slate-400 transition-all"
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

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 py-2.5 rounded-[2px] bg-[#004D70] hover:bg-[#003852] disabled:bg-slate-300 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    'Continue to Verification'
                  )}
                </button>
              </form>

              <div className="pt-3 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => {
                    staffService.enterDemoSession();
                    navigate('/staff/dashboard');
                  }}
                  className="text-xs font-bold text-[#004D70] hover:text-[#003852] hover:underline cursor-pointer"
                >
                  Continue to Staff Dashboard &rarr;
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('credentials');
                      setErrorMessage(null);
                      setOtpDigits(['', '', '', '', '', '']);
                    }}
                    className="text-slate-400 hover:text-[#004D70] cursor-pointer transition-colors"
                    aria-label="Back to login"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Two-Step Verification
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-black leading-tight mb-1">
                  Enter Verification Code
                </h1>
                <p className="text-xs text-slate-500 leading-relaxed">
                  A 6-digit code was sent to{' '}
                  <span className="font-semibold text-[#004D70]">{maskedEmail}</span>. Enter it
                  below to access the staff dashboard.
                </p>
              </div>

              {errorMessage && (
                <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-[2px] px-3.5 py-3 mb-4">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <p className="text-xs font-medium text-red-700">{errorMessage}</p>
                </div>
              )}

              <form onSubmit={handleOtpVerify} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-black uppercase tracking-wider mb-3">
                    Verification Code
                  </label>
                  <div className="flex gap-2.5" onPaste={handleOtpPaste}>
                    {otpDigits.map((digit, i) => (
                      <input
                        key={i}
                        ref={(el) => { otpRefs.current[i] = el; }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        className="flex-1 h-12 text-center text-lg font-bold rounded-[2px] border-2 border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#004D70] focus:ring-2 focus:ring-[#004D70]/12 text-black transition-all"
                        aria-label={`Digit ${i + 1}`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || otpDigits.join('').length < 6}
                  className="w-full py-2.5 rounded-[2px] bg-[#004D70] hover:bg-[#003852] disabled:bg-slate-300 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    'Verify & Access Dashboard'
                  )}
                </button>

                <div className="flex items-center justify-center gap-2 pt-1">
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  {resendCooldown > 0 ? (
                    <span className="text-xs text-slate-400">
                      Resend code in{' '}
                      <span className="font-bold text-slate-600">{resendCooldown}s</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={isLoading}
                      className="text-xs font-bold text-[#004D70] hover:text-[#003852] hover:underline cursor-pointer transition-colors"
                    >
                      Resend verification code
                    </button>
                  )}
                </div>
              </form>

              <div className="pt-3 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => {
                    staffService.enterDemoSession();
                    navigate('/staff/dashboard');
                  }}
                  className="text-xs font-bold text-[#004D70] hover:text-[#003852] hover:underline cursor-pointer"
                >
                  Continue to Staff Dashboard &rarr;
                </button>
              </div>
            </>
          )}
        </div>

        {/* Bottom footer */}
        <div className="pt-4 text-center text-[10px] text-slate-400 shrink-0 mt-4">
          Restricted — University of Rwanda Examination Management System · Staff Access Only
        </div>
      </div>
    </div>
  );
}
