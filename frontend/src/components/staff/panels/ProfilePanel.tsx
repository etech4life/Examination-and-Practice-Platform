import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Check, Eye, EyeOff, KeyRound, LogOut, Minus, ShieldCheck, User } from 'lucide-react';
import { staffErrorMessage, staffService, type StaffModule, type StaffProfile } from '@/services/staffService';
import PasswordChecklist from '@/components/auth/PasswordChecklist';
import { getPasswordValidationError } from '@/utils/passwordValidation';
import { Badge, Card, Field, Modal, Notice, Spinner, inputClass, primaryButton, secondaryButton } from '../ui';
import { levelText, staffLabels } from '../format';

const PERMISSIONS: Array<{ label: string; lecturer: boolean; admin: boolean }> = [
  { label: 'View cohort analytics and student results', lecturer: true, admin: true },
  { label: 'Create, edit and publish assessments', lecturer: true, admin: true },
  { label: 'Manage the question bank', lecturer: true, admin: true },
  { label: 'Monitor live sessions and integrity events', lecturer: true, admin: true },
  { label: 'Access every programme of your school', lecturer: false, admin: true },
  { label: 'Change platform exam rules', lecturer: false, admin: true },
  { label: 'Unlock accounts and sign out student sessions', lecturer: false, admin: true },
];

export default function ProfilePanel() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [modules, setModules] = useState<StaffModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, mods] = await Promise.all([staffService.getMe(), staffService.getModules()]);
      setProfile(me);
      setModules(mods);
    } catch (err) {
      setError(staffErrorMessage(err, 'Your profile could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (!current) {
      setPwError('Enter your current password.');
      return;
    }
    const problem = getPasswordValidationError(next, confirm);
    if (problem) {
      setPwError(problem);
      return;
    }
    setSavingPw(true);
    try {
      setPwSuccess(await staffService.changePassword(current, next));
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setPwError(staffErrorMessage(err, 'Your password could not be changed.'));
    } finally {
      setSavingPw(false);
    }
  };

  const signOutEverywhere = async () => {
    setSigningOut(true);
    await staffService.staffLogout();
    navigate('/staff/login?reason=signed_out', { replace: true });
  };

  if (loading) return <Spinner label="Loading profile..." />;
  if (!profile) return <Notice tone="error" onRetry={load}>{error || 'Your profile could not be loaded.'}</Notice>;

  const isAdmin = profile.role === 'admin';
  const initials = profile.fullName.split(/\s+/).map((n) => n[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="space-y-5">
      <Card bodyClassName="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-full bg-ur-primary-dark text-white flex items-center justify-center font-extrabold text-lg shrink-0">{initials}</div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-slate-900">{profile.fullName}</h2>
              <Badge tone={isAdmin ? 'violet' : 'blue'}>{isAdmin ? 'Administrator' : 'Lecturer'}</Badge>
            </div>
            <p className="text-xs text-slate-500 truncate">
              {profile.department} · {profile.college}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold self-start sm:self-center">
          <ShieldCheck className="w-3.5 h-3.5" /> Two-step sign-in (email code)
        </span>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-5">
          <Card title="Staff record" subtitle="Managed by the University registry; contact ICT to correct it" icon={User}>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {[
                ['Staff ID', profile.registrationNumber],
                ['Institutional email', profile.email],
                ['Department', profile.department],
                [staffLabels().group, profile.program],
                ['College', profile.college],
                ['Campus', profile.campus],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
                  <dd className={`font-semibold text-slate-900 break-words ${label === 'Staff ID' ? 'font-mono' : ''}`}>{value || '—'}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card title="Change password" icon={KeyRound}>
            <form onSubmit={changePassword} className="space-y-3 max-w-md">
              {pwError && <Notice tone="error">{pwError}</Notice>}
              {pwSuccess && <Notice tone="success">{pwSuccess}</Notice>}
              <Field label="Current password" htmlFor="pw-current">
                <input id="pw-current" type={show ? 'text' : 'password'} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
              </Field>
              <Field label="New password" htmlFor="pw-new">
                <div className="relative">
                  <input id="pw-new" type={show ? 'text' : 'password'} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={`${inputClass} pr-10`} />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide passwords' : 'Show passwords'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                    {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </Field>
              {next && <PasswordChecklist password={next} />}
              <Field label="Confirm new password" htmlFor="pw-confirm">
                <input id="pw-confirm" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
              </Field>
              <button type="submit" disabled={savingPw} className={primaryButton}>
                {savingPw ? 'Updating...' : 'Update password'}
              </button>
            </form>
          </Card>
        </div>

        <div className="xl:col-span-5 space-y-5">
          <Card title="Your permissions" subtitle={isAdmin ? 'Administrator' : 'Lecturer'} icon={ShieldCheck} bodyClassName="p-0">
            <ul className="divide-y divide-slate-100">
              {PERMISSIONS.map((p) => {
                const allowed = isAdmin ? p.admin : p.lecturer;
                return (
                  <li key={p.label} className="px-4 sm:px-5 py-2.5 flex items-center gap-2.5 text-xs">
                    {allowed ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <Minus className="w-4 h-4 text-slate-300 shrink-0" />}
                    <span className={allowed ? 'text-slate-800' : 'text-slate-400'}>{p.label}</span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Modules in your scope" subtitle={`${modules.length} module${modules.length === 1 ? '' : 's'}`} icon={BookOpen} bodyClassName="p-0">
            <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {modules.map((m) => (
                <li key={m.id} className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate">
                    <span className="font-mono font-bold text-ur-primary-dark">{m.code}</span> · {m.title}
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0">{levelText(m.yearOfStudy)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Sessions" icon={LogOut}>
            <p className="text-xs text-slate-600 leading-relaxed">
              Signing out everywhere ends this session and any other device signed in with your account.
            </p>
            <button type="button" onClick={() => setConfirmSignOut(true)} className={`${secondaryButton} mt-3 text-red-700`}>
              <LogOut className="w-3.5 h-3.5" /> Sign out on all devices
            </button>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmSignOut}
        size="sm"
        title="Sign out on all devices?"
        onClose={() => setConfirmSignOut(false)}
        footer={
          <>
            <button type="button" onClick={() => setConfirmSignOut(false)} className={secondaryButton}>Cancel</button>
            <button type="button" onClick={() => void signOutEverywhere()} disabled={signingOut} className={primaryButton}>
              {signingOut ? 'Signing out...' : 'Sign out everywhere'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-700">You will need your password and a new email code to sign in again.</p>
      </Modal>
    </div>
  );
}
