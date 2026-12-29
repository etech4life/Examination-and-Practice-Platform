import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, CheckCircle2, User, Lock, Info } from 'lucide-react';
import { authService } from '@/services/authService';
import {
  accentColor,
  labelsOf,
  normalizeStudentId,
  platformService,
  schoolTypeName,
  studentIdFormatOk,
  type Institution,
} from '@/services/platformService';
import { SchoolLogo } from '@/components/brand/Brand';
import SchoolPicker from '@/components/brand/SchoolPicker';
import StudentSignupPane from './StudentSignupPane';
import { FieldError, NoticeBox, StepProgress, StepSlider, SubmitButton, type Notice } from './SignInParts';
import { SLIDE_MS, inputBase, inputState } from './signInStyles';

// Backend contract (POST /api/auth/verify): institutionCode picks the school,
// registrationNumber must match that school's ID format, and the PIN is sent
// as `password` (any characters).
const REMEMBER_KEY = 'remembered_student_id';
const LEGACY_REMEMBER_KEY = 'ur_remembered_reg';

type Field = 'school' | 'reg' | 'pin';

// Shown when api.ts sends the student back here after a 401.
const SIGNED_OUT_NOTICES: Record<string, Notice> = {
  elsewhere: {
    tone: 'info',
    title: 'You were signed out',
    message: 'Your account was used to sign in on another device. Sign in again to continue here.',
  },
  expired: {
    tone: 'info',
    title: 'Your session has ended',
    message: 'For your security, sessions expire after a period of time. Sign in again to continue.',
  },
};

function readRememberedId(): string {
  try {
    return localStorage.getItem(REMEMBER_KEY) || localStorage.getItem(LEGACY_REMEMBER_KEY) || '';
  } catch {
    return '';
  }
}

export type StudentContext = { accent: string; school: Institution | null; step: 1 | 2; schools: Institution[]; loading: boolean };

/** Two steps: choose the school, then student ID + PIN. */
export default function StudentSignInForm({ onContext }: { onContext: (context: StudentContext) => void }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const regRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);

  const [schools, setSchools] = useState<Institution[]>([]);
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [school, setSchool] = useState<Institution | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  // Step 2 shows sign-in, the sign-up form, or the "request sent" message.
  const [view, setView] = useState<'signin' | 'signup' | 'sent'>('signin');
  const [newId, setNewId] = useState('');

  const [registrationNumber, setRegistrationNumber] = useState(readRememberedId);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rememberReg, setRememberReg] = useState(() => Boolean(readRememberedId()));

  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({});
  const [notice, setNotice] = useState<Notice | null>(() => SIGNED_OUT_NOTICES[searchParams.get('reason') || ''] || null);
  // Non-blocking tip (not an error) when a browser autofills a saved email.
  const [autofillTip, setAutofillTip] = useState(false);

  const labels = labelsOf(school);
  const idLabel = labels.studentId;
  // The chosen school's colour (contrast-safe) themes the form.
  const accent = accentColor(school);
  useEffect(
    () => onContext({ accent, school, step, schools, loading: schoolsLoading }),
    [accent, school, step, schools, schoolsLoading, onContext]
  );

  const focusAccountField = (delay = SLIDE_MS) =>
    window.setTimeout(() => (registrationNumber ? pinRef : regRef).current?.focus({ preventScroll: true }), delay);

  // Load the schools; preselect ?school=CODE, the one remembered on this
  // device, or the only school when there is just one. A preselected school
  // opens straight on step 2.
  const aliveRef = useRef(true);
  const loadSchools = (refresh = false) => {
    setSchoolsLoading(true);
    platformService
      .listInstitutions(refresh)
      .then((list) => {
        if (!aliveRef.current) return;
        setSchools(list);
        setNotice((current) => (current?.title === 'Cannot reach the exam server' ? null : current));
        if (!list.length && import.meta.env.DEV) {
          console.warn(
            '[sign-in] No active schools. On an existing database run: npm run migrate:institutions --prefix backend (or npm run seed for demo data).'
          );
        }
        const wanted = (searchParams.get('school') || platformService.getPreferredSchoolCode()).toUpperCase();
        const preset = list.find((entry) => entry.code === wanted) || (list.length === 1 ? list[0] : null);
        setSchool(preset);
        if (preset) {
          setStep(2);
          focusAccountField(50);
        }
      })
      .catch(() => {
        if (!aliveRef.current) return;
        setNotice({
          tone: 'error',
          title: 'Cannot reach the exam server',
          message: 'The list of schools could not be loaded. Check your internet connection and try again.',
        });
      })
      .finally(() => aliveRef.current && setSchoolsLoading(false));
  };

  useEffect(() => {
    aliveRef.current = true;
    loadSchools();
    return () => {
      aliveRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Inputs are disabled while a request runs, so focus the field with the
  // error only once they are enabled again.
  const [focusTarget, setFocusTarget] = useState<Field | null>(null);
  useEffect(() => {
    if (isLoading || !focusTarget) return;
    if (focusTarget === 'school') setStep(1);
    else (focusTarget === 'reg' ? regRef : pinRef).current?.focus({ preventScroll: true });
    setFocusTarget(null);
  }, [isLoading, focusTarget]);

  const showFieldError = (field: Field, message: string) => {
    setFieldErrors({ [field]: message });
    setFocusTarget(field);
  };

  const chooseSchool = (next: Institution) => {
    setSchool(next);
    setView('signin');
    setNotice(null);
    setFieldErrors({});
    platformService.setPreferredSchoolCode(next.code);
    setStep(2);
    focusAccountField();
  };

  const backToSchools = () => {
    setView('signin');
    setNotice(null);
    setFieldErrors({});
    setStep(1);
  };

  const handleRegChange = (raw: string) => {
    setNotice(null);
    if (raw.includes('@')) {
      // A browser filled in a saved email login from another site. Its password
      // belongs to that account too, so clear the PIN it fills right after.
      setRegistrationNumber('');
      setTimeout(() => setPin(''), 60);
      setAutofillTip(true);
      setFieldErrors((prev) => ({ ...prev, reg: undefined }));
      return;
    }
    setRegistrationNumber(raw.toUpperCase().replace(/\s+/g, '').slice(0, 24));
    setAutofillTip(false);
    if (fieldErrors.reg) setFieldErrors((prev) => ({ ...prev, reg: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setFieldErrors({});
    setAutofillTip(false);

    if (!school) return showFieldError('school', 'Choose your school or university first.');
    const studentId = normalizeStudentId(registrationNumber);
    if (!studentId) return showFieldError('reg', `Enter your ${idLabel.toLowerCase()}.`);
    if (!studentIdFormatOk(school, studentId)) {
      return showFieldError(
        'reg',
        `This does not look like a ${school.shortName} ${idLabel.toLowerCase()}${school.studentIdHint ? ` (${school.studentIdHint})` : ''}.`
      );
    }
    if (!pin) return showFieldError('pin', 'Enter your PIN.');

    setIsLoading(true);
    try {
      const result = await authService.login({ institutionCode: school.code, registrationNumber: studentId, password: pin });
      try {
        if (rememberReg) localStorage.setItem(REMEMBER_KEY, studentId);
        else localStorage.removeItem(REMEMBER_KEY);
        localStorage.removeItem(LEGACY_REMEMBER_KEY);
      } catch {
        // Storage unavailable (private mode): signing in still works.
      }
      authService.saveSession(result.token, result.student, result.institution || school);
      navigate('/');
    } catch (err: unknown) {
      const error = err as { response?: { status?: number; data?: { message?: string; code?: string } } };
      const status = error.response?.status;
      const serverMessage = error.response?.data?.message;

      if (!error.response) {
        setNotice({ tone: 'error', title: 'Cannot reach the exam server', message: 'Check your internet connection and try again.' });
      } else if (status === 400 || status === 404) {
        showFieldError('reg', serverMessage || `This ${idLabel.toLowerCase()} was not recognised.`);
      } else if (status === 401) {
        setPin('');
        showFieldError('pin', serverMessage || `Incorrect ${idLabel.toLowerCase()} or PIN.`);
      } else if (status === 403 && error.response?.data?.code === 'PENDING_APPROVAL') {
        setNotice({ tone: 'info', title: 'Waiting for approval', message: serverMessage || 'Your account has not been approved yet.' });
      } else if (status === 403) {
        const isStaff = /staff/i.test(serverMessage || '');
        const suspended = error.response?.data?.code === 'INSTITUTION_SUSPENDED';
        setNotice({
          tone: 'warning',
          title: isStaff ? 'Use the staff sign-in' : suspended ? 'School not available' : 'Access blocked',
          message: serverMessage || 'Your enrollment is not active.',
          staffLink: isStaff,
        });
      } else if (status === 423) {
        setPin('');
        setNotice({
          tone: 'warning',
          title: 'Account temporarily locked',
          message: `${serverMessage || 'Too many incorrect PINs.'} If you have forgotten your PIN, reset it to unlock your account now.`,
          resetLink: true,
        });
      } else if (status === 429) {
        setNotice({ tone: 'warning', title: 'Too many attempts', message: serverMessage || 'Please wait 15 minutes before trying again.' });
      } else {
        setNotice({ tone: 'error', title: 'Sign-in failed', message: serverMessage || 'Something went wrong on the server. Please try again.' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const regComplete = Boolean(school && studentIdFormatOk(school, registrationNumber));

  const schoolPane = (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">Find your school</h1>
      <div className="mt-5" aria-label="School or university">
        <SchoolPicker
          schools={schools}
          value={school}
          onChange={chooseSchool}
          disabled={isLoading}
          loading={schoolsLoading}
          error={fieldErrors.school}
          alwaysOpen
          autoFocus={step === 1 && !schoolsLoading}
          onRetry={() => loadSchools(true)}
          key={`picker-${step}-${schoolsLoading}`}
        />
      </div>
      {fieldErrors.school && (
        <p className="mt-1.5 text-[11px]">
          <FieldError message={fieldErrors.school} />
        </p>
      )}
      {school && (
        <button
          type="button"
          onClick={() => {
            setStep(2);
            focusAccountField();
          }}
          className="mt-4 w-full h-12 text-white font-bold text-sm hover:brightness-110 transition-[filter] cursor-pointer"
          style={{ backgroundColor: accent }}
        >
          Continue with {school.shortName || school.code}
        </button>
      )}
    </>
  );

  const accountPane = school && (
    <>
      {/* On wide screens the side panel already shows the school. */}
      <div className="md:hidden flex items-center gap-3 border border-slate-200 bg-slate-50 px-3 py-2.5">
        <SchoolLogo institution={school} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{school.name}</p>
          <p className="truncate text-[11px] text-black/55">
            {schoolTypeName(school.type)}
            {school.city ? ` · ${school.city}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={backToSchools}
          disabled={isLoading}
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
          style={{ color: accent }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Change
        </button>
      </div>

      <div className="mt-5 md:mt-0 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Welcome back</h1>
        <button
          type="button"
          onClick={backToSchools}
          disabled={isLoading}
          className="hidden md:inline-flex shrink-0 items-center gap-1 text-xs font-bold hover:underline cursor-pointer disabled:opacity-50"
          style={{ color: accent }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Change school
        </button>
      </div>

      {/* noValidate: handleSubmit shows its own messages instead of browser tooltips */}
      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <div className="space-y-1">
          <label htmlFor="regNumber" className="block text-xs font-semibold text-black/75">
            {idLabel}
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-slate-400" />
            <input
              ref={regRef}
              id="regNumber"
              name="registrationNumber"
              type="text"
              inputMode={school.studentIdPattern && /^\^\\d/.test(school.studentIdPattern) ? 'numeric' : 'text'}
              maxLength={24}
              autoComplete="username"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={isLoading}
              value={registrationNumber}
              onChange={(e) => handleRegChange(e.target.value)}
              placeholder={school.studentIdHint ? `e.g. ${school.studentIdHint.replace(/^.*e\.g\.\s*/i, '')}` : `Your ${idLabel.toLowerCase()}`}
              aria-invalid={Boolean(fieldErrors.reg)}
              aria-describedby="regNumberHint"
              className={`${inputBase} ${inputState(Boolean(fieldErrors.reg))} pl-9 pr-10 font-mono tracking-[0.12em] placeholder:font-sans placeholder:tracking-normal`}
            />
            {regComplete && (
              <CheckCircle2 aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-green-600" />
            )}
          </div>
          <p
            id="regNumberHint"
            aria-live="polite"
            className={`flex items-start gap-1 text-[11px] ${autofillTip && !fieldErrors.reg ? 'text-amber-700 font-medium' : 'text-black/50'}`}
          >
            {fieldErrors.reg ? (
              <FieldError message={fieldErrors.reg} />
            ) : autofillTip ? (
              <>
                <Info className="w-3.5 h-3.5 shrink-0 mt-px" />
                Saved email cleared. Type your {idLabel.toLowerCase()}.
              </>
            ) : null}
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block text-xs font-semibold text-black/75">
              PIN
            </label>
            <Link to="/forgot-password" className="text-xs font-semibold hover:underline" style={{ color: accent }}>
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
              className={`${inputBase} ${inputState(Boolean(fieldErrors.pin))} pl-9 pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-black hover:bg-slate-100 cursor-pointer"
              aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
              aria-pressed={showPin}
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {(fieldErrors.pin || capsLockOn) && (
            <p id="pinHint" aria-live="polite" className="text-[11px]">
              {fieldErrors.pin ? (
                <FieldError message={fieldErrors.pin} />
              ) : (
                <span className="text-amber-700 font-medium">Caps Lock is on.</span>
              )}
            </p>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs text-black/70 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberReg}
            onChange={(e) => setRememberReg(e.target.checked)}
            className="w-4 h-4 border-slate-300 cursor-pointer"
            style={{ accentColor: accent }}
          />
          Remember me on this device
        </label>

        <SubmitButton loading={isLoading} color={accent} loadingText="Signing in...">
          Sign in
        </SubmitButton>
      </form>

      {school.selfSignup && (
        <p className="mt-5 text-center text-sm text-black/60">
          New to {school.shortName || school.code}?{' '}
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setView('signup');
            }}
            className="font-bold hover:underline cursor-pointer"
            style={{ color: accent }}
          >
            Create an account
          </button>
        </p>
      )}
    </>
  );

  const signupPane = school && (
    <StudentSignupPane
      school={school}
      accent={accent}
      onBack={() => setView('signin')}
      onDone={(id) => {
        setNewId(id);
        setRegistrationNumber(id);
        setPin('');
        setView('sent');
      }}
    />
  );

  const sentPane = school && (
    <div>
      <CheckCircle2 className="w-10 h-10 text-emerald-600" strokeWidth={1.6} />
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Request sent</h1>
      <p className="mt-2 text-sm text-black/60">
        {school.shortName || school.name} will review your account. You can sign in once it is approved.
      </p>
      <div className="mt-6 border border-slate-200 bg-slate-50 px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-black/50">Your {idLabel.toLowerCase()}</p>
        <p className="mt-0.5 font-mono text-2xl font-bold tracking-[0.12em]">{newId}</p>
        <p className="mt-1 text-[11px] text-black/50">Write it down. You sign in with it and your PIN.</p>
      </div>
      <button
        type="button"
        onClick={() => {
          setView('signin');
          focusAccountField(50);
        }}
        className="mt-6 w-full h-12 text-white font-bold text-sm hover:brightness-110 cursor-pointer"
        style={{ backgroundColor: accent }}
      >
        Back to sign in
      </button>
    </div>
  );

  return (
    <>
      <div className="px-6 sm:px-12 pt-6">
        <StepProgress step={step} total={2} label={step === 1 ? 'Your school' : 'Your account'} color={accent} />
        {notice && <NoticeBox notice={notice} />}
      </div>
      <StepSlider step={step} panes={[schoolPane, view === 'signup' ? signupPane : view === 'sent' ? sentPane : accountPane]} />
    </>
  );
}
