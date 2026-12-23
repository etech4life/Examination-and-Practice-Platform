import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  Archive,
  FilePen,
  ChevronDown,
  Download,
  FileQuestion,
  FileUp,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  importRowErrors,
  staffErrorMessage,
  staffService,
  type BankQuestion,
  type ImportRowError,
  type QuestionInput,
  type QuestionType,
  type StaffModule,
} from '@/services/staffService';
import { CSV_TEMPLATE, JSON_TEMPLATE, downloadText, readQuestionFile } from '../questionImport';
import { levelText } from '../format';
import PaperEditor from './PaperEditor';
import {
  Badge,
  Card,
  EmptyState,
  Field,
  Modal,
  Notice,
  Spinner,
  inputClass,
  primaryButton,
  secondaryButton,
} from '../ui';

const TYPE_LABEL: Record<string, string> = {
  mcq: 'Multiple choice',
  truefalse: 'True / false',
  numeric: 'Numeric',
  short: 'Short answer',
  essay: 'Essay',
};

interface QuestionForm {
  id?: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  modelAnswer: string;
  keywords: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  explanation: string;
}

const blankForm = (topic = ''): QuestionForm => ({
  type: 'mcq',
  prompt: '',
  options: ['', '', '', ''],
  correctAnswer: 'A',
  modelAnswer: '',
  keywords: '',
  marks: 1,
  difficulty: 'medium',
  topic,
  explanation: '',
});

function toInput(form: QuestionForm): QuestionInput {
  const base: QuestionInput = {
    type: form.type,
    prompt: form.prompt,
    marks: form.marks,
    difficulty: form.difficulty,
    topic: form.topic,
    explanation: form.explanation,
  };
  if (form.type === 'mcq') return { ...base, options: form.options.filter((o) => o.trim()), correctAnswer: form.correctAnswer };
  if (form.type === 'truefalse' || form.type === 'numeric') return { ...base, correctAnswer: form.correctAnswer };
  return { ...base, modelAnswer: form.modelAnswer, keywords: form.keywords };
}

const letter = (i: number) => String.fromCharCode(65 + i);

export default function QuestionBankPanel() {
  const [modules, setModules] = useState<StaffModule[]>([]);
  const [moduleId, setModuleId] = useState('');
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [topics, setTopics] = useState<Array<{ key: string; title: string }>>([]);
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const [loadingModules, setLoadingModules] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [form, setForm] = useState<QuestionForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadModules = useCallback(async () => {
    setLoadingModules(true);
    try {
      const list = await staffService.getModules();
      setModules(list);
      setModuleId((current) => current || list[0]?.id || '');
    } catch (err) {
      setError(staffErrorMessage(err, 'Modules could not be loaded.'));
    } finally {
      setLoadingModules(false);
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    if (!moduleId) return;
    setLoadingQuestions(true);
    setError(null);
    try {
      const data = await staffService.getQuestions(moduleId, status);
      setQuestions(data.questions);
      setTopics(data.module.topics);
    } catch (err) {
      setError(staffErrorMessage(err, 'Questions could not be loaded.'));
    } finally {
      setLoadingQuestions(false);
    }
  }, [moduleId, status]);

  useEffect(() => {
    void loadModules();
  }, [loadModules]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const module = modules.find((m) => m.id === moduleId);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return questions.filter((question) => {
      if (typeFilter && question.type !== typeFilter) return false;
      if (topicFilter && question.topic !== topicFilter) return false;
      return !q || question.prompt.toLowerCase().includes(q) || question.topicTitle.toLowerCase().includes(q);
    });
  }, [questions, query, typeFilter, topicFilter]);

  const totals = useMemo(() => {
    const byType: Record<string, number> = {};
    let marks = 0;
    for (const q of questions) {
      byType[q.type] = (byType[q.type] || 0) + 1;
      marks += q.marks;
    }
    return { byType, marks };
  }, [questions]);

  const refreshCounts = async () => {
    try {
      setModules(await staffService.getModules());
    } catch {
      // Counts are cosmetic; the list itself is already refreshed.
    }
  };

  const openEdit = (q: BankQuestion) => {
    setFormError(null);
    setForm({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      options: q.options.length ? q.options.map((o) => o.text) : ['', '', '', ''],
      correctAnswer: q.type === 'short' || q.type === 'essay' ? '' : q.correctAnswer,
      modelAnswer: q.modelAnswer || (q.type === 'short' || q.type === 'essay' ? q.correctAnswer : ''),
      keywords: q.keywords.join(', '),
      marks: q.marks,
      difficulty: q.difficulty,
      topic: q.topicTitle,
      explanation: q.explanation,
    });
  };

  const submitForm = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || !moduleId) return;
    setSaving(true);
    setFormError(null);
    try {
      if (form.id) {
        const updated = await staffService.updateQuestion(form.id, toInput(form));
        setQuestions((list) => list.map((q) => (q.id === updated.id ? updated : q)));
        setNotice({ tone: 'success', text: 'Question saved. Past attempts keep the version students answered.' });
      } else {
        const result = await staffService.importQuestions(moduleId, [toInput(form)]);
        setNotice({ tone: 'success', text: result.message });
        await loadQuestions();
        void refreshCounts();
      }
      setForm(null);
    } catch (err) {
      const rows = importRowErrors(err);
      setFormError(rows[0]?.message || staffErrorMessage(err, 'The question could not be saved.'));
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (q: BankQuestion, active: boolean) => {
    setBusyId(q.id);
    try {
      await staffService.updateQuestion(q.id, { active });
      setQuestions((list) => list.filter((item) => item.id !== q.id));
      setNotice({ tone: 'success', text: active ? 'Question restored to the bank.' : 'Question archived. It will no longer be drawn into new attempts.' });
      void refreshCounts();
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  if (loadingModules) return <Spinner label="Loading modules..." />;
  if (!modules.length) {
    return (
      <Card>
        <EmptyState icon={FileQuestion} title="No modules in your scope">
          Modules are assigned by your school for your programme.
        </EmptyState>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="error" onRetry={loadQuestions}>{error}</Notice>}
      {notice && <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Module list */}
        <Card className="lg:col-span-4 xl:col-span-3" title="Modules" subtitle={`${modules.length} in your scope`} bodyClassName="p-1.5">
          <ul className="max-h-[60vh] overflow-y-auto space-y-0.5" role="listbox" aria-label="Modules">
            {modules.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={m.id === moduleId}
                  onClick={() => {
                    setModuleId(m.id);
                    setTopicFilter('');
                    setExpanded(null);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-md cursor-pointer transition-colors ${
                    m.id === moduleId ? 'bg-ur-primary text-white' : 'hover:bg-ur-primary-soft text-slate-800'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold">{m.code}</span>
                    <span className={`text-[10px] font-bold tabular-nums ${m.id === moduleId ? 'text-white/80' : m.activeQuestions ? 'text-slate-500' : 'text-amber-600'}`}>
                      {m.activeQuestions} question{m.activeQuestions === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className={`block text-[11px] truncate ${m.id === moduleId ? 'text-white/80' : 'text-slate-500'}`}>{m.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {/* Bank */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          <Card bodyClassName="p-4 sm:p-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ur-ink">
                  {module?.program} · {levelText(module?.yearOfStudy)}
                </p>
                <h2 className="text-base font-extrabold text-slate-900">
                  <span className="font-mono">{module?.code}</span> · {module?.title}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {module?.activeQuestions || 0} active · {module?.archivedQuestions || 0} archived · {topics.length} topic{topics.length === 1 ? '' : 's'}
                  {status === 'active' && questions.length > 0 && ` · ${totals.marks} marks in total`}
                </p>
                {status === 'active' && questions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {Object.entries(totals.byType).map(([type, count]) => (
                      <Badge key={type} tone="slate">{TYPE_LABEL[type]} · {count}</Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button type="button" onClick={() => setEditorOpen(true)} className={primaryButton}>
                  <FilePen className="w-4 h-4" /> Paper editor
                </button>
                <button type="button" onClick={() => setImportOpen(true)} className={secondaryButton}>
                  <Upload className="w-3.5 h-3.5" /> Import CSV / JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setForm(blankForm(topicFilter ? topics.find((t) => t.key === topicFilter)?.title : topics[0]?.title));
                  }}
                  className={secondaryButton}
                >
                  <Plus className="w-3.5 h-3.5" /> Add question
                </button>
              </div>
            </div>
          </Card>

          <Card bodyClassName="p-0">
            <div className="p-3 border-b border-slate-100 flex flex-col md:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search question text" aria-label="Search questions" className={`${inputClass} pl-9`} />
              </div>
              <select value={topicFilter} onChange={(e) => setTopicFilter(e.target.value)} aria-label="Filter by topic" className={`${inputClass} md:w-48`}>
                <option value="">All topics</option>
                {topics.map((t) => (
                  <option key={t.key} value={t.key}>{t.title}</option>
                ))}
              </select>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by type" className={`${inputClass} md:w-40`}>
                <option value="">All types</option>
                {Object.entries(TYPE_LABEL).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              <div className="flex border border-slate-300 rounded-md overflow-hidden text-xs font-bold shrink-0" role="group" aria-label="Status">
                {(['active', 'archived'] as const).map((key) => (
                  <button key={key} type="button" onClick={() => setStatus(key)} aria-pressed={status === key} className={`px-3 py-2 capitalize cursor-pointer ${status === key ? 'bg-ur-primary-dark text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>
                    {key}
                  </button>
                ))}
              </div>
            </div>

            {loadingQuestions ? (
              <Spinner label="Loading questions..." />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={status === 'archived' ? Archive : FileQuestion}
                title={questions.length ? 'No questions match your filters' : status === 'archived' ? 'Nothing archived' : 'This module has no questions yet'}
              >
                {!questions.length && status === 'active' && 'Import a JSON or CSV file, or add questions one at a time. Assessments draw their questions from this bank.'}
              </EmptyState>
            ) : (
              <ol className="divide-y divide-slate-100">
                {filtered.map((q, index) => {
                  const open = expanded === q.id;
                  return (
                    <li key={q.id} className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <span className="w-6 shrink-0 text-[11px] font-bold text-slate-400 tabular-nums pt-0.5">{index + 1}.</span>
                        <button type="button" onClick={() => setExpanded(open ? null : q.id)} aria-expanded={open} className="flex-1 min-w-0 text-left cursor-pointer">
                          <p className={`text-sm text-slate-900 ${open ? '' : 'line-clamp-2'}`}>{q.prompt}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <Badge tone="blue">{TYPE_LABEL[q.type]}</Badge>
                            <Badge tone="slate">{q.topicTitle}</Badge>
                            <Badge tone={q.difficulty === 'hard' ? 'red' : q.difficulty === 'easy' ? 'green' : 'amber'}>{q.difficulty}</Badge>
                            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">{q.marks} mark{q.marks === 1 ? '' : 's'}</span>
                            {q.mutated && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700"><Sparkles className="w-3 h-3" /> Varies per student</span>
                            )}
                            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          {status === 'active' ? (
                            <>
                              <button type="button" onClick={() => openEdit(q)} disabled={q.mutated} title={q.mutated ? 'Generated questions are edited in the seed data' : 'Edit'} aria-label="Edit question" className="p-1.5 rounded text-slate-500 hover:text-ur-primary-dark hover:bg-slate-100 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed">
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => void setActive(q, false)} disabled={busyId === q.id} title="Archive" aria-label="Archive question" className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer">
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <button type="button" onClick={() => void setActive(q, true)} disabled={busyId === q.id} className={secondaryButton}>
                              <RotateCcw className="w-3.5 h-3.5" /> Restore
                            </button>
                          )}
                        </div>
                      </div>
                      {open && (
                        <div className="mt-3 ml-9 space-y-2 text-xs">
                          {q.type === 'mcq' && (
                            <ul className="space-y-1">
                              {q.options.map((o) => (
                                <li key={o.key} className={`flex gap-2 px-2.5 py-1.5 rounded border ${o.key === q.correctAnswer ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold' : 'border-slate-200 text-slate-700'}`}>
                                  <span className="font-bold">{o.key}.</span> {o.text}
                                </li>
                              ))}
                            </ul>
                          )}
                          {(q.type === 'truefalse' || q.type === 'numeric') && (
                            <p><span className="font-bold text-slate-700">Correct answer:</span> <span className="text-emerald-800 font-semibold capitalize">{q.correctAnswer}</span></p>
                          )}
                          {(q.type === 'short' || q.type === 'essay') && (
                            <div className="p-2.5 rounded border border-emerald-200 bg-emerald-50/60">
                              <p className="font-bold text-emerald-900">Model answer</p>
                              <p className="text-slate-700 mt-0.5 whitespace-pre-line">{q.modelAnswer || q.correctAnswer}</p>
                              {q.keywords.length > 0 && <p className="mt-1 text-slate-600"><span className="font-semibold">Marking keywords:</span> {q.keywords.join(', ')}</p>}
                            </div>
                          )}
                          {q.explanation && <p className="text-slate-600"><span className="font-bold text-slate-700">Worked solution:</span> {q.explanation}</p>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <QuestionFormModal
        form={form}
        setForm={setForm}
        topics={topics}
        error={formError}
        saving={saving}
        onSubmit={submitForm}
      />

      {module && editorOpen && (
        <PaperEditor
          module={module}
          topics={topics}
          onClose={() => setEditorOpen(false)}
          onSaved={async (message) => {
            setEditorOpen(false);
            setStatus('active');
            setNotice({ tone: 'success', text: message });
            await loadQuestions();
            void refreshCounts();
          }}
        />
      )}

      {module && (
        <ImportModal
          open={importOpen}
          module={module}
          onClose={() => setImportOpen(false)}
          onImported={async (message) => {
            setImportOpen(false);
            setStatus('active');
            setNotice({ tone: 'success', text: message });
            await loadQuestions();
            void refreshCounts();
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function QuestionFormModal({
  form,
  setForm,
  topics,
  error,
  saving,
  onSubmit,
}: {
  form: QuestionForm | null;
  setForm: (form: QuestionForm | null) => void;
  topics: Array<{ key: string; title: string }>;
  error: string | null;
  saving: boolean;
  onSubmit: (event: FormEvent) => void;
}) {
  const update = (patch: Partial<QuestionForm>) => form && setForm({ ...form, ...patch });
  return (
    <Modal
      open={Boolean(form)}
      size="lg"
      title={form?.id ? 'Edit question' : 'Add question'}
      onClose={() => setForm(null)}
      footer={
        <>
          <button type="button" onClick={() => setForm(null)} className={secondaryButton}>Cancel</button>
          <button type="submit" form="question-form" disabled={saving} className={primaryButton}>
            {saving ? 'Saving...' : form?.id ? 'Save question' : 'Add to bank'}
          </button>
        </>
      }
    >
      {form && (
        <form id="question-form" onSubmit={onSubmit} className="space-y-4">
          {error && <Notice tone="error">{error}</Notice>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Type" htmlFor="qf-type">
              <select
                id="qf-type"
                value={form.type}
                onChange={(e) => {
                  const type = e.target.value as QuestionType;
                  update({ type, correctAnswer: type === 'mcq' ? 'A' : type === 'truefalse' ? 'true' : '' });
                }}
                className={inputClass}
              >
                {Object.entries(TYPE_LABEL).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="Topic" htmlFor="qf-topic" hint="Pick one, or type a new topic.">
              <input id="qf-topic" list="qf-topics" value={form.topic} onChange={(e) => update({ topic: e.target.value })} className={inputClass} required />
              <datalist id="qf-topics">
                {topics.map((t) => <option key={t.key} value={t.title} />)}
              </datalist>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Marks" htmlFor="qf-marks">
                <input id="qf-marks" type="number" min={0.5} max={100} step={0.5} value={form.marks} onChange={(e) => update({ marks: Number(e.target.value) })} className={inputClass} required />
              </Field>
              <Field label="Difficulty" htmlFor="qf-diff">
                <select id="qf-diff" value={form.difficulty} onChange={(e) => update({ difficulty: e.target.value as QuestionForm['difficulty'] })} className={inputClass}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </Field>
            </div>
          </div>

          <Field label="Question" htmlFor="qf-prompt">
            <textarea id="qf-prompt" rows={3} value={form.prompt} onChange={(e) => update({ prompt: e.target.value })} className={`${inputClass} resize-y`} required minLength={5} />
          </Field>

          {form.type === 'mcq' && (
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold text-slate-700 mb-1">Options · select the correct one</legend>
              {form.options.map((option, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="qf-correct"
                    aria-label={`Option ${letter(i)} is correct`}
                    checked={form.correctAnswer === letter(i)}
                    onChange={() => update({ correctAnswer: letter(i) })}
                    className="accent-ur-primary-dark w-4 h-4 shrink-0 cursor-pointer"
                  />
                  <span className="w-5 text-xs font-bold text-slate-500">{letter(i)}.</span>
                  <input
                    value={option}
                    onChange={(e) => update({ options: form.options.map((o, j) => (j === i ? e.target.value : o)) })}
                    aria-label={`Option ${letter(i)}`}
                    className={inputClass}
                    placeholder={i < 2 ? 'Required' : 'Optional'}
                  />
                  {form.options.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove option ${letter(i)}`}
                      onClick={() => {
                        const options = form.options.filter((_, j) => j !== i);
                        const correctIndex = form.correctAnswer.charCodeAt(0) - 65;
                        update({ options, correctAnswer: correctIndex === i ? 'A' : correctIndex > i ? letter(correctIndex - 1) : form.correctAnswer });
                      }}
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {form.options.length < 8 && (
                <button type="button" onClick={() => update({ options: [...form.options, ''] })} className="text-xs font-bold text-ur-primary-dark hover:underline cursor-pointer">
                  + Add option
                </button>
              )}
            </fieldset>
          )}

          {form.type === 'truefalse' && (
            <fieldset className="flex gap-3">
              <legend className="text-xs font-bold text-slate-700 mb-1">Correct answer</legend>
              {['true', 'false'].map((value) => (
                <label key={value} className={`flex-1 px-3 py-2 rounded-md border text-sm font-semibold capitalize cursor-pointer ${form.correctAnswer === value ? 'border-ur-primary-dark bg-ur-primary-dark/5' : 'border-slate-300'}`}>
                  <input type="radio" name="qf-tf" className="sr-only" checked={form.correctAnswer === value} onChange={() => update({ correctAnswer: value })} />
                  {value}
                </label>
              ))}
            </fieldset>
          )}

          {form.type === 'numeric' && (
            <Field label="Correct answer" htmlFor="qf-num" hint="Students' answers are accepted within a small rounding tolerance.">
              <input id="qf-num" type="number" step="any" value={form.correctAnswer} onChange={(e) => update({ correctAnswer: e.target.value })} className={`${inputClass} max-w-xs`} required />
            </Field>
          )}

          {(form.type === 'short' || form.type === 'essay') && (
            <>
              <Field label="Model answer" htmlFor="qf-model" hint="Used by the marking engine and shown to students after submission.">
                <textarea id="qf-model" rows={4} value={form.modelAnswer} onChange={(e) => update({ modelAnswer: e.target.value })} className={`${inputClass} resize-y`} required minLength={10} />
              </Field>
              <Field label="Marking keywords" htmlFor="qf-keys" hint="Comma-separated ideas a good answer should mention.">
                <input id="qf-keys" value={form.keywords} onChange={(e) => update({ keywords: e.target.value })} className={inputClass} />
              </Field>
            </>
          )}

          <Field label="Worked solution (optional)" htmlFor="qf-expl" hint="Shown to students in the review after they submit.">
            <textarea id="qf-expl" rows={2} value={form.explanation} onChange={(e) => update({ explanation: e.target.value })} className={`${inputClass} resize-y`} />
          </Field>
        </form>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------

function ImportModal({
  open,
  module,
  onClose,
  onImported,
}: {
  open: boolean;
  module: StaffModule;
  onClose: () => void;
  onImported: (message: string) => void;
}) {
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<QuestionInput[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<ImportRowError[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFileName('');
    setRows([]);
    setParseError(null);
    setRowErrors([]);
    setServerError(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    reset();
    setFileName(file.name);
    try {
      const parsed = await readQuestionFile(file);
      if (!parsed.length) throw new Error('No questions were found in the file.');
      if (parsed.length > 200) throw new Error(`The file has ${parsed.length} questions; import at most 200 at a time.`);
      setRows(parsed);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'The file could not be read.');
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  };

  const submit = async () => {
    setImporting(true);
    setRowErrors([]);
    setServerError(null);
    try {
      const result = await staffService.importQuestions(module.id, rows);
      reset();
      onImported(result.message + (result.newTopics.length ? ` New topics: ${result.newTopics.join(', ')}.` : ''));
    } catch (err) {
      setRowErrors(importRowErrors(err));
      setServerError(staffErrorMessage(err, 'The questions could not be imported.'));
    } finally {
      setImporting(false);
    }
  };

  const errorByRow = new Map(rowErrors.map((e) => [e.row, e.message]));

  return (
    <Modal
      open={open}
      size="lg"
      title={`Import questions into ${module.code}`}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={secondaryButton}>Cancel</button>
          <button type="button" onClick={() => void submit()} disabled={!rows.length || importing} className={primaryButton}>
            <FileUp className="w-3.5 h-3.5" />
            {importing ? 'Importing...' : rows.length ? `Import ${rows.length} question${rows.length === 1 ? '' : 's'}` : 'Import'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`border-2 border-dashed rounded-md p-6 text-center transition-colors ${dragging ? 'border-ur-primary-dark bg-ur-primary-dark/5' : 'border-slate-300 bg-slate-50'}`}
        >
          <Upload className="w-6 h-6 text-ur-primary-dark mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-800">Drop a .json or .csv file here</p>
          <p className="text-xs text-slate-500 mt-0.5">Up to 200 questions and 2 MB per file</p>
          <button type="button" onClick={() => inputRef.current?.click()} className={`${secondaryButton} mt-3`}>
            Choose file
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {fileName && <p className="text-xs text-slate-600 mt-2 font-semibold">{fileName}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span>Templates:</span>
          <button type="button" onClick={() => downloadText('question-template.csv', CSV_TEMPLATE, 'text/csv')} className="inline-flex items-center gap-1 font-bold text-ur-primary-dark hover:underline cursor-pointer">
            <Download className="w-3 h-3" /> CSV (Excel)
          </button>
          <button type="button" onClick={() => downloadText('question-template.json', JSON_TEMPLATE, 'application/json')} className="inline-flex items-center gap-1 font-bold text-ur-primary-dark hover:underline cursor-pointer">
            <Download className="w-3 h-3" /> JSON
          </button>
          <span className="text-slate-400">· Types: mcq, truefalse, numeric, short, essay</span>
        </div>

        {parseError && <Notice tone="error">{parseError}</Notice>}
        {serverError && (
          <Notice tone="error">
            {serverError}
            {rowErrors.length > 0 && ' The rows marked below need fixing in your file.'}
          </Notice>
        )}

        {rows.length > 0 && (
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0">
                  <tr className="bg-slate-50 border-b border-slate-200 text-left">
                    {['Row', 'Type', 'Question', 'Topic', 'Marks'].map((h) => (
                      <th key={h} className="px-3 py-2 font-bold text-slate-600 uppercase tracking-wider text-[10px]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, i) => {
                    const problem = errorByRow.get(i + 1);
                    return (
                      <tr key={i} className={problem ? 'bg-red-50' : ''}>
                        <td className="px-3 py-2 font-bold text-slate-500 tabular-nums align-top">{i + 1}</td>
                        <td className="px-3 py-2 align-top whitespace-nowrap">{TYPE_LABEL[String(row.type)] || <span className="text-red-600 font-semibold">{String(row.type || '?')}</span>}</td>
                        <td className="px-3 py-2 align-top">
                          <p className="line-clamp-2 text-slate-800">{row.prompt || <span className="text-red-600">Missing</span>}</p>
                          {problem && <p className="text-[11px] font-semibold text-red-700 mt-0.5">{problem}</p>}
                        </td>
                        <td className="px-3 py-2 align-top text-slate-600">{row.topic}</td>
                        <td className="px-3 py-2 align-top tabular-nums">{String(row.marks ?? 1)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600">
              The whole file is checked before anything is saved: if any row has a problem, nothing is imported.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
