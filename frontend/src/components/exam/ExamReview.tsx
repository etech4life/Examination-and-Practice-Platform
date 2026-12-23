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
  ListChecks,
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

const OUTCOME: Record<Outcome, { label: string; text: string; bar: string; chip: string; icon: typeof CheckCircle2 }> = {
  correct: {
    label: 'Correct',
    text: 'text-green-700',
    bar: 'border-l-green-600',
    chip: 'bg-green-50 border-green-200 text-green-800',
    icon: CheckCircle2,
  },
  partial: {
    label: 'Partly correct',
    text: 'text-amber-700',
    bar: 'border-l-amber-500',
    chip: 'bg-amber-50 border-amber-200 text-amber-900',
    icon: CircleDot,
  },
  incorrect: {
    label: 'Incorrect',
    text: 'text-red-600',
    bar: 'border-l-red-500',
    chip: 'bg-red-50 border-red-200 text-red-700',
    icon: XCircle,
  },
  unanswered: {
    label: 'Not answered',
    text: 'text-slate-500',
    bar: 'border-l-slate-300',
    chip: 'bg-slate-100 border-slate-200 text-slate-600',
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
          text: 'No answers were recorded in this attempt. Retake it and answer every question: unanswered questions always score zero.',
        }
      : counts.unanswered > 0
        ? {
            icon: <Lightbulb className="w-4 h-4" />,
            text: `${counts.unanswered} question${counts.unanswered === 1 ? ' was' : 's were'} left blank. An attempt at every question usually earns at least partial marks.`,
          }
        : weakTopics.length
          ? {
              icon: <Target className="w-4 h-4" />,
              text: `Focus your revision on ${weakTopics
                .slice(0, 2)
                .map((t) => t.title)
                .join(' and ')}, then try again.`,
            }
          : {
              icon: <TrendingUp className="w-4 h-4" />,
              text: 'Strong result across every topic. Try a mock or final simulation next to test yourself under exam conditions.',
            };

  return (
    <div className="min-h-screen bg-slate-50 text-black pb-16 print:bg-white">
      <header className="bg-ur-primary-dark text-white px-4 sm:px-8 py-4 print:bg-white print:text-black print:border-b">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CurrentSchoolMark />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-white/75 font-bold print:text-black/60">
                {courseCode} · Attempt results
              </p>
              <h1 className="text-sm sm:text-base font-extrabold truncate">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 border border-white/30 hover:bg-white/10 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <Link
              to="/dashboard/done"
              className="px-4 py-2 bg-white text-ur-primary-dark text-xs font-bold rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* ---------- Score hero ---------- */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden" aria-labelledby="score-heading">
          <div className="p-5 sm:p-7 flex flex-col md:flex-row md:items-center gap-6">
            <ScoreRing percentage={pct} passMark={passMark} passed={passed} />

            <div className="flex-1 min-w-0 space-y-3">
              <div className="space-y-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 border text-[10px] font-bold uppercase tracking-wider rounded-lg ${
                    passed ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {passed ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  {passed ? 'Passed' : 'Not passed'}
                </span>
                <h2 id="score-heading" className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {passed
                    ? `Well done: ${result.score} of ${result.maxScore} marks`
                    : `${result.score} of ${result.maxScore} marks, ${Math.max(0, passMark - Math.round(pct))} points below the pass mark`}
                </h2>
                <p className="text-xs text-black/60">
                  Graded by the exam server · Candidate <span className="tabular-nums font-semibold">{candidate}</span> ·{' '}
                  {reason || (result.autoSubmitted ? 'Submitted automatically by the server.' : 'Submitted by the candidate.')}
                </p>
              </div>

              <div className="flex items-start gap-2.5 p-3 bg-sky-50 border border-sky-100 rounded-lg text-xs text-ur-navy leading-relaxed">
                <span className="text-ur-ink shrink-0 mt-px">{insight.icon}</span>
                <span>{insight.text}</span>
              </div>

              <div className="flex flex-wrap gap-2.5 print:hidden">
                {session.theme.assessment.id && (
                  <button
                    type="button"
                    onClick={() => navigate(`/exam/assessment/${session.theme.assessment.id}`)}
                    className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => document.getElementById('review-heading')?.scrollIntoView({ behavior: 'smooth' })}
                  className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpenCheck className="w-3.5 h-3.5" /> Review worked solutions
                </button>
              </div>
            </div>
          </div>

          {/* Answer distribution bar */}
          <div className="px-5 sm:px-7 pb-5">
            <div className="flex h-2 rounded-full overflow-hidden bg-slate-100" aria-hidden>
              {(['correct', 'partial', 'incorrect', 'unanswered'] as Outcome[]).map((o) =>
                counts[o] ? (
                  <div
                    key={o}
                    className={
                      o === 'correct' ? 'bg-green-600' : o === 'partial' ? 'bg-amber-400' : o === 'incorrect' ? 'bg-red-500' : 'bg-slate-300'
                    }
                    style={{ width: `${(counts[o] / total) * 100}%` }}
                  />
                ) : null
              )}
            </div>
          </div>

          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border-t border-slate-200">
            <Stat icon={<ListChecks className="w-4 h-4" />} label="Correct" value={`${counts.correct} / ${total}`}>
              {counts.partial ? `+ ${counts.partial} partly correct` : `${counts.incorrect} incorrect`}
            </Stat>
            <Stat icon={<MinusCircle className="w-4 h-4" />} label="Unanswered" value={String(counts.unanswered)}>
              {counts.unanswered ? 'Scored zero' : 'Every question attempted'}
            </Stat>
            <Stat icon={<Clock className="w-4 h-4" />} label="Time used" value={formatDuration(timeUsed)}>
              of {Math.round(session.durationSeconds / 60)} min allowed
            </Stat>
            <Stat
              icon={<ShieldAlert className="w-4 h-4" />}
              label="Tab switches"
              value={`${session.tabSwitchCount} / ${session.maxTabSwitches}`}
              tone={session.tabSwitchCount ? 'text-amber-700' : ''}
            >
              {session.tabSwitchCount ? 'Recorded for staff review' : 'No integrity flags'}
            </Stat>
          </dl>
        </section>

        {/* ---------- Topics ---------- */}
        {topics.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-lg" aria-labelledby="topics-heading">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-ur-ink" />
                <div>
                  <h2 id="topics-heading" className="text-sm font-extrabold">Performance by topic</h2>
                  <p className="text-xs text-black/60">Weakest first. The line marks the {passMark}% pass mark.</p>
                </div>
              </div>
              {weakTopics.length > 0 && (
                <span className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-lg">
                  {weakTopics.length} topic{weakTopics.length === 1 ? '' : 's'} to revise
                </span>
              )}
            </div>
            <ul className="p-5 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              {topics.map((topic) => {
                const ok = topic.percentage >= passMark;
                return (
                  <li key={topic.topic} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-bold truncate">{topic.title}</span>
                      <span className={`font-bold tabular-nums shrink-0 ${ok ? 'text-green-700' : 'text-red-600'}`}>
                        {topic.percentage}%
                        <span className="font-medium text-black/45"> · {topic.awarded}/{topic.max} marks</span>
                      </span>
                    </div>
                    <div className="relative h-2 bg-slate-100 rounded-full">
                      {topic.percentage > 0 && (
                        <div
                          className={`absolute inset-y-0 left-0 rounded-full ${ok ? 'bg-green-600' : 'bg-red-500'}`}
                          style={{ width: `${Math.min(100, topic.percentage)}%` }}
                        />
                      )}
                      <div
                        className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-500/60"
                        style={{ left: `${passMark}%` }}
                        aria-hidden
                      />
                    </div>
                    <p className="text-[10px] text-black/50">
                      {topic.questions} question{topic.questions === 1 ? '' : 's'}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* ---------- Questions ---------- */}
        <section aria-labelledby="review-heading" className="space-y-3 scroll-mt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="review-heading" className="text-sm font-extrabold">Questions and worked solutions</h2>
              <p className="text-xs text-black/60">Jump to a question, or filter by result.</p>
            </div>
            <div className="flex flex-wrap border border-slate-300 rounded-lg overflow-hidden text-xs font-bold bg-white print:hidden" role="group" aria-label="Filter questions">
              {(['all', 'correct', 'partial', 'incorrect', 'unanswered'] as Filter[])
                .filter((key) => key === 'all' || counts[key as Outcome] > 0)
                .map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    aria-pressed={filter === key}
                    className={`px-3 py-1.5 border-r last:border-r-0 border-slate-200 cursor-pointer ${
                      filter === key ? 'bg-ur-primary-dark text-white' : 'hover:bg-slate-50'
                    }`}
                  >
                    {key === 'all' ? 'All' : OUTCOME[key as Outcome].label}{' '}
                    <span className={filter === key ? 'text-white/70' : 'text-black/45'}>
                      {key === 'all' ? total : counts[key as Outcome]}
                    </span>
                  </button>
                ))}
            </div>
          </div>

          {/* Question jump strip */}
          <nav className="flex flex-wrap gap-1.5 print:hidden" aria-label="Jump to question">
            {indexed.map(({ index, outcome }) => {
              const meta = OUTCOME[outcome];
              return (
                <a
                  key={index}
                  href={`#rq-${index + 1}`}
                  title={`Question ${index + 1}: ${meta.label}`}
                  className={`w-9 h-9 flex items-center justify-center border text-xs font-extrabold rounded-lg hover:ring-2 hover:ring-ur-primary/30 ${meta.chip}`}
                >
                  {index + 1}
                </a>
              );
            })}
          </nav>

          {shown.length === 0 && (
            <p className="p-6 bg-white border border-slate-200 text-xs text-center text-black/60 rounded-lg">
              No questions in this view.
            </p>
          )}

          {shown.map(({ question, index, outcome }) => (
            <QuestionCard key={question.instanceId} question={question} number={index + 1} outcome={outcome} />
          ))}
        </section>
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
    <div className="relative w-36 h-36 shrink-0 self-center md:self-auto" role="img" aria-label={`Score ${percentage}%, pass mark ${passMark}%`}>
      <svg viewBox="0 0 120 120" className="w-full h-full">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#E2E8F0" strokeWidth="10" />
        {percentage > 0 && (
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke={passed ? '#16A34A' : '#EF4444'}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${(percentage / 100) * c} ${c}`}
            transform="rotate(-90 60 60)"
          />
        )}
        <circle cx={mx} cy={my} r="4" fill="#0F172A" stroke="#fff" strokeWidth="2" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tabular-nums leading-none">{Math.round(percentage)}%</span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-black/50 mt-1">Pass {passMark}%</span>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  tone = '',
  children,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone?: string;
  children?: ReactNode;
}) {
  return (
    <div className="p-4 sm:px-5 bg-white">
      <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/55">
        <span className="text-ur-ink">{icon}</span>
        {label}
      </dt>
      <dd className={`text-xl font-extrabold tabular-nums mt-1 ${tone}`}>{value}</dd>
      {children && <dd className="text-[11px] text-black/55">{children}</dd>}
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
      className={`bg-white border border-slate-200 border-l-4 ${meta.bar} rounded-lg p-4 sm:p-5 space-y-3 scroll-mt-6 break-inside-avoid`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold text-black/45">Question {number}</span>
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[10px] font-bold uppercase tracking-wide rounded-lg ${meta.chip}`}>
              <Icon className="w-3 h-3" />
              {meta.label}
            </span>
            {question.topicTitle && (
              <span className="text-[10px] font-semibold uppercase tracking-wide text-black/45">{question.topicTitle}</span>
            )}
          </div>
          <p className="text-sm font-semibold leading-relaxed whitespace-pre-line">{question.prompt}</p>
        </div>
        <span className={`shrink-0 text-sm font-extrabold tabular-nums ${meta.text}`}>
          {question.feedback?.awarded ?? 0}
          <span className="text-black/40 font-bold">/{question.marks}</span>
        </span>
      </div>

      {isChoice ? (
        <ul className="grid gap-1.5">
          {options.map((option, i) => {
            const isCorrect = option.key === question.correctAnswer;
            const isPicked = option.key === question.answer;
            return (
              <li
                key={option.key}
                className={`flex items-center gap-2.5 px-3 py-2 border rounded-lg text-xs ${
                  isCorrect
                    ? 'border-green-300 bg-green-50'
                    : isPicked
                      ? 'border-red-300 bg-red-50'
                      : 'border-slate-200 bg-white text-black/70'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full border text-[10px] font-extrabold flex items-center justify-center shrink-0 ${
                    isCorrect
                      ? 'bg-green-600 border-green-600 text-white'
                      : isPicked
                        ? 'bg-red-500 border-red-500 text-white'
                        : 'bg-slate-50 border-slate-300'
                  }`}
                >
                  {optionLabel(option.key, i)}
                </span>
                <span className="flex-1 font-medium">{option.text}</span>
                {isPicked && (
                  <span className={`text-[10px] font-bold uppercase ${isCorrect ? 'text-green-700' : 'text-red-600'}`}>
                    Your answer
                  </span>
                )}
                {isCorrect && !isPicked && <span className="text-[10px] font-bold uppercase text-green-700">Correct answer</span>}
              </li>
            );
          })}
          {!question.answered && <li className="text-[11px] text-black/50 pt-0.5">You did not choose an option.</li>}
        </ul>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          <AnswerBox label="Your answer" tone={question.answered ? 'neutral' : 'empty'}>
            {question.answered ? question.answer : 'Not answered'}
          </AnswerBox>
          {question.correctAnswer && (
            <AnswerBox label={question.type === 'numeric' ? 'Correct answer' : 'Model answer'} tone="good">
              {question.correctAnswer}
            </AnswerBox>
          )}
        </div>
      )}

      {showAi && (
        <p className="flex items-start gap-2 p-2.5 bg-indigo-50 border border-indigo-100 rounded-lg text-xs text-indigo-950 leading-relaxed">
          <Sparkles className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>
            <span className="font-bold">{question.feedback?.teacherMarked ? 'AI feedback (mark confirmed by your teacher): ' : 'Marker feedback: '}</span>
            {aiFeedback}
          </span>
        </p>
      )}

      {question.feedback?.teacherComment && (
        <p className="flex items-start gap-2 p-2.5 bg-emerald-50 border border-emerald-100 rounded-lg text-xs text-emerald-950 leading-relaxed">
          <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>
            <span className="font-bold">Teacher's comment: </span>
            {question.feedback.teacherComment}
          </span>
        </p>
      )}

      {question.explanation && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed">
          <p className="font-bold text-ur-primary-dark mb-0.5 inline-flex items-center gap-1.5">
            <BookOpenCheck className="w-3.5 h-3.5" /> Worked solution
          </p>
          <p className="text-black/80">{question.explanation}</p>
        </div>
      )}
    </article>
  );
}

function AnswerBox({ label, tone, children }: { label: string; tone: 'neutral' | 'good' | 'empty'; children: ReactNode }) {
  const cls =
    tone === 'good'
      ? 'border-green-200 bg-green-50/60'
      : tone === 'empty'
        ? 'border-dashed border-slate-300 bg-white text-black/45 italic'
        : 'border-slate-200 bg-white';
  return (
    <div className={`p-3 border rounded-lg text-xs ${cls}`}>
      <p className={`text-[10px] font-bold uppercase tracking-wide mb-1 not-italic ${tone === 'good' ? 'text-green-800' : 'text-black/50'}`}>
        {label}
      </p>
      <p className="whitespace-pre-line leading-relaxed">{children}</p>
    </div>
  );
}
