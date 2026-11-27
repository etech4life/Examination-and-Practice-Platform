import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Clock,
  AlertTriangle,
  ShieldAlert,
  Bookmark,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Send,
  Lock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Timer,
} from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import { authService } from '@/services/authService';
import { examService, mapBackendQuestions } from '@/services/examService';
import type { PendingExamItem } from '@/services/studentService';
import { getExamDataForId } from '@/data/examQuestionBank';
import { useExamSession } from '@/hooks/useExamSession';
import { useExamTimer } from '@/hooks/useExamTimer';
import type { QuestionWithAnswer } from '@/types';

const MAX_VIOLATIONS = 3;

function formatSeconds(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function ExamPage() {
  const { examId = 'cst-2201' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const passedBrief = (location.state as { exam?: PendingExamItem } | null)?.exam || null;
  const examConfig = getExamDataForId(examId, passedBrief);

  const student = authService.getStoredStudent();
  const studentRegNo = student?.registrationNumber || '221000123';

  const [totalDurationSeconds, setTotalDurationSeconds] = useState(
    examConfig.durationMinutes * 60
  );
  const perQuestionSeconds = examConfig.perQuestionSeconds;
  const authToken = localStorage.getItem('auth_token');
  const hasBackendSession = Boolean(authToken && authToken !== 'local-workspace-session');

  const [sessionId, setSessionId] = useState(() => `ur-${examId}-${Date.now()}`);
  const [backendSessionId, setBackendSessionId] = useState<string | null>(null);
  const [isBackendLoading, setIsBackendLoading] = useState(hasBackendSession);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [backendProgress, setBackendProgress] = useState<{
    answers: Record<string, string>;
    currentIndex: number;
  } | null>(null);
  const [questions, setQuestions] = useState<QuestionWithAnswer[]>(examConfig.questions);
  const [questionTimers, setQuestionTimers] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const q of examConfig.questions) {
      initial[q.id] = q.perQuestionSeconds || perQuestionSeconds;
    }
    return initial;
  });
  const [expiredIds, setExpiredIds] = useState<string[]>([]);

  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [violationCount, setViolationCount] = useState(0);
  const [securityBanner, setSecurityBanner] = useState<string | null>(null);
  const [tabWarningOpen, setTabWarningOpen] = useState(false);
  const [submissionReason, setSubmissionReason] = useState<string | null>(null);
  const [showAnswerReview, setShowAnswerReview] = useState(false);

  const lastViolationAtRef = useRef<number>(0);

  // Initialize live backend exam session when authenticated with a real token
  useEffect(() => {
    if (!hasBackendSession) return;

    let mounted = true;
    async function initServerSession() {
      try {
        const startedSession = await examService.startExamSession(examId);
        await examService.beginExamSession(startedSession.id);
        const liveSession = await examService.getExamSession(startedSession.id);
        if (!mounted) return;

        const serverQuestions = mapBackendQuestions(liveSession.questions || []);
        if (serverQuestions.length === 0) {
          throw new Error('The exam session has no questions.');
        }

        setBackendSessionId(liveSession.id);
        setSessionId(liveSession.id);
        setQuestions(serverQuestions);
        setBackendProgress({
          answers: Object.fromEntries(
            (liveSession.answers || []).map((answer) => [answer.instanceId, answer.value])
          ),
          currentIndex: liveSession.currentIndex || 0,
        });
        setTotalDurationSeconds(
          liveSession.durationSeconds || examConfig.durationMinutes * 60
        );
        const timers: Record<string, number> = {};
        for (const question of serverQuestions) {
          timers[question.id] = question.perQuestionSeconds || perQuestionSeconds;
        }
        setQuestionTimers(timers);
      } catch (error) {
        if (mounted) {
          setBackendError(
            error instanceof Error
              ? error.message
              : 'Unable to start an exam session with the backend.'
          );
        }
      } finally {
        if (mounted) setIsBackendLoading(false);
      }
    }

    initServerSession();
    return () => {
      mounted = false;
    };
  }, [examId, hasBackendSession, examConfig.durationMinutes, perQuestionSeconds]);

  const {
    currentIndex,
    currentQuestion,
    answers,
    flaggedIds,
    answeredCount,
    unansweredCount,
    totalCount,
    isSubmitted,
    result,
    selectAnswer,
    clearAnswer,
    toggleFlag,
    goToNext,
    goToPrev,
    jumpToQuestion,
    restoreProgress,
    submitExam,
  } = useExamSession({
    sessionId,
    examType: 'past-paper',
    title: `${examConfig.courseCode} — ${examConfig.title}`,
    questions,
    totalDurationSeconds,
  });

  useEffect(() => {
    if (backendSessionId && backendProgress) {
      restoreProgress(backendProgress.answers, backendProgress.currentIndex);
    }
  }, [backendProgress, backendSessionId, restoreProgress]);

  const saveBackendAnswer = useCallback(
    (questionId: string, value: string) => {
      if (backendSessionId) {
        examService
          .submitAnswer(backendSessionId, questionId, value, currentIndex)
          .catch(() => {
            setSecurityBanner('Your answer could not be saved to the exam server. Please try again.');
          });
      }
    },
    [backendSessionId, currentIndex]
  );

  const handleSelectOption = useCallback(
    (questionId: string, optionId: string) => {
      selectAnswer(questionId, optionId);
      saveBackendAnswer(questionId, optionId);
    },
    [saveBackendAnswer, selectAnswer]
  );

  const handleFreeTextAnswer = useCallback(
    (questionId: string, value: string) => {
      selectAnswer(questionId, value);
    },
    [selectAnswer]
  );

  const {
    remainingSeconds: totalRemainingSeconds,
    formattedTime: totalFormattedTime,
    isUrgent: totalIsUrgent,
    isCritical: totalIsCritical,
  } = useExamTimer({
    initialSeconds: totalDurationSeconds,
    isPaused: isSubmitted,
    onTimeout: () => {
      if (!isSubmitted) {
        setSubmissionReason('Total examination time elapsed.');
        submitExam(totalDurationSeconds);
      }
    },
  });

  const finishExam = useCallback(
    async (reason?: string) => {
      if (isSubmitted) return;
      if (reason) setSubmissionReason(reason);
      const elapsed = Math.max(1, totalDurationSeconds - totalRemainingSeconds);
      setShowSubmitModal(false);
      setTabWarningOpen(false);

      if (backendSessionId) {
        try {
          const serverResult = await examService.submitExam(
            backendSessionId,
            `${examConfig.courseCode} — ${examConfig.title}`,
            Object.entries(answers).map(([instanceId, value]) => ({ instanceId, value }))
          );
          submitExam(elapsed, serverResult);
          return;
        } catch {
          setSecurityBanner(
            'The exam server could not submit your answers. Please retry submission.'
          );
          return;
        }
      }

      submitExam(elapsed);
    },
    [
      answers,
      backendSessionId,
      examConfig.courseCode,
      examConfig.title,
      isSubmitted,
      submitExam,
      totalDurationSeconds,
      totalRemainingSeconds,
    ]
  );

  const recordViolation = useCallback(
    (message: string, openModal: boolean) => {
      if (isSubmitted) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 800) return;
      lastViolationAtRef.current = now;

      setSecurityBanner(message);
      if (backendSessionId) {
        examService
          .reportIntegrityViolation(backendSessionId, 'exam_security_alert', message)
          .catch(() => {
            setSecurityBanner('An exam integrity event could not be sent to the server.');
          });
      }

      setViolationCount((prev) => {
        const next = prev + 1;
        if (next >= MAX_VIOLATIONS) {
          setTimeout(() => {
            finishExam('Exam auto-submitted after exceeding the maximum integrity violation limit.');
          }, 50);
        } else if (openModal) {
          setTabWarningOpen(true);
        }
        return next;
      });
    },
    [backendSessionId, finishExam, isSubmitted]
  );

  // Toggle body class for print protection while exam is live
  useEffect(() => {
    if (!isSubmitted) {
      document.body.classList.add('exam-active');
    } else {
      document.body.classList.remove('exam-active');
    }
    return () => {
      document.body.classList.remove('exam-active');
    };
  }, [isSubmitted]);

  // Frontend Exam Security: no copy, no right-click, screenshot & tab-switch deterrence
  useEffect(() => {
    if (isSubmitted) return;

    const handleCopyOrMenu = (e: Event) => {
      e.preventDefault();
      setSecurityBanner('Copying, pasting, and right-clicking are disabled during the examination.');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const hasModifier = e.ctrlKey || e.metaKey;

      if (hasModifier && ['c', 'x', 'v', 'a', 'u', 's', 'p'].includes(key)) {
        e.preventDefault();
        setSecurityBanner('Keyboard copy, save, print, and inspect shortcuts are disabled during the exam.');
        return;
      }

      if (
        e.key === 'F12' ||
        (hasModifier && e.shiftKey && ['i', 'j', 'c'].includes(key))
      ) {
        e.preventDefault();
        setSecurityBanner('Developer tools shortcuts are disabled during the examination.');
        return;
      }

      if (e.key === 'PrintScreen' || (hasModifier && e.shiftKey && key === 's')) {
        e.preventDefault();
        try {
          navigator.clipboard?.writeText?.('');
        } catch {
          // Clipboard overwrite may require permission depending on browser
        }
        recordViolation('Screenshot attempt detected. Taking screenshots is prohibited during the exam.', true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        try {
          navigator.clipboard?.writeText?.('');
        } catch {
          // ignore
        }
        recordViolation('Screenshot capture attempt blocked. Keep exam content confidential.', true);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordViolation(
          'Tab switch detected. Opening or viewing another browser tab is not allowed during the exam.',
          true
        );
      }
    };

    const handleWindowBlur = () => {
      recordViolation(
        'Exam window focus lost. Switching applications or browser tabs is not allowed during the exam.',
        true
      );
    };

    document.addEventListener('copy', handleCopyOrMenu);
    document.addEventListener('cut', handleCopyOrMenu);
    document.addEventListener('paste', handleCopyOrMenu);
    document.addEventListener('contextmenu', handleCopyOrMenu);
    document.addEventListener('dragstart', handleCopyOrMenu);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('copy', handleCopyOrMenu);
      document.removeEventListener('cut', handleCopyOrMenu);
      document.removeEventListener('paste', handleCopyOrMenu);
      document.removeEventListener('contextmenu', handleCopyOrMenu);
      document.removeEventListener('dragstart', handleCopyOrMenu);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [isSubmitted, recordViolation]);

  // Per-question countdown timer
  useEffect(() => {
    if (isSubmitted || !currentQuestion || tabWarningOpen) return;

    const currentQId = currentQuestion.id;
    const interval = window.setInterval(() => {
      setQuestionTimers((prev) => {
        const currentRemaining = prev[currentQId] ?? 0;
        if (currentRemaining <= 1) {
          const updated = { ...prev, [currentQId]: 0 };

          setExpiredIds((prevExpired) => {
            if (prevExpired.includes(currentQId)) return prevExpired;
            const nextExpired = [...prevExpired, currentQId];

            const nextAvailableIndex = questions.findIndex(
              (q, idx) => idx > currentIndex && !nextExpired.includes(q.id)
            );
            const fallbackAvailableIndex = questions.findIndex(
              (q) => !nextExpired.includes(q.id)
            );

            setTimeout(() => {
              if (nextAvailableIndex !== -1) {
                jumpToQuestion(nextAvailableIndex);
              } else if (fallbackAvailableIndex !== -1) {
                jumpToQuestion(fallbackAvailableIndex);
              } else {
                finishExam('All question countdown timers completed.');
              }
            }, 0);

            return nextExpired;
          });

          return updated;
        }
        return { ...prev, [currentQId]: currentRemaining - 1 };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    currentIndex,
    currentQuestion,
    finishExam,
    isSubmitted,
    jumpToQuestion,
    questions,
    tabWarningOpen,
  ]);

  const currentQuestionSeconds = currentQuestion ? (questionTimers[currentQuestion.id] ?? 0) : 0;
  const isCurrentQuestionExpired = currentQuestion ? expiredIds.includes(currentQuestion.id) : false;
  const questionTimerPercent = Math.round((currentQuestionSeconds / perQuestionSeconds) * 100);

  if (isBackendLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-semibold text-[#004D70]">
        Connecting to the exam server...
      </div>
    );
  }

  if (backendError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
        <p className="max-w-lg text-sm font-semibold text-red-700">{backendError}</p>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="px-4 py-2 bg-[#00618B] text-white text-xs font-bold rounded-[2px]"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // ---------------- SUBMITTED / RESULTS VIEW ----------------
  if (isSubmitted && result) {
    const isPassing = result.percentage >= 50;
    const minsTaken = Math.floor(result.timeTaken / 60);
    const secsTaken = result.timeTaken % 60;

    return (
      <div className="w-full max-w-full overflow-x-hidden min-h-screen bg-slate-50 text-black font-sans pb-12">
        <header className="bg-[#004D70] text-white px-4 sm:px-8 py-4 border-b border-white/10">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src={urLogo} alt="UR Logo" className="w-9 h-9 rounded-full bg-white p-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-white/80 font-bold">
                  Examination Completed
                </p>
                <h1 className="text-sm sm:text-base font-extrabold truncate">{result.paperTitle}</h1>
              </div>
            </div>
            <Link
              to="/dashboard"
              className="px-4 py-2 bg-white text-[#004D70] text-xs font-bold rounded-[2px] hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Dashboard
            </Link>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
          <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
            <div className={`px-6 py-6 text-white ${isPassing ? 'bg-[#00618B]' : 'bg-[#004D70]'}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    Official Score Summary · Student {studentRegNo}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold">
                    {isPassing ? 'Exam Passed' : 'Practice Attempt Recorded'}
                  </h2>
                  {submissionReason && (
                    <p className="text-xs text-white/90 font-medium">{submissionReason}</p>
                  )}
                </div>

                <div className="bg-white/15 border border-white/25 px-5 py-3 rounded-[2px] text-center shrink-0">
                  <p className="text-2xl sm:text-3xl font-extrabold">
                    {result.score} / {result.totalMarks}
                  </p>
                  <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                    {result.percentage}% Accuracy
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-center">
              <div className="p-4">
                <p className="text-[11px] font-bold uppercase text-black/60">Questions</p>
                <p className="text-lg font-extrabold text-black mt-0.5">
                  {result.questionCount ?? result.answers.length}
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] font-bold uppercase text-black/60">Correct</p>
                <p className="text-lg font-extrabold text-[#00618B] mt-0.5">
                  {result.correctCount ??
                    (result.answers.length > 0
                      ? result.answers.filter((answer) => answer.isCorrect).length
                      : '—')}
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] font-bold uppercase text-black/60">Time Used</p>
                <p className="text-lg font-extrabold text-black mt-0.5 tabular-nums">
                  {minsTaken}m {secsTaken.toString().padStart(2, '0')}s
                </p>
              </div>
              <div className="p-4">
                <p className="text-[11px] font-bold uppercase text-black/60">Integrity Flags</p>
                <p
                  className={`text-lg font-extrabold mt-0.5 ${
                    violationCount > 0 ? 'text-red-600' : 'text-black'
                  }`}
                >
                  {violationCount} / {MAX_VIOLATIONS}
                </p>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              {result.answers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAnswerReview((prev) => !prev)}
                  className="px-4 py-2 bg-white border border-slate-300 text-xs font-bold text-black rounded-[2px] hover:bg-slate-100 cursor-pointer"
                >
                  {showAnswerReview ? 'Hide Answer Review' : 'Review Questions & Solutions'}
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-5 py-2 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold rounded-[2px] cursor-pointer"
              >
                Return to Student Dashboard
              </button>
            </div>
          </div>

          {showAnswerReview && (
            <div className="space-y-3">
              {result.answers.map((item, idx) => (
                <div
                  key={item.questionId}
                  className="bg-white border border-slate-200 rounded-[2px] p-4 sm:p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-black">
                      Question {idx + 1} ({item.marksAwarded} / {item.marks} marks)
                    </span>
                    {item.isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#00618B]">
                        <CheckCircle2 className="w-4 h-4" /> Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600">
                        <XCircle className="w-4 h-4" /> {item.selectedOptionId ? 'Incorrect' : 'Unanswered'}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-black">{item.questionText}</p>
                  <div className="text-xs space-y-1 text-black/80">
                    <p>
                      <span className="font-bold">Your Answer:</span>{' '}
                      {item.selectedOptionText || 'No option selected before time expired'}
                    </p>
                    <p>
                      <span className="font-bold text-[#00618B]">Correct Answer:</span>{' '}
                      {item.correctOptionText}
                    </p>
                    {item.explanation && (
                      <p className="pt-1 text-black/70 border-t border-slate-100">
                        <span className="font-bold text-black">Explanation:</span> {item.explanation}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  // ---------------- LIVE EXAM ROOM VIEW ----------------
  return (
    <div
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onPaste={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      className="exam-protected w-full max-w-full overflow-x-clip min-h-screen bg-slate-50 text-black font-sans flex flex-col"
    >
      {/* Top Examination Bar */}
      <header className="sticky top-0 z-30 bg-[#004D70] text-white px-4 sm:px-8 py-3 border-b border-white/10 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={urLogo} alt="UR Logo" className="w-9 h-9 rounded-full bg-white p-0.5 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-white/80">
                <span>{examConfig.courseCode}</span>
                <span>·</span>
                <span className="tabular-nums">ID: {studentRegNo}</span>
              </div>
              <h1 className="text-sm sm:text-base font-extrabold truncate">{examConfig.title}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            {/* Integrity Warning Pill */}
            <div
              className={`px-2.5 py-1.5 rounded-[2px] border text-[11px] font-bold inline-flex items-center gap-1.5 ${
                violationCount > 0
                  ? 'bg-red-600 border-red-400 text-white'
                  : 'bg-white/10 border-white/20 text-white/90'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                Warnings: {violationCount}/{MAX_VIOLATIONS}
              </span>
            </div>

            {/* Overall Exam Countdown */}
            <div
              className={`px-3 py-1.5 rounded-[2px] border tabular-nums text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 ${
                totalIsCritical
                  ? 'bg-red-600 border-red-300 text-white animate-pulse'
                  : totalIsUrgent
                  ? 'bg-amber-500 border-amber-300 text-black'
                  : 'bg-white text-[#004D70] border-white'
              }`}
              title="Total Remaining Exam Time"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{totalFormattedTime}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="px-3.5 py-1.5 bg-[#00618B] hover:bg-black border border-white/25 text-white text-xs font-bold rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Exam</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Security Notice Strip */}
      <div className="bg-slate-900 text-white/90 px-4 sm:px-8 py-2 text-[11px] font-medium border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Secured Exam Mode: Copying, right-clicking, screenshots, and tab switching are prohibited.
          </span>
          <span className="tabular-nums text-white/70">Candidate: {studentRegNo}</span>
        </div>
      </div>

      {/* Live Violation Toast / Alert */}
      {securityBanner && (
        <div className="bg-red-50 border-b border-red-300 px-4 sm:px-8 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs font-bold text-red-700">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {securityBanner}
            </span>
            <button
              type="button"
              onClick={() => setSecurityBanner(null)}
              className="text-red-700 underline text-[11px] shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Container */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 transition ${
          tabWarningOpen ? 'blur-md pointer-events-none select-none' : ''
        }`}
      >
        {/* Left: Question Panel */}
        <section className="lg:col-span-8 min-w-0">
          {currentQuestion && (
            <div className="relative bg-white border border-slate-200 rounded-[2px] overflow-hidden flex flex-col justify-between min-h-[460px]">
              {/* Subtle Candidate Watermark Overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-[0.035] flex flex-wrap items-center justify-around gap-12 -rotate-12"
              >
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="tabular-nums font-extrabold text-lg text-black whitespace-nowrap">
                    UR-EXAM · {studentRegNo}
                  </span>
                ))}
              </div>

              {/* Per-Question Countdown Strip */}
              <div className="relative z-10 bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 bg-[#004D70] text-white text-xs font-extrabold rounded-[2px]">
                      Question {currentIndex + 1} of {totalCount}
                    </span>
                    {currentQuestion.section && (
                      <span className="px-2 py-0.5 bg-white border border-slate-200 text-[11px] font-semibold text-black/75 rounded-[2px]">
                        {currentQuestion.section}
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-black/60">
                      ({currentQuestion.marks} marks)
                    </span>
                  </div>

                  {/* Per-Question Countdown Clock */}
                  <div className="flex items-center gap-2">
                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] border text-xs tabular-nums font-extrabold ${
                        currentQuestionSeconds <= 15
                          ? 'bg-red-50 border-red-300 text-red-700 animate-pulse'
                          : currentQuestionSeconds <= 30
                          ? 'bg-amber-50 border-amber-300 text-amber-800'
                          : 'bg-white border-slate-300 text-[#00618B]'
                      }`}
                    >
                      <Timer className="w-3.5 h-3.5" />
                      <span>Q-Time: {formatSeconds(currentQuestionSeconds)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFlag(currentQuestion.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border text-[11px] font-bold cursor-pointer ${
                        flaggedIds.includes(currentQuestion.id)
                          ? 'bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-black/70 hover:bg-slate-100'
                      }`}
                    >
                      <Bookmark className="w-3 h-3" />
                      <span>{flaggedIds.includes(currentQuestion.id) ? 'Flagged' : 'Flag'}</span>
                    </button>
                  </div>
                </div>

                {/* Question Time Progress Bar */}
                <div className="w-full h-1 bg-slate-200 mt-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      currentQuestionSeconds <= 15
                        ? 'bg-red-600'
                        : currentQuestionSeconds <= 30
                        ? 'bg-amber-500'
                        : 'bg-[#00618B]'
                    }`}
                    style={{ width: `${questionTimerPercent}%` }}
                  />
                </div>
              </div>

              {/* Question Body & Choices */}
              <div className="relative z-10 p-4 sm:p-6 flex-1 space-y-5">
                {isCurrentQuestionExpired && (
                  <div className="p-3 bg-red-50 border border-red-300 text-xs font-bold text-red-700 rounded-[2px]">
                    Time for this question has expired and your selection is locked.
                  </div>
                )}

                <h2 className="text-base sm:text-lg font-bold text-black leading-relaxed">
                  {currentQuestion.text}
                </h2>

                {currentQuestion.options.length > 0 ? (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((option) => {
                    const isSelected = answers[currentQuestion.id] === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={isCurrentQuestionExpired}
                        onClick={() => handleSelectOption(currentQuestion.id, option.id)}
                        className={`w-full text-left flex items-start gap-3 p-3.5 rounded-[2px] border transition-colors ${
                          isCurrentQuestionExpired ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          isSelected
                            ? 'border-[#00618B] bg-[#00618B]/8 ring-1 ring-[#00618B]'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full border text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-[#00618B] border-[#00618B] text-white'
                              : 'bg-slate-50 border-slate-300 text-black/75'
                          }`}
                        >
                          {option.label}
                        </span>
                        <span className="text-sm font-medium text-black leading-snug">{option.text}</span>
                      </button>
                    );
                    })}
                  </div>
                ) : currentQuestion.answerType === 'numeric' ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={answers[currentQuestion.id] || ''}
                    onChange={(event) =>
                      handleFreeTextAnswer(currentQuestion.id, event.target.value)
                    }
                    onBlur={(event) =>
                      saveBackendAnswer(currentQuestion.id, event.currentTarget.value)
                    }
                    aria-label="Your numeric answer"
                    className="w-full max-w-sm p-3 border border-slate-300 rounded-[2px] text-sm"
                  />
                ) : (
                  <textarea
                    value={answers[currentQuestion.id] || ''}
                    onChange={(event) =>
                      handleFreeTextAnswer(currentQuestion.id, event.target.value)
                    }
                    onBlur={(event) =>
                      saveBackendAnswer(currentQuestion.id, event.currentTarget.value)
                    }
                    aria-label="Your answer"
                    rows={currentQuestion.answerType === 'text' ? 5 : 3}
                    className="w-full p-3 border border-slate-300 rounded-[2px] text-sm"
                  />
                )}
              </div>

              {/* Footer Controls */}
              <div className="relative z-10 px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  {answers[currentQuestion.id] && !isCurrentQuestionExpired && (
                    <button
                      type="button"
                      onClick={() => clearAnswer(currentQuestion.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-black/60 hover:text-red-600 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Clear choice
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={goToPrev}
                    disabled={currentIndex === 0}
                    className="px-3.5 py-2 bg-white border border-slate-300 text-xs font-bold text-black rounded-[2px] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>

                  {currentIndex < totalCount - 1 ? (
                    <button
                      type="button"
                      onClick={goToNext}
                      className="px-4 py-2 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold rounded-[2px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowSubmitModal(true)}
                      className="px-4 py-2 bg-[#004D70] hover:bg-black text-white text-xs font-bold rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Finish Exam
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right: Question Palette & Security Status */}
        <aside className="lg:col-span-4 space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-[2px] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-black">Question Navigator</h3>
              <span className="text-xs font-bold text-[#00618B]">
                {answeredCount}/{totalCount} Answered
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-black/75 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-[#00618B] rounded-[2px]" />
                <span>Current</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-[#00618B]/15 border border-[#00618B] rounded-[2px]" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-slate-100 border border-slate-300 rounded-[2px]" />
                <span>Pending ({unansweredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-red-100 border border-red-300 rounded-[2px]" />
                <span>Expired ({expiredIds.length})</span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, index) => {
                const isCurrent = index === currentIndex;
                const isAnswered = Boolean(answers[q.id]);
                const isExpired = expiredIds.includes(q.id);
                const isFlagged = flaggedIds.includes(q.id);

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => jumpToQuestion(index)}
                    className={`relative h-10 rounded-[2px] text-xs font-extrabold border transition cursor-pointer ${
                      isCurrent
                        ? 'bg-[#00618B] text-white border-[#00618B]'
                        : isExpired
                        ? 'bg-red-50 text-red-700 border-red-300'
                        : isAnswered
                        ? 'bg-[#00618B]/10 text-[#004D70] border-[#00618B]/40'
                        : 'bg-slate-50 text-black border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {index + 1}
                    {isFlagged && (
                      <Bookmark className="w-2.5 h-2.5 absolute top-0.5 right-0.5 fill-amber-500 text-amber-500" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-[2px] p-4 space-y-2 text-xs">
            <p className="font-extrabold text-black uppercase tracking-wider text-[11px]">
              Exam Integrity Controls Active
            </p>
            <ul className="space-y-1 text-black/75">
              <li>- Dedicated minute countdown per question ({formatSeconds(perQuestionSeconds)} each).</li>
              <li>- Text selection, copying, and right-click menu blocked.</li>
              <li>- Screenshot keys &amp; print screen restricted.</li>
              <li>- Tab switching &amp; focus loss trigger integrity warnings.</li>
            </ul>
          </div>
        </aside>
      </main>

      {/* Tab-Switch / Screenshot Integrity Blocking Modal */}
      {tabWarningOpen && !isSubmitted && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full border-2 border-red-600 rounded-[2px] shadow-2xl overflow-hidden">
            <div className="bg-red-600 text-white px-5 py-3.5 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider">
                Exam Integrity Warning ({violationCount}/{MAX_VIOLATIONS})
              </h3>
            </div>
            <div className="p-5 space-y-3 text-xs text-black leading-relaxed">
              <p className="font-bold text-red-700">
                {securityBanner || 'Leaving the exam tab or attempting a restricted action is not allowed.'}
              </p>
              <p className="text-black/80">
                Your activity has been recorded. Reaching {MAX_VIOLATIONS} violations will automatically lock
                and submit your examination.
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setTabWarningOpen(false)}
                  className="px-4 py-2 bg-[#004D70] hover:bg-black text-white font-bold rounded-[2px] cursor-pointer"
                >
                  Return to Exam
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full border border-slate-200 rounded-[2px] shadow-xl overflow-hidden">
            <div className="bg-[#004D70] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Confirm Exam Submission</h3>
            </div>
            <div className="p-5 space-y-4 text-xs text-black">
              <p className="text-black/80">
                Once submitted, your answers are finalized and cannot be modified.
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[2px]">
                  <p className="text-base font-extrabold text-[#00618B]">{answeredCount}</p>
                  <p className="text-[11px] text-black/65">Answered</p>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[2px]">
                  <p className="text-base font-extrabold text-black">{unansweredCount}</p>
                  <p className="text-[11px] text-black/65">Unanswered</p>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[2px]">
                  <p className="text-base font-extrabold text-black">{flaggedIds.length}</p>
                  <p className="text-[11px] text-black/65">Flagged</p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="px-4 py-2 border border-slate-300 font-bold text-black rounded-[2px] hover:bg-slate-50 cursor-pointer"
                >
                  Continue Exam
                </button>
                <button
                  type="button"
                  onClick={() => finishExam('Submitted by candidate')}
                  className="px-4 py-2 bg-[#00618B] hover:bg-[#004D70] text-white font-bold rounded-[2px] cursor-pointer"
                >
                  Submit Exam
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
