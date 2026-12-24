import { useState } from 'react';
import { Building2, Eye, EyeOff, UserPlus } from 'lucide-react';
import { Field, Modal, Notice, inputClass, primaryButton, secondaryButton } from '@/components/staff/ui';
import PasswordChecklist from '@/components/auth/PasswordChecklist';
import { evaluatePassword } from '@/utils/passwordValidation';
import { staffErrorMessage } from '@/services/staffService';
import { platformAdminService, type ManagedSchool } from '@/services/platformAdminService';
import { LogoPicker, SchoolDetailsFields } from './SchoolFields';
import { EMPTY_DRAFT, draftToInput, validateDraft, type DraftErrors, type SchoolDraft } from './schoolDraft';

type AdminDraft = { fullName: string; email: string; password: string; staffNumber: string };
const EMPTY_ADMIN: AdminDraft = { fullName: '', email: '', password: '', staffNumber: '' };

const STEPS = ['School & contact', 'Structure & sign-in', 'First administrator'] as const;

// Three short steps: who the school is, how its learners sign in and what the
// UI calls things, then the account of the school's first administrator.
export default function RegisterSchoolModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (school: ManagedSchool, message: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [draft, setDraft] = useState<SchoolDraft>(EMPTY_DRAFT);
  const [logo, setLogo] = useState('');
  const [admin, setAdmin] = useState<AdminDraft>(EMPTY_ADMIN);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<DraftErrors & Partial<Record<keyof AdminDraft, string>>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');

  const reset = () => {
    setStep(0);
    setCode('');
    setDraft(EMPTY_DRAFT);
    setLogo('');
    setAdmin(EMPTY_ADMIN);
    setErrors({});
    setServerError('');
  };

  const close = () => {
    if (saving) return;
    reset();
    onClose();
  };

  const checkStep = (index: number) => {
    const all = validateDraft(draft, { creating: true });
    let next: typeof errors = {};
    if (index === 0) {
      if (!/^[A-Z0-9]{2,12}$/.test(code)) next.code = '2 to 12 capital letters or digits, e.g. ULK.';
      next = {
        ...next,
        name: all.name,
        shortName: all.shortName,
        ownership: all.ownership,
        district: all.district,
        city: all.city,
        phone: all.phone,
        primaryColor: all.primaryColor,
        website: all.website,
        contactEmail: all.contactEmail,
        emailDomain: all.emailDomain,
      };
    } else if (index === 1) {
      next = { labels: all.labels, levels: all.levels, periodsPerYear: all.periodsPerYear, studentIdPattern: all.studentIdPattern };
    } else {
      if (admin.fullName.trim().length < 3) next.fullName = 'Enter the administrator’s full name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email.trim())) next.email = 'Enter a valid email address.';
      if (!Object.values(evaluatePassword(admin.password).checks).every(Boolean)) next.password = 'Choose a password that meets every rule below.';
      if (admin.staffNumber && !/^[A-Z0-9/-]{3,24}$/i.test(admin.staffNumber)) next.staffNumber = '3 to 24 letters, digits, "/" or "-".';
    }
    const clean = Object.fromEntries(Object.entries(next).filter(([, value]) => value)) as typeof errors;
    setErrors(clean);
    return Object.keys(clean).length === 0;
  };

  const goNext = () => {
    if (checkStep(step)) setStep((value) => value + 1);
  };

  const submit = async () => {
    if (!checkStep(2)) return;
    setSaving(true);
    setServerError('');
    try {
      const result = await platformAdminService.createSchool({
        ...draftToInput(draft),
        code,
        logo: logo || undefined,
        admin: {
          fullName: admin.fullName.trim(),
          email: admin.email.trim(),
          password: admin.password,
          staffNumber: admin.staffNumber.trim() || undefined,
        },
      });
      reset();
      onCreated(result.institution, result.message);
    } catch (error) {
      setServerError(staffErrorMessage(error, 'The school could not be registered.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Register a school"
      size="lg"
      footer={
        <>
          {step > 0 && (
            <button type="button" className={secondaryButton} disabled={saving} onClick={() => setStep((value) => value - 1)}>
              Back
            </button>
          )}
          <button type="button" className={secondaryButton} disabled={saving} onClick={close}>
            Cancel
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" className={primaryButton} onClick={goNext}>
              Continue
            </button>
          ) : (
            <button type="button" className={primaryButton} disabled={saving} onClick={() => void submit()}>
              <UserPlus className="w-3.5 h-3.5" />
              {saving ? 'Registering…' : 'Register school'}
            </button>
          )}
        </>
      }
    >
      <ol className="flex items-center gap-2 mb-5" aria-label="Steps">
        {STEPS.map((label, index) => (
          <li key={label} className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className={`w-6 h-6 shrink-0 rounded-full text-[11px] font-bold flex items-center justify-center ${
                index < step ? 'bg-emerald-600 text-white' : index === step ? 'bg-ur-primary-dark text-white' : 'bg-slate-200 text-slate-500'
              }`}
              aria-current={index === step ? 'step' : undefined}
            >
              {index + 1}
            </span>
            <span className={`text-[11px] font-bold truncate ${index === step ? 'text-slate-900' : 'text-slate-500'}`}>{label}</span>
            {index < STEPS.length - 1 && <span className="hidden sm:block h-px flex-1 bg-slate-200" />}
          </li>
        ))}
      </ol>

      {serverError && (
        <div className="mb-4">
          <Notice tone="error" onDismiss={() => setServerError('')}>
            {serverError}
          </Notice>
        </div>
      )}

      {step === 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-start">
            <Field label="School code" htmlFor="school-code" error={errors.code} hint="Permanent. Used in sign-in links and certificate numbers.">
              <input
                id="school-code"
                className={`${inputClass} font-mono uppercase tracking-wider`}
                value={code}
                maxLength={12}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="e.g. ULK"
              />
            </Field>
            <div className="pt-0 sm:pt-5">
              <LogoPicker value={logo} onChange={setLogo} name={draft.name} color={draft.primaryColor} />
            </div>
          </div>
          <SchoolDetailsFields draft={draft} onChange={setDraft} errors={errors} section="details" />
        </div>
      )}

      {step === 1 && <SchoolDetailsFields draft={draft} onChange={setDraft} errors={errors} section="wording" />}

      {step === 2 && (
        <div className="space-y-4">
          <Notice tone="info">
            This person becomes the first administrator of <strong>{draft.name || 'the school'}</strong>. They sign in on the
            staff page with this email and a one-time code, then add lecturers, modules and exam rules for their school only.
          </Notice>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Full name" htmlFor="admin-name" error={errors.fullName}>
              <input id="admin-name" className={inputClass} value={admin.fullName} onChange={(e) => setAdmin({ ...admin, fullName: e.target.value })} placeholder="e.g. MUKAMANA Claire" />
            </Field>
            <Field label="Staff email" htmlFor="admin-email" error={errors.email} hint="Must not already be used by another staff account.">
              <input id="admin-email" type="email" autoComplete="off" className={inputClass} value={admin.email} onChange={(e) => setAdmin({ ...admin, email: e.target.value })} placeholder="registrar@school.ac.rw" />
            </Field>
            <Field label="Temporary password" htmlFor="admin-password" error={errors.password}>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`${inputClass} pr-9`}
                  value={admin.password}
                  onChange={(e) => setAdmin({ ...admin, password: e.target.value })}
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordChecklist password={admin.password} />
            </Field>
            <Field label="Staff number (optional)" htmlFor="admin-number" error={errors.staffNumber} hint={`Generated if empty, e.g. ${code || 'CODE'}-ADMIN01.`}>
              <input id="admin-number" className={`${inputClass} font-mono uppercase`} value={admin.staffNumber} onChange={(e) => setAdmin({ ...admin, staffNumber: e.target.value.toUpperCase() })} />
            </Field>
          </div>
          <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
            <Building2 className="w-3.5 h-3.5 shrink-0 mt-px" />
            Share the password with the administrator privately and ask them to change it from their profile after the first sign-in.
          </p>
        </div>
      )}
    </Modal>
  );
}
