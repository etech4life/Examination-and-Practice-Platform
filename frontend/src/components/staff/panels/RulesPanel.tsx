import { useCallback, useEffect, useState } from 'react';
import { Clock, Lock, LockKeyhole, Minus, Plus, Save, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react';
import { staffErrorMessage, staffService, type ExamRules } from '@/services/staffService';
import {
  Card,
  Notice,
  Spinner,
  inputClass,
  primaryButton,
  secondaryButton,
} from '../ui';
import { formatDateTime } from '../format';

type Draft = Pick<ExamRules, 'maxTabSwitches' | 'integrityAction' | 'maxHintsPerSession' | 'integrityNotice'>;

const ENFORCED = [
  { icon: Clock, title: 'Server-controlled timer', text: 'The clock runs on the server; expired sessions are submitted automatically even if the browser is closed.' },
  { icon: Lock, title: 'Single active session', text: 'Signing in on a new device locks the previous one. A student can only sit one assessment at a time.' },
  { icon: LockKeyhole, title: 'Account lockout', text: 'Five wrong PINs lock an account for 15 minutes. Administrators can unlock it from Students.' },
  { icon: ShieldCheck, title: 'Answers stay on the server', text: 'Correct answers and solutions are never sent to the browser before submission. Answers autosave continuously.' },
  { icon: TriangleAlert, title: 'Integrity logging', text: 'Tab switches, leaving full screen, copy/paste, right-click, screenshot and developer-tool keys are logged per session.' },
];

function Stepper({
  value,
  min,
  max,
  onChange,
  disabled,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  disabled: boolean;
  label: string;
}) {
  return (
    <div className="inline-flex items-center border border-slate-300 rounded-md overflow-hidden" role="group" aria-label={label}>
      <button type="button" disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label={`Decrease ${label}`} className="w-9 h-9 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span className="w-12 text-center text-base font-extrabold tabular-nums text-slate-900" aria-live="polite">{value}</span>
      <button type="button" disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label={`Increase ${label}`} className="w-9 h-9 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function RulesPanel() {
  const [rules, setRules] = useState<ExamRules | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.getRules();
      setRules(data.settings);
      setDraft({
        maxTabSwitches: data.settings.maxTabSwitches,
        integrityAction: data.settings.integrityAction,
        maxHintsPerSession: data.settings.maxHintsPerSession,
        integrityNotice: data.settings.integrityNotice,
      });
      setCanEdit(data.canEdit);
    } catch (err) {
      setError(staffErrorMessage(err, 'Exam rules could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner label="Loading exam rules..." />;
  if (!rules || !draft) return <Notice tone="error" onRetry={load}>{error || 'Exam rules could not be loaded.'}</Notice>;

  const dirty =
    draft.maxTabSwitches !== rules.maxTabSwitches ||
    draft.integrityAction !== rules.integrityAction ||
    draft.maxHintsPerSession !== rules.maxHintsPerSession ||
    draft.integrityNotice.trim() !== rules.integrityNotice;
  const noticeLength = draft.integrityNotice.trim().length;
  const noticeInvalid = noticeLength < 20 || noticeLength > 1200;

  const save = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const result = await staffService.updateRules({ ...draft, integrityNotice: draft.integrityNotice.trim() });
      setRules(result.settings);
      setDraft({
        maxTabSwitches: result.settings.maxTabSwitches,
        integrityAction: result.settings.integrityAction,
        maxHintsPerSession: result.settings.maxHintsPerSession,
        integrityNotice: result.settings.integrityNotice,
      });
      setNotice({ tone: 'success', text: result.message });
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The rules could not be saved.') });
    } finally {
      setSaving(false);
    }
  };

  const disabled = !canEdit || saving;

  return (
    <div className="space-y-4">
      {!canEdit && (
        <Notice tone="info">
          You can view the platform exam rules. Only an administrator from the Examinations Office can change them.
        </Notice>
      )}
      {notice && <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-5">
          <Card
            title="Integrity rules"
            subtitle="Apply to every timed assessment, from the next integrity event onwards"
            icon={ShieldCheck}
            bodyClassName="divide-y divide-slate-100"
          >
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-800">Tab-switch limit</p>
                <p className="text-[11px] text-slate-500 mt-0.5 max-w-md leading-relaxed">
                  Each time a student leaves the exam tab counts as one strike. Students see their strike count throughout the session.
                </p>
              </div>
              <Stepper label="tab-switch limit" value={draft.maxTabSwitches} min={1} max={10} disabled={disabled} onChange={(n) => setDraft({ ...draft, maxTabSwitches: n })} />
            </div>

            <fieldset className="p-4 sm:p-5 space-y-2" disabled={disabled}>
              <legend className="text-xs font-bold text-slate-800 mb-2">When the limit is reached</legend>
              {([
                ['auto_submit', 'Submit the attempt automatically', 'The session is graded immediately and marked "auto-submitted" for review.'],
                ['flag_only', 'Flag for review only', 'The student may continue; the session is flagged in Live Monitoring.'],
              ] as const).map(([value, title, text]) => (
                <label
                  key={value}
                  className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                    draft.integrityAction === value ? 'border-ur-primary-dark bg-ur-primary-dark/5' : 'border-slate-200 hover:border-slate-300'
                  } ${disabled ? 'cursor-default' : ''}`}
                >
                  <input
                    type="radio"
                    name="integrity-action"
                    value={value}
                    checked={draft.integrityAction === value}
                    onChange={() => setDraft({ ...draft, integrityAction: value })}
                    className="mt-0.5 accent-ur-primary-dark w-4 h-4"
                  />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">{title}</span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">{text}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600" /> AI hints per session
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 max-w-md leading-relaxed">
                  Maximum Socratic hints in one practice session (or an assessment with hints enabled). Set 0 to switch hints off everywhere.
                </p>
              </div>
              <Stepper label="hints per session" value={draft.maxHintsPerSession} min={0} max={30} disabled={disabled} onChange={(n) => setDraft({ ...draft, maxHintsPerSession: n })} />
            </div>
          </Card>

          <Card title="Pre-exam integrity notice" subtitle="Shown to students on the instructions screen before the timer starts" icon={TriangleAlert}>
            <textarea
              value={draft.integrityNotice}
              onChange={(e) => setDraft({ ...draft, integrityNotice: e.target.value })}
              rows={5}
              disabled={disabled}
              aria-label="Pre-exam integrity notice"
              className={`${inputClass} resize-y leading-relaxed`}
            />
            <p className={`text-[11px] mt-1 text-right tabular-nums ${noticeInvalid ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
              {noticeLength}/1200 characters{noticeLength < 20 ? ' (at least 20)' : ''}
            </p>
          </Card>

          {canEdit && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="text-[11px] text-slate-500 mr-auto">
                {rules.updatedBy ? `Last changed by ${rules.updatedBy.fullName} · ${formatDateTime(rules.updatedAt)}` : 'Using the default rules.'}
              </span>
              <button
                type="button"
                disabled={!dirty || saving}
                onClick={() =>
                  setDraft({
                    maxTabSwitches: rules.maxTabSwitches,
                    integrityAction: rules.integrityAction,
                    maxHintsPerSession: rules.maxHintsPerSession,
                    integrityNotice: rules.integrityNotice,
                  })
                }
                className={secondaryButton}
              >
                Discard changes
              </button>
              <button type="button" disabled={!dirty || saving || noticeInvalid} onClick={() => void save()} className={primaryButton}>
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save rules'}
              </button>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 space-y-5">
          <Card title="What students see" subtitle="Instructions screen preview" icon={ShieldCheck}>
            <div className="border border-amber-200 bg-amber-50 rounded-md p-3.5 space-y-2">
              <p className="text-xs text-amber-950 leading-relaxed">{draft.integrityNotice.trim() || '—'}</p>
              <p className="text-[11px] font-semibold text-amber-900">
                Leaving this tab counts as a strike.{' '}
                {draft.integrityAction === 'auto_submit'
                  ? `After ${draft.maxTabSwitches} strike${draft.maxTabSwitches === 1 ? '' : 's'} the exam is submitted automatically.`
                  : `After ${draft.maxTabSwitches} strike${draft.maxTabSwitches === 1 ? '' : 's'} the session is flagged for review.`}
              </p>
            </div>
          </Card>

          <Card title="Always enforced" subtitle="Built into the platform; not configurable" icon={Lock} bodyClassName="p-0">
            <ul className="divide-y divide-slate-100">
              {ENFORCED.map(({ icon: Icon, title, text }) => (
                <li key={title} className="px-4 sm:px-5 py-3 flex gap-3">
                  <Icon className="w-4 h-4 text-ur-primary-dark shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">{title}</p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
