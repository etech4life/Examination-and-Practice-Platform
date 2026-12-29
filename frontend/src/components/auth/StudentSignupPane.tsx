import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { authService } from '@/services/authService';
import { labelsOf, platformService, type Institution, type SignupProgram } from '@/services/platformService';
import { evaluatePassword } from '@/utils/passwordValidation';
import PasswordChecklist from './PasswordChecklist';
import { FieldError, SubmitButton } from './SignInParts';
import { inputBase, inputState } from './signInStyles';

type Field = 'fullName' | 'email' | 'program' | 'level' | 'reg' | 'password' | 'form';

/** Create-an-account step for schools that allow self sign-up. */
export default function StudentSignupPane({
  school,
  accent,
  onBack,
  onDone,
}: {
  school: Institution;
  accent: string;
  onBack: () => void;
  onDone: (registrationNumber: string) => void;
}) {
  const labels = labelsOf(school);
  const [programs, setPrograms] = useState<SignupProgram[] | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [program, setProgram] = useState('');
  const [level, setLevel] = useState(0);
  const [reg, setReg] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: Field; message: string } | null>(null);

  useEffect(() => {
    let alive = true;
    platformService
      .listSignupPrograms(school.code)
      .then((list) => {
        if (!alive) return;
        setPrograms(list);
        if (list.length === 1) {
          setProgram(list[0].name);
          setLevel(list[0].levels[0] || 0);
        }
      })
      .catch(() => alive && setPrograms([]));
    return () => {
      alive = false;
    };
  }, [school.code]);

  const levels = programs?.find((p) => p.name === program)?.levels || [];
  const needsId = Boolean(school.studentIdPattern);
  const errorFor = (field: Field) => (error?.field === field ? error.message : '');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const name = fullName.trim().replace(/\s+/g, ' ');
    if (name.length < 3 || !name.includes(' ')) return setError({ field: 'fullName', message: 'Enter your first and last name.' });
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError({ field: 'email', message: 'Enter a valid email address.' });
    if (!program) return setError({ field: 'program', message: `Choose your ${labels.group.toLowerCase()}.` });
    if (!level) return setError({ field: 'level', message: `Choose your ${labels.level.toLowerCase()}.` });
    if (needsId && !reg.trim()) return setError({ field: 'reg', message: `Enter your ${labels.studentId.toLowerCase()}.` });
    if (evaluatePassword(password).level !== 'strong') return setError({ field: 'password', message: 'Your PIN does not meet all the rules yet.' });

    setBusy(true);
    try {
      const result = await authService.signup({
        institutionCode: school.code,
        fullName: name,
        email: email.trim(),
        phone: phone.trim() || undefined,
        program,
        yearOfStudy: level,
        password,
        registrationNumber: needsId ? reg.trim().toUpperCase() : undefined,
      });
      onDone(result.registrationNumber);
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError({ field: 'form', message: message || 'Your account could not be created. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  const select = `${inputBase} px-3 cursor-pointer`;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Create your account</h1>
        <button type="button" onClick={onBack} disabled={busy} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold hover:underline cursor-pointer disabled:opacity-50" style={{ color: accent }}>
          <ArrowLeft className="w-3.5 h-3.5" /> Sign in
        </button>
      </div>
      <p className="mt-1 text-sm text-black/55">{school.shortName || school.name} approves new accounts before you can take exams.</p>

      {programs && programs.length === 0 ? (
        <p className="mt-6 text-sm text-black/60">{school.shortName} has not opened any programmes for sign-up yet.</p>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          <div className="space-y-1">
            <label htmlFor="su-name" className="block text-xs font-semibold text-black/75">Full name</label>
            <input id="su-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" maxLength={80} disabled={busy} placeholder="First and last name" className={`${inputBase} ${inputState(Boolean(errorFor('fullName')))} px-3`} />
            {errorFor('fullName') && <p className="text-[11px]"><FieldError message={errorFor('fullName')} /></p>}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="su-email" className="block text-xs font-semibold text-black/75">Email</label>
              <input id="su-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" disabled={busy} placeholder="you@example.com" className={`${inputBase} ${inputState(Boolean(errorFor('email')))} px-3`} />
              {errorFor('email') && <p className="text-[11px]"><FieldError message={errorFor('email')} /></p>}
            </div>
            <div className="space-y-1">
              <label htmlFor="su-phone" className="block text-xs font-semibold text-black/75">Phone <span className="font-normal text-black/40">(optional)</span></label>
              <input id="su-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={30} disabled={busy} placeholder="07X XXX XXXX" className={`${inputBase} ${inputState(false)} px-3`} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="su-program" className="block text-xs font-semibold text-black/75">{labels.group}</label>
              <select
                id="su-program"
                value={program}
                disabled={busy || !programs}
                onChange={(e) => {
                  setProgram(e.target.value);
                  setLevel(programs?.find((p) => p.name === e.target.value)?.levels[0] || 0);
                }}
                className={`${select} ${inputState(Boolean(errorFor('program')))}`}
              >
                <option value="">{programs ? 'Choose…' : 'Loading…'}</option>
                {programs?.map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
              {errorFor('program') && <p className="text-[11px]"><FieldError message={errorFor('program')} /></p>}
            </div>
            <div className="space-y-1">
              <label htmlFor="su-level" className="block text-xs font-semibold text-black/75">{labels.level}</label>
              <select id="su-level" value={level || ''} disabled={busy || !levels.length} onChange={(e) => setLevel(Number(e.target.value))} className={`${select} ${inputState(Boolean(errorFor('level')))}`}>
                <option value="">Choose…</option>
                {levels.map((n) => (
                  <option key={n} value={n}>{labels.level} {n}</option>
                ))}
              </select>
              {errorFor('level') && <p className="text-[11px]"><FieldError message={errorFor('level')} /></p>}
            </div>
          </div>

          {needsId && (
            <div className="space-y-1">
              <label htmlFor="su-reg" className="block text-xs font-semibold text-black/75">{labels.studentId}</label>
              <input id="su-reg" value={reg} onChange={(e) => setReg(e.target.value.toUpperCase().replace(/\s+/g, ''))} maxLength={24} disabled={busy} placeholder={school.studentIdHint || ''} className={`${inputBase} ${inputState(Boolean(errorFor('reg')))} px-3 font-mono tracking-[0.12em]`} />
              {errorFor('reg') && <p className="text-[11px]"><FieldError message={errorFor('reg')} /></p>}
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="su-pin" className="block text-xs font-semibold text-black/75">Choose a PIN</label>
            <div className="relative">
              <input id="su-pin" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" disabled={busy} placeholder="Create a strong PIN" className={`${inputBase} ${inputState(Boolean(errorFor('password')))} pl-3 pr-11`} />
              <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide PIN' : 'Show PIN'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-black cursor-pointer">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {password && <PasswordChecklist password={password} />}
            {errorFor('password') && <p className="text-[11px]"><FieldError message={errorFor('password')} /></p>}
          </div>

          {errorFor('form') && <p className="text-xs"><FieldError message={errorFor('form')} /></p>}

          <SubmitButton loading={busy} color={accent} loadingText="Creating account...">
            Create account
          </SubmitButton>
        </form>
      )}
    </>
  );
}
