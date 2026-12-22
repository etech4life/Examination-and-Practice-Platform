import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Phone,
  Mail,
  User,
  Lock,
  ShieldCheck,
  Info,
  Clock,
  CloudUpload,
  Sparkles,
  FileCheck2,
} from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import campusImage from '@/assets/image/image_1.jpg';
import { authService } from '@/services/authService';

// Backend contract (POST /api/auth/verify): registrationNumber must be exactly
// 9 digits; the PIN is sent as `password` and may contain any characters.
const REG_LENGTH = 9;
const REMEMBER_KEY = 'ur_remembered_reg';

type Field = 'reg' | 'pin';
type Notice = { tone: 'error' | 'warning' | 'info'; title: string; message: string; staffLink?: boolean; resetLink?: boolean };

// Shown when api.ts sends the student back here after a 401.
const SIGNED_OUT_NOTICES: Record<string, Notice> = {
  elsewhere: {
    tone: 'info',
    title: 'You were signed out',
    message: 'Your registration number was used to sign in on another device. Sign in again to continue here.',
  },
  expired: {
    tone: 'info',
    title: 'Your session has ended',
    message: 'For your security, sessions expire after a period of time. Sign in again to continue.',
  },
};

const FEATURES = [
  { icon: Clock, title: 'Server-timed exams', text: 'Real exam-hall countdowns' },
  { icon: CloudUpload, title: 'Answers autosaved', text: 'Resume after a dropped connection' },
  { icon: FileCheck2, title: 'Verified past papers', text: 'Matched to your modules' },
  { icon: Sparkles, title: 'AI study hints', text: 'Guidance, never the answer' },
];

function readRememberedReg(): string {
  try {
    return localStorage.getItem(REMEMBER_KEY) || '';
  } catch {
    return '';
  }
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const regRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);

  const [registrationNumber, setRegistrationNumber] = useState(readRememberedReg);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rememberReg, setRememberReg] = useState(() => Boolean(readRememberedReg()));

  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({});
  const [notice, setNotice] = useState<Notice | null>(
    () => SIGNED_OUT_NOTICES[searchParams.get('reason') || ''] || null
  );
  // Non-blocking tip (not an error) when a browser autofills a saved email.
  const [autofillTip, setAutofillTip] = useState(false);

  // Start where the student needs to type.
  useEffect(() => {
    (registrationNumber ? pinRef : regRef).current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Inputs are disabled while a request runs, so focus the field with the
  // error only once they are enabled again.
  const [focusTarget, setFocusTarget] = useState<Field | null>(null);
  useEffect(() => {
    if (isLoading || !focusTarget) return;
    (focusTarget === 'reg' ? regRef : pinRef).current?.focus();
    setFocusTarget(null);
  }, [isLoading, focusTarget]);

  const showFieldError = (field: Field, message: string) => {
    setFieldErrors({ [field]: message });
    setFocusTarget(field);
  };

  const handleRegChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, REG_LENGTH);
    setRegistrationNumber(digits);
    setNotice(null);
    if (/[a-z@]/i.test(raw)) {
      // A browser filled in a saved email login from another site. Its password
      // belongs to that account too, so clear the PIN it fills right after.
      // The student did nothing wrong, so this is a tip, not a red error.
      setTimeout(() => setPin(''), 60);
      setAutofillTip(true);
      setFieldErrors((prev) => ({ ...prev, reg: undefined }));
      return;
    }
    if (digits) setAutofillTip(false);
    if (fieldErrors.reg) setFieldErrors((prev) => ({ ...prev, reg: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setFieldErrors({});
    setAutofillTip(false);

    if (!registrationNumber) return showFieldError('reg', 'Enter your student registration number.');
    if (registrationNumber.length !== REG_LENGTH) {
      return showFieldError(
        'reg',
        `Registration numbers have exactly 9 digits. You entered ${registrationNumber.length}.`
      );
    }
    if (!pin) return showFieldError('pin', 'Enter your PIN.');

    setIsLoading(true);
    try {
      const result = await authService.login({ registrationNumber, password: pin });
      try {
        if (rememberReg) localStorage.setItem(REMEMBER_KEY, registrationNumber);
        else localStorage.removeItem(REMEMBER_KEY);
      } catch {
        // Storage unavailable (private mode): signing in still works.
      }
      authService.saveSession(result.token, result.student);
      navigate('/');
    } catch (err: unknown) {
      const error = err as { response?: { status?: number; data?: { message?: string } } };
      const status = error.response?.status;
      const serverMessage = error.response?.data?.message;

      if (!error.response) {
        setNotice({
          tone: 'error',
          title: 'Cannot reach the exam server',
          message: 'Check your internet connection and try again.',
        });
      } else if (status === 400 || status === 404) {
        showFieldError('reg', serverMessage || 'This registration number was not recognised.');
      } else if (status === 401) {
        setPin('');
        showFieldError('pin', serverMessage || 'Incorrect registration number or PIN.');
      } else if (status === 403) {
        const isStaff = /staff/i.test(serverMessage || '');
        setNotice({
          tone: 'warning',
          title: isStaff ? 'Use the staff sign-in' : 'Access blocked',
          message: serverMessage || 'Your enrollment is not active.',
          staffLink: isStaff,
        });
      } else if (status === 423) {
        setPin('');
        setNotice({
          tone: 'warning',
          title: 'Account temporarily locked',
          message:
            `${serverMessage || 'Too many incorrect PINs.'} If you have forgotten your PIN, reset it to unlock your account now.`,
          resetLink: true,
        });
      } else if (status === 429) {
        setNotice({
          tone: 'warning',
          title: 'Too many attempts',
          message: serverMessage || 'Please wait 15 minutes before trying again.',
        });
      } else {
        setNotice({
          tone: 'error',
          title: 'Sign-in failed',
          message: serverMessage || 'Something went wrong on the server. Please try again.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const regComplete = registrationNumber.length === REG_LENGTH;
  const inputBase =
    'ur-input w-full py-3 sm:py-2.5 rounded-lg border bg-white focus:outline-none focus:ring-2 text-base sm:text-sm text-black placeholder:text-sm lg:placeholder:text-xs placeholder:text-slate-400 transition-all disabled:bg-slate-50 disabled:text-black/50';
  const inputState = (field: Field) =>
    fieldErrors[field]
      ? 'border-red-500 focus:border-red-500 focus:ring-red-500/15'
      : 'border-slate-300 hover:border-slate-400 focus:border-[#00618B] focus:ring-[#00618B]/15';

  return (
    <div className="min-h-screen lg:h-screen w-full max-w-full bg-white text-black font-sans flex flex-col lg:flex-row overflow-x-hidden lg:overflow-hidden">
      {/* Left side: Wide institutional visual banner (increased to 60% on desktop) */}
      <div className="relative lg:w-3/5 bg-[#004D70] text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between shrink-0 overflow-hidden">
        {/* Background campus photo */}
        <img
          src={campusImage}
          alt="University of Rwanda Campus"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* High-contrast UR blue gradient overlay */}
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

        {/* Center narrative info */}
        <div className="relative z-10 my-auto py-6 lg:py-4 space-y-4 lg:space-y-5 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified against the UR student registry
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-5xl font-extrabold text-white leading-[1.1] tracking-tight">
            Prepare for Your
            <br />
            <span className="text-sky-200">UR Exams</span> Online.
          </h2>
          <p className="hidden sm:block text-sm text-white/85 leading-relaxed max-w-lg">
            Practise with authentic past papers and timed tests for the modules on your study plan, then review step
            by step worked solutions.
          </p>

          {/* Feature tiles (desktop/tablet only so the form stays above the fold on phones) */}
          <ul className="hidden sm:grid grid-cols-2 gap-2.5 pt-1 max-w-lg">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li
                key={title}
                className="flex items-start gap-2.5 p-3 rounded-lg bg-white/[0.07] border border-white/15 backdrop-blur-sm"
              >
                <span className="w-8 h-8 rounded-md bg-white/15 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-white" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-white">{title}</span>
                  <span className="block text-[11px] text-white/70 leading-snug">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom helpdesk direct line */}
        <div className="relative z-10 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-white/80">
          <span className="text-white/60">Need help signing in?</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="tel:+250796194401" className="flex items-center gap-1.5 hover:text-white transition-colors">
              <Phone className="w-3.5 h-3.5 text-white" />
              <span>+250 796 194 401</span>
            </a>
            <a href="mailto:exams.support@ur.ac.rw" className="flex items-center gap-1.5 hover:text-white transition-colors">
              <Mail className="w-3.5 h-3.5 text-white" />
              <span>exams.support@ur.ac.rw</span>
            </a>
          </div>
        </div>
      </div>

      {/* Right side: Focused login form panel (reduced to 40% on desktop, fits screen without scroll) */}
      <div className="lg:w-2/5 h-full px-5 py-6 sm:px-8 sm:py-6 lg:px-8 lg:py-5 flex flex-col justify-between overflow-hidden bg-white">
        {/* Top return link */}
        <div className="flex items-center justify-between pb-2 lg:pb-1.5 shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm sm:text-xs font-bold text-[#00618B] hover:text-[#004D70] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <span className="text-[11px] text-black/60 font-semibold uppercase tracking-wider">
            Portal Sign In
          </span>
        </div>

        {/* Form container */}
        <div className="max-w-md lg:max-w-sm w-full mx-auto space-y-5 my-auto">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#00618B]">Student portal</p>
            <h1 className="text-2xl lg:text-xl xl:text-2xl font-extrabold text-black tracking-tight">
              Sign In to Your Account
            </h1>
            <p className="text-xs sm:text-sm lg:text-xs text-black/65 leading-relaxed">
              Use the registration number and PIN of your UR student account.
            </p>
          </div>

          {/* Account-level notice (blocked access, rate limit, network) */}
          {notice && (
            <div
              role={notice.tone === 'info' ? 'status' : 'alert'}
              className={`flex gap-2.5 p-3 rounded-lg border border-l-4 text-xs ${
                notice.tone === 'warning'
                  ? 'bg-amber-50 border-amber-200 border-l-amber-500 text-amber-900'
                  : notice.tone === 'info'
                    ? 'bg-sky-50 border-sky-200 border-l-[#00618B] text-[#003852]'
                    : 'bg-red-50 border-red-200 border-l-red-500 text-red-900'
              }`}
            >
              {notice.tone === 'warning' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              ) : notice.tone === 'info' ? (
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#00618B]" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              )}
              <div className="space-y-0.5">
                <p className="font-bold">{notice.title}</p>
                <p className="leading-relaxed">{notice.message}</p>
                {notice.staffLink && (
                  <Link to="/staff/login" className="inline-block pt-0.5 font-bold text-[#00618B] hover:underline">
                    Go to staff sign-in
                  </Link>
                )}
                {notice.resetLink && (
                  <Link to="/forgot-password" className="inline-block pt-0.5 font-bold text-[#00618B] hover:underline">
                    Reset my PIN
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* noValidate: handleSubmit shows its own messages instead of browser tooltips */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Registration number */}
            <div className="space-y-1.5">
              <label htmlFor="regNumber" className="block text-xs lg:text-[11px] font-bold text-black uppercase tracking-wider">
                Registration Number
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-slate-400" />
                <input
                  ref={regRef}
                  id="regNumber"
                  name="registrationNumber"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{9}"
                  maxLength={REG_LENGTH}
                  autoComplete="username"
                  spellCheck={false}
                  disabled={isLoading}
                  value={registrationNumber}
                  onChange={(e) => handleRegChange(e.target.value)}
                  placeholder="e.g. 223452022"
                  aria-invalid={Boolean(fieldErrors.reg)}
                  aria-describedby="regNumberHint"
                  className={`${inputBase} ${inputState('reg')} pl-9 pr-16 font-mono tracking-[0.15em] placeholder:font-sans placeholder:tracking-normal`}
                />
                <span
                  aria-hidden="true"
                  className={`absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[11px] font-semibold tabular-nums ${
                    regComplete ? 'text-green-600' : 'text-slate-400'
                  }`}
                >
                  {regComplete ? <CheckCircle2 className="w-4 h-4" /> : `${registrationNumber.length}/${REG_LENGTH}`}
                </span>
              </div>
              <p
                id="regNumberHint"
                aria-live="polite"
                className={`flex items-start gap-1 text-[11px] ${
                  fieldErrors.reg ? 'text-red-600 font-medium' : autofillTip ? 'text-amber-700 font-medium' : 'text-black/55'
                }`}
              >
                {fieldErrors.reg ? (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                    {fieldErrors.reg}
                  </>
                ) : autofillTip ? (
                  <>
                    <Info className="w-3.5 h-3.5 shrink-0 mt-px" />
                    Your browser filled in a saved email, so we cleared it. Type your 9-digit registration number.
                  </>
                ) : (
                  'The 9-digit number on your UR student card.'
                )}
              </p>
            </div>

            {/* PIN */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-xs lg:text-[11px] font-bold text-black uppercase tracking-wider">
                  PIN
                </label>
                <Link to="/forgot-password" className="text-xs lg:text-[11px] font-semibold text-[#00618B] hover:underline">
                  Forgot PIN?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-slate-400" />
                <input
                  ref={pinRef}
                  id="password"
                  name="password"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isLoading}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (fieldErrors.pin) setFieldErrors((prev) => ({ ...prev, pin: undefined }));
                  }}
                  onKeyDown={(e) => setCapsLockOn(e.getModifierState('CapsLock'))}
                  onKeyUp={(e) => setCapsLockOn(e.getModifierState('CapsLock'))}
                  onBlur={() => setCapsLockOn(false)}
                  placeholder="Enter your PIN"
                  aria-invalid={Boolean(fieldErrors.pin)}
                  aria-describedby="pinHint"
                  className={`${inputBase} ${inputState('pin')} pl-9 pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-black hover:bg-slate-100 cursor-pointer"
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  aria-pressed={showPin}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p id="pinHint" aria-live="polite" className="text-[11px] min-h-[1em]">
                {fieldErrors.pin ? (
                  <span className="flex items-start gap-1 text-red-600 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                    {fieldErrors.pin}
                  </span>
                ) : capsLockOn ? (
                  <span className="text-amber-700 font-medium">Caps Lock is on. PINs are case-sensitive.</span>
                ) : null}
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs text-black/75 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberReg}
                onChange={(e) => setRememberReg(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-[#00618B] cursor-pointer"
              />
              Remember my registration number on this device
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 lg:py-2.5 rounded-lg bg-[#00618B] hover:bg-[#004D70] active:bg-[#003852] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#00618B]"
            >
              {isLoading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>

            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-black/55">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-px text-[#00618B]" />
              One active session per student: signing in here signs you out on any other device.
            </p>
          </form>

          <div className="pt-4 border-t border-slate-100 text-center text-xs text-black/70">
            University staff?{' '}
            <Link to="/staff/login" className="font-bold text-[#00618B] hover:text-[#004D70] hover:underline">
              Sign in with your staff email
            </Link>
          </div>
        </div>

        {/* Bottom institutional regulation footer */}
        <div className="pt-1.5 text-center text-[10px] text-black/60 shrink-0">
          Official Examination Portal · Managed under University of Rwanda Academic Regulations.
        </div>
      </div>
    </div>
  );
}
