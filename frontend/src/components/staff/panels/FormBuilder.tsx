import { useEffect, useMemo, useState } from 'react';
import {
  AlignLeft,
  Check,
  CircleDot,
  ClipboardList,
  Copy,
  GraduationCap,
  ListChecks,
  Loader2,
  Plus,
  Settings2,
  Text,
  Trash2,
  X,
} from 'lucide-react';
import {
  staffErrorMessage,
  staffService,
  type AssessmentKind,
  type AssessmentMode,
  type ResultsRelease,
  type StaffAssessment,
  type StaffModule,
} from '@/services/staffService';
import { Notice, Toggle, inputClass, primaryButton, secondaryButton } from '../ui';

// Google Forms-style builder for a quiz, CAT or online exam: write the
// questions on cards, mark the right answer on each, pick the settings, then
// save. The questions go to the module's bank and the assessment uses exactly
// those questions (a fixed paper).

type QType = 'mcq' | 'truefalse' | 'short' | 'essay';
type Kind = Exclude<AssessmentKind, ''>;

interface FormQuestion {
  uid: number;
  type: QType;
  prompt: string;
  options: string[];
  /** mcq: index of the correct option; truefalse: 'true' | 'false'. */
  correct: string;
  answerKey: string;
  marks: number;
  topic: string;
  explanation: string;
}

interface FormMeta {
  kind: Kind;
  title: string;
  description: string;
  moduleId: string;
  durationMinutes: number;
  passMark: number;
  opensAt: string;
  closesAt: string;
  maxAttempts: number;
  accessCode: string;
  requireCamera: boolean;
  resultsRelease: ResultsRelease;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
}

const KINDS: Record<Kind, { label: string; text: string; icon: typeof ListChecks; mode: AssessmentMode; preset: Partial<FormMeta> }> = {
  quiz: {
    label: 'Quiz',
    text: 'Short check, marks straight away',
    icon: ListChecks,
    mode: 'mock',
    preset: { durationMinutes: 20, maxAttempts: 1, resultsRelease: 'immediate', requireCamera: false, shuffleQuestions: false, shuffleOptions: false },
  },
  cat: {
    label: 'CAT',
    text: 'Continuous assessment test',
    icon: ClipboardList,
    mode: 'exam',
    preset: { durationMinutes: 45, maxAttempts: 1, resultsRelease: 'after_marking', requireCamera: true, shuffleQuestions: true, shuffleOptions: true },
  },
  exam: {
    label: 'Online exam',
    text: 'Exam-hall conditions',
    icon: GraduationCap,
    mode: 'exam',
    preset: { durationMinutes: 120, maxAttempts: 1, resultsRelease: 'after_marking', requireCamera: true, shuffleQuestions: true, shuffleOptions: true },
  },
};

const TYPES: Record<QType, { label: string; icon: typeof ListChecks }> = {
  mcq: { label: 'Multiple choice', icon: CircleDot },
  truefalse: { label: 'True / false', icon: ListChecks },
  short: { label: 'Short answer', icon: Text },
  essay: { label: 'Paragraph', icon: AlignLeft },
};

const RELEASE: Record<ResultsRelease, string> = {
  immediate: 'Straight after submitting',
  after_marking: 'After I check the marking',
  manual: 'When I release them',
};

const DRAFT_KEY = 'form-builder-draft';
const letter = (i: number) => String.fromCharCode(65 + i);
let uidSeed = Date.now();
const nextUid = () => ++uidSeed;

function blankQuestion(type: QType, topic: string): FormQuestion {
  return {
    uid: nextUid(),
    type,
    prompt: '',
    options: type === 'mcq' ? ['', '', '', ''] : [],
    correct: '',
    answerKey: '',
    marks: type === 'essay' ? 10 : type === 'short' ? 4 : 1,
    topic,
    explanation: '',
  };
}

/** Same rules as the server, so problems show on the card. */
function problemOf(q: FormQuestion): string {
  if (q.prompt.trim().length < 5) return 'Write the question (at least 5 characters).';
  if (!(q.marks > 0 && q.marks <= 100)) return 'Marks must be between 0.5 and 100.';
  if (q.type === 'mcq') {
    if (q.options.filter((o) => o.trim()).length < 2) return 'Add at least two options.';
    if (q.correct === '' || !q.options[Number(q.correct)]?.trim()) return 'Mark the correct option.';
  }
  if (q.type === 'truefalse' && !['true', 'false'].includes(q.correct)) return 'Choose True or False as the answer.';
  if ((q.type === 'short' || q.type === 'essay') && q.answerKey.trim().length < 10) return 'Write the answer key (at least 10 characters).';
  return '';
}

function toPayload(q: FormQuestion, fallbackTopic: string) {
  const base = { type: q.type, prompt: q.prompt.trim(), marks: q.marks, difficulty: 'medium', topic: q.topic || fallbackTopic, explanation: q.explanation.trim() };
  if (q.type === 'mcq') {
    const kept = q.options.map((text, index) => ({ text: text.trim(), index })).filter((o) => o.text);
    const at = kept.findIndex((o) => o.index === Number(q.correct));
    return { ...base, options: kept.map((o) => o.text), correctAnswer: letter(at) };
  }
  if (q.type === 'truefalse') return { ...base, correctAnswer: q.correct };
  return { ...base, modelAnswer: q.answerKey.trim() };
}

function loadDraft(): { meta: FormMeta; questions: FormQuestion[] } | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function FormBuilder({
  modules,
  onClose,
  onCreated,
}: {
  modules: StaffModule[];
  onClose: () => void;
  onCreated: (assessment: StaffAssessment) => void;
}) {
  const draft = useMemo(loadDraft, []);
  const [meta, setMeta] = useState<FormMeta>(
    () =>
      (draft?.meta && modules.some((m) => m.id === draft.meta.moduleId) ? draft.meta : null) || {
        kind: 'quiz',
        title: '',
        description: '',
        moduleId: modules[0]?.id || '',
        passMark: 50,
        opensAt: '',
        closesAt: '',
        accessCode: '',
        ...(KINDS.quiz.preset as Required<Pick<FormMeta, 'durationMinutes' | 'maxAttempts' | 'resultsRelease' | 'requireCamera' | 'shuffleQuestions' | 'shuffleOptions'>>),
      }
  );
  const module = modules.find((m) => m.id === meta.moduleId) || modules[0];
  const topics = module?.topics || [];
  const defaultTopic = topics[0]?.title || 'General';
  const [questions, setQuestions] = useState<FormQuestion[]>(() => (draft?.questions?.length ? draft.questions : [blankQuestion('mcq', defaultTopic)]));
  const [active, setActive] = useState<number | null>(questions[0]?.uid ?? null);
  const [tab, setTab] = useState<'questions' | 'settings'>('questions');
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState<'' | 'draft' | 'publish'>('');
  const [error, setError] = useState('');

  // Keep a copy on this device so nothing is lost on a refresh.
  useEffect(() => {
    const timer = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify({ meta, questions })), 400);
    return () => clearTimeout(timer);
  }, [meta, questions]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const set = (patch: Partial<FormMeta>) => setMeta((m) => ({ ...m, ...patch }));
  const chooseKind = (kind: Kind) => set({ kind, ...KINDS[kind].preset });
  const update = (uid: number, patch: Partial<FormQuestion>) => setQuestions((list) => list.map((q) => (q.uid === uid ? { ...q, ...patch } : q)));

  const add = (type: QType) => {
    const q = blankQuestion(type, defaultTopic);
    setQuestions((list) => [...list, q]);
    setActive(q.uid);
    setTab('questions');
    requestAnimationFrame(() => document.getElementById(`q-${q.uid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };
  const duplicate = (q: FormQuestion) => {
    const copy = { ...q, uid: nextUid(), options: [...q.options] };
    setQuestions((list) => {
      const i = list.findIndex((x) => x.uid === q.uid);
      return [...list.slice(0, i + 1), copy, ...list.slice(i + 1)];
    });
    setActive(copy.uid);
  };
  const remove = (uid: number) => setQuestions((list) => (list.length > 1 ? list.filter((q) => q.uid !== uid) : list));

  const problems = questions.map(problemOf);
  const toFix = problems.filter(Boolean).length;
  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  const kindInfo = KINDS[meta.kind];
  const formProblem = !module ? 'Add a module first.' : meta.title.trim().length < 3 ? 'Give it a title (at least 3 characters).' : toFix ? `${toFix} question${toFix === 1 ? '' : 's'} need fixing.` : '';

  const save = async (publish: boolean) => {
    setShowErrors(true);
    setError('');
    if (formProblem) {
      setError(formProblem);
      if (toFix) {
        const first = questions[problems.findIndex(Boolean)];
        setTab('questions');
        setActive(first.uid);
        requestAnimationFrame(() => document.getElementById(`q-${first.uid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      }
      return;
    }
    setBusy(publish ? 'publish' : 'draft');
    try {
      const imported = await staffService.importQuestions(module.id, questions.map((q) => toPayload(q, defaultTopic)));
      const created = await staffService.createAssessment({
        courseId: module.id,
        title: meta.title.trim(),
        kind: meta.kind,
        mode: kindInfo.mode,
        description: meta.description.trim(),
        durationMinutes: meta.durationMinutes,
        questionCount: imported.ids.length,
        passMark: meta.passMark,
        hintsAllowed: false,
        published: publish,
        opensAt: meta.opensAt ? new Date(meta.opensAt).toISOString() : null,
        closesAt: meta.closesAt ? new Date(meta.closesAt).toISOString() : null,
        maxAttempts: meta.maxAttempts,
        accessCode: meta.accessCode,
        questionMode: 'fixed',
        fixedQuestions: imported.ids,
        shuffleQuestions: meta.shuffleQuestions,
        shuffleOptions: meta.shuffleOptions,
        requireCamera: meta.requireCamera,
        resultsRelease: meta.resultsRelease,
      });
      localStorage.removeItem(DRAFT_KEY);
      onCreated(created);
    } catch (err) {
      setError(staffErrorMessage(err, 'It could not be saved. Your work is still here; try again.'));
    } finally {
      setBusy('');
    }
  };

  const discard = () => {
    if (!window.confirm('Discard this form? The questions you wrote will be lost.')) return;
    localStorage.removeItem(DRAFT_KEY);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#EEF2F6]" role="dialog" aria-modal="true" aria-label="Create a quiz, CAT or exam">
      {/* Top bar */}
      <header className="shrink-0 bg-white border-b border-slate-200">
        <div className="h-14 px-3 sm:px-5 flex items-center gap-3">
          <button type="button" onClick={onClose} className="p-2 text-slate-600 hover:bg-slate-100 cursor-pointer" aria-label="Close (your work is kept)">
            <X className="w-5 h-5" />
          </button>
          <kindInfo.icon className="w-5 h-5 text-ur-primary shrink-0" />
          <p className="min-w-0 truncate text-[15px] font-bold text-slate-900">{meta.title.trim() || `Untitled ${kindInfo.label.toLowerCase()}`}</p>
          <span className="hidden md:inline text-[12px] text-slate-500 tabular-nums whitespace-nowrap">
            · {questions.length} question{questions.length === 1 ? '' : 's'} · {totalMarks} mark{totalMarks === 1 ? '' : 's'}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={() => void save(false)} disabled={Boolean(busy)} className={`${secondaryButton} hidden sm:inline-flex`}>
              {busy === 'draft' && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save draft
            </button>
            <button type="button" onClick={() => void save(true)} disabled={Boolean(busy)} className={primaryButton}>
              {busy === 'publish' && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Publish
            </button>
          </div>
        </div>
        <nav className="flex justify-center gap-6 text-[13px] font-bold" role="tablist" aria-label="Form sections">
          {(['questions', 'settings'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`px-2 py-2.5 border-b-[3px] cursor-pointer ${tab === id ? 'border-ur-primary text-ur-primary-dark' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              {id === 'questions' ? 'Questions' : 'Settings'}
            </button>
          ))}
        </nav>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-3 sm:px-0 py-6 space-y-3 pb-28">
          {error && <Notice tone="error">{error}</Notice>}

          {/* Header card */}
          <section className="bg-white border border-slate-200 border-t-[10px] border-t-ur-primary">
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Type">
                {(Object.keys(KINDS) as Kind[]).map((kind) => {
                  const info = KINDS[kind];
                  const on = meta.kind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => chooseKind(kind)}
                      className={`p-3 text-left border-[1.5px] cursor-pointer transition-colors ${on ? 'border-ur-primary bg-ur-primary-soft' : 'border-slate-200 hover:border-ur-primary/50'}`}
                    >
                      <span className={`flex items-center gap-2 text-sm font-extrabold ${on ? 'text-ur-primary-dark' : 'text-slate-800'}`}>
                        <info.icon className="w-4 h-4" /> {info.label}
                      </span>
                      <span className="hidden sm:block mt-0.5 text-[11px] text-slate-500">{info.text}</span>
                    </button>
                  );
                })}
              </div>
              <input
                value={meta.title}
                onChange={(e) => set({ title: e.target.value })}
                maxLength={120}
                placeholder={meta.kind === 'cat' ? 'e.g. CAT 1: Microsoft Word' : meta.kind === 'exam' ? 'e.g. Final exam: Microsoft Office' : 'e.g. Quiz 1: Google Drive'}
                aria-label="Title"
                className="w-full text-2xl sm:text-[28px] font-extrabold text-slate-900 placeholder:text-slate-300 border-b-2 border-slate-200 focus:border-ur-primary focus:outline-none pb-2"
              />
              <textarea
                value={meta.description}
                onChange={(e) => set({ description: e.target.value })}
                maxLength={600}
                rows={2}
                placeholder="Instructions for students (optional)"
                aria-label="Instructions"
                className="w-full text-sm text-slate-700 placeholder:text-slate-400 border-b border-slate-200 focus:border-ur-primary focus:outline-none resize-none pb-1"
              />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  Module
                  <select
                    value={meta.moduleId}
                    onChange={(e) => set({ moduleId: e.target.value })}
                    className="h-9 px-2 border border-slate-300 bg-white text-[13px] font-semibold text-slate-800 focus:outline-none focus:border-ur-primary"
                  >
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} · {m.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={() => setTab('settings')} className="inline-flex items-center gap-1.5 text-[12px] text-slate-500 hover:text-ur-primary-dark cursor-pointer">
                  <Settings2 className="w-3.5 h-3.5" />
                  {meta.durationMinutes} min · pass {meta.passMark}% · {meta.maxAttempts ? `${meta.maxAttempts} attempt${meta.maxAttempts === 1 ? '' : 's'}` : 'unlimited attempts'}
                  {meta.requireCamera ? ' · camera on' : ''}
                </button>
              </div>
            </div>
          </section>

          {tab === 'questions' ? (
            <>
              {questions.map((q, index) => (
                <QuestionCard
                  key={q.uid}
                  q={q}
                  number={index + 1}
                  active={active === q.uid}
                  problem={showErrors ? problems[index] : ''}
                  topics={topics}
                  canRemove={questions.length > 1}
                  onFocus={() => setActive(q.uid)}
                  onChange={(patch) => update(q.uid, patch)}
                  onDuplicate={() => duplicate(q)}
                  onRemove={() => remove(q.uid)}
                />
              ))}

              <div className="bg-white border border-dashed border-slate-300 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Add a question</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(Object.keys(TYPES) as QType[]).map((type) => {
                    const Icon = TYPES[type].icon;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => add(type)}
                        className="h-10 inline-flex items-center justify-center gap-1.5 border border-slate-200 text-[12px] font-bold text-slate-700 hover:border-ur-primary hover:text-ur-primary-dark cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <Icon className="w-3.5 h-3.5" /> {TYPES[type].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <SettingsCard meta={meta} set={set} />
          )}

          <div className="flex items-center justify-between pt-2 text-[12px] text-slate-500">
            <span>Saved on this device as you type.</span>
            <button type="button" onClick={discard} className="font-semibold hover:text-red-600 cursor-pointer">
              Discard form
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuestionCard({
  q,
  number,
  active,
  problem,
  topics,
  canRemove,
  onFocus,
  onChange,
  onDuplicate,
  onRemove,
}: {
  q: FormQuestion;
  number: number;
  active: boolean;
  problem: string;
  topics: Array<{ key: string; title: string }>;
  canRemove: boolean;
  onFocus: () => void;
  onChange: (patch: Partial<FormQuestion>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const changeType = (type: QType) =>
    onChange({
      type,
      correct: '',
      options: type === 'mcq' ? (q.options.length ? q.options : ['', '', '', '']) : q.options,
      marks: type === 'essay' && q.marks < 5 ? 10 : q.marks,
    });

  if (!active) {
    return (
      <section
        id={`q-${q.uid}`}
        onClick={onFocus}
        className={`bg-white border cursor-pointer hover:border-slate-300 ${problem ? 'border-red-300 border-l-4 border-l-red-500' : 'border-slate-200'}`}
      >
        <div className="px-6 py-5">
          <div className="flex items-start gap-3">
            <span className="text-sm font-extrabold text-slate-400 tabular-nums">{number}.</span>
            <p className={`flex-1 text-[15px] font-semibold ${q.prompt.trim() ? 'text-slate-900' : 'text-slate-400'}`}>{q.prompt.trim() || 'Untitled question'}</p>
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">
              {q.marks} mark{q.marks === 1 ? '' : 's'}
            </span>
          </div>
          {q.type === 'mcq' && (
            <ul className="mt-3 ml-7 space-y-1.5">
              {q.options.map((option, i) =>
                option.trim() ? (
                  <li key={i} className={`flex items-center gap-2 text-[13px] ${String(i) === q.correct ? 'font-bold text-emerald-700' : 'text-slate-600'}`}>
                    <span className={`w-4 h-4 border grid place-items-center ${String(i) === q.correct ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300'}`}>
                      {String(i) === q.correct && <Check className="w-3 h-3" />}
                    </span>
                    {option}
                  </li>
                ) : null
              )}
            </ul>
          )}
          {q.type === 'truefalse' && (
            <p className="mt-2 ml-7 text-[13px] text-slate-600">
              Answer: <span className="font-bold text-emerald-700">{q.correct ? (q.correct === 'true' ? 'True' : 'False') : '—'}</span>
            </p>
          )}
          {(q.type === 'short' || q.type === 'essay') && <p className="mt-2 ml-7 text-[12px] text-slate-500">{TYPES[q.type].label} · marked against your answer key</p>}
          {problem && <p className="mt-2 ml-7 text-[12px] font-semibold text-red-600">{problem}</p>}
        </div>
      </section>
    );
  }

  return (
    <section id={`q-${q.uid}`} className="bg-white border border-slate-200 border-l-4 border-l-ur-primary">
      <div className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <textarea
            autoFocus={!q.prompt}
            value={q.prompt}
            onChange={(e) => onChange({ prompt: e.target.value })}
            rows={2}
            maxLength={3000}
            placeholder={`Question ${number}`}
            aria-label={`Question ${number}`}
            className="flex-1 bg-slate-50 px-3 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 border-b-2 border-slate-300 focus:border-ur-primary focus:outline-none resize-y"
          />
          <select
            value={q.type}
            onChange={(e) => changeType(e.target.value as QType)}
            aria-label="Question type"
            className="sm:w-48 h-11 px-3 border border-slate-300 bg-white text-[13px] font-semibold text-slate-800 focus:outline-none focus:border-ur-primary"
          >
            {(Object.keys(TYPES) as QType[]).map((type) => (
              <option key={type} value={type}>
                {TYPES[type].label}
              </option>
            ))}
          </select>
        </div>

        {q.type === 'mcq' && (
          <div className="space-y-2">
            {q.options.map((option, i) => {
              const right = String(i) === q.correct;
              return (
                <div key={i} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onChange({ correct: String(i) })}
                    aria-label={`Mark option ${letter(i)} as the correct answer`}
                    aria-pressed={right}
                    title="Mark as correct"
                    className={`w-5 h-5 shrink-0 border-2 grid place-items-center cursor-pointer ${right ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 hover:border-emerald-500'}`}
                  >
                    {right && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <input
                    value={option}
                    onChange={(e) => onChange({ options: q.options.map((o, j) => (j === i ? e.target.value : o)) })}
                    maxLength={500}
                    placeholder={`Option ${i + 1}`}
                    aria-label={`Option ${letter(i)}`}
                    className={`flex-1 py-1.5 text-sm border-b focus:outline-none focus:border-ur-primary ${right ? 'border-emerald-300 font-semibold text-emerald-800' : 'border-transparent hover:border-slate-200 text-slate-800'}`}
                  />
                  {q.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          options: q.options.filter((_, j) => j !== i),
                          correct: right ? '' : Number(q.correct) > i ? String(Number(q.correct) - 1) : q.correct,
                        })
                      }
                      aria-label={`Remove option ${letter(i)}`}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
            <div className="flex items-center gap-3 pl-8 text-[12px]">
              {q.options.length < 6 && (
                <button type="button" onClick={() => onChange({ options: [...q.options, ''] })} className="font-bold text-ur-primary-dark hover:underline cursor-pointer">
                  Add option
                </button>
              )}
              <span className="text-slate-400">Tick the box next to the correct answer.</span>
            </div>
          </div>
        )}

        {q.type === 'truefalse' && (
          <div className="flex gap-2" role="radiogroup" aria-label="Correct answer">
            {(['true', 'false'] as const).map((value) => {
              const on = q.correct === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onChange({ correct: value })}
                  className={`h-10 px-5 inline-flex items-center gap-2 border-[1.5px] text-sm font-bold cursor-pointer ${on ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600 hover:border-emerald-400'}`}
                >
                  {on && <Check className="w-4 h-4" />} {value === 'true' ? 'True' : 'False'}
                </button>
              );
            })}
            <span className="self-center text-[12px] text-slate-400">Pick the correct answer.</span>
          </div>
        )}

        {(q.type === 'short' || q.type === 'essay') && (
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Answer key</span>
            <textarea
              value={q.answerKey}
              onChange={(e) => onChange({ answerKey: e.target.value })}
              rows={q.type === 'essay' ? 4 : 2}
              maxLength={4000}
              placeholder="What a full-mark answer says. Used to mark the students' answers."
              className="mt-1 w-full px-3 py-2 text-sm border border-emerald-200 bg-emerald-50/40 focus:outline-none focus:border-emerald-500 resize-y"
            />
          </label>
        )}

        <input
          value={q.explanation}
          onChange={(e) => onChange({ explanation: e.target.value })}
          maxLength={2000}
          placeholder="Feedback shown with the result (optional)"
          aria-label="Feedback"
          className="w-full py-1.5 text-[13px] text-slate-600 placeholder:text-slate-400 border-b border-slate-200 focus:border-ur-primary focus:outline-none"
        />

        {problem && <p className="text-[12px] font-semibold text-red-600">{problem}</p>}
      </div>

      <footer className="px-6 py-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[12px] font-semibold text-slate-500">
          Topic
          <select
            value={q.topic}
            onChange={(e) => onChange({ topic: e.target.value })}
            className="h-8 px-2 border border-slate-200 bg-white text-[12px] font-semibold text-slate-700 focus:outline-none focus:border-ur-primary"
          >
            {(topics.length ? topics : [{ key: 'general', title: 'General' }]).map((t) => (
              <option key={t.key} value={t.title}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-[12px] font-semibold text-slate-500">
          <input
            type="number"
            min={0.5}
            max={100}
            step={0.5}
            value={q.marks}
            onChange={(e) => onChange({ marks: Number(e.target.value) })}
            className="w-16 h-8 px-2 border border-slate-200 text-[13px] font-bold text-slate-800 tabular-nums focus:outline-none focus:border-ur-primary"
          />
          marks
        </label>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={onDuplicate} title="Duplicate" aria-label="Duplicate question" className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer">
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            disabled={!canRemove}
            title="Delete"
            aria-label="Delete question"
            className="p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </section>
  );
}

function SettingsCard({ meta, set }: { meta: FormMeta; set: (patch: Partial<FormMeta>) => void }) {
  const row = 'grid grid-cols-1 sm:grid-cols-2 gap-4';
  const label = 'block text-xs font-bold text-slate-700 mb-1';
  return (
    <>
      <section className="bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-sm font-extrabold text-slate-900">Time and marks</h2>
        <div className={row}>
          <label>
            <span className={label}>Duration (minutes)</span>
            <input type="number" min={5} max={300} value={meta.durationMinutes} onChange={(e) => set({ durationMinutes: Number(e.target.value) })} className={inputClass} />
          </label>
          <label>
            <span className={label}>Pass mark (%)</span>
            <input type="number" min={1} max={100} value={meta.passMark} onChange={(e) => set({ passMark: Number(e.target.value) })} className={inputClass} />
          </label>
        </div>
        <div>
          <span className={label}>Attempts per student</span>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 0].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => set({ maxAttempts: n })}
                className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer ${meta.maxAttempts === n ? 'bg-ur-primary text-white border-ur-primary' : 'bg-white text-slate-700 border-slate-200 hover:border-ur-primary/50'}`}
              >
                {n === 0 ? 'Unlimited' : n}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-sm font-extrabold text-slate-900">When it is open</h2>
        <div className={row}>
          <label>
            <span className={label}>Opens</span>
            <input type="datetime-local" value={meta.opensAt} onChange={(e) => set({ opensAt: e.target.value })} className={inputClass} />
          </label>
          <label>
            <span className={label}>Closes</span>
            <input type="datetime-local" value={meta.closesAt} onChange={(e) => set({ closesAt: e.target.value })} className={inputClass} />
          </label>
        </div>
        <p className="text-[11px] text-slate-500">Leave empty to open as soon as you publish, with no closing time.</p>
      </section>

      <section className="bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-sm font-extrabold text-slate-900">Exam room</h2>
        <label className="block">
          <span className={label}>Access code (optional)</span>
          <input
            value={meta.accessCode}
            maxLength={20}
            onChange={(e) => set({ accessCode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })}
            placeholder="None"
            className={`${inputClass} font-mono tracking-[0.2em] max-w-xs`}
          />
        </label>
        <Toggle label="Require camera" description="Students turn the camera on before starting; the browser checks for a face." checked={meta.requireCamera} onChange={(next) => set({ requireCamera: next })} />
        <Toggle label="Shuffle question order" checked={meta.shuffleQuestions} onChange={(next) => set({ shuffleQuestions: next })} />
        <Toggle label="Shuffle answer options" checked={meta.shuffleOptions} onChange={(next) => set({ shuffleOptions: next })} />
      </section>

      <section className="bg-white border border-slate-200 p-6 space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900">Students see their marks</h2>
        {(Object.keys(RELEASE) as ResultsRelease[]).map((key) => (
          <label key={key} className={`flex items-center gap-3 p-3 border-[1.5px] cursor-pointer ${meta.resultsRelease === key ? 'border-ur-primary bg-ur-primary-soft' : 'border-slate-200 hover:border-ur-primary/50'}`}>
            <input type="radio" name="release" checked={meta.resultsRelease === key} onChange={() => set({ resultsRelease: key })} className="accent-ur-primary" />
            <span className="text-sm font-bold text-slate-800">{RELEASE[key]}</span>
          </label>
        ))}
      </section>
    </>
  );
}
