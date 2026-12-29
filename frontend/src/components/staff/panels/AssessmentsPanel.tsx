import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarClock,
  Camera,
  ClipboardCheck,
  Clock,
  Dumbbell,
  EyeOff,
  FilePen,
  GraduationCap,
  KeyRound,
  LayoutList,
  ListChecks,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  Timer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  staffService,
  staffErrorMessage,
  type AssessmentInput,
  type AssessmentMode,
  type BankQuestion,
  type BlueprintRule,
  type ResultsRelease,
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
import { MODE_LABEL, MODE_TONE, levelText } from '../format';
import AssessmentResults from './AssessmentResults';
import FormBuilder from './FormBuilder';

const KIND_LABEL = { quiz: 'Quiz', cat: 'CAT', exam: 'Online exam' } as const;

const MODE_DEFAULTS: Record<AssessmentMode, { durationMinutes: number; questionCount: number; hintsAllowed: boolean }> = {
  practice: { durationMinutes: 25, questionCount: 5, hintsAllowed: true },
  mock: { durationMinutes: 40, questionCount: 8, hintsAllowed: false },
  exam: { durationMinutes: 60, questionCount: 10, hintsAllowed: false },
};

type PaperKind = 'random' | 'blueprint' | 'fixed';
type FormTab = 'basics' | 'questions' | 'schedule' | 'results';
type FormState = AssessmentInput & { id?: string; paperKind: PaperKind };

const MODE_INFO: Record<AssessmentMode, { icon: typeof Dumbbell; text: string }> = {
  practice: { icon: Dumbbell, text: 'Hints and instant feedback' },
  mock: { icon: Timer, text: 'Timed, no hints' },
  exam: { icon: GraduationCap, text: 'Exam-hall conditions' },
};
const PAPER_INFO: Record<PaperKind, { icon: typeof Shuffle; label: string; text: string }> = {
  random: { icon: Shuffle, label: 'Random', text: 'Any questions from the bank' },
  blueprint: { icon: LayoutList, label: 'Blueprint', text: 'Same mix of topics for all' },
  fixed: { icon: ListChecks, label: 'Fixed paper', text: 'Exactly the questions you pick' },
};
const RELEASE_INFO: Record<ResultsRelease, { label: string; text: string }> = {
  immediate: { label: 'Straight after submitting', text: 'Written answers are marked by AI. Best for practice.' },
  after_marking: { label: 'After I mark written answers', text: 'AI suggests marks; you confirm them in Marking. Then students see results.' },
  manual: { label: 'When I release them', text: 'Everything stays hidden until you press "Release results".' },
};
const DURATION_PRESETS = [15, 30, 45, 60, 90, 120];
const COUNT_PRESETS = [5, 10, 20, 30, 50];
const TABS: Array<{ id: FormTab; label: string; icon: typeof BookOpen }> = [
  { id: 'basics', label: 'Basics', icon: BookOpen },
  { id: 'questions', label: 'Questions', icon: ListChecks },
  { id: 'schedule', label: 'Schedule & access', icon: CalendarClock },
  { id: 'results', label: 'Results', icon: ClipboardCheck },
];
const TAB_INTRO: Record<FormTab, { title: string; text: string }> = {
  basics: { title: 'Basics', text: 'Module, title, type and marking rules.' },
  questions: { title: 'Questions', text: 'How the paper is built for each student.' },
  schedule: { title: 'Schedule & access', text: 'When it opens, who can start and exam-room checks.' },
  results: { title: 'Results', text: 'When students see their marks.' },
};

function Chips({ values, current, suffix, onPick }: { values: number[]; current: number; suffix: string; onPick: (v: number) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onPick(v)}
          className={`px-2.5 py-1  text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
            current === v ? 'bg-ur-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-ur-primary-soft hover:text-ur-ink'
          }`}
        >
          {v}
          {suffix}
        </button>
      ))}
    </div>
  );
}

/** ISO -> value for <input type="datetime-local"> in the browser's time zone. */
function toLocalInput(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function randomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => alphabet[n % alphabet.length]).join('');
}

function emptyForm(modules: StaffModule[]): FormState {
  return {
    courseId: modules[0]?.id || '',
    title: '',
    mode: 'practice',
    description: '',
    passMark: 50,
    published: false,
    opensAt: null,
    closesAt: null,
    maxAttempts: 0,
    accessCode: '',
    questionMode: 'random',
    fixedQuestions: [],
    blueprint: [],
    shuffleQuestions: true,
    shuffleOptions: false,
    requireCamera: true,
    resultsRelease: 'immediate',
    paperKind: 'random',
    ...MODE_DEFAULTS.practice,
  };
}

/** Where an assessment is in its window, for the table. */
function windowState(a: StaffAssessment): { label: string; tone: 'slate' | 'green' | 'amber' } | null {
  const now = Date.now();
  if (a.opensAt && now < new Date(a.opensAt).getTime()) return { label: `Opens ${when(a.opensAt)}`, tone: 'amber' };
  if (a.closesAt && now >= new Date(a.closesAt).getTime()) return { label: `Closed ${when(a.closesAt)}`, tone: 'slate' };
  if (a.closesAt) return { label: `Open until ${when(a.closesAt)}`, tone: 'green' };
  return null;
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
  const [formTab, setFormTab] = useState<FormTab>('basics');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<StaffAssessment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resultsFor, setResultsFor] = useState<StaffAssessment | null>(null);
  const [building, setBuilding] = useState(false);
  // Bank of the module being edited (blueprint availability, fixed-paper picker).
  const [bank, setBank] = useState<{ courseId: string; questions: BankQuestion[] } | null>(null);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankQuery, setBankQuery] = useState('');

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

  const courseId = form?.courseId || '';
  const needsBank = Boolean(form) && formTab === 'questions' && form?.paperKind !== 'random';
  useEffect(() => {
    if (!needsBank || !courseId || bank?.courseId === courseId) return;
    let cancelled = false;
    setBankLoading(true);
    staffService
      .getQuestions(courseId, 'active')
      .then((data) => !cancelled && setBank({ courseId, questions: data.questions }))
      .catch((err) => !cancelled && setFormError(staffErrorMessage(err, 'The question bank could not be loaded.')))
      .finally(() => !cancelled && setBankLoading(false));
    return () => {
      cancelled = true;
    };
  }, [needsBank, courseId, bank?.courseId]);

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
    setFormTab('basics');
    setBankQuery('');
    setForm(emptyForm(modules));
  };

  const openEdit = (a: StaffAssessment) => {
    setFormError(null);
    setFormTab('basics');
    setBankQuery('');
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
      opensAt: a.opensAt,
      closesAt: a.closesAt,
      maxAttempts: a.maxAttempts,
      accessCode: a.accessCode,
      questionMode: a.questionMode,
      fixedQuestions: a.fixedQuestions,
      blueprint: a.blueprint,
      shuffleQuestions: a.shuffleQuestions,
      shuffleOptions: a.shuffleOptions,
      requireCamera: a.requireCamera,
      resultsRelease: a.resultsRelease,
      paperKind: a.questionMode === 'fixed' ? 'fixed' : a.blueprint.length ? 'blueprint' : 'random',
    });
  };

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (form.title.trim().length < 3) {
      setFormTab('basics');
      setFormError('Give the assessment a title of at least 3 characters.');
      return;
    }
    if (form.paperKind === 'fixed' && !form.fixedQuestions?.length) {
      setFormTab('questions');
      setFormError('Pick at least one question for the fixed paper.');
      return;
    }
    if (form.paperKind === 'blueprint' && !form.blueprint?.length) {
      setFormTab('questions');
      setFormError('Add at least one blueprint row, or choose Random.');
      return;
    }
    if (form.opensAt && form.closesAt && new Date(form.closesAt) <= new Date(form.opensAt)) {
      setFormTab('schedule');
      setFormError('The closing time must be after the opening time.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const { id, courseId: moduleId, paperKind, ...rest } = form;
      const fields: AssessmentInput = {
        ...rest,
        questionMode: paperKind === 'fixed' ? 'fixed' : 'random',
        blueprint: paperKind === 'blueprint' ? rest.blueprint : [],
        fixedQuestions: paperKind === 'fixed' ? rest.fixedQuestions : [],
      };
      const saved = id
        ? await staffService.updateAssessment(id, fields)
        : await staffService.createAssessment({ courseId: moduleId, ...fields });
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
  const bankQuestions = bank && bank.courseId === form?.courseId ? bank.questions : [];
  const paperCount = !form
    ? 0
    : form.paperKind === 'fixed'
      ? form.fixedQuestions?.length || 0
      : form.paperKind === 'blueprint'
        ? (form.blueprint || []).reduce((sum, r) => sum + (Number(r.count) || 0), 0)
        : form.questionCount;
  const tabSummary: Record<FormTab, string> = !form
    ? { basics: '', questions: '', schedule: '', results: '' }
    : {
        basics: `${MODE_LABEL[form.mode]} · ${form.durationMinutes} min · pass ${form.passMark}%`,
        questions: `${paperCount} question${paperCount === 1 ? '' : 's'} · ${PAPER_INFO[form.paperKind || 'random'].label}`,
        schedule: [
          form.maxAttempts ? `${form.maxAttempts} attempt${form.maxAttempts === 1 ? '' : 's'}` : 'Unlimited',
          form.accessCode ? 'code' : null,
          form.requireCamera ? 'camera on' : 'no camera',
        ].filter(Boolean).join(' · '),
        results: RELEASE_INFO[form.resultsRelease || 'immediate'].label,
      };
  const set = (patch: Partial<FormState>) => form && setForm({ ...form, ...patch });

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
          <div className="flex border border-slate-300 overflow-hidden text-xs font-bold shrink-0" role="group" aria-label="Filter by status">
            {(['all', 'published', 'draft'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                aria-pressed={statusFilter === key}
                className={`px-3 py-2 capitalize cursor-pointer ${statusFilter === key ? 'bg-ur-primary-dark text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
              >
                {key === 'all' ? `All (${assessments.length})` : key === 'published' ? `Published (${published})` : `Drafts (${assessments.length - published})`}
              </button>
            ))}
          </div>
          <button type="button" onClick={openCreate} disabled={!modules.length} className={`${secondaryButton} shrink-0`} title="Build from the question bank">
            <Plus className="w-3.5 h-3.5" /> From question bank
          </button>
          <button type="button" onClick={() => setBuilding(true)} disabled={!modules.length} className={`${primaryButton} shrink-0`}>
            <Plus className="w-3.5 h-3.5" /> New quiz, CAT or exam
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
                  const short = a.questionMode !== 'fixed' && a.bankSize < a.paperSize;
                  const win = windowState(a);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 min-w-[240px]">
                        <p className="font-bold text-slate-900">{a.title}</p>
                        <p className="text-[11px] text-slate-500">
                          <span className="font-mono font-bold text-ur-primary-dark">{a.course.code}</span> · {a.course.title}
                        </p>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {win && <Badge tone={win.tone}><CalendarClock className="w-3 h-3" />{win.label}</Badge>}
                          {a.accessCode && <Badge tone="slate"><KeyRound className="w-3 h-3" />Code</Badge>}
                          {!a.requireCamera && <Badge tone="slate"><Camera className="w-3 h-3" />No camera</Badge>}
                          {a.toMark > 0 && <Badge tone="amber"><Pencil className="w-3 h-3" />{a.toMark} to mark</Badge>}
                          {a.heldResults > 0 && <Badge tone="slate"><EyeOff className="w-3 h-3" />{a.heldResults} held</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={MODE_TONE[a.mode]}>{a.kind ? KIND_LABEL[a.kind] : MODE_LABEL[a.mode]}</Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-bold text-slate-800 tabular-nums">{a.paperSize} per attempt</p>
                        <p className={`text-[11px] tabular-nums ${short ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                          {short && <AlertTriangle className="w-3 h-3 inline -mt-0.5 mr-0.5" />}
                          {a.questionMode === 'fixed' ? 'Fixed paper' : a.blueprint.length ? 'Blueprint' : 'Random'} · {a.bankSize} in bank
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        <p className="inline-flex items-center gap-1"><Clock className="w-3 h-3 text-slate-400" /> {a.durationMinutes} min</p>
                        <p className="text-[11px] text-slate-500">
                          Pass {a.passMark}% · {a.maxAttempts ? `${a.maxAttempts} attempt${a.maxAttempts === 1 ? '' : 's'}` : 'Unlimited'}
                        </p>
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
                            className={`relative w-9 h-5  transition-colors cursor-pointer disabled:opacity-50 ${a.published ? 'bg-emerald-600' : 'bg-slate-300'}`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white   transition-transform ${a.published ? 'translate-x-4' : ''}`} />
                          </button>
                          <span className={`text-[11px] font-bold ${a.published ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {a.published ? 'Published' : 'Draft'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => setResultsFor(a)} className="p-1.5 text-slate-500 hover:text-ur-ink hover:bg-ur-primary-soft cursor-pointer" aria-label={`Results and analysis for ${a.title}`} title="Results and analysis">
                            <BarChart3 className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => openEdit(a)} className="p-1.5 text-slate-500 hover:text-ur-primary-dark hover:bg-slate-100 cursor-pointer" aria-label={`Edit ${a.title}`} title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => setToDelete(a)} className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer" aria-label={`Delete ${a.title}`} title={a.attempts ? 'Has attempts: unpublish instead' : 'Delete'}>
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
        size="xl"
        bare
        title={form?.id ? 'Edit assessment' : 'New assessment'}
        onClose={() => setForm(null)}
        footer={
          <>
            <span className="mr-auto text-[12px] text-slate-500 tabular-nums hidden sm:inline">
              {paperCount} question{paperCount === 1 ? '' : 's'} · {form?.durationMinutes} min · pass {form?.passMark}%
            </span>
            <button type="button" onClick={() => setForm(null)} className={secondaryButton}>Cancel</button>
            <button type="submit" form="assessment-form" disabled={saving} className={primaryButton}>
              {saving ? 'Saving...' : form?.id ? 'Save changes' : form?.published ? 'Create and publish' : 'Create draft'}
            </button>
          </>
        }
      >
        {form && (
          <form id="assessment-form" onSubmit={submitForm} className="flex flex-col sm:flex-row min-h-0 flex-1">
            <nav
              className="sm:w-60 shrink-0 bg-ur-bg border-b sm:border-b-0 sm:border-r border-ur-border flex sm:flex-col overflow-x-auto sm:overflow-visible"
              role="tablist"
              aria-label="Assessment settings"
            >
              {TABS.map(({ id, label, icon: Icon }, index) => {
                const active = formTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFormTab(id)}
                    className={`group flex items-start gap-3 px-4 py-3.5 text-left whitespace-nowrap sm:whitespace-normal border-b-2 sm:border-b-0 sm:border-l-4 cursor-pointer transition-colors ${
                      active ? 'bg-white border-ur-primary' : 'border-transparent hover:bg-white/70'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 shrink-0 grid place-items-center text-[12px] font-extrabold tabular-nums ${
                        active ? 'bg-ur-primary text-white' : 'bg-white border border-ur-border text-slate-500 group-hover:text-ur-ink'
                      }`}
                      aria-hidden
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={`flex items-center gap-1.5 text-[13px] font-bold ${active ? 'text-ur-primary-dark' : 'text-slate-700'}`}>
                        <Icon className="w-3.5 h-3.5" /> {label}
                      </span>
                      <span className="hidden sm:block mt-0.5 text-[11px] text-slate-500 leading-snug truncate">{tabSummary[id]}</span>
                    </span>
                  </button>
                );
              })}
              <div className="hidden sm:block mt-auto px-4 py-4 border-t border-ur-border text-[11px] text-slate-500">
                <span className={`inline-flex items-center gap-1.5 font-bold ${form.published ? 'text-emerald-700' : 'text-slate-600'}`}>
                  <span className={`w-2 h-2 ${form.published ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden />
                  {form.published ? 'Visible to students' : 'Draft, hidden from students'}
                </span>
              </div>
            </nav>

            <div className="flex-1 min-w-0 overflow-y-auto p-6 space-y-5">
            <header className="pb-3 border-b border-slate-100">
              <h3 className="text-[15px] font-extrabold text-ur-primary-dark">{TAB_INTRO[formTab].title}</h3>
              <p className="text-[12px] text-slate-500 mt-0.5">{TAB_INTRO[formTab].text}</p>
            </header>

            {formError && <Notice tone="error">{formError}</Notice>}

            {formTab === 'basics' && (
              <>
                <Field label="Module" htmlFor="af-module" hint={form.id ? 'The module cannot be changed after creation.' : undefined}>
                  <select
                    id="af-module"
                    value={form.courseId}
                    disabled={Boolean(form.id)}
                    onChange={(e) => set({ courseId: e.target.value, fixedQuestions: [], blueprint: [] })}
                    className={inputClass}
                  >
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} · {m.title} ({levelText(m.yearOfStudy)})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Title" htmlFor="af-title">
                  <input id="af-title" value={form.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. CAT 1, Semester exam" className={inputClass} required />
                </Field>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-700">Type</p>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mode">
                    {(['practice', 'mock', 'exam'] as AssessmentMode[]).map((mode) => {
                      const Icon = MODE_INFO[mode].icon;
                      return (
                        <button
                          key={mode}
                          type="button"
                          role="radio"
                          aria-checked={form.mode === mode}
                          onClick={() =>
                            set({
                              mode,
                              ...(form.id ? { hintsAllowed: MODE_DEFAULTS[mode].hintsAllowed } : MODE_DEFAULTS[mode]),
                              ...(!form.id && mode === 'exam' ? { resultsRelease: 'after_marking' as const, maxAttempts: 1, shuffleOptions: true } : {}),
                              ...(!form.id && mode !== 'exam' ? { resultsRelease: 'immediate' as const, maxAttempts: 0 } : {}),
                            })
                          }
                          className={`p-3.5  border-[1.5px] text-left cursor-pointer transition-colors ${
                            form.mode === mode ? 'border-ur-primary bg-ur-primary-soft' : 'border-slate-200 hover:border-ur-primary/50'
                          }`}
                        >
                          <Icon className={`w-6 h-6 ${form.mode === mode ? 'text-ur-ink' : 'text-slate-400'}`} strokeWidth={1.7} />
                          <span className="mt-2 block text-sm font-bold text-slate-900">{MODE_LABEL[mode]}</span>
                          <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">{MODE_INFO[mode].text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Field label="Instructions for students (optional)" htmlFor="af-desc">
                  <textarea id="af-desc" rows={2} maxLength={600} value={form.description} onChange={(e) => set({ description: e.target.value })} className={`${inputClass} resize-y`} />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Duration (min)" htmlFor="af-dur">
                    <input id="af-dur" type="number" min={5} max={300} value={form.durationMinutes} onChange={(e) => set({ durationMinutes: Number(e.target.value) })} className={inputClass} required />
                    <Chips values={DURATION_PRESETS} current={form.durationMinutes} suffix="m" onPick={(v) => set({ durationMinutes: v })} />
                  </Field>
                  <Field label="Pass mark (%)" htmlFor="af-pass">
                    <input id="af-pass" type="number" min={1} max={100} value={form.passMark} onChange={(e) => set({ passMark: Number(e.target.value) })} className={inputClass} required />
                    <Chips values={[40, 50, 60, 70]} current={form.passMark} suffix="%" onPick={(v) => set({ passMark: v })} />
                  </Field>
                </div>
                <div className="space-y-3 pt-1 border-t border-slate-100">
                  <Toggle
                    label="Allow AI hints"
                    description={form.mode === 'practice' ? 'Always on in practice mode.' : 'Socratic hints during this timed assessment.'}
                    checked={form.mode === 'practice' || Boolean(form.hintsAllowed)}
                    disabled={form.mode === 'practice'}
                    onChange={(next) => set({ hintsAllowed: next })}
                  />
                  <Toggle
                    label="Visible to students"
                    description="Drafts stay hidden until you publish them."
                    checked={Boolean(form.published)}
                    onChange={(next) => set({ published: next })}
                  />
                </div>
              </>
            )}

            {formTab === 'questions' && (
              <>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="How questions are chosen">
                  {(['random', 'blueprint', 'fixed'] as PaperKind[]).map((kind) => {
                    const { icon: Icon, label, text } = PAPER_INFO[kind];
                    return (
                      <button
                        key={kind}
                        type="button"
                        role="radio"
                        aria-checked={form.paperKind === kind}
                        onClick={() => set({ paperKind: kind })}
                        className={`p-3.5  border-[1.5px] text-left cursor-pointer transition-colors ${
                          form.paperKind === kind ? 'border-ur-primary bg-ur-primary-soft' : 'border-slate-200 hover:border-ur-primary/50'
                        }`}
                      >
                        <Icon className={`w-6 h-6 ${form.paperKind === kind ? 'text-ur-ink' : 'text-slate-400'}`} strokeWidth={1.7} />
                        <span className="mt-2 block text-sm font-bold text-slate-900">{label}</span>
                        <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">{text}</span>
                      </button>
                    );
                  })}
                </div>

                {form.paperKind === 'random' && (
                  <>
                    <Field label="Questions per attempt" htmlFor="af-q">
                      <input id="af-q" type="number" min={1} max={100} value={form.questionCount} onChange={(e) => set({ questionCount: Number(e.target.value) })} className={inputClass} required />
                      <Chips values={COUNT_PRESETS} current={form.questionCount} suffix="" onPick={(v) => set({ questionCount: v })} />
                    </Field>
                    {bankForForm !== undefined && bankForForm < form.questionCount && (
                      <Notice tone="warning">
                        Only {bankForForm} active question{bankForForm === 1 ? '' : 's'} in this module's bank.{' '}
                        <Link to="/staff/dashboard/upload" className="font-bold underline inline-flex items-center gap-1"><FilePen className="w-3.5 h-3.5" />Add more in the Paper editor</Link>
                      </Notice>
                    )}
                  </>
                )}

                {form.paperKind !== 'random' && bankLoading && <Spinner label="Loading the question bank..." />}

                {form.paperKind === 'blueprint' && !bankLoading && (
                  <BlueprintEditor
                    rules={form.blueprint || []}
                    topics={selectedModule?.topics || []}
                    bank={bankQuestions}
                    onChange={(blueprint) => set({ blueprint })}
                  />
                )}

                {form.paperKind === 'fixed' && !bankLoading && (
                  <FixedPaperPicker
                    selected={form.fixedQuestions || []}
                    bank={bankQuestions}
                    query={bankQuery}
                    onQuery={setBankQuery}
                    onChange={(fixedQuestions) => set({ fixedQuestions })}
                  />
                )}

                <div className="space-y-3 pt-1 border-t border-slate-100">
                  {form.paperKind === 'fixed' && (
                    <Toggle
                      label="Shuffle question order"
                      description="Off: everyone gets your order."
                      checked={form.shuffleQuestions !== false}
                      onChange={(next) => set({ shuffleQuestions: next })}
                    />
                  )}
                  <Toggle
                    label="Shuffle answer options"
                    description="Neighbours see choices in a different order."
                    checked={Boolean(form.shuffleOptions)}
                    onChange={(next) => set({ shuffleOptions: next })}
                  />
                </div>
              </>
            )}

            {formTab === 'schedule' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Opens" htmlFor="af-open" hint="Empty: open as soon as it is published.">
                    <input id="af-open" type="datetime-local" value={toLocalInput(form.opensAt)} onChange={(e) => set({ opensAt: fromLocalInput(e.target.value) })} className={inputClass} />
                  </Field>
                  <Field label="Closes" htmlFor="af-close" hint="Attempts still running stop at this time.">
                    <input id="af-close" type="datetime-local" value={toLocalInput(form.closesAt)} onChange={(e) => set({ closesAt: fromLocalInput(e.target.value) })} className={inputClass} />
                  </Field>
                </div>
                <Field label="Attempts per student" htmlFor="af-attempts">
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 1, 2, 3, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => set({ maxAttempts: n })}
                        className={`px-3 py-1.5  text-xs font-semibold cursor-pointer border ${
                          form.maxAttempts === n ? 'bg-ur-primary text-white border-ur-primary' : 'bg-white text-slate-700 border-slate-200 hover:border-ur-primary/50'
                        }`}
                      >
                        {n === 0 ? 'Unlimited' : n}
                      </button>
                    ))}
                  </div>
                </Field>
                <p className="pt-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Exam room</p>
                <Field label="Access code" htmlFor="af-code" hint="Read it out in the exam room. Students cannot start without it.">
                  <div className="flex gap-2">
                    <input
                      id="af-code"
                      value={form.accessCode}
                      maxLength={20}
                      onChange={(e) => set({ accessCode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })}
                      placeholder="None"
                      className={`${inputClass} font-mono tracking-[0.2em]`}
                    />
                    <button type="button" onClick={() => set({ accessCode: randomCode() })} className={`${secondaryButton} shrink-0`}>
                      <RefreshCw className="w-3.5 h-3.5" /> Generate
                    </button>
                    {form.accessCode && (
                      <button type="button" onClick={() => set({ accessCode: '' })} className={`${secondaryButton} shrink-0`} aria-label="Remove access code">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </Field>
                <Toggle
                  label="Require camera"
                  description="Students turn their camera on before the clock starts. The browser checks for a face, a second face or a covered camera and logs it for invigilators. No video is recorded or sent."
                  checked={Boolean(form.requireCamera)}
                  onChange={(next) => set({ requireCamera: next })}
                />
                <p className="text-[12px] text-slate-500">
                  Students with extra time (set in <Link to="/staff/dashboard/students" className="font-semibold text-ur-ink underline">Students</Link>) get it automatically.
                </p>
              </>
            )}

            {formTab === 'results' && (
              <div className="space-y-2" role="radiogroup" aria-label="When students see results">
                <p className="text-xs font-bold text-slate-700">Students see their marks</p>
                {(Object.keys(RELEASE_INFO) as ResultsRelease[]).map((key) => (
                  <label
                    key={key}
                    className={`flex items-start gap-3 p-3.5  border-[1.5px] cursor-pointer transition-colors ${
                      form.resultsRelease === key ? 'border-ur-primary bg-ur-primary-soft' : 'border-slate-200 hover:border-ur-primary/50'
                    }`}
                  >
                    <input type="radio" name="release" checked={form.resultsRelease === key} onChange={() => set({ resultsRelease: key })} className="mt-1 accent-ur-primary" />
                    <span>
                      <span className="block text-sm font-bold text-slate-900">{RELEASE_INFO[key].label}</span>
                      <span className="block text-[12px] text-slate-500 leading-snug">{RELEASE_INFO[key].text}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            </div>
          </form>
        )}
      </Modal>

      {building && (
        <FormBuilder
          modules={modules}
          onClose={() => setBuilding(false)}
          onCreated={(created) => {
            setBuilding(false);
            setNotice({
              tone: 'success',
              text: `"${created.title}" was created${created.published ? ' and published' : ' as a draft'} with ${created.paperSize} questions.`,
            });
            void load();
          }}
        />
      )}

      {resultsFor && (
        <AssessmentResults
          assessment={resultsFor}
          onClose={() => setResultsFor(null)}
          onReleased={() => void load()}
        />
      )}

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

// ---------------------------------------------------------------------------
// Blueprint: N questions per topic and difficulty
// ---------------------------------------------------------------------------
function BlueprintEditor({
  rules,
  topics,
  bank,
  onChange,
}: {
  rules: BlueprintRule[];
  topics: Array<{ key: string; title: string }>;
  bank: BankQuestion[];
  onChange: (rules: BlueprintRule[]) => void;
}) {
  const available = (rule: BlueprintRule) =>
    bank.filter((q) => (!rule.topic || q.topic === rule.topic) && (!rule.difficulty || q.difficulty === rule.difficulty)).length;
  const update = (index: number, patch: Partial<BlueprintRule>) => onChange(rules.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const total = rules.reduce((sum, r) => sum + (Number(r.count) || 0), 0);
  const marks = (rule: BlueprintRule) => {
    const pool = bank.filter((q) => (!rule.topic || q.topic === rule.topic) && (!rule.difficulty || q.difficulty === rule.difficulty));
    return pool.length ? (pool.reduce((s, q) => s + q.marks, 0) / pool.length) * rule.count : 0;
  };

  return (
    <div className="space-y-2">
      <p className="text-[12px] text-slate-500">Every student gets the same number of questions from each row, picked at random.</p>
      {rules.length > 0 && (
        <div className="border border-slate-200 divide-y divide-slate-100">
          {rules.map((rule, index) => {
            const have = available(rule);
            const short = have < rule.count;
            return (
              <div key={index} className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5">
                <select value={rule.topic} onChange={(e) => update(index, { topic: e.target.value })} className={`${inputClass} sm:flex-1`} aria-label="Topic">
                  <option value="">Any topic</option>
                  {topics.map((t) => (
                    <option key={t.key} value={t.key}>{t.title}</option>
                  ))}
                </select>
                <select value={rule.difficulty} onChange={(e) => update(index, { difficulty: e.target.value as BlueprintRule['difficulty'] })} className={`${inputClass} sm:w-32`} aria-label="Difficulty">
                  <option value="">Any level</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={rule.count}
                  onChange={(e) => update(index, { count: Math.max(1, Number(e.target.value) || 1) })}
                  className={`${inputClass} w-20`}
                  aria-label="Number of questions"
                />
                <span className={`text-[11px] w-24 tabular-nums ${short ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
                  {short && <AlertTriangle className="w-3 h-3 inline -mt-0.5 mr-0.5" />}of {have} in bank
                </span>
                <button type="button" onClick={() => onChange(rules.filter((_, i) => i !== index))} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" aria-label="Remove row">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onChange([...rules, { topic: '', difficulty: '', count: 5 }])} className={secondaryButton}>
          <Plus className="w-3.5 h-3.5" /> Add row
        </button>
        {rules.length > 0 && (
          <span className="text-[12px] text-slate-600 tabular-nums">
            {total} questions · about {Math.round(rules.reduce((s, r) => s + marks(r), 0))} marks
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Fixed paper: pick exact questions, in order
// ---------------------------------------------------------------------------
function FixedPaperPicker({
  selected,
  bank,
  query,
  onQuery,
  onChange,
}: {
  selected: string[];
  bank: BankQuestion[];
  query: string;
  onQuery: (q: string) => void;
  onChange: (ids: string[]) => void;
}) {
  const chosen = new Set(selected);
  const q = query.trim().toLowerCase();
  const shown = bank.filter((item) => !q || item.prompt.toLowerCase().includes(q) || item.topicTitle.toLowerCase().includes(q));
  const marks = bank.filter((item) => chosen.has(item.id)).reduce((sum, item) => sum + item.marks, 0);
  const toggle = (id: string) => onChange(chosen.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const missing = selected.filter((id) => !bank.some((item) => item.id === id)).length;

  if (!bank.length) {
    return (
      <Notice tone="warning">
        This module has no active questions yet.{' '}
        <Link to="/staff/dashboard/upload" className="font-bold underline">Add them in the Question Bank</Link>
      </Notice>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search questions or topics" className={`${inputClass} pl-9`} aria-label="Search questions" />
        </div>
        <button
          type="button"
          onClick={() => onChange([...selected, ...shown.map((item) => item.id).filter((id) => !chosen.has(id))])}
          className={`${secondaryButton} shrink-0`}
        >
          Add all shown
        </button>
        {selected.length > 0 && (
          <button type="button" onClick={() => onChange([])} className={`${secondaryButton} shrink-0`}>Clear</button>
        )}
      </div>
      <p className="text-[12px] text-slate-600 tabular-nums">
        <strong className="text-ur-navy">{selected.length}</strong> selected · {marks} marks
        {missing > 0 && <span className="text-amber-700"> · {missing} no longer in the bank</span>}
      </p>
      <ul className="max-h-72 overflow-y-auto border border-slate-200 divide-y divide-slate-100">
        {shown.map((item) => {
          const position = selected.indexOf(item.id);
          return (
            <li key={item.id}>
              <label className={`flex items-start gap-3 px-3 py-2.5 cursor-pointer ${position >= 0 ? 'bg-ur-primary-soft/60' : 'hover:bg-slate-50'}`}>
                <input type="checkbox" checked={position >= 0} onChange={() => toggle(item.id)} className="mt-1 accent-ur-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] text-slate-800 line-clamp-2">{item.prompt}</span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    {item.topicTitle} · {item.type.toUpperCase()} · {item.difficulty} · {item.marks} mark{item.marks === 1 ? '' : 's'}
                  </span>
                </span>
                {position >= 0 && <span className="text-[11px] font-bold text-ur-ink tabular-nums shrink-0">Q{position + 1}</span>}
              </label>
            </li>
          );
        })}
        {!shown.length && <li className="px-3 py-6 text-center text-[13px] text-slate-500">No questions match.</li>}
      </ul>
    </div>
  );
}
