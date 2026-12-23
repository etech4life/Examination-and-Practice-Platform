import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudOff,
  Expand,
  KeyRound,
  Lightbulb,
  Loader2,
  Lock,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CurrentSchoolMark } from '@/components/brand/Brand';
import { useInstitution } from '@/hooks/useBrand';
import { authService } from '@/services/authService';
import {
  AccessCodeError,
  ActiveSessionError,
  apiErrorMessage,
  examService,
  type ExamSessionData,
} from '@/services/examService';
import { useServerClock, formatClock } from '@/hooks/useServerClock';
import ExamReview from '@/components/exam/ExamReview';
import { displayOptions, optionLabel } from '@/components/exam/questionOptions';

type Phase = 'loading' | 'conflict' | 'code' | 'error' | 'instructions' | 'live' | 'review';
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const MODE_LABEL: Record<string, string> = {
  practice: 'Practice track',
  mock: 'Mock assessment',
  exam: 'Final exam simulation',
};
const LOG_THROTTLE_MS = 10_000;
const TEXT_SAVE_DELAY_MS = 1200;

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
}

async function enterFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Not supported or refused (e.g. iOS Safari): the exam still runs.
  }
}

function leaveFullscreen() {
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => undefined);
  }
}

export default function ExamPage() {
  const institution = useInstitution();
  const params = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const student = authService.getStoredStudent();
  const candidate = student?.registrationNumber || '—';

  const routeKind = pathname.startsWith('/exam/assessment/')
    ? 'assessment'
    : pathname.startsWith('/exam/session/')
      ? 'session'
      : 'paper';
  const routeId = params.assessmentId || params.sessionId || params.examId || '';

  const [phase, setPhase] = useState<Phase>('loading');
  const [session, setSession] = useState<ExamSessionData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conflictId, setConflictId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flagged, setFlagged] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [banner, setBanner] = useState<string | null>(null);
  const [strikeWarning, setStrikeWarning] = useState<{ remaining: number; count: number } | null>(null);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [beginning, setBeginning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [hints, setHints] = useState<Record<string, string[]>>({});
  const [hintLoading, setHintLoading] = useState(false);
  const [hintsRemaining, setHintsRemaining] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  // Access code typed on the code screen, and the one actually sent.
  const [codeInput, setCodeInput] = useState('');
  const [submittedCode, setSubmittedCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  const sessionId = session?.id ?? null;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const indexRef = useRef(currentIndex);
  indexRef.current = currentIndex;
  const pendingRef = useRef(new Map<string, string>());
  const saveTimerRef = useRef<number | undefined>(undefined);
  const savingRef = useRef(false);
  const submittingRef = useRef(false);
  const lastLoggedRef = useRef<Record<string, number>>({});
  const loadedIdRef = useRef<string | null>(null);

  const flagsKey = sessionId ? `ur_exam_flags_${sessionId}` : null;

  // ---------- load / start / resume ----------
  const applySession = useCallback((next: ExamSessionData) => {
    setSession(next);
    loadedIdRef.current = next.id;
    setTabSwitches(next.tabSwitchCount);
    if (next.status !== 'in_progress') {
      pendingRef.current.clear();
      window.clearTimeout(saveTimerRef.current);
      setStrikeWarning(null);
      setShowConfirm(false);
      sessionStorage.removeItem(`ur_exam_flags_${next.id}`);
      leaveFullscreen();
      setPhase('review');
      return;
    }
    setAnswers(Object.fromEntries(next.questions.map((q) => [q.instanceId, q.answer || ''])));
    setCurrentIndex(Math.min(Math.max(0, next.currentIndex || 0), Math.max(0, next.questions.length - 1)));
    try {
      setFlagged(JSON.parse(sessionStorage.getItem(`ur_exam_flags_${next.id}`) || '[]'));
    } catch {
      setFlagged([]);
    }
    setPhase(next.begun ? 'live' : 'instructions');
  }, []);

  useEffect(() => {
    if (!authService.isAuthenticated()) {
      navigate('/login', { replace: true });
      return;
    }
    // Navigating to /exam/session/:id right after starting: already loaded.
    if (routeKind === 'session' && loadedIdRef.current === routeId) return;

    let cancelled = false;
    setPhase('loading');
    setError(null);
    (async () => {
      try {
        const next =
          routeKind === 'session'
            ? await examService.getSession(routeId)
            : routeKind === 'assessment'
              ? await examService.startAssessment(routeId, submittedCode || undefined)
              : await examService.startPastPaper(routeId);
        if (cancelled) return;
        applySession(next);
        if (routeKind !== 'session') {
          // A refresh now resumes this exact session instead of starting again.
          navigate(`/exam/session/${next.id}`, { replace: true });
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof AccessCodeError) {
          setCodeError(err.wrong ? err.message : null);
          setPhase('code');
        } else if (err instanceof ActiveSessionError) {
          setConflictId(err.activeSessionId);
          setPhase('conflict');
        } else {
          setError(apiErrorMessage(err, 'The exam could not be opened. Please try again.'));
          setPhase('error');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routeKind, routeId, reloadKey, submittedCode, applySession, navigate]);

  useEffect(() => {
    if (flagsKey && phase === 'live') sessionStorage.setItem(flagsKey, JSON.stringify(flagged));
  }, [flagged, flagsKey, phase]);

  // ---------- autosave ----------
  const flushSaves = useCallback(async (): Promise<void> => {
    if (!sessionId || savingRef.current || submittingRef.current || pendingRef.current.size === 0) return;
    savingRef.current = true;
    const batch = [...pendingRef.current];
    pendingRef.current.clear();
    setSaveState('saving');
    try {
      for (const [instanceId, value] of batch) {
        const response = await examService.saveAnswer(sessionId, instanceId, value, indexRef.current);
        if (response.expired && response.session) {
          setReason('Time is up. The server submitted your saved answers automatically.');
          applySession(response.session);
          return;
        }
      }
      setSaveState('saved');
    } catch (err) {
      const response = (err as { response?: { status?: number; data?: { session?: ExamSessionData } } }).response;
      if (response?.status === 409 && response.data?.session) {
        applySession(response.data.session);
        return;
      }
      // Put unsent answers back (unless the student changed them since) and retry.
      for (const [instanceId, value] of batch) {
        if (!pendingRef.current.has(instanceId)) pendingRef.current.set(instanceId, value);
      }
      setSaveState('error');
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => void flushRef.current(), 5000);
    } finally {
      savingRef.current = false;
      if (pendingRef.current.size > 0 && phaseRef.current === 'live') {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => void flushRef.current(), 300);
      }
    }
  }, [sessionId, applySession]);
  const flushRef = useRef(flushSaves);
  useEffect(() => {
    flushRef.current = flushSaves;
  }, [flushSaves]);

  const queueSave = useCallback(
    (instanceId: string, value: string, delay: number) => {
      pendingRef.current.set(instanceId, value);
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => void flushSaves(), delay);
    },
    [flushSaves]
  );

  useEffect(() => () => window.clearTimeout(saveTimerRef.current), []);

  const setAnswer = useCallback(
    (instanceId: string, value: string, delay = 0) => {
      setAnswers((prev) => ({ ...prev, [instanceId]: value }));
      queueSave(instanceId, value, delay);
    },
    [queueSave]
  );

  // ---------- submission ----------
  const finalize = useCallback(
    async (why: string) => {
      if (!sessionId || submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setShowConfirm(false);
      window.clearTimeout(saveTimerRef.current);
      pendingRef.current.clear();
      try {
        const graded = await examService.submit(
          sessionId,
          Object.entries(answersRef.current).map(([instanceId, value]) => ({ instanceId, value }))
        );
        setReason(why);
        applySession(graded);
      } catch (err) {
        setBanner(`${apiErrorMessage(err, 'Submission failed.')} Your answers are saved on the server; press Submit again.`);
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [sessionId, applySession]
  );

  const remaining = useServerClock({
    sessionId,
    remainingSeconds: session?.remainingSeconds ?? 0,
    active: phase === 'live',
    onExpire: () => void finalize('Time is up. Your answers were submitted automatically.'),
  });

  useEffect(() => {
    if (phase !== 'live') return;
    if (remaining === 300) setAnnouncement('5 minutes remaining.');
    if (remaining === 60) setAnnouncement('1 minute remaining.');
  }, [remaining, phase]);

  // ---------- integrity ----------
  const report = useCallback(
    async (type: string, message: string) => {
      if (!sessionId || phaseRef.current !== 'live') return;
      if (type !== 'tab_hidden') {
        const last = lastLoggedRef.current[type] || 0;
        if (Date.now() - last < LOG_THROTTLE_MS) return;
        lastLoggedRef.current[type] = Date.now();
      }
      try {
        const response = await examService.reportIntegrity(sessionId, type, message);
        if (response.action === 'auto_submitted' && response.session) {
          setReason(response.message || 'The exam was submitted automatically after repeated tab switches.');
          applySession(response.session);
        } else if (response.action === 'already_submitted' && response.session) {
          applySession(response.session);
        } else if (response.action === 'flagged') {
          setTabSwitches(response.tabSwitchCount ?? 0);
          setStrikeWarning({ remaining: response.remainingStrikes ?? 0, count: response.tabSwitchCount ?? 0 });
        }
      } catch {
        // Network error: the strike is lost, but the warning is still shown locally.
      }
    },
    [sessionId, applySession]
  );

  useEffect(() => {
    if (phase !== 'live') return;
    document.body.classList.add('exam-active');

    const block = (type: string, text: string) => (event: Event) => {
      event.preventDefault();
      setBanner(text);
      void report(type, text);
    };
    const onCopy = block('copy_attempt', 'Copying and cutting are disabled during the exam.');
    const onPaste = block('paste_attempt', 'Pasting is disabled during the exam. Type your answer.');
    const onMenu = block('context_menu', 'The right-click menu is disabled during the exam.');

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;
      if (event.key === 'F12' || (mod && event.shiftKey && ['i', 'j', 'c'].includes(key))) {
        event.preventDefault();
        setBanner('Developer tools are disabled during the exam.');
        void report('devtools_key', 'Developer tools shortcut');
        return;
      }
      if (event.key === 'PrintScreen' || (mod && event.shiftKey && key === 's')) {
        event.preventDefault();
        navigator.clipboard?.writeText?.('').catch(() => undefined);
        setBanner('Screenshots are not allowed. This attempt has been logged.');
        void report('screenshot_key', 'Screenshot key');
        return;
      }
      if (mod && key === 'p') {
        event.preventDefault();
        void report('print_attempt', 'Print shortcut');
        setBanner('Printing is disabled during the exam.');
        return;
      }
      if (mod && ['c', 'x', 'v', 's', 'u'].includes(key)) {
        event.preventDefault();
        return;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void report('tab_hidden', 'Exam tab hidden (switched tab, minimised or locked screen)');
      }
    };

    let blurTimer: number | undefined;
    const onBlur = () => {
      // A blur followed by the tab becoming hidden is a tab switch (counted
      // above). A blur while still visible means another window took focus.
      blurTimer = window.setTimeout(() => {
        if (document.visibilityState === 'visible' && !document.hasFocus()) {
          setBanner('Keep the exam window focused. Focus changes are logged.');
          void report('window_blur', 'Exam window lost focus');
        }
      }, 400);
    };

    const onFullscreen = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) void report('fullscreen_exit', 'Left full-screen mode');
    };

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onMenu);
    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.body.classList.remove('exam-active');
      window.clearTimeout(blurTimer);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onMenu);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [phase, report]);

  // ---------- navigation ----------
  const questions = useMemo(() => session?.questions ?? [], [session]);
  const total = questions.length;
  const question = questions[currentIndex];
  const options = useMemo(() => (question ? displayOptions(question) : []), [question]);
  const answeredCount = questions.filter((q) => (answers[q.instanceId] || '').trim()).length;
  // An administrator can switch hints off platform-wide (maxHints = 0).
  const hintsAllowed = Boolean(
    session && (session.mode === 'practice' || session.theme.assessment.hintsAllowed) && session.maxHints !== 0
  );

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= total) return;
      setCurrentIndex(index);
      // Flush any typed answer before moving on.
      if (pendingRef.current.size) void flushSaves();
    },
    [total, flushSaves]
  );

  useEffect(() => {
    if (phase !== 'live' || !question) return;
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (strikeWarning || showConfirm) return;
      if (event.key === 'ArrowRight') goTo(currentIndex + 1);
      else if (event.key === 'ArrowLeft') goTo(currentIndex - 1);
      else if (options.length) {
        const k = event.key.toLowerCase();
        const index = /^[1-9]$/.test(k) ? Number(k) - 1 : /^[a-i]$/.test(k) ? k.charCodeAt(0) - 97 : -1;
        if (index >= 0 && index < options.length) setAnswer(question.instanceId, options[index].key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, question, options, currentIndex, goTo, setAnswer, strikeWarning, showConfirm]);

  const toggleFlag = (instanceId: string) =>
    setFlagged((prev) => (prev.includes(instanceId) ? prev.filter((id) => id !== instanceId) : [...prev, instanceId]));

  const askHint = async () => {
    if (!sessionId || !question || hintLoading) return;
    const level = Math.min(2, hints[question.instanceId]?.length ?? 0);
    setHintLoading(true);
    try {
      if (pendingRef.current.size) await flushSaves();
      const response = await examService.requestHint(sessionId, question.instanceId, level);
      setHints((prev) => ({ ...prev, [question.instanceId]: [...(prev[question.instanceId] || []), response.hint] }));
      setHintsRemaining(response.hintsRemaining);
    } catch (err) {
      setBanner(apiErrorMessage(err, 'A hint could not be generated right now.'));
    } finally {
      setHintLoading(false);
    }
  };

  const begin = async () => {
    if (!sessionId || !acknowledged) return;
    setBeginning(true);
    void enterFullscreen(); // must run inside the click gesture
    try {
      applySession(await examService.begin(sessionId));
    } catch (err) {
      setError(apiErrorMessage(err, 'The exam clock could not be started.'));
      setPhase('error');
    } finally {
      setBeginning(false);
    }
  };

  // ---------- render ----------
  if (phase === 'loading') {
    return (
      <Centered>
        <Loader2 className="w-6 h-6 animate-spin text-ur-ink" aria-hidden />
        <p className="text-sm font-semibold text-ur-primary-dark" role="status">
          Preparing your secure exam session…
        </p>
      </Centered>
    );
  }

  if (phase === 'conflict') {
    return (
      <Centered>
        <AlertTriangle className="w-8 h-8 text-amber-500" aria-hidden />
        <h1 className="text-lg font-extrabold">You already have an exam in progress</h1>
        <p className="max-w-md text-sm text-black/70">
          Only one exam can run at a time. Finish or submit the open one first. Its server clock keeps running while you
          are away.
        </p>
        <div className="flex gap-2.5">
          <Link to="/dashboard" className="px-4 py-2 border border-slate-300 bg-white text-xs font-bold rounded-lg">
            Back to dashboard
          </Link>
          <button
            type="button"
            onClick={() => navigate(`/exam/session/${conflictId}`)}
            className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold rounded-lg cursor-pointer"
          >
            Resume the open exam
          </button>
        </div>
      </Centered>
    );
  }

  if (phase === 'code') {
    return (
      <Centered>
        <KeyRound className="w-9 h-9 text-ur-ink" aria-hidden />
        <h1 className="text-lg font-extrabold">Enter the access code</h1>
        <p className="max-w-sm text-sm text-black/70">Your invigilator gives you the code when the exam starts.</p>
        <form
          className="flex flex-col items-center gap-3 w-full max-w-xs"
          onSubmit={(event) => {
            event.preventDefault();
            const value = codeInput.trim().toUpperCase();
            if (!value) return;
            setCodeError(null);
            if (value === submittedCode) setReloadKey((k) => k + 1);
            else setSubmittedCode(value);
          }}
        >
          <input
            autoFocus
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            maxLength={20}
            autoComplete="off"
            aria-label="Access code"
            aria-invalid={Boolean(codeError)}
            className="w-full text-center font-mono text-xl tracking-[0.35em] px-4 py-3 border-[1.5px] border-slate-300 rounded-lg focus:outline-none focus:border-ur-primary"
          />
          {codeError && <p className="text-sm font-semibold text-red-700" role="alert">{codeError}</p>}
          <div className="flex gap-2.5">
            <Link to="/dashboard" className="px-4 py-2 border border-slate-300 bg-white text-xs font-bold rounded-lg">Back</Link>
            <button type="submit" disabled={!codeInput.trim()} className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50">
              Open the exam
            </button>
          </div>
        </form>
      </Centered>
    );
  }

  if (phase === 'error' || !session) {
    return (
      <Centered>
        <AlertTriangle className="w-8 h-8 text-red-600" aria-hidden />
        <p className="max-w-lg text-sm font-semibold text-red-700" role="alert">
          {error || 'The exam could not be opened.'}
        </p>
        <div className="flex gap-2.5">
          <Link to="/dashboard" className="px-4 py-2 border border-slate-300 bg-white text-xs font-bold rounded-lg">
            Back to dashboard
          </Link>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-4 py-2 bg-ur-primary text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Try again
          </button>
        </div>
      </Centered>
    );
  }

  if (phase === 'review') {
    return <ExamReview session={session} reason={reason} candidate={candidate} />;
  }

  const title = session.theme.assessment.title || 'Examination';
  const courseCode = session.theme.course.code || '';
  const flagOnly = session.integrityAction === 'flag_only';

  if (phase === 'instructions') {
    const minutes = Math.round(session.durationSeconds / 60);
    return (
      <div className="min-h-screen bg-slate-50 text-black">
        <ExamHeader courseCode={courseCode} title={title} candidate={candidate} />
        <main className="max-w-3xl mx-auto px-4 sm:px-8 py-8">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden" aria-labelledby="instr-title">
            <div className="px-6 py-5 border-b border-slate-200">
              <span className="inline-block px-2 py-0.5 bg-ur-primary-dark text-white text-[10px] font-bold uppercase tracking-wider rounded-lg">
                {MODE_LABEL[session.mode] || session.mode}
              </span>
              <h1 id="instr-title" className="mt-2 text-xl font-extrabold">
                Before you begin
              </h1>
              <p className="text-xs text-black/60">The clock starts only when you press Start exam.</p>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 text-center border-b border-slate-200">
              {[
                ['Questions', String(session.totalQuestions)],
                ['Time limit', session.extraSeconds ? `${minutes} min (incl. ${Math.round(session.extraSeconds / 60)} extra)` : `${minutes} min`],
                ['Pass mark', `${session.theme.assessment.passMark ?? 50}%`],
                ['AI hints', hintsAllowed ? 'Allowed' : 'Off'],
              ].map(([label, value]) => (
                <div key={label} className="p-4">
                  <dt className="text-[11px] font-bold uppercase text-black/60">{label}</dt>
                  <dd className="text-base font-extrabold mt-0.5">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="p-6 space-y-4 text-sm">
              {session.integrityNotice && (
                <p className="p-3.5 bg-amber-50 border border-amber-200 border-l-4 border-l-amber-500 rounded-lg text-xs text-amber-950 leading-relaxed">
                  {session.integrityNotice}
                </p>
              )}
              <ul className="space-y-2.5 text-black/80">
                <Rule icon={<Clock className="w-4 h-4" />}>
                  The countdown runs on the university server. Refreshing, closing the tab or changing your device clock
                  does not stop it. When it reaches zero, your saved answers are submitted automatically.
                </Rule>
                <Rule icon={<CheckCircle2 className="w-4 h-4" />}>
                  Every answer is saved to the server as you work. If your connection drops, reopen the exam to continue
                  where you left off.
                </Rule>
                <Rule icon={<ShieldAlert className="w-4 h-4" />}>
                  Leaving this tab counts as a strike. After {session.maxTabSwitches} strike{session.maxTabSwitches === 1 ? '' : 's'}{' '}
                  {flagOnly ? 'the attempt is flagged for review by the examination board' : 'the exam is submitted automatically'}.
                  Copying, pasting, screenshots and focus changes are logged for review.
                </Rule>
                <Rule icon={<Expand className="w-4 h-4" />}>
                  The exam opens in full screen. Use the arrow keys to move between questions and the A–D keys to pick
                  an option.
                </Rule>
              </ul>
              <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-ur-primary"
                />
                <span className="text-xs font-semibold">
                  I have read these rules and will complete this attempt on my own, following the
                  {' '}{institution?.shortName || 'school'} examination integrity guidelines.
                </span>
              </label>
              <div className="flex flex-wrap justify-end gap-2.5">
                <Link to="/dashboard" className="px-4 py-2.5 border border-slate-300 text-xs font-bold rounded-lg hover:bg-slate-50">
                  Not now
                </Link>
                <button
                  type="button"
                  onClick={begin}
                  disabled={!acknowledged || beginning}
                  className="px-5 py-2.5 bg-ur-primary hover:bg-ur-primary-dark disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {beginning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                  Start exam
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // ---------- live exam room ----------
  const critical = remaining <= 60;
  const urgent = remaining <= 300;
  const answer = question ? answers[question.instanceId] || '' : '';
  const questionHints = question ? hints[question.instanceId] || [] : [];
  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const flaggedCount = flagged.length;

  return (
    <div className="exam-protected min-h-screen bg-slate-50 text-black flex flex-col">
      <div className="sr-only" aria-live="assertive">
        {announcement}
      </div>

      <header className="sticky top-0 z-30 bg-ur-primary-dark text-white px-4 sm:px-8 py-2.5 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CurrentSchoolMark className="w-8 h-8" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/75 tabular-nums">
                {courseCode} · {MODE_LABEL[session.mode] || session.mode} · Candidate {candidate}
              </p>
              <h1 className="text-sm font-extrabold truncate">{title}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SaveIndicator state={saveState} />
            <span
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 ${
                tabSwitches > 0 ? 'bg-red-600 border-red-400' : 'bg-white/10 border-white/20 text-white/90'
              }`}
              title="Tab switches counted by the server"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Strikes {tabSwitches}/{session.maxTabSwitches}
            </span>
            <span
              role="timer"
              aria-label={`Time remaining ${formatClock(remaining)}`}
              className={`px-3 py-1.5 rounded-lg border tabular-nums text-sm font-extrabold inline-flex items-center gap-1.5 ${
                critical
                  ? 'bg-red-600 border-red-300 animate-pulse'
                  : urgent
                    ? 'bg-amber-400 border-amber-200 text-black'
                    : 'bg-white text-ur-primary-dark border-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatClock(remaining)}
            </span>
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              disabled={submitting}
              className="px-3.5 py-1.5 bg-ur-primary hover:bg-black disabled:opacity-60 border border-white/25 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Submit
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-2 h-1 bg-white/15 rounded-full overflow-hidden" aria-hidden>
          <div className="h-full bg-white/80 transition-all" style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }} />
        </div>
      </header>

      {!isFullscreen && document.fullscreenEnabled && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-amber-900">
            <span className="inline-flex items-center gap-1.5">
              <Expand className="w-3.5 h-3.5" /> You are not in full-screen mode.
            </span>
            <button type="button" onClick={() => void enterFullscreen()} className="underline font-bold cursor-pointer">
              Return to full screen
            </button>
          </div>
        </div>
      )}

      {banner && (
        <div className="bg-red-50 border-b border-red-200 px-4 sm:px-8 py-2" role="alert">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs font-bold text-red-700">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {banner}
            </span>
            <button type="button" onClick={() => setBanner(null)} className="underline text-[11px] cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 ${
          strikeWarning ? 'blur-sm pointer-events-none' : ''
        }`}
      >
        <section className="lg:col-span-8 min-w-0" aria-label={`Question ${currentIndex + 1} of ${total}`}>
          {question && (
            <div className="relative bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col min-h-[460px]">
              <div
                aria-hidden
                className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-[0.035] flex flex-wrap items-center justify-around gap-12 -rotate-12"
              >
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="tabular-nums font-extrabold text-lg whitespace-nowrap">
                    {institution?.code || 'EXAM'}-EXAM · {candidate}
                  </span>
                ))}
              </div>

              <div className="relative z-10 bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 bg-ur-primary-dark text-white text-xs font-extrabold rounded-lg">
                    Question {currentIndex + 1} of {total}
                  </span>
                  {question.topicTitle && (
                    <span className="px-2 py-0.5 bg-white border border-slate-200 text-[11px] font-semibold text-black/75 rounded-lg">
                      {question.topicTitle}
                    </span>
                  )}
                  <span className="text-[11px] font-bold text-black/60">
                    {question.marks} mark{question.marks === 1 ? '' : 's'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFlag(question.instanceId)}
                  aria-pressed={flagged.includes(question.instanceId)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    flagged.includes(question.instanceId)
                      ? 'bg-amber-100 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-200 text-black/70 hover:bg-slate-100'
                  }`}
                >
                  <Bookmark className="w-3 h-3" />
                  {flagged.includes(question.instanceId) ? 'Flagged for review' : 'Flag for review'}
                </button>
              </div>

              <div className="relative z-10 p-4 sm:p-6 flex-1 space-y-5">
                <h2 id="q-prompt" className="text-base sm:text-lg font-bold leading-relaxed whitespace-pre-line">
                  {question.prompt}
                </h2>

                {options.length > 0 ? (
                  <div role="radiogroup" aria-labelledby="q-prompt" className="space-y-2.5">
                    {options.map((option, index) => {
                      const selected = answer === option.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setAnswer(question.instanceId, option.key)}
                          className={`w-full text-left flex items-start gap-3 p-3.5 rounded-lg border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ur-primary ${
                            selected
                              ? 'border-ur-primary bg-ur-primary/8 ring-1 ring-ur-primary'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-full border text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                              selected ? 'bg-ur-primary border-ur-primary text-white' : 'bg-slate-50 border-slate-300 text-black/75'
                            }`}
                          >
                            {optionLabel(option.key, index)}
                          </span>
                          <span className="text-sm font-medium leading-snug">{option.text}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : question.type === 'numeric' ? (
                  <div className="space-y-1">
                    <label htmlFor="numeric-answer" className="text-xs font-bold text-black/70">
                      Your answer (number)
                    </label>
                    <input
                      id="numeric-answer"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={answer}
                      onChange={(e) => setAnswer(question.instanceId, e.target.value, TEXT_SAVE_DELAY_MS)}
                      className="block w-full max-w-sm p-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/15"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label htmlFor="text-answer" className="text-xs font-bold text-black/70">
                      Your answer
                    </label>
                    <textarea
                      id="text-answer"
                      value={answer}
                      spellCheck={false}
                      onChange={(e) => setAnswer(question.instanceId, e.target.value, TEXT_SAVE_DELAY_MS)}
                      rows={question.type === 'essay' ? 10 : 5}
                      className="block w-full p-3 border border-slate-300 rounded-lg text-sm leading-relaxed focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/15"
                    />
                    <p className="text-[11px] text-black/55 tabular-nums">
                      {wordCount} word{wordCount === 1 ? '' : 's'}
                      {question.type === 'essay' && ' · Essays are marked against the model answer and marking scheme.'}
                    </p>
                  </div>
                )}

                {hintsAllowed && (
                  <div className="border border-indigo-100 bg-indigo-50/60 rounded-lg p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-indigo-950 inline-flex items-center gap-1.5">
                        <Lightbulb className="w-3.5 h-3.5" /> Socratic hints
                        <span className="font-medium text-indigo-900/70">guide your method; they never give the answer</span>
                      </p>
                      <button
                        type="button"
                        onClick={askHint}
                        disabled={hintLoading || questionHints.length >= 3 || hintsRemaining === 0}
                        className="px-3 py-1.5 bg-white border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed text-[11px] font-bold text-indigo-950 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {hintLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                        {questionHints.length === 0 ? 'Get a hint' : questionHints.length >= 3 ? 'No more hints' : 'Another hint'}
                      </button>
                    </div>
                    {questionHints.map((hint, i) => (
                      <p key={i} className="text-xs text-indigo-950 leading-relaxed">
                        <span className="font-bold">Hint {i + 1}: </span>
                        {hint}
                      </p>
                    ))}
                    {hintsRemaining !== null && (
                      <p className="text-[10px] text-indigo-900/60">{hintsRemaining} hints left for this session.</p>
                    )}
                  </div>
                )}
              </div>

              <div className="relative z-10 px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  {answer && (
                    <button
                      type="button"
                      onClick={() => setAnswer(question.instanceId, '')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-black/60 hover:text-red-600 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Clear answer
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => goTo(currentIndex - 1)}
                    disabled={currentIndex === 0}
                    className="px-3.5 py-2 bg-white border border-slate-300 text-xs font-bold rounded-lg hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  {currentIndex < total - 1 ? (
                    <button
                      type="button"
                      onClick={() => goTo(currentIndex + 1)}
                      className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowConfirm(true)}
                      className="px-4 py-2 bg-ur-primary-dark hover:bg-black text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> Review and submit
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 space-y-4 min-w-0">
          <nav className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 space-y-4" aria-label="Question navigator">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Questions</h3>
              <span className="text-xs font-bold text-ur-ink tabular-nums">
                {answeredCount}/{total} answered
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, index) => {
                const isCurrent = index === currentIndex;
                const isAnswered = Boolean((answers[q.instanceId] || '').trim());
                const isFlagged = flagged.includes(q.instanceId);
                return (
                  <button
                    key={q.instanceId}
                    type="button"
                    onClick={() => goTo(index)}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-label={`Question ${index + 1}${isAnswered ? ', answered' : ', not answered'}${isFlagged ? ', flagged' : ''}`}
                    className={`relative h-10 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                      isCurrent
                        ? 'bg-ur-primary text-white border-ur-primary'
                        : isAnswered
                          ? 'bg-ur-primary/10 text-ur-primary-dark border-ur-primary/40'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {index + 1}
                    {isFlagged && (
                      <Bookmark className="w-2.5 h-2.5 absolute top-0.5 right-0.5 fill-amber-500 text-amber-500" aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-black/70 pt-3 border-t border-slate-200">
              <Legend className="bg-ur-primary">Current</Legend>
              <Legend className="bg-ur-primary/15 border border-ur-primary">Answered</Legend>
              <Legend className="bg-slate-100 border border-slate-300">Not answered</Legend>
              <span className="inline-flex items-center gap-1.5">
                <Bookmark className="w-3 h-3 fill-amber-500 text-amber-500" /> Flagged ({flaggedCount})
              </span>
            </div>
          </nav>

          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
            <p className="font-extrabold uppercase tracking-wider text-[11px] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-ur-ink" /> Integrity monitoring active
            </p>
            <ul className="space-y-1 text-black/70 list-disc pl-4">
              <li>Server-timed: the clock keeps running if you leave.</li>
              <li>
                Leaving the tab is a strike ({Math.max(0, session.maxTabSwitches - tabSwitches)} left before{' '}
                {flagOnly ? 'the attempt is flagged' : 'auto-submit'}).
              </li>
              <li>Copy, paste, screenshots and focus changes are logged.</li>
            </ul>
          </div>
        </aside>
      </main>

      {strikeWarning && (
        <Modal labelledBy="strike-title" tone="danger">
          <div className="bg-red-600 text-white px-5 py-3.5 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h3 id="strike-title" className="text-sm font-extrabold uppercase tracking-wider">
              Strike {strikeWarning.count} of {session.maxTabSwitches}
            </h3>
          </div>
          <div className="p-5 space-y-3 text-sm">
            <p className="font-bold text-red-700">You left the exam tab. The server has recorded it.</p>
            <p className="text-black/75 text-xs">
              {flagOnly
                ? strikeWarning.remaining > 0
                  ? `${strikeWarning.remaining} more strike${strikeWarning.remaining === 1 ? '' : 's'} and this attempt will be flagged for review.`
                  : 'This attempt has been flagged for review by the examination board.'
                : strikeWarning.remaining > 0
                  ? `${strikeWarning.remaining} more strike${strikeWarning.remaining === 1 ? '' : 's'} and your exam will be submitted automatically.`
                  : 'One more strike will submit your exam.'}{' '}
              The timer did not pause.
            </p>
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setStrikeWarning(null);
                  void enterFullscreen();
                }}
                className="px-4 py-2 bg-ur-primary-dark hover:bg-black text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Return to exam
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showConfirm && (
        <Modal labelledBy="confirm-title">
          <div className="bg-ur-primary-dark text-white px-5 py-3.5">
            <h3 id="confirm-title" className="text-sm font-extrabold">
              Submit your exam?
            </h3>
          </div>
          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat value={answeredCount} label="Answered" tone="text-ur-ink" />
              <Stat value={total - answeredCount} label="Unanswered" tone={total - answeredCount ? 'text-red-600' : ''} />
              <Stat value={flaggedCount} label="Flagged" tone={flaggedCount ? 'text-amber-700' : ''} />
            </div>
            {total - answeredCount > 0 && (
              <p className="p-2.5 bg-amber-50 border border-amber-200 text-amber-900 font-semibold rounded-lg">
                You have {total - answeredCount} unanswered question{total - answeredCount === 1 ? '' : 's'}. Unanswered
                questions score zero.
              </p>
            )}
            <p className="text-black/70">
              After you submit, your answers are final and graded by the server. You still have{' '}
              <strong className="tabular-nums">{formatClock(remaining)}</strong>.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                autoFocus
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 border border-slate-300 font-bold rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Keep working
              </button>
              <button
                type="button"
                onClick={() => void finalize('Submitted by the candidate.')}
                disabled={submitting}
                className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark disabled:opacity-60 text-white font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit now
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------- small presentational helpers ----------

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center text-black">
      {children}
    </div>
  );
}

function ExamHeader({ courseCode, title, candidate }: { courseCode: string; title: string; candidate: string }) {
  return (
    <header className="bg-ur-primary-dark text-white px-4 sm:px-8 py-3">
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <CurrentSchoolMark />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/75 tabular-nums">
              {courseCode} · Candidate {candidate}
            </p>
            <h1 className="text-sm font-extrabold truncate">{title}</h1>
          </div>
        </div>
        <Link to="/dashboard" className="text-xs font-bold text-white/90 hover:underline inline-flex items-center gap-1 shrink-0">
          <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
        </Link>
      </div>
    </header>
  );
}

function Rule({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="text-ur-ink mt-0.5 shrink-0">{icon}</span>
      <span className="text-xs sm:text-sm leading-relaxed">{children}</span>
    </li>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map: Record<SaveState, { text: string; icon: ReactNode; cls: string }> = {
    idle: { text: 'Autosave on', icon: <CheckCircle2 className="w-3.5 h-3.5" />, cls: 'text-white/80' },
    saving: { text: 'Saving…', icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />, cls: 'text-white/90' },
    saved: { text: 'All answers saved', icon: <CheckCircle2 className="w-3.5 h-3.5" />, cls: 'text-emerald-200' },
    error: { text: 'Offline, retrying…', icon: <CloudOff className="w-3.5 h-3.5" />, cls: 'text-amber-300' },
  };
  const { text, icon, cls } = map[state];
  return (
    <span className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold ${cls}`} role="status" aria-live="polite">
      {icon}
      {text}
    </span>
  );
}

function Legend({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-3 h-3 rounded-lg ${className}`} /> {children}
    </span>
  );
}

function Stat({ value, label, tone = '' }: { value: number; label: string; tone?: string }) {
  return (
    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
      <p className={`text-base font-extrabold tabular-nums ${tone}`}>{value}</p>
      <p className="text-[11px] text-black/65">{label}</p>
    </div>
  );
}

function Modal({ labelledBy, tone, children }: { labelledBy: string; tone?: 'danger'; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`bg-white max-w-md w-full rounded-lg shadow-2xl overflow-hidden ${tone === 'danger' ? 'border-2 border-red-600' : 'border border-slate-200'}`}
      >
        {children}
      </div>
    </div>
  );
}
