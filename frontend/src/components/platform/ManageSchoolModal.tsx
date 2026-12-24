import { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Copy, Eye, EyeOff, PlayCircle, Save, UserPlus } from 'lucide-react';
import { Badge, Field, Modal, Notice, Spinner, dangerButton, inputClass, primaryButton, secondaryButton } from '@/components/staff/ui';
import PasswordChecklist from '@/components/auth/PasswordChecklist';
import { evaluatePassword } from '@/utils/passwordValidation';
import { staffErrorMessage } from '@/services/staffService';
import { platformAdminService, type ManagedSchool, type SchoolStaff } from '@/services/platformAdminService';
import { formatDateTime } from '@/components/staff/format';
import { LogoPicker, SchoolDetailsFields } from './SchoolFields';
import { draftFromSchool, draftToInput, validateDraft, type DraftErrors, type SchoolDraft } from './schoolDraft';

type Tab = 'details' | 'wording' | 'branding' | 'staff' | 'status';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'details', label: 'Details' },
  { id: 'wording', label: 'Structure & sign-in' },
  { id: 'branding', label: 'Logo' },
  { id: 'staff', label: 'Administrators' },
  { id: 'status', label: 'Status' },
];

export default function ManageSchoolModal({
  school,
  onClose,
  onSaved,
}: {
  school: ManagedSchool | null;
  onClose: () => void;
  onSaved: (school: ManagedSchool, message: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('details');
  const [draft, setDraft] = useState<SchoolDraft | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Fresh form whenever another school is opened.
  const [openedId, setOpenedId] = useState<string | null>(null);
  if (school && school.id !== openedId) {
    setOpenedId(school.id);
    setDraft(draftFromSchool(school));
    setErrors({});
    setMessage(null);
    setTab('details');
  }

  if (!school || !draft) return null;

  const saveDetails = async () => {
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length) {
      // Open the tab that holds the first problem.
      const structureKeys = ['labels', 'levels', 'periodsPerYear', 'studentIdPattern'];
      const onStructure = Object.keys(found).every((key) => structureKeys.includes(key));
      setTab(onStructure ? 'wording' : 'details');
      setMessage({
        tone: 'error',
        text: found.ownership && !school.ownership ? 'Complete the school profile: choose its ownership on the Details tab.' : 'Fix the highlighted fields first.',
      });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const result = await platformAdminService.updateSchool(school.id, draftToInput(draft));
      onSaved(result.institution, result.message);
      setMessage({ tone: 'success', text: 'Changes saved. Learners and staff see them within a minute.' });
    } catch (error) {
      setMessage({ tone: 'error', text: staffErrorMessage(error, 'The changes could not be saved.') });
    } finally {
      setSaving(false);
    }
  };

  const saveLogo = async (next: string) => {
    setSaving(true);
    setMessage(null);
    try {
      if (next) await platformAdminService.uploadLogo(school.id, next);
      else await platformAdminService.removeLogo(school.id);
      onSaved({ ...school, logo: next }, next ? 'Logo updated.' : 'Logo removed.');
      setMessage({ tone: 'success', text: next ? 'Logo updated.' : 'Logo removed. Initials are shown instead.' });
    } catch (error) {
      setMessage({ tone: 'error', text: staffErrorMessage(error, 'The logo could not be saved.') });
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (status: 'active' | 'suspended') => {
    setSaving(true);
    setMessage(null);
    try {
      const result = await platformAdminService.updateSchool(school.id, { status });
      onSaved(result.institution, result.message);
      setMessage({ tone: 'success', text: result.message });
    } catch (error) {
      setMessage({ tone: 'error', text: staffErrorMessage(error, 'The status could not be changed.') });
    } finally {
      setSaving(false);
    }
  };

  const signInLink = `${window.location.origin}/login?school=${encodeURIComponent(school.code)}`;

  return (
    <Modal
      open
      onClose={() => !saving && onClose()}
      title={`${school.name} (${school.code})`}
      size="lg"
      footer={
        tab === 'details' || tab === 'wording' ? (
          <>
            <button type="button" className={secondaryButton} disabled={saving} onClick={onClose}>
              Close
            </button>
            <button type="button" className={primaryButton} disabled={saving} onClick={() => void saveDetails()}>
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save changes'}
            </button>
          </>
        ) : (
          <button type="button" className={secondaryButton} disabled={saving} onClick={onClose}>
            Close
          </button>
        )
      }
    >
      <div role="tablist" aria-label="School settings" className="flex gap-1 overflow-x-auto border-b border-slate-200 -mx-5 px-5 mb-4">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setMessage(null);
            }}
            className={`px-3 py-2 text-xs font-bold whitespace-nowrap border-b-2 -mb-px cursor-pointer ${
              tab === id ? 'border-ur-primary-dark text-ur-primary-dark' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {message && (
        <div className="mb-4">
          <Notice tone={message.tone} onDismiss={() => setMessage(null)}>
            {message.text}
          </Notice>
        </div>
      )}

      {(tab === 'details' || tab === 'wording') && (
        <SchoolDetailsFields draft={draft} onChange={setDraft} errors={errors} disabled={saving} section={tab} confirmTypeChange />
      )}

      {tab === 'wording' && (
        <div className="mt-4 rounded-md border border-slate-200 p-3 space-y-1.5">
          <p className="text-xs font-bold text-slate-800">Direct sign-in link</p>
          <p className="text-[11px] text-slate-500">Share it with learners: the sign-in page opens with this school already chosen.</p>
          <div className="flex gap-2">
            <input readOnly value={signInLink} className={`${inputClass} font-mono text-[11px]`} onFocus={(e) => e.target.select()} aria-label="Sign-in link" />
            <button type="button" className={secondaryButton} onClick={() => void navigator.clipboard?.writeText(signInLink)}>
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
          </div>
        </div>
      )}

      {tab === 'branding' && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            The logo appears on the sign-in picker, the learner dashboard, exam screens, the staff console and every certificate the school issues.
          </p>
          <LogoPicker value={school.logo} onChange={(next) => void saveLogo(next)} name={school.name} color={school.primaryColor} disabled={saving} />
        </div>
      )}

      {tab === 'staff' && <SchoolStaffTab school={school} />}

      {tab === 'status' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700">Current status:</span>
            {school.status === 'active' ? <Badge tone="green">Active</Badge> : <Badge tone="red">Suspended</Badge>}
          </div>
          {school.status === 'active' ? (
            <>
              <Notice tone="warning">
                Suspending <strong>{school.name}</strong> immediately signs out its {school.counts.students} learner
                {school.counts.students === 1 ? '' : 's'} and {school.counts.admins + school.counts.lecturers} staff, hides it
                from the sign-in page and blocks new sign-ins. No data is deleted; you can reactivate it at any time.
              </Notice>
              <button type="button" className={dangerButton} disabled={saving} onClick={() => void setStatus('suspended')}>
                <Ban className="w-3.5 h-3.5" /> Suspend school
              </button>
            </>
          ) : (
            <>
              <Notice tone="info">Reactivating restores access for every learner and staff member of this school.</Notice>
              <button type="button" className={primaryButton} disabled={saving} onClick={() => void setStatus('active')}>
                <PlayCircle className="w-3.5 h-3.5" /> Reactivate school
              </button>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

function SchoolStaffTab({ school }: { school: ManagedSchool }) {
  const [staff, setStaff] = useState<SchoolStaff[] | null>(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(() => {
    setError('');
    platformAdminService
      .listStaff(school.id)
      .then(setStaff)
      .catch((problem) => setError(staffErrorMessage(problem, 'Staff could not be loaded.')));
  }, [school.id]);

  useEffect(load, [load]);

  const strong = Object.values(evaluatePassword(form.password).checks).every(Boolean);
  const canSave = form.fullName.trim().length >= 3 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) && strong;

  const add = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const result = await platformAdminService.addAdmin(school.id, {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      setNotice({ tone: 'success', text: result.message });
      setForm({ fullName: '', email: '', password: '' });
      setAdding(false);
      load();
    } catch (problem) {
      setNotice({ tone: 'error', text: staffErrorMessage(problem, 'The administrator could not be added.') });
    } finally {
      setSaving(false);
    }
  };

  if (error) return <Notice tone="error" onRetry={load}>{error}</Notice>;
  if (!staff) return <Spinner label="Loading staff…" />;

  return (
    <div className="space-y-4">
      {notice && <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}
      <p className="text-xs text-slate-600">
        School administrators manage their own lecturers, modules, question banks and exam rules. Lecturers are added by the school itself.
      </p>
      <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md">
        {staff.length === 0 && <li className="px-3 py-3 text-xs text-slate-500">No staff accounts yet.</li>}
        {staff.map((person) => (
          <li key={person.id} className="px-3 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 truncate">{person.fullName}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {person.email} · {person.staffNumber}
              </p>
            </div>
            <Badge tone={person.role === 'admin' ? 'violet' : 'blue'}>{person.role === 'admin' ? 'Administrator' : 'Lecturer'}</Badge>
            <span className="text-[11px] text-slate-500 w-full sm:w-auto">
              {person.lastLoginAt ? `Last sign-in ${formatDateTime(person.lastLoginAt)}` : 'Never signed in'}
            </span>
          </li>
        ))}
      </ul>

      {adding ? (
        <div className="rounded-md border border-slate-200 p-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Full name" htmlFor="new-admin-name">
              <input id="new-admin-name" className={inputClass} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </Field>
            <Field label="Staff email" htmlFor="new-admin-email">
              <input id="new-admin-email" type="email" autoComplete="off" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
          </div>
          <Field label="Temporary password" htmlFor="new-admin-password">
            <div className="relative">
              <input id="new-admin-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" className={`${inputClass} pr-9`} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <PasswordChecklist password={form.password} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className={secondaryButton} disabled={saving} onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button type="button" className={primaryButton} disabled={saving || !canSave} onClick={() => void add()}>
              <CheckCircle2 className="w-3.5 h-3.5" /> {saving ? 'Adding…' : 'Add administrator'}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={secondaryButton} onClick={() => setAdding(true)}>
          <UserPlus className="w-3.5 h-3.5" /> Add an administrator
        </button>
      )}
    </div>
  );
}
