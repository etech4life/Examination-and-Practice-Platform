import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Camera,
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
import { CameraCheck, CameraTile } from '@/components/exam/CameraPanel';
import { CAMERA_ISSUE_TEXT, useCameraMonitor, type CameraIssue } from '@/hooks/useCameraMonitor';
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

  // ---------- camera (only for assessments that require it) ----------
  const requireCamera = Boolean(session?.theme.assessment.requireCamera);
  const camera = useCameraMonitor({
    onIssue: (issue: CameraIssue) => {
      setBanner(CAMERA_ISSUE_TEXT[issue]);
      void report(`camera_${issue}`, CAMERA_ISSUE_TEXT[issue]);
    },
  });
  const { status: cameraStatus, start: startCamera, stop: stopCamera } = camera;
  const cameraTriedRef = useRef(false);
  useEffect(() => {
    if (!requireCamera) return;
    if (phase === 'review') {
      stopCamera();
      return;
    }
    // Reopened mid-exam (reload, new tab): turn the camera back on. If that
    // fails the student sees why in the camera tile, and it is logged.
    if (phase === 'live' && cameraStatus === 'idle' && !cameraTriedRef.current) {
      cameraTriedRef.current = true;
      void startCamera().then((ok) => {
        if (!ok) void report('camera_off', 'Camera could not be turned on after reopening the exam');
      });
    }
  }, [phase, requireCamera, cameraStatus, startCamera, stopCamera, report]);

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
    if (!sessionId || !acknowledged || (requireCamera && !(camera.running && camera.faceSeen))) return;
    setBeginning(true);
    void enterFullscreen(); // must run inside the click gesture
    try {
      cameraTriedRef.current = true;
      applySession(await examService.begin(sessionId, requireCamera ? { cameraReady: true } : {}));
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
          <Link to="/dashboard" className="px-4 py-2 border border-slate-300 bg-white text-xs font-bold">
            Back to dashboard
          </Link>
          <button
            type="button"
            onClick={() => navigate(`/exam/session/${conflictId}`)}
            className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold cursor-pointer"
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
            className="w-full text-center font-mono text-xl tracking-[0.35em] px-4 py-3 border-[1.5px] border-slate-300 focus:outline-none focus:border-ur-primary"
          />
          {codeError && <p className="text-sm font-semibold text-red-700" role="alert">{codeError}</p>}
          <div className="flex gap-2.5">
            <Link to="/dashboard" className="px-4 py-2 border border-slate-300 bg-white text-xs font-bold">Back</Link>
            <button type="submit" disabled={!codeInput.trim()} className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold cursor-pointer disabled:opacity-50">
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
          <Link to="/dashboard" className="px-4 py-2 border border-slate-300 bg-white text-xs font-bold">
            Back to dashboard
          </Link>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-4 py-2 bg-ur-primary text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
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
          <section className="bg-white border border-slate-200 overflow-hidden" aria-labelledby="instr-title">
            <div className="px-6 py-5 border-b border-slate-200">
              <span className="inline-block px-2 py-0.5 bg-ur-primary-dark text-white text-[10px] font-bold uppercase tracking-wider">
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
                <p className="p-3.5 bg-amber-50 border border-amber-200 border-l-4 border-l-amber-500 text-xs text-amber-950 leading-relaxed">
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
                {requireCamera && (
                  <Rule icon={<Camera className="w-4 h-4" />}>
                    Your camera stays on for the whole exam. It is checked on this device only: no face, another
                    face or a covered camera is logged for your invigilator. Nothing is recorded or uploaded.
                  </Rule>
                )}
                <Rule icon={<Expand className="w-4 h-4" />}>
                  The exam opens in full screen. Use the arrow keys to move between questions and the A–D keys to pick
                  an option.
                </Rule>
              </ul>
              {requireCamera && <CameraCheck camera={camera} />}
              <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 cursor-pointer">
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
                <Link to="/dashboard" className="px-4 py-2.5 border border-slate-300 text-xs font-bold hover:bg-slate-50">
                  Not now
                </Link>
                <button
                  type="button"
                  onClick={begin}
                  disabled={!acknowledged || beginning || (requireCamera && !(camera.running && camera.faceSeen))}
                  className="px-5 py-2.5 bg-ur-primary hover:bg-ur-primary-dark disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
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

      <header className="sticky top-0 z-30 bg-ur-primary-dark text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CurrentSchoolMark className="w-9 h-9 shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="text-[11px] font-semibold text-white/60 truncate tabular-nums">
                {courseCode} · {MODE_LABEL[session.mode] || session.mode}
              </p>
              <h1 className="text-[15px] font-bold truncate">{title}</h1>
            </div>
          </div>

          <span
            role="timer"
            aria-label={`Time remaining ${formatClock(remaining)}`}
            className={`px-4 h-10  tabular-nums text-lg font-extrabold tracking-tight inline-flex items-center gap-2 transition-colors ${
              critical
                ? 'bg-red-600 text-white animate-pulse'
                : urgent
                  ? 'bg-amber-400 text-black'
                  : 'bg-white/10 text-white ring-1 ring-white/15'
            }`}
          >
            <Clock className="w-4 h-4 opacity-80" />
            {formatClock(remaining)}
          </span>

          <div className="flex items-center justify-end gap-2.5">
            <SaveIndicator state={saveState} />
            <span
              className={`h-8 px-2.5  text-[11px] font-bold inline-flex items-center gap-1.5 tabular-nums ${
                tabSwitches > 0 ? 'bg-red-600 text-white' : 'bg-white/10 text-white/80'
              }`}
              title="Times you left the exam tab"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {tabSwitches}/{session.maxTabSwitches}
            </span>
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              disabled={submitting}
              className="h-9 px-4 bg-ur-accent hover:bg-ur-accent-hover disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Submit</span>
            </button>
          </div>
        </div>
        <div className="h-1 bg-white/10" aria-hidden>
          <div
            className="h-full bg-ur-primary transition-all duration-500"
            style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }}
          />
        </div>
      </header>

      {!isFullscreen && document.fullscreenEnabled && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-1.5 flex items-center justify-between gap-2 text-xs font-semibold text-amber-900">
            <span className="inline-flex items-center gap-1.5">
              <Expand className="w-3.5 h-3.5" /> Full screen is off
            </span>
            <button
              type="button"
              onClick={() => void enterFullscreen()}
              className="h-7 px-3 bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Expand className="w-3 h-3" /> Go full screen
            </button>
          </div>
        </div>
      )}

      {banner && (
        <div className="bg-red-50 border-b border-red-200" role="alert">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex items-center justify-between gap-3 text-xs font-bold text-red-700">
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
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 ${
          strikeWarning ? 'blur-sm pointer-events-none' : ''
        }`}
      >
        <section className="lg:col-span-8 min-w-0" aria-label={`Question ${currentIndex + 1} of ${total}`}>
          {question && (
            <div className="relative bg-white border border-slate-200 overflow-hidden flex flex-col min-h-[480px]">
              <div
                aria-hidden
                className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-[0.025] flex flex-wrap items-center justify-around gap-16 -rotate-12"
              >
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="tabular-nums font-extrabold text-lg whitespace-nowrap">
                    {institution?.code || 'EXAM'} · {candidate}
                  </span>
                ))}
              </div>

              <div className="relative z-10 px-5 sm:px-8 pt-6 flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-ur-primary-dark tabular-nums">
                    Question {currentIndex + 1}
                    <span className="text-black/35 font-bold"> / {total}</span>
                  </span>
                  <span className="w-1 h-1 bg-slate-300" aria-hidden />
                  <span className="px-2 py-0.5 bg-ur-primary-soft text-ur-ink text-[11px] font-bold tabular-nums">
                    {question.marks} mark{question.marks === 1 ? '' : 's'}
                  </span>
                  {question.topicTitle && (
                    <span className="px-2 py-0.5 bg-slate-100 text-[11px] font-semibold text-black/65">
                      {question.topicTitle}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleFlag(question.instanceId)}
                  aria-pressed={flagged.includes(question.instanceId)}
                  title={flagged.includes(question.instanceId) ? 'Remove flag' : 'Flag to revisit'}
                  className={`shrink-0 h-8 px-2.5  text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    flagged.includes(question.instanceId)
                      ? 'bg-amber-100 text-amber-900'
                      : 'text-black/55 hover:bg-slate-100 hover:text-black'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${flagged.includes(question.instanceId) ? 'fill-amber-500 text-amber-500' : ''}`} />
                  {flagged.includes(question.instanceId) ? 'Flagged' : 'Flag'}
                </button>
              </div>

              <div className="relative z-10 px-5 sm:px-8 pt-4 pb-6 flex-1 space-y-6">
                <h2 id="q-prompt" className="text-lg sm:text-xl font-semibold leading-relaxed text-ur-primary-dark whitespace-pre-line">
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
                          className={`w-full text-left flex items-center gap-3.5 px-4 py-3.5  border-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ur-primary ${
                            selected
                              ? 'border-ur-primary bg-ur-primary-soft'
                              : 'border-slate-200 bg-white hover:border-ur-primary/40 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-8 h-8  text-sm font-extrabold flex items-center justify-center shrink-0 transition-colors ${
                              selected ? 'bg-ur-primary text-white' : 'bg-slate-100 text-black/70'
                            }`}
                          >
                            {optionLabel(option.key, index)}
                          </span>
                          <span className="flex-1 text-sm font-medium leading-snug">{option.text}</span>
                          {selected && <CheckCircle2 className="w-5 h-5 text-ur-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                ) : question.type === 'numeric' ? (
                  <div className="space-y-1.5">
                    <label htmlFor="numeric-answer" className="text-[11px] font-bold uppercase tracking-wider text-black/50">
                      Your answer
                    </label>
                    <input
                      id="numeric-answer"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      value={answer}
                      onChange={(e) => setAnswer(question.instanceId, e.target.value, TEXT_SAVE_DELAY_MS)}
                      className="block w-full max-w-xs h-12 px-4 border-2 border-slate-200 text-base font-semibold tabular-nums focus:outline-none focus:border-ur-primary"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label htmlFor="text-answer" className="text-[11px] font-bold uppercase tracking-wider text-black/50">
                      Your answer
                    </label>
                    <div className="border-2 border-slate-200 focus-within:border-ur-primary transition-colors overflow-hidden bg-white">
                      <textarea
                        id="text-answer"
                        value={answer}
                        spellCheck={false}
                        placeholder="Type your answer here…"
                        onChange={(e) => setAnswer(question.instanceId, e.target.value, TEXT_SAVE_DELAY_MS)}
                        rows={question.type === 'essay' ? 12 : 7}
                        className="block w-full px-4 py-3.5 text-[15px] leading-relaxed resize-y focus:outline-none placeholder:text-black/30"
                      />
                      <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-black/50 tabular-nums">
                        <span>{wordCount} word{wordCount === 1 ? '' : 's'}</span>
                        {answer && (
                          <button
                            type="button"
                            onClick={() => setAnswer(question.instanceId, '')}
                            className="inline-flex items-center gap-1 hover:text-red-600 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {hintsAllowed && (
                  <div className="space-y-2">
                    {questionHints.map((hint, i) => (
                      <div key={i} className="flex gap-2.5 p-3 bg-violet-50 border border-violet-100 text-[13px] text-violet-950 leading-relaxed">
                        <Lightbulb className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
                        <p>
                          <span className="font-bold">Hint {i + 1} · </span>
                          {hint}
                        </p>
                      </div>
                    ))}
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={askHint}
                        disabled={hintLoading || questionHints.length >= 3 || hintsRemaining === 0}
                        className="h-8 px-3 bg-violet-50 hover:bg-violet-100 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold text-violet-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {hintLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lightbulb className="w-3.5 h-3.5" />}
                        {questionHints.length === 0 ? 'Get a hint' : questionHints.length >= 3 ? 'No more hints' : 'Another hint'}
                      </button>
                      {hintsRemaining !== null && (
                        <span className="text-[11px] font-semibold text-black/45 tabular-nums">{hintsRemaining} left</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative z-10 px-5 sm:px-8 py-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => goTo(currentIndex - 1)}
                  disabled={currentIndex === 0}
                  className="h-10 px-4 text-sm font-bold text-black/70 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                {options.length > 0 && answer && (
                  <button
                    type="button"
                    onClick={() => setAnswer(question.instanceId, '')}
                    className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-black/45 hover:text-red-600 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Clear choice
                  </button>
                )}
                {currentIndex < total - 1 ? (
                  <button
                    type="button"
                    onClick={() => goTo(currentIndex + 1)}
                    className="h-10 px-5 bg-ur-primary hover:bg-ur-primary-hover text-white text-sm font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowConfirm(true)}
                    className="h-10 px-5 bg-ur-accent hover:bg-ur-accent-hover text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Send className="w-4 h-4" /> Finish
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 space-y-4 min-w-0 lg:sticky lg:top-24 self-start">
          {requireCamera && <CameraTile camera={camera} />}

          <nav
            className="bg-white border border-slate-200 p-5 space-y-4"
            aria-label="Question navigator"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-ur-primary-dark">Progress</h3>
                <p className="text-xs font-semibold text-black/50 tabular-nums">
                  <span className="text-ur-primary-dark">{answeredCount}</span> of {total} answered
                </p>
              </div>
              <ProgressRing value={total ? answeredCount / total : 0} />
            </div>
            <ol className="grid grid-cols-5 gap-y-5 pt-1" aria-label="Questions">
              {questions.map((q, index) => {
                const isCurrent = index === currentIndex;
                const isAnswered = Boolean((answers[q.instanceId] || '').trim());
                const isFlagged = flagged.includes(q.instanceId);
                const endOfRow = index % 5 === 4 || index === questions.length - 1;
                return (
                  <li key={q.instanceId} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => goTo(index)}
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-label={`Question ${index + 1}${isAnswered ? ', answered' : ', not answered'}${isFlagged ? ', flagged' : ''}`}
                      className={`relative z-10 w-9 h-9 shrink-0  text-xs font-extrabold tabular-nums flex items-center justify-center cursor-pointer transition-all duration-300 ${
                        isCurrent
                          ? 'bg-ur-primary-dark text-white scale-110 '
                          : isAnswered
                            ? 'bg-ur-accent text-white hover:scale-105'
                            : 'bg-white text-black/55 border-2 border-slate-200 hover:border-ur-primary/50 hover:text-ur-primary-dark'
                      }`}
                    >
                      {isCurrent && (
                        <span className="absolute -inset-1 border-2 border-ur-primary animate-pulse" aria-hidden />
                      )}
                      {isAnswered && !isCurrent ? <Check className="w-4 h-4" strokeWidth={3} /> : index + 1}
                      {isFlagged && (
                        <span
                          className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-amber-500 ring-2 ring-white"
                          aria-hidden
                        />
                      )}
                    </button>
                    {!endOfRow && (
                      <span className="flex-1 h-1 mx-1 bg-slate-200 overflow-hidden" aria-hidden>
                        <span
                          className="block h-full bg-ur-accent transition-[width] duration-500 ease-out"
                          style={{ width: isAnswered ? '100%' : '0%' }}
                        />
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-semibold text-black/55 pt-3 border-t border-slate-100">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 bg-ur-accent" /> Answered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 bg-white border-2 border-slate-200" /> Open
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 bg-amber-500" /> Flagged · {flaggedCount}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              disabled={submitting}
              className="w-full h-10 border-2 border-ur-accent text-green-800 hover:bg-ur-accent hover:text-white disabled:opacity-60 text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" /> Submit exam
            </button>
          </nav>

          <div className="bg-white border border-slate-200 p-4 grid grid-cols-3 divide-x divide-slate-100 text-center">
            <IntegrityItem icon={<ShieldCheck className="w-4 h-4 text-ur-accent" />} label="Monitored" />
            <IntegrityItem
              icon={<ShieldAlert className={`w-4 h-4 ${tabSwitches > 0 ? 'text-red-600' : 'text-ur-ink'}`} />}
              label={`${Math.max(0, session.maxTabSwitches - tabSwitches)} strikes left`}
            />
            <IntegrityItem icon={<Clock className="w-4 h-4 text-ur-ink" />} label="Server timed" />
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
                className="px-4 py-2 bg-ur-primary-dark hover:bg-black text-white text-xs font-bold cursor-pointer"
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
              <p className="p-2.5 bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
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
                className="px-4 py-2 border border-slate-300 font-bold hover:bg-slate-50 cursor-pointer"
              >
                Keep working
              </button>
              <button
                type="button"
                onClick={() => void finalize('Submitted by the candidate.')}
                disabled={submitting}
                className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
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
    idle: { text: 'Autosave', icon: <CheckCircle2 className="w-3.5 h-3.5" />, cls: 'text-white/80' },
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

function ProgressRing({ value }: { value: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative w-12 h-12 shrink-0" role="img" aria-label={`${Math.round(value * 100)}% answered`}>
      <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="#E2E8F0" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="#39B24C"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value)}
          style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold tabular-nums text-ur-primary-dark">
        {Math.round(value * 100)}%
      </span>
    </div>
  );
}


function IntegrityItem({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-1">
      {icon}
      <span className="text-[11px] font-semibold text-black/60 leading-tight">{label}</span>
    </div>
  );
}

function Stat({ value, label, tone = '' }: { value: number; label: string; tone?: string }) {
  return (
    <div className="p-2.5 bg-slate-50 border border-slate-200">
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
        className={`bg-white max-w-md w-full   overflow-hidden ${tone === 'danger' ? 'border-2 border-red-600' : 'border border-slate-200'}`}
      >
        {children}
      </div>
    </div>
  );
}
