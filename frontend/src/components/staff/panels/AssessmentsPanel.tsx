import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, Clock, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import {
  staffService,
  staffErrorMessage,
  type AssessmentInput,
  type AssessmentMode,
  type StaffAssessment,
  type StaffModule,
} from '@/services/staffService';
import {
  Badge,
  Card,
  EmptyState,
  Field,
  Modal,
  Notice,
  Spinner,
  Toggle,
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
} from '../ui';
import { MODE_LABEL, MODE_TONE } from '../format';

const MODE_DEFAULTS: Record<AssessmentMode, { durationMinutes: number; questionCount: number; hintsAllowed: boolean }> = {
  practice: { durationMinutes: 25, questionCount: 5, hintsAllowed: true },
  mock: { durationMinutes: 40, questionCount: 8, hintsAllowed: false },
  exam: { durationMinutes: 60, questionCount: 10, hintsAllowed: false },
};

type FormState = AssessmentInput & { id?: string };

function emptyForm(modules: StaffModule[]): FormState {
  return {
    courseId: modules[0]?.id || '',
    title: '',
    mode: 'practice',
    description: '',
    passMark: 50,
    published: false,
    ...MODE_DEFAULTS.practice,
  };
}

export default function AssessmentsPanel() {
  const [assessments, setAssessments] = useState<StaffAssessment[]>([]);
  const [modules, setModules] = useState<StaffModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<StaffAssessment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, mods] = await Promise.all([staffService.getAssessments(), staffService.getModules()]);
      setAssessments(list);
      setModules(mods);
    } catch (err) {
      setError(staffErrorMessage(err, 'Assessments could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assessments.filter((a) => {
      if (moduleFilter && a.course.id !== moduleFilter) return false;
      if (statusFilter === 'published' && !a.published) return false;
      if (statusFilter === 'draft' && a.published) return false;
      if (!q) return true;
      return [a.title, a.course.code || '', a.course.title || '', MODE_LABEL[a.mode]].some((t) => t.toLowerCase().includes(q));
    });
  }, [assessments, query, moduleFilter, statusFilter]);

  const replace = (updated: StaffAssessment) =>
    setAssessments((list) => {
      const exists = list.some((a) => a.id === updated.id);
      return exists ? list.map((a) => (a.id === updated.id ? updated : a)) : [updated, ...list];
    });

  const togglePublished = async (assessment: StaffAssessment) => {
    setBusyId(assessment.id);
    setNotice(null);
    try {
      const updated = await staffService.updateAssessment(assessment.id, { published: !assessment.published });
      replace(updated);
      setNotice({
        tone: 'success',
        text: updated.published
          ? `"${updated.title}" is now visible to ${updated.course.code} students.`
          : `"${updated.title}" is hidden from students (draft).`,
      });
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The status could not be changed.') });
    } finally {
      setBusyId(null);
    }
  };

  const openCreate = () => {
    setFormError(null);
    setForm(emptyForm(modules));
  };

  const openEdit = (a: StaffAssessment) => {
    setFormError(null);
    setForm({
      id: a.id,
      courseId: a.course.id,
      title: a.title,
      mode: a.mode,
      description: a.description,
      durationMinutes: a.durationMinutes,
      questionCount: a.questionCount,
      passMark: a.passMark,
      hintsAllowed: a.hintsAllowed,
      published: a.published,
    });
  };

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (form.title.trim().length < 3) {
      setFormError('Give the assessment a title of at least 3 characters.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const { id, courseId, ...fields } = form;
      const saved = id
        ? await staffService.updateAssessment(id, fields)
        : await staffService.createAssessment({ courseId, ...fields });
      replace(saved);
      setForm(null);
      setNotice({ tone: 'success', text: id ? `"${saved.title}" was updated.` : `"${saved.title}" was created${saved.published ? ' and published' : ' as a draft'}.` });
    } catch (err) {
      setFormError(staffErrorMessage(err, 'The assessment could not be saved.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setBusyId(toDelete.id);
    try {
      await staffService.deleteAssessment(toDelete.id);
      setAssessments((list) => list.filter((a) => a.id !== toDelete.id));
      setNotice({ tone: 'success', text: `"${toDelete.title}" was deleted.` });
      setToDelete(null);
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The assessment could not be deleted.') });
      setToDelete(null);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Spinner label="Loading assessments..." />;

  const selectedModule = modules.find((m) => m.id === form?.courseId);
  const bankForForm = form?.id ? assessments.find((a) => a.id === form.id)?.bankSize : selectedModule?.activeQuestions;
  const published = assessments.filter((a) => a.published).length;

  return (
    <div className="space-y-4">
      {error && <Notice tone="error" onRetry={load}>{error}</Notice>}
      {notice && <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}

      <Card bodyClassName="p-3 sm:p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title or module code"
              aria-label="Search assessments"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} aria-label="Filter by module" className={`${inputClass} lg:w-64`}>
            <option value="">All modules</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} · {m.title}
              </option>
            ))}
          </select>
          <div className="flex border border-slate-300 rounded-md overflow-hidden text-xs font-bold shrink-0" role="group" aria-label="Filter by status">
            {(['all', 'published', 'draft'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                aria-pressed={statusFilter === key}
                className={`px-3 py-2 capitalize cursor-pointer ${statusFilter === key ? 'bg-[#004D70] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
              >
                {key === 'all' ? `All (${assessments.length})` : key === 'published' ? `Published (${published})` : `Drafts (${assessments.length - published})`}
              </button>
            ))}
          </div>
          <button type="button" onClick={openCreate} disabled={!modules.length} className={`${primaryButton} shrink-0`}>
            <Plus className="w-3.5 h-3.5" /> New assessment
          </button>
        </div>
      </Card>

      <Card bodyClassName="p-0">
        {filtered.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={assessments.length ? 'No assessments match your filters' : 'No assessments yet'}
            action={!assessments.length && modules.length ? <button type="button" onClick={openCreate} className={primaryButton}><Plus className="w-3.5 h-3.5" /> Create the first one</button> : undefined}
          >
            {assessments.length ? 'Try another search or clear the filters.' : 'Create a practice, mock or final simulation for one of your modules.'}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left">
                  {['Assessment', 'Mode', 'Questions', 'Settings', 'Attempts', 'Visible to students', ''].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap text-[10px]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => {
                  const short = a.bankSize < a.questionCount;
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 min-w-[220px]">
                        <p className="font-bold text-slate-900">{a.title}</p>
                        <p className="text-[11px] text-slate-500">
                          <span className="font-mono font-bold text-[#004D70]">{a.course.code}</span> · {a.course.title}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={MODE_TONE[a.mode]}>{MODE_LABEL[a.mode]}</Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-bold text-slate-800 tabular-nums">{a.questionCount} per attempt</p>
                        <p className={`text-[11px] tabular-nums ${short ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                          {short && <AlertTriangle className="w-3 h-3 inline -mt-0.5 mr-0.5" />}
                          {a.bankSize} in bank
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        <p className="inline-flex items-center gap-1"><Clock className="w-3 h-3 text-slate-400" /> {a.durationMinutes} min</p>
                        <p className="text-[11px] text-slate-500">Pass {a.passMark}% · Hints {a.hintsAllowed || a.mode === 'practice' ? 'on' : 'off'}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-bold text-slate-800 tabular-nums">{a.attempts}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {a.liveSessions ? (
                            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1"><Users className="w-3 h-3" />{a.liveSessions} live</span>
                          ) : a.averageScore != null ? (
                            `avg ${a.averageScore}%`
                          ) : (
                            'none yet'
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={a.published}
                            aria-label={`${a.published ? 'Unpublish' : 'Publish'} ${a.title}`}
                            disabled={busyId === a.id}
                            onClick={() => void togglePublished(a)}
                            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${a.published ? 'bg-emerald-600' : 'bg-slate-300'}`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${a.published ? 'translate-x-4' : ''}`} />
                          </button>
                          <span className={`text-[11px] font-bold ${a.published ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {a.published ? 'Published' : 'Draft'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => openEdit(a)} className="p-1.5 rounded text-slate-500 hover:text-[#004D70] hover:bg-slate-100 cursor-pointer" aria-label={`Edit ${a.title}`} title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => setToDelete(a)} className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer" aria-label={`Delete ${a.title}`} title={a.attempts ? 'Has attempts: unpublish instead' : 'Delete'}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create / edit */}
      <Modal
        open={Boolean(form)}
        title={form?.id ? 'Edit assessment' : 'New assessment'}
        onClose={() => setForm(null)}
        footer={
          <>
            <button type="button" onClick={() => setForm(null)} className={secondaryButton}>Cancel</button>
            <button type="submit" form="assessment-form" disabled={saving} className={primaryButton}>
              {saving ? 'Saving...' : form?.id ? 'Save changes' : form?.published ? 'Create and publish' : 'Create draft'}
            </button>
          </>
        }
      >
        {form && (
          <form id="assessment-form" onSubmit={submitForm} className="space-y-4">
            {formError && <Notice tone="error">{formError}</Notice>}
            <Field label="Module" htmlFor="af-module" hint={form.id ? 'The module cannot be changed after creation.' : undefined}>
              <select
                id="af-module"
                value={form.courseId}
                disabled={Boolean(form.id)}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                className={inputClass}
              >
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} · {m.title} (Year {m.yearOfStudy})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Title" htmlFor="af-title">
              <input id="af-title" value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Week 6 revision quiz" className={inputClass} required />
            </Field>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-700">Mode</p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mode">
                {(['practice', 'mock', 'exam'] as AssessmentMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={form.mode === mode}
                    onClick={() =>
                      setForm({
                        ...form,
                        mode,
                        ...(form.id ? { hintsAllowed: MODE_DEFAULTS[mode].hintsAllowed } : MODE_DEFAULTS[mode]),
                      })
                    }
                    className={`p-2.5 rounded-md border text-left cursor-pointer transition-colors ${
                      form.mode === mode ? 'border-[#004D70] bg-[#004D70]/5 ring-1 ring-[#004D70]' : 'border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <span className="block text-xs font-bold text-slate-900">{MODE_LABEL[mode]}</span>
                    <span className="block text-[10px] text-slate-500 leading-snug mt-0.5">
                      {mode === 'practice' ? 'Hints, instant feedback' : mode === 'mock' ? 'Timed, no hints' : 'Exam-hall conditions'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <Field label="Instructions for students (optional)" htmlFor="af-desc">
              <textarea id="af-desc" rows={2} maxLength={600} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputClass} resize-y`} />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Duration (min)" htmlFor="af-dur">
                <input id="af-dur" type="number" min={5} max={300} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className={inputClass} required />
              </Field>
              <Field label="Questions" htmlFor="af-q">
                <input id="af-q" type="number" min={1} max={100} value={form.questionCount} onChange={(e) => setForm({ ...form, questionCount: Number(e.target.value) })} className={inputClass} required />
              </Field>
              <Field label="Pass mark (%)" htmlFor="af-pass">
                <input id="af-pass" type="number" min={1} max={100} value={form.passMark} onChange={(e) => setForm({ ...form, passMark: Number(e.target.value) })} className={inputClass} required />
              </Field>
            </div>
            {bankForForm !== undefined && bankForForm < form.questionCount && (
              <Notice tone="warning">
                The module's question bank has only {bankForForm} active question{bankForForm === 1 ? '' : 's'}, so attempts will contain {bankForForm || 'no'} questions.{' '}
                <Link to="/staff/dashboard/upload" className="font-bold underline">Add questions</Link>
              </Notice>
            )}
            <div className="space-y-3 pt-1 border-t border-slate-100">
              <Toggle
                label="Allow AI hints"
                description={form.mode === 'practice' ? 'Always on in practice mode.' : 'Socratic hints during this timed assessment.'}
                checked={form.mode === 'practice' || Boolean(form.hintsAllowed)}
                disabled={form.mode === 'practice'}
                onChange={(next) => setForm({ ...form, hintsAllowed: next })}
              />
              <Toggle
                label="Visible to students"
                description="Drafts stay hidden until you publish them."
                checked={Boolean(form.published)}
                onChange={(next) => setForm({ ...form, published: next })}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Delete */}
      <Modal
        open={Boolean(toDelete)}
        title="Delete assessment?"
        size="sm"
        onClose={() => setToDelete(null)}
        footer={
          <>
            <button type="button" onClick={() => setToDelete(null)} className={secondaryButton}>Cancel</button>
            {toDelete?.attempts ? (
              <button
                type="button"
                onClick={() => {
                  const target = toDelete;
                  setToDelete(null);
                  if (target.published) void togglePublished(target);
                }}
                className={primaryButton}
              >
                {toDelete.published ? 'Unpublish instead' : 'Close'}
              </button>
            ) : (
              <button type="button" onClick={() => void confirmDelete()} disabled={busyId === toDelete?.id} className={dangerButton}>
                Delete permanently
              </button>
            )}
          </>
        }
      >
        {toDelete && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {toDelete.attempts ? (
              <>
                <strong>{toDelete.title}</strong> has {toDelete.attempts} attempt{toDelete.attempts === 1 ? '' : 's'} on record. To protect students'
                results it cannot be deleted. {toDelete.published ? 'Unpublish it to hide it from students.' : 'It is already hidden from students.'}
              </>
            ) : (
              <>
                <strong>{toDelete.title}</strong> ({toDelete.course.code}) has no attempts and will be removed permanently.
              </>
            )}
          </p>
        )}
      </Modal>
    </div>
  );
}
