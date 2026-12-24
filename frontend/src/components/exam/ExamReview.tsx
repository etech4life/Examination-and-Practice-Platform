import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  MinusCircle,
  CircleDot,
  RotateCcw,
  Sparkles,
  Target,
  Clock,
  ShieldAlert,
  Check,
  X,
  ChevronDown,
  Printer,
  Lightbulb,
  TrendingUp,
  BookOpenCheck,
  MessageSquare,
} from 'lucide-react';
import { CurrentSchoolMark } from '@/components/brand/Brand';
import type { ExamQuestion, ExamSessionData } from '@/services/examService';
import { displayOptions, optionLabel } from './questionOptions';

interface Props {
  session: ExamSessionData;
  reason?: string | null;
  candidate: string;
}

type Outcome = 'correct' | 'partial' | 'incorrect' | 'unanswered';
type Filter = 'all' | Outcome;

const OUTCOME: Record<Outcome, { label: string; text: string; dot: string; tile: string; pill: string; icon: typeof CheckCircle2 }> = {
  correct: {
    label: 'Correct',
    text: 'text-green-700',
    dot: 'bg-green-500',
    tile: 'bg-green-100 text-green-800',
    pill: 'bg-green-100 text-green-800',
    icon: CheckCircle2,
  },
  partial: {
    label: 'Partly correct',
    text: 'text-amber-700',
    dot: 'bg-amber-400',
    tile: 'bg-amber-100 text-amber-900',
    pill: 'bg-amber-100 text-amber-900',
    icon: CircleDot,
  },
  incorrect: {
    label: 'Incorrect',
    text: 'text-red-600',
    dot: 'bg-red-500',
    tile: 'bg-red-100 text-red-700',
    pill: 'bg-red-100 text-red-700',
    icon: XCircle,
  },
  unanswered: {
    label: 'Not answered',
    text: 'text-slate-500',
    dot: 'bg-slate-300',
    tile: 'bg-slate-100 text-slate-500',
    pill: 'bg-slate-100 text-slate-600',
    icon: MinusCircle,
  },
};

function outcomeOf(q: ExamQuestion): Outcome {
  if (!q.answered) return 'unanswered';
  if (q.feedback?.correct) return 'correct';
  return (q.feedback?.awarded ?? 0) > 0 ? 'partial' : 'incorrect';
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

const GENERIC_FEEDBACK = ['Correct.', 'No answer submitted.'];

export default function ExamReview({ session, reason, candidate }: Props) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const result = session.result;
  const passMark = session.theme.assessment.passMark ?? 50;
  const title = session.theme.assessment.title || 'Examination';
  const courseCode = session.theme.course.code || '';

  const outcomes = useMemo(() => session.questions.map(outcomeOf), [session.questions]);
  const counts = useMemo(() => {
    const c: Record<Outcome, number> = { correct: 0, partial: 0, incorrect: 0, unanswered: 0 };
    outcomes.forEach((o) => (c[o] += 1));
    return c;
  }, [outcomes]);
  const topics = useMemo(
    () => Object.values(result?.topicBreakdown || {}).sort((a, b) => a.percentage - b.percentage),
    [result]
  );
  const [submittedAtMs] = useState(() => (result?.submittedAt ? Date.parse(result.submittedAt) : Date.now()));

  if (!result) return null;

  if (result.withheld) {
    const answered = session.questions.filter((q) => q.answered).length;
    return (
      <div className="min-h-screen bg-ur-bg text-black flex items-center justify-center px-4 py-10">
        <section className="bg-white border border-ur-border rounded-2xl shadow-sm max-w-lg w-full p-7 text-center space-y-4" aria-labelledby="held-heading">
          <div className="flex justify-center"><CurrentSchoolMark /></div>
          <CheckCircle2 className="w-10 h-10 text-ur-accent mx-auto" aria-hidden />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-ur-ink">{courseCode} · {title}</p>
            <h1 id="held-heading" className="text-xl font-extrabold text-ur-navy mt-1">Your answers are submitted</h1>
          </div>
          <p className="text-sm text-black/70 leading-relaxed">
            {result.markingStatus === 'pending'
              ? 'Your teacher is marking the written answers. Your result appears on your dashboard once it is released.'
              : 'Your result appears on your dashboard once your teacher releases it.'}
          </p>
          <dl className="grid grid-cols-2 gap-3 text-left">
            <div className="rounded-xl bg-ur-bg p-3">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-black/50">Answered</dt>
              <dd className="text-lg font-extrabold tabular-nums">{answered} / {session.questions.length}</dd>
            </div>
            <div className="rounded-xl bg-ur-bg p-3">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-black/50">Submitted</dt>
              <dd className="text-sm font-bold">{new Date(result.submittedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</dd>
            </div>
          </dl>
          <p className="text-xs text-black/55">
            Candidate <span className="font-semibold tabular-nums">{candidate}</span> ·{' '}
            {reason || (result.autoSubmitted ? 'Submitted automatically by the server.' : 'Submitted by you.')}
          </p>
          <Link to="/dashboard/done" className="inline-flex items-center gap-1.5 px-4 py-2 bg-ur-primary hover:bg-ur-primary-hover text-white text-xs font-bold rounded-lg">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to dashboard
          </Link>
        </section>
      </div>
    );
  }

  const timeUsed = Math.max(0, Math.round((submittedAtMs - Date.parse(session.startedAt)) / 1000));
  const passed = result.passed;
  const pct = Math.max(0, Math.min(100, result.percentage));
  const total = session.totalQuestions || session.questions.length;
  const weakTopics = topics.filter((t) => t.percentage < passMark);
  const indexed = session.questions.map((question, index) => ({ question, index, outcome: outcomes[index] }));
  const shown = indexed.filter((row) => filter === 'all' || row.outcome === filter);

  // One plain-language takeaway, picked from what actually happened.
  const insight: { icon: ReactNode; text: string } =
    counts.unanswered === total
      ? {
          icon: <Lightbulb className="w-4 h-4" />,
          text: 'No answers recorded. Try again and answer every question.',
        }
      : counts.unanswered > 0
        ? {
            icon: <Lightbulb className="w-4 h-4" />,
            text: `${counts.unanswered} left blank. Answer every question next time.`,
          }
        : weakTopics.length
          ? {
              icon: <Target className="w-4 h-4" />,
              text: `Revise ${weakTopics
                .slice(0, 2)
                .map((t) => t.title)
                .join(' and ')}, then try again.`,
            }
          : {
              icon: <TrendingUp className="w-4 h-4" />,
              text: 'Strong in every topic. Take a Mock next.',
            };

  const submittedLabel = new Date(submittedAtMs).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const filters = (['all', 'correct', 'partial', 'incorrect', 'unanswered'] as Filter[]).filter(
    (key) => key === 'all' || counts[key as Outcome] > 0
  );

  return (
    <div className="min-h-screen bg-slate-50 text-black pb-16 print:bg-white">
      <header className="bg-ur-primary-dark text-white print:bg-white print:text-black print:border-b">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CurrentSchoolMark className="w-9 h-9 shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="text-[11px] font-semibold text-white/60 print:text-black/60">{courseCode} · Results</p>
              <h1 className="text-[15px] font-bold truncate">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              title="Print"
              className="h-9 w-9 sm:w-auto sm:px-3 text-white/85 hover:bg-white/10 text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> <span className="hidden sm:inline">Print</span>
            </button>
            <Link
              to="/dashboard/done"
              className="h-9 px-4 bg-white text-ur-primary-dark text-xs font-bold rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- Summary band ---------- */}
      <section className="bg-white border-b border-slate-200" aria-labelledby="score-heading">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-7 flex flex-col md:flex-row md:items-center gap-6 md:gap-8">
          <ScoreRing percentage={pct} passMark={passMark} passed={passed} />

          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-bold rounded-full ${
                  passed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                }`}
              >
                {passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                {passed ? 'Passed' : 'Not passed'}
              </span>
              <span className="text-xs font-semibold text-black/50 tabular-nums">
                {submittedLabel} · {candidate}
                {result.autoSubmitted && ' · auto-submitted'}
              </span>
            </div>
            <h2 id="score-heading" className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ur-primary-dark tabular-nums">
              {result.score}
              <span className="text-black/35"> / {result.maxScore} marks</span>
            </h2>
            {reason && <p className="text-xs text-black/55">{reason}</p>}
            <p className="flex items-start gap-2 text-sm text-black/75 leading-relaxed max-w-2xl">
              <span className="text-ur-ink shrink-0 mt-0.5">{insight.icon}</span>
              <span>{insight.text}</span>
            </p>
          </div>

          <div className="flex md:flex-col gap-2.5 shrink-0 print:hidden">
            {session.theme.assessment.id && (
              <button
                type="button"
                onClick={() => navigate(`/exam/assessment/${session.theme.assessment.id}`)}
                className="h-10 px-5 bg-ur-primary hover:bg-ur-primary-hover text-white text-sm font-bold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" /> Try again
              </button>
            )}
            <Link
              to="/dashboard/modules"
              className="h-10 px-5 border border-slate-300 hover:bg-slate-50 text-sm font-bold rounded-lg inline-flex items-center justify-center gap-1.5"
            >
              <BookOpenCheck className="w-4 h-4" /> Practise more
            </Link>
          </div>
        </div>

        <dl className="max-w-6xl mx-auto px-4 sm:px-8 pb-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat icon={<CheckCircle2 className="w-4 h-4 text-green-600" />} label="Correct" value={`${counts.correct} / ${total}`} />
          <Stat icon={<CircleDot className="w-4 h-4 text-amber-500" />} label="Partly / wrong" value={`${counts.partial} · ${counts.incorrect}`} />
          <Stat icon={<Clock className="w-4 h-4 text-ur-ink" />} label="Time" value={formatDuration(timeUsed)} sub={`/ ${Math.round(session.durationSeconds / 60)} min`} />
          <Stat
            icon={<ShieldAlert className={`w-4 h-4 ${session.tabSwitchCount ? 'text-amber-600' : 'text-ur-ink'}`} />}
            label="Tab switches"
            value={`${session.tabSwitchCount}`}
            sub={`/ ${session.maxTabSwitches}`}
            tone={session.tabSwitchCount ? 'text-amber-700' : ''}
          />
        </dl>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ---------- Answers ---------- */}
        <section aria-labelledby="review-heading" className="lg:col-span-8 min-w-0 space-y-4 scroll-mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="review-heading" className="text-lg font-extrabold text-ur-primary-dark">
              Answers & solutions
            </h2>
            <div className="flex flex-wrap gap-1 p-1 bg-slate-200/60 rounded-xl text-xs font-bold print:hidden" role="group" aria-label="Filter questions">
              {filters.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  aria-pressed={filter === key}
                  className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition ${
                    filter === key ? 'bg-white text-ur-primary-dark shadow-sm' : 'text-black/60 hover:text-black'
                  }`}
                >
                  {key !== 'all' && <span className={`w-2 h-2 rounded-full ${OUTCOME[key as Outcome].dot}`} aria-hidden />}
                  {key === 'all' ? 'All' : OUTCOME[key as Outcome].label}
                  <span className="text-black/40 tabular-nums">{key === 'all' ? total : counts[key as Outcome]}</span>
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 && (
            <p className="p-8 bg-white border border-slate-200 text-sm text-center text-black/55 rounded-2xl">
              No questions here.
            </p>
          )}

          {shown.map(({ question, index, outcome }) => (
            <QuestionCard key={question.instanceId} question={question} number={index + 1} outcome={outcome} />
          ))}
        </section>

        {/* ---------- Side panel ---------- */}
        <aside className="lg:col-span-4 space-y-4 min-w-0 lg:sticky lg:top-4 print:hidden">
          <nav className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4" aria-label="Jump to question">
            <h3 className="text-sm font-extrabold text-ur-primary-dark">Question map</h3>
            <div className="grid grid-cols-6 gap-2">
              {indexed.map(({ index, outcome }) => {
                const meta = OUTCOME[outcome];
                return (
                  <a
                    key={index}
                    href={`#rq-${index + 1}`}
                    onClick={() => setFilter('all')}
                    title={`Question ${index + 1}: ${meta.label}`}
                    className={`aspect-square flex items-center justify-center text-xs font-extrabold tabular-nums rounded-lg transition hover:scale-105 ${meta.tile}`}
                  >
                    {index + 1}
                  </a>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-3 border-t border-slate-100 text-[11px] font-semibold text-black/55">
              {(['correct', 'partial', 'incorrect', 'unanswered'] as Outcome[])
                .filter((o) => counts[o] > 0)
                .map((o) => (
                  <span key={o} className="inline-flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-sm ${OUTCOME[o].dot}`} /> {OUTCOME[o].label}
                  </span>
                ))}
            </div>
          </nav>

          {topics.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4" aria-labelledby="topics-heading">
              <div className="flex items-center justify-between gap-2">
                <h3 id="topics-heading" className="text-sm font-extrabold text-ur-primary-dark">By topic</h3>
                {weakTopics.length > 0 && (
                  <span className="text-[11px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full">
                    {weakTopics.length} to revise
                  </span>
                )}
              </div>
              <ul className="space-y-3.5">
                {topics.map((topic) => {
                  const ok = topic.percentage >= passMark;
                  return (
                    <li key={topic.topic} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold truncate">{topic.title}</span>
                        <span className={`font-bold tabular-nums shrink-0 ${ok ? 'text-green-700' : 'text-red-600'}`}>
                          {topic.percentage}%
                        </span>
                      </div>
                      <div className="relative h-1.5 bg-slate-100 rounded-full" title={`${topic.awarded}/${topic.max} marks`}>
                        {topic.percentage > 0 && (
                          <div
                            className={`absolute inset-y-0 left-0 rounded-full ${ok ? 'bg-green-600' : 'bg-red-500'}`}
                            style={{ width: `${Math.min(100, topic.percentage)}%` }}
                          />
                        )}
                        <div className="absolute -top-1 -bottom-1 w-px bg-slate-400" style={{ left: `${passMark}%` }} aria-hidden />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="text-[11px] text-black/45 inline-flex items-center gap-1.5">
                <span className="w-px h-3 bg-slate-400" aria-hidden /> Pass mark {passMark}%
              </p>
            </section>
          )}
        </aside>
      </main>
    </div>
  );
}

// ---------- pieces ----------

function ScoreRing({ percentage, passMark, passed }: { percentage: number; passMark: number; passed: boolean }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const markAngle = (passMark / 100) * 360 - 90;
  const mx = 60 + r * Math.cos((markAngle * Math.PI) / 180);
  const my = 60 + r * Math.sin((markAngle * Math.PI) / 180);
  return (
    <div className="relative w-32 h-32 shrink-0 self-center md:self-auto" role="img" aria-label={`Score ${percentage}%, pass mark ${passMark}%`}>
      <svg viewBox="0 0 120 120" className="w-full h-full">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#EEF2F6" strokeWidth="9" />
        {percentage > 0 && (
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={passed ? '#16A34A' : '#EF4444'}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${(percentage / 100) * c} ${c}`}
            transform="rotate(-90 60 60)"
          />
        )}
        <circle cx={mx} cy={my} r="3.5" fill="#142851" stroke="#fff" strokeWidth="2" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tabular-nums leading-none text-ur-primary-dark">{Math.round(percentage)}%</span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-black/45 mt-1">Pass {passMark}%</span>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  sub,
  tone = '',
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className="px-4 py-3 bg-slate-50 rounded-xl flex items-center gap-3">
      <span className="w-9 h-9 rounded-lg bg-white shadow-sm flex items-center justify-center shrink-0">{icon}</span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold text-black/50">{label}</dt>
        <dd className={`text-base font-extrabold tabular-nums leading-tight ${tone}`}>
          {value}
          {sub && <span className="text-xs font-semibold text-black/40"> {sub}</span>}
        </dd>
      </div>
    </div>
  );
}

function QuestionCard({ question, number, outcome }: { question: ExamQuestion; number: number; outcome: Outcome }) {
  const meta = OUTCOME[outcome];
  const Icon = meta.icon;
  const options = displayOptions(question);
  const isChoice = options.length > 0;
  const aiFeedback = question.feedback?.aiFeedback;
  const showAi = aiFeedback && !GENERIC_FEEDBACK.includes(aiFeedback) && !aiFeedback.startsWith('Expected answer');

  return (
    <article
      id={`rq-${number}`}
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden scroll-mt-6 break-inside-avoid shadow-[0_1px_2px_#0000000a]"
    >
      <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className={`w-7 h-7 rounded-lg text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${meta.tile}`}>
            {number}
          </span>
          <span className={`inline-flex items-center gap-1 text-xs font-bold ${meta.text}`}>
            <Icon className="w-3.5 h-3.5" />
            {meta.label}
          </span>
          {question.topicTitle && (
            <span className="px-2 py-0.5 bg-slate-100 text-[11px] font-semibold text-black/60 rounded-md truncate">
              {question.topicTitle}
            </span>
          )}
        </div>
        <span className={`shrink-0 h-7 px-2.5 rounded-full text-xs font-extrabold tabular-nums inline-flex items-center ${meta.pill}`}>
          {question.feedback?.awarded ?? 0} / {question.marks}
        </span>
      </div>

      <div className="p-5 space-y-4">
        <p className="text-[15px] font-semibold leading-relaxed whitespace-pre-line text-ur-primary-dark">{question.prompt}</p>

        {isChoice ? (
          <ul className="grid gap-2">
            {options.map((option, i) => {
              const isCorrect = option.key === question.correctAnswer;
              const isPicked = option.key === question.answer;
              return (
                <li
                  key={option.key}
                  className={`flex items-center gap-3 px-3.5 py-2.5 border-2 rounded-xl text-sm ${
                    isCorrect
                      ? 'border-green-500 bg-green-50'
                      : isPicked
                        ? 'border-red-400 bg-red-50'
                        : 'border-slate-100 text-black/60'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      isCorrect ? 'bg-green-600 text-white' : isPicked ? 'bg-red-500 text-white' : 'bg-slate-100'
                    }`}
                  >
                    {isCorrect ? <Check className="w-4 h-4" /> : isPicked ? <X className="w-4 h-4" /> : optionLabel(option.key, i)}
                  </span>
                  <span className="flex-1 font-medium">{option.text}</span>
                  {isPicked && (
                    <span className={`text-[11px] font-bold ${isCorrect ? 'text-green-700' : 'text-red-600'}`}>Your answer</span>
                  )}
                  {isCorrect && !isPicked && <span className="text-[11px] font-bold text-green-700">Correct answer</span>}
                </li>
              );
            })}
            {!question.answered && (
              <li className="text-xs font-semibold text-black/45 inline-flex items-center gap-1.5 pt-0.5">
                <MinusCircle className="w-3.5 h-3.5" /> No option chosen
              </li>
            )}
          </ul>
        ) : (
          <div className="space-y-2.5">
            <AnswerBox label="Your answer" tone={question.answered ? (outcome === 'correct' ? 'good' : outcome === 'partial' ? 'warn' : 'bad') : 'empty'}>
              {question.answered ? question.answer : 'Not answered'}
            </AnswerBox>
            {question.correctAnswer && (
              <AnswerBox label={question.type === 'numeric' ? 'Correct answer' : 'Model answer'} tone="model">
                {question.correctAnswer}
              </AnswerBox>
            )}
          </div>
        )}

        {(showAi || question.feedback?.teacherComment) && (
          <div className="grid gap-2">
            {showAi && (
              <Note icon={<Sparkles className="w-4 h-4 text-violet-500" />} title={question.feedback?.teacherMarked ? 'Feedback · mark confirmed by teacher' : 'Feedback'} cls="bg-violet-50 text-violet-950">
                {aiFeedback}
              </Note>
            )}
            {question.feedback?.teacherComment && (
              <Note icon={<MessageSquare className="w-4 h-4 text-emerald-600" />} title="Teacher" cls="bg-emerald-50 text-emerald-950">
                {question.feedback.teacherComment}
              </Note>
            )}
          </div>
        )}

        {question.explanation && (
          <details open={outcome !== 'correct'} className="group border border-slate-200 rounded-xl">
            <summary className="px-4 py-2.5 cursor-pointer list-none flex items-center justify-between text-sm font-bold text-ur-primary-dark select-none">
              <span className="inline-flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-ur-ink" /> Worked solution
              </span>
              <ChevronDown className="w-4 h-4 text-black/40 transition-transform group-open:rotate-180" />
            </summary>
            <p className="px-4 pb-4 text-sm text-black/75 leading-relaxed whitespace-pre-line">{question.explanation}</p>
          </details>
        )}
      </div>
    </article>
  );
}

function Note({ icon, title, cls, children }: { icon: ReactNode; title: string; cls: string; children: ReactNode }) {
  return (
    <div className={`flex items-start gap-2.5 p-3.5 rounded-xl text-sm leading-relaxed ${cls}`}>
      <span className="shrink-0 mt-0.5">{icon}</span>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">{title}</p>
        <p>{children}</p>
      </div>
    </div>
  );
}

function AnswerBox({
  label,
  tone,
  children,
}: {
  label: string;
  tone: 'good' | 'warn' | 'bad' | 'empty' | 'model';
  children: ReactNode;
}) {
  const cls = {
    good: 'border-l-green-500 bg-green-50/50',
    warn: 'border-l-amber-400 bg-amber-50/50',
    bad: 'border-l-red-400 bg-red-50/40',
    empty: 'border-l-slate-300 bg-slate-50 text-black/45 italic',
    model: 'border-l-green-600 bg-white ring-1 ring-green-200',
  }[tone];
  return (
    <div className={`px-4 py-3 border-l-4 rounded-r-xl text-sm ${cls}`}>
      <p className={`text-[11px] font-bold uppercase tracking-wider mb-1 not-italic ${tone === 'model' ? 'text-green-700' : 'text-black/50'}`}>
        {tone === 'model' && <CheckCircle2 className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />}
        {label}
      </p>
      <p className="whitespace-pre-line leading-relaxed">{children}</p>
    </div>
  );
}
