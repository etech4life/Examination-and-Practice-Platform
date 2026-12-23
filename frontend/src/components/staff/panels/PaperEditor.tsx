import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  CircleDot,
  FileText,
  FileUp,
  ListChecks,
  Loader2,
  NotebookPen,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
  TriangleAlert,
  WandSparkles,
  X,
} from 'lucide-react';
import {
  importRowErrors,
  staffErrorMessage,
  staffService,
  type PaperDraft,
  type QuestionType,
  type StaffModule,
} from '@/services/staffService';
import { Badge, Notice, inputClass, primaryButton } from '../ui';

// Word-like workspace for preparing a paper: write or paste questions on a
// page (or load a Word/PDF/text file), convert them into online questions
// (AI or the built-in parser), review and correct each one, then save them
// to the module's question bank.

const TYPE_LABEL: Record<QuestionType, string> = {
  mcq: 'Multiple choice',
  truefalse: 'True / false',
  numeric: 'Numeric',
  short: 'Short answer',
  essay: 'Essay',
};

const QUESTION_START = /^\s*(?:q(?:uestion)?\.?\s*)?(\d{1,3})\s*[.):-]\s+\S/gim;
const letter = (i: number) => String.fromCharCode(65 + i);
const storageKey = (moduleId: string) => `paper-editor:${moduleId}`;
let nextUid = 1;

function templates(n: number, topic: string): Record<QuestionType, string> {
  const t = topic ? `\nTopic: ${topic}` : '';
  return {
    mcq: `${n}. Type your question here? (1 mark)\nA. First option\nB. Second option\nC. Third option\nD. Fourth option\nAnswer: A\nExplanation: Why this answer is correct.${t}`,
    truefalse: `${n}. Write a statement that is either true or false. (1 mark)\nAnswer: True\nExplanation: Why.${t}`,
    numeric: `${n}. Calculate the value of ... (2 marks)\nAnswer: 42\nExplanation: Show the working.${t}`,
    short: `${n}. Explain ... (4 marks)\nType: short\nModel answer: What a full-mark answer says.\nKeywords: first term, second term${t}`,
    essay: `${n}. Discuss ... (10 marks)\nType: essay\nModel answer: The main points a strong essay covers.\nKeywords: first idea, second idea, third idea${t}`,
  };
}

const INSERT_BUTTONS: { type: QuestionType; label: string; icon: typeof CircleDot }[] = [
  { type: 'mcq', label: 'Multiple choice', icon: ListChecks },
  { type: 'truefalse', label: 'True / false', icon: CircleDot },
  { type: 'numeric', label: 'Numeric', icon: Calculator },
  { type: 'short', label: 'Short answer', icon: PenLine },
  { type: 'essay', label: 'Essay', icon: NotebookPen },
];

/** Mirrors the server's checks so problems show while editing. */
function problem(d: PaperDraft): string {
  if (d.prompt.trim().length < 5) return 'Question text is missing or too short.';
  if (!(d.marks > 0 && d.marks <= 100)) return 'Marks must be between 0.5 and 100.';
  if (!d.topic.trim()) return 'Topic is required.';
  if (d.type === 'mcq') {
    const filled = d.options.filter((o) => o.trim());
    if (filled.length < 2) return 'Add at least two options.';
    if (!d.correctAnswer || d.correctAnswer.charCodeAt(0) - 65 >= filled.length) return 'Choose the correct option.';
  } else if (d.type === 'truefalse') {
    if (!['true', 'false'].includes(d.correctAnswer)) return 'Choose True or False.';
  } else if (d.type === 'numeric') {
    if (d.correctAnswer.trim() === '' || !Number.isFinite(Number(d.correctAnswer))) return 'The answer must be a number.';
  } else if (d.modelAnswer.trim().length < 10) {
    return 'Write a model answer (at least 10 characters).';
  }
  return '';
}

function toImport(d: PaperDraft) {
  return {
    type: d.type,
    prompt: d.prompt.trim(),
    options: d.type === 'mcq' ? d.options.map((o) => o.trim()).filter(Boolean) : undefined,
    correctAnswer: ['short', 'essay'].includes(d.type) ? undefined : d.correctAnswer.trim(),
    modelAnswer: ['short', 'essay'].includes(d.type) ? d.modelAnswer.trim() : undefined,
    keywords: ['short', 'essay'].includes(d.type) ? d.keywords : undefined,
    marks: d.marks,
    difficulty: d.difficulty,
    topic: d.topic.trim(),
    explanation: d.explanation.trim(),
  };
}

export default function PaperEditor({
  module,
  topics,
  onClose,
  onSaved,
}: {
  module: StaffModule;
  topics: Array<{ key: string; title: string }>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [step, setStep] = useState<'write' | 'review'>('write');
  const [paper, setPaper] = useState(() => localStorage.getItem(storageKey(module.id)) || '');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [rewrite, setRewrite] = useState(false);
  const [ai, setAi] = useState<{ available: boolean; model: string } | null>(null);
  const [busy, setBusy] = useState<'' | 'upload' | 'convert' | 'save'>('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'warning' | 'info'; text: ReactNode } | null>(null);
  const [drafts, setDrafts] = useState<PaperDraft[]>([]);
  const [method, setMethod] = useState<'ai' | 'parser'>('parser');
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // AI availability decides the default for the "Use AI" switch.
  useEffect(() => {
    let alive = true;
    staffService
      .getAiStatus()
      .then((status) => {
        if (!alive) return;
        setAi(status);
        setUseAi(status.available);
      })
      .catch(() => alive && setAi({ available: false, model: '' }));
    return () => {
      alive = false;
    };
  }, []);

  // Autosave the paper on this device, like a word processor.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (paper) localStorage.setItem(storageKey(module.id), paper);
      else localStorage.removeItem(storageKey(module.id));
      setSavedAt(new Date());
    }, 600);
    return () => clearTimeout(timer);
  }, [paper, module.id]);

  // Close on Escape (only while writing, so review edits are never lost by accident).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step === 'write' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [step, busy, onClose]);

  const stats = useMemo(() => {
    const numbers = [...paper.matchAll(QUESTION_START)].map((m) => Number(m[1]));
    return {
      questions: numbers.length,
      next: (numbers.length ? Math.max(...numbers) : 0) + 1,
      words: paper.trim() ? paper.trim().split(/\s+/).length : 0,
    };
  }, [paper]);

  const insert = (type: QuestionType) => {
    const block = templates(stats.next, topics[0]?.title || '')[type];
    const el = textRef.current;
    const start = el?.selectionStart ?? paper.length;
    const end = el?.selectionEnd ?? paper.length;
    const before = paper.slice(0, start).replace(/\s+$/, '');
    const after = paper.slice(end).replace(/^\s+/, '');
    const next = `${before}${before ? '\n\n' : ''}${block}${after ? `\n\n${after}` : '\n'}`;
    setPaper(next);
    requestAnimationFrame(() => {
      if (!el) return;
      const caret = (before ? before.length + 2 : 0) + block.indexOf('.') + 2;
      el.focus();
      el.setSelectionRange(caret, caret + block.split('\n')[0].replace(/^\d+\.\s/, '').replace(/\s\(\d+ marks?\)$/, '').length);
    });
  };

  const upload = async (file: File) => {
    setBusy('upload');
    setNotice(null);
    try {
      const result = await staffService.extractPaperText(file);
      setPaper((current) => (current.trim() ? `${current.trim()}\n\n${result.text}` : result.text));
      setNotice({ tone: 'success', text: `Loaded “${result.name}”. Check the text, then convert it.` });
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The file could not be read.') });
    } finally {
      setBusy('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const convert = async () => {
    setBusy('convert');
    setNotice(null);
    try {
      const result = await staffService.convertPaper(module.id, { text: paper, useAi, rewrite });
      setDrafts(result.drafts.map((d) => ({ ...d, uid: nextUid++, options: d.type === 'mcq' && d.options.length < 2 ? [...d.options, '', ''].slice(0, Math.max(2, d.options.length)) : d.options })));
      setMethod(result.method);
      setStep('review');
      setNotice(
        result.warnings.length
          ? { tone: 'warning', text: result.warnings.join(' ') }
          : { tone: 'info', text: result.message }
      );
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The paper could not be converted.') });
    } finally {
      setBusy('');
    }
  };

  const problems = drafts.map(problem);
  const toFix = problems.filter(Boolean).length;
  const totalMarks = drafts.reduce((sum, d) => sum + (Number(d.marks) || 0), 0);

  const save = async () => {
    setBusy('save');
    setNotice(null);
    try {
      const result = await staffService.importQuestions(module.id, drafts.map(toImport));
      localStorage.removeItem(storageKey(module.id));
      onSaved(result.message + (result.newTopics.length ? ` New topics: ${result.newTopics.join(', ')}.` : ''));
    } catch (err) {
      const rows = importRowErrors(err);
      if (rows.length) setDrafts((list) => list.map((d, i) => ({ ...d, error: rows.find((r) => r.row === i + 1)?.message || '' })));
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The questions could not be saved.') });
    } finally {
      setBusy('');
    }
  };

  const update = (index: number, patch: Partial<PaperDraft>) =>
    setDrafts((list) => list.map((d, i) => (i === index ? { ...d, ...patch, error: '' } : d)));

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-ur-bg" role="dialog" aria-modal="true" aria-label={`Paper editor for ${module.code}`}>
      {/* Title bar */}
      <header className="dts-rule shrink-0 bg-white border-b border-slate-200">
        <div className="h-14 px-3 sm:px-5 flex items-center gap-3">
          <button
            type="button"
            onClick={step === 'review' ? () => setStep('write') : onClose}
            disabled={Boolean(busy)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
            aria-label={step === 'review' ? 'Back to the paper' : 'Close the paper editor'}
          >
            {step === 'review' ? <ArrowLeft className="w-5 h-5" /> : <X className="w-5 h-5" />}
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ur-ink">Paper editor</p>
            <p className="text-sm font-extrabold text-ur-primary-dark truncate">
              {module.code} · {module.title}
            </p>
          </div>

          <ol className="hidden md:flex items-center gap-2 mx-auto text-xs font-semibold" aria-label="Steps">
            {[
              { id: 'write', label: 'Write paper' },
              { id: 'review', label: 'Review & save' },
            ].map((s, i) => {
              const active = step === s.id;
              const done = step === 'review' && s.id === 'write';
              return (
                <li key={s.id} className="flex items-center gap-2">
                  {i > 0 && <span className="w-8 h-px bg-slate-300" aria-hidden="true" />}
                  <span className={`inline-flex items-center gap-1.5 ${active ? 'text-ur-ink' : done ? 'text-ur-accent' : 'text-slate-400'}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${active ? 'bg-ur-primary text-white' : done ? 'bg-ur-accent text-white' : 'bg-slate-200'}`}>
                      {done ? <Check className="w-3 h-3" /> : i + 1}
                    </span>
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="ml-auto md:ml-0 flex items-center gap-2">
            {step === 'write' ? (
              <button type="button" onClick={() => void convert()} disabled={Boolean(busy) || paper.trim().length < 10} className={primaryButton}>
                {busy === 'convert' ? <Loader2 className="w-4 h-4 animate-spin" /> : useAi ? <Sparkles className="w-4 h-4" /> : <WandSparkles className="w-4 h-4" />}
                {busy === 'convert' ? (useAi ? 'AI is reading…' : 'Converting…') : 'Convert to online questions'}
              </button>
            ) : (
              <button type="button" onClick={() => void save()} disabled={Boolean(busy) || !drafts.length || toFix > 0} className={primaryButton}>
                {busy === 'save' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Save {drafts.length} question{drafts.length === 1 ? '' : 's'}
              </button>
            )}
          </div>
        </div>
      </header>

      {step === 'write' ? (
        <>
          {/* Ribbon */}
          <div className="shrink-0 bg-white border-b border-slate-200">
            <div className="px-3 sm:px-5 py-2 flex items-center gap-1 overflow-x-auto">
              <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400 pr-1 shrink-0">Insert</span>
              {INSERT_BUTTONS.map(({ type, label, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => insert(type)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-ur-primary-soft hover:text-ur-ink cursor-pointer transition-colors"
                >
                  <Icon className="w-4 h-4 text-ur-ink" strokeWidth={1.8} />
                  {label}
                </button>
              ))}
              <span className="w-px h-6 bg-slate-200 mx-2 shrink-0" aria-hidden="true" />
              <input
                ref={fileRef}
                type="file"
                accept=".docx,.pdf,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={Boolean(busy)}
                className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-ur-primary-soft hover:text-ur-ink cursor-pointer transition-colors disabled:opacity-50"
              >
                {busy === 'upload' ? <Loader2 className="w-4 h-4 animate-spin text-ur-ink" /> : <FileUp className="w-4 h-4 text-ur-ink" strokeWidth={1.8} />}
                Open Word / PDF
              </button>
              {paper && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Clear the whole paper? This cannot be undone.')) setPaper('');
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.8} />
                  Clear
                </button>
              )}
              <span className="w-px h-6 bg-slate-200 mx-2 shrink-0" aria-hidden="true" />
              <div className="shrink-0 flex items-center gap-4">
                <SmallToggle
                  checked={useAi && Boolean(ai?.available)}
                  disabled={!ai?.available}
                  onChange={setUseAi}
                  label="Use AI"
                  title={ai?.available ? `Convert with ${ai.model}` : 'AI is not configured on the server; the built-in parser will be used'}
                />
                <SmallToggle
                  checked={rewrite && useAi && Boolean(ai?.available)}
                  disabled={!useAi || !ai?.available}
                  onChange={setRewrite}
                  label="Rewrite for online"
                  title="AI rewrites each question so it is clear and works online, keeping its meaning"
                />
              </div>
            </div>
          </div>

          {notice && (
            <div className="px-3 sm:px-5 pt-3 max-w-[900px] w-full mx-auto">
              <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>
            </div>
          )}

          {/* Page */}
          <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-6">
            <div className="mx-auto max-w-[816px] bg-white rounded-sm shadow-[0_1px_3px_#00000014,0_10px_30px_-10px_#14285126] ring-1 ring-slate-200 min-h-[1056px] px-6 sm:px-[72px] py-10 sm:py-[64px]">
              <div className="mb-6 pb-4 border-b border-slate-200 text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{module.program}</p>
                <p className="mt-1 text-lg font-extrabold text-ur-primary-dark">
                  {module.code} · {module.title}
                </p>
              </div>
              <textarea
                ref={textRef}
                value={paper}
                onChange={(e) => setPaper(e.target.value)}
                spellCheck
                aria-label="Exam paper"
                placeholder={`Type, paste from Word, or use Insert above.\n\n1. What does SQL stand for? (1 mark)\nA. Structured Query Language\nB. Simple Query Logic\nC. Sequential Query List\nAnswer: A\n\n2. A primary key can contain NULL values.\nAnswer: False`}
                className="w-full min-h-[760px] resize-none border-0 p-0 text-[15px] leading-[1.85] text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-0 [field-sizing:content]"
              />
            </div>
          </div>

          {/* Status bar */}
          <footer className="shrink-0 h-8 bg-ur-primary-dark text-white/80 text-[11px] px-3 sm:px-5 flex items-center gap-4">
            <span className="tabular-nums">{stats.questions} question{stats.questions === 1 ? '' : 's'}</span>
            <span className="tabular-nums">{stats.words} words</span>
            <span className="hidden sm:inline">{ai?.available ? (useAi ? (rewrite ? 'AI convert + rewrite' : 'AI convert') : 'Built-in parser') : 'Built-in parser'}</span>
            <span className="ml-auto">{savedAt && paper ? `Draft saved on this device ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
          </footer>
        </>
      ) : (
        <>
          {/* Review summary */}
          <div className="shrink-0 bg-white border-b border-slate-200">
            <div className="max-w-[900px] mx-auto px-3 sm:px-5 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <span className="font-bold text-ur-primary-dark tabular-nums">{drafts.length} questions</span>
              <span className="text-ur-muted tabular-nums">{totalMarks} marks</span>
              {toFix > 0 ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                  <TriangleAlert className="w-4 h-4" /> {toFix} to fix before saving
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-ur-accent">
                  <CheckCircle2 className="w-4 h-4" /> Ready to save
                </span>
              )}
              <Badge tone={method === 'ai' ? 'violet' : 'slate'}>
                {method === 'ai' ? <Sparkles className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
                {method === 'ai' ? 'Converted by AI' : 'Built-in parser'}
              </Badge>
              {toFix > 0 && (
                <button
                  type="button"
                  onClick={() => setDrafts((list) => list.filter((d) => !problem(d)))}
                  className="ml-auto text-xs font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Remove the {toFix} with problems
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-6">
            <div className="max-w-[900px] mx-auto space-y-4">
              {notice && <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}
              {drafts.map((draft, index) => (
                <DraftCard
                  key={draft.uid ?? index}
                  index={index}
                  draft={draft}
                  problem={draft.error || problems[index]}
                  topics={topics}
                  onChange={(patch) => update(index, patch)}
                  onRemove={() => setDrafts((list) => list.filter((_, i) => i !== index))}
                />
              ))}
              <button
                type="button"
                onClick={() =>
                  setDrafts((list) => [
                    ...list,
                    { uid: nextUid++, type: 'mcq', prompt: '', options: ['', '', '', ''], correctAnswer: '', modelAnswer: '', keywords: [], marks: 1, difficulty: 'medium', topic: topics[0]?.title || 'General', explanation: '' },
                  ])
                }
                className="w-full py-4 rounded-2xl border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-500 hover:border-ur-primary hover:text-ur-ink cursor-pointer transition-colors inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Add a question
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function SmallToggle({ checked, disabled, onChange, label, title }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string; title: string }) {
  return (
    <label className={`inline-flex items-center gap-2 text-xs font-semibold ${disabled ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 cursor-pointer'}`} title={title}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative w-8 h-[18px] rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed ${checked ? 'bg-ur-primary' : 'bg-slate-300'}`}
      >
        <span className={`absolute top-[2px] left-[2px] w-[14px] h-[14px] bg-white rounded-full shadow transition-transform ${checked ? 'translate-x-[14px]' : ''}`} />
      </button>
      {label === 'Use AI' && <Sparkles className={`w-3.5 h-3.5 ${checked ? 'text-violet-500' : 'text-slate-400'}`} />}
      {label}
    </label>
  );
}

function DraftCard({
  index,
  draft,
  problem,
  topics,
  onChange,
  onRemove,
}: {
  index: number;
  draft: PaperDraft;
  problem: string;
  topics: Array<{ key: string; title: string }>;
  onChange: (patch: Partial<PaperDraft>) => void;
  onRemove: () => void;
}) {
  const written = draft.type === 'short' || draft.type === 'essay';
  const listId = `topics-${draft.uid ?? index}`;
  const [keywordText, setKeywordText] = useState(() => draft.keywords.join(', '));

  const changeType = (type: QuestionType) => {
    const patch: Partial<PaperDraft> = { type, correctAnswer: '' };
    if (type === 'mcq' && draft.options.length < 2) patch.options = ['', '', '', ''];
    if (type === 'truefalse') patch.correctAnswer = 'true';
    if ((type === 'short' || type === 'essay') && !draft.marks) patch.marks = type === 'essay' ? 10 : 4;
    onChange(patch);
  };

  return (
    <article
      className={`bg-white rounded-2xl border shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] ${
        problem ? 'border-amber-300' : 'border-ur-border'
      }`}
    >
      <div className="px-5 py-3 border-b border-ur-border flex flex-wrap items-center gap-2">
        <span className="text-sm font-extrabold text-ur-primary-dark tabular-nums w-7">{index + 1}.</span>
        <select value={draft.type} onChange={(e) => changeType(e.target.value as QuestionType)} aria-label="Question type" className={`${inputClass} !w-auto !py-1.5 text-xs`}>
          {(Object.keys(TYPE_LABEL) as QuestionType[]).map((t) => (
            <option key={t} value={t}>{TYPE_LABEL[t]}</option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-ur-muted">
          <input
            type="number"
            min={0.5}
            max={100}
            step={0.5}
            value={draft.marks}
            onChange={(e) => onChange({ marks: Number(e.target.value) })}
            aria-label="Marks"
            className={`${inputClass} !w-20 !py-1.5 text-xs`}
          />
          marks
        </label>
        <select value={draft.difficulty} onChange={(e) => onChange({ difficulty: e.target.value as PaperDraft['difficulty'] })} aria-label="Difficulty" className={`${inputClass} !w-auto !py-1.5 text-xs`}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <input
          list={listId}
          value={draft.topic}
          onChange={(e) => onChange({ topic: e.target.value })}
          placeholder="Topic"
          aria-label="Topic"
          className={`${inputClass} !w-44 !py-1.5 text-xs`}
        />
        <datalist id={listId}>
          {topics.map((t) => <option key={t.key} value={t.title} />)}
        </datalist>
        <button type="button" onClick={onRemove} aria-label={`Remove question ${index + 1}`} className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        {(problem || draft.note) && (
          <div className="space-y-1.5">
            {problem && (
              <p className="flex items-start gap-1.5 text-xs font-semibold text-amber-700">
                <TriangleAlert className="w-3.5 h-3.5 shrink-0 mt-px" /> {problem}
              </p>
            )}
            {draft.note && (
              <p className="flex items-start gap-1.5 text-xs text-violet-700">
                <Sparkles className="w-3.5 h-3.5 shrink-0 mt-px" /> {draft.note}
              </p>
            )}
          </div>
        )}

        <textarea
          value={draft.prompt}
          onChange={(e) => onChange({ prompt: e.target.value })}
          placeholder="Question text"
          aria-label="Question text"
          rows={2}
          className={`${inputClass} text-[15px] leading-relaxed [field-sizing:content] min-h-[64px]`}
        />

        {draft.type === 'mcq' && (
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-ur-muted mb-1">Options · select the correct one</legend>
            {draft.options.map((option, i) => {
              const key = letter(i);
              const correct = draft.correctAnswer === key;
              return (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChange({ correctAnswer: key })}
                    aria-label={`Mark option ${key} as correct`}
                    aria-pressed={correct}
                    className={`w-8 h-8 shrink-0 rounded-full text-xs font-bold flex items-center justify-center cursor-pointer transition-colors ${
                      correct ? 'bg-ur-accent text-white' : 'border-[1.5px] border-slate-300 text-slate-500 hover:border-ur-accent'
                    }`}
                  >
                    {correct ? <Check className="w-4 h-4" /> : key}
                  </button>
                  <input
                    value={option}
                    onChange={(e) => onChange({ options: draft.options.map((o, j) => (j === i ? e.target.value : o)) })}
                    placeholder={`Option ${key}`}
                    aria-label={`Option ${key}`}
                    className={`${inputClass} ${correct ? '!border-ur-accent/60' : ''}`}
                  />
                  {draft.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const options = draft.options.filter((_, j) => j !== i);
                        const current = draft.correctAnswer.charCodeAt(0) - 65;
                        onChange({ options, correctAnswer: current === i ? '' : current > i ? letter(current - 1) : draft.correctAnswer });
                      }}
                      aria-label={`Remove option ${key}`}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
            {draft.options.length < 8 && (
              <button type="button" onClick={() => onChange({ options: [...draft.options, ''] })} className="ml-10 text-xs font-semibold text-ur-ink hover:underline cursor-pointer">
                + Add option
              </button>
            )}
          </fieldset>
        )}

        {draft.type === 'truefalse' && (
          <div className="flex gap-2" role="radiogroup" aria-label="Correct answer">
            {['true', 'false'].map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={draft.correctAnswer === v}
                onClick={() => onChange({ correctAnswer: v })}
                className={`px-5 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
                  draft.correctAnswer === v ? 'bg-ur-accent text-white' : 'border-[1.5px] border-slate-200 text-slate-600 hover:border-ur-accent'
                }`}
              >
                {v === 'true' ? 'True' : 'False'}
              </button>
            ))}
          </div>
        )}

        {draft.type === 'numeric' && (
          <label className="block max-w-xs">
            <span className="text-xs font-semibold text-ur-muted">Correct answer</span>
            <input value={draft.correctAnswer} inputMode="decimal" onChange={(e) => onChange({ correctAnswer: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
        )}

        {written && (
          <div className="grid gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-ur-muted">Model answer (used for marking)</span>
              <textarea
                value={draft.modelAnswer}
                onChange={(e) => onChange({ modelAnswer: e.target.value })}
                rows={3}
                className={`${inputClass} mt-1 [field-sizing:content] min-h-[80px]`}
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-ur-muted">Keywords (comma separated)</span>
              <input
                value={keywordText}
                onChange={(e) => {
                  setKeywordText(e.target.value);
                  onChange({ keywords: e.target.value.split(',').map((k) => k.trim()).filter(Boolean) });
                }}
                className={`${inputClass} mt-1`}
              />
            </label>
          </div>
        )}

        <label className="block">
          <span className="text-xs font-semibold text-ur-muted">Explanation shown after submitting (optional)</span>
          <input value={draft.explanation} onChange={(e) => onChange({ explanation: e.target.value })} className={`${inputClass} mt-1`} />
        </label>
      </div>
    </article>
  );
}

