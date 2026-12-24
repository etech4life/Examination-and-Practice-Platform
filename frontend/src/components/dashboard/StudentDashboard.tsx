import { useState, useEffect, useRef, type ChangeEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CircleX,
  Award,
  BookOpen,
  Search,
  ArrowRight,
  Printer,
  ShieldCheck,
  Calendar,
  Building2,
  Mail,
  Hash,
  X,
  Camera,
  FileText,
  Lock,
  Eye,
  EyeOff,
  Target,
  Clock,
  TrendingUp,
  LogOut,
  Trash,
  MapPin,
  GraduationCap,
  IdCard,
  Info,
  Lightbulb,
  Timer,
  CircleDashed,
  BadgeCheck,
  Copy,
  KeyRound,
  CalendarClock,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react';
import CertificateDocument from '@/components/certificate/CertificateDocument';
import { useBrand, useInstitution } from '@/hooks/useBrand';
import { labelsOf } from '@/services/platformService';
import { authService } from '@/services/authService';
import PasswordChecklist from '@/components/auth/PasswordChecklist';
import { getPasswordValidationError } from '@/utils/passwordValidation';
import {
  studentService,
  resizeImageToDataUrl,
  type PendingExamItem,
  type CompletedExamItem,
  type StudentAnalytics,
  type CertificateEligibility,
  type AttemptReview,
  type ReviewQuestion,
  type ModuleItem,
  type ExamLaunch,
} from '@/services/studentService';
import { examService, type ExamSessionData } from '@/services/examService';
import type { Student } from '@/types';

const MODE_META: Record<string, { label: string; blurb: string; className: string; icon: LucideIcon }> = {
  practice: {
    label: 'Practice',
    blurb: 'AI hints on, instant worked solutions',
    className: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    icon: Lightbulb,
  },
  mock: {
    label: 'Mock',
    blurb: 'Timed, no hints, full integrity monitoring',
    className: 'bg-amber-50 border-amber-200 text-amber-900',
    icon: Timer,
  },
  exam: {
    label: 'Final simulation',
    blurb: 'Full-length, exam-hall conditions',
    className: 'bg-ur-primary-dark/10 border-ur-primary-dark/30 text-ur-primary-dark',
    icon: GraduationCap,
  },
};

const TRACK_ORDER = ['practice', 'mock', 'exam'];

const shortWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// Opening window and attempts, in one short line (null when always open).
function availabilityText(a: ModuleItem['assessments'][number]): string | null {
  if (a.availability === 'upcoming' && a.opensAt) return `Opens ${shortWhen(a.opensAt)}`;
  if (a.availability === 'closed') return a.closesAt ? `Closed ${shortWhen(a.closesAt)}` : 'Closed';
  if (a.availability === 'used') return 'No attempts left';
  if (a.closesAt) return `Open until ${shortWhen(a.closesAt)}`;
  return null;
}

// Readiness from the module's best graded attempt (pass mark 50%, ready at 70%).
function moduleReadiness(module: ModuleItem): { label: string; className: string; icon: LucideIcon } {
  if (!module.attempts) return { label: 'Not started', className: 'bg-slate-50 border-slate-200 text-slate-600', icon: CircleDashed };
  if (module.best >= 70) return { label: 'Exam ready', className: 'bg-green-50 border-green-200 text-green-800', icon: CheckCircle2 };
  if (module.best >= 50) return { label: 'On track', className: 'bg-sky-50 border-sky-200 text-ur-primary-dark', icon: TrendingUp };
  return { label: 'Needs practice', className: 'bg-amber-50 border-amber-200 text-amber-900', icon: Target };
}

// Suggested next track: build understanding first, then test under exam conditions.
function recommendedMode(module: ModuleItem): string {
  const available = new Set(module.assessments.map((a) => a.mode));
  const wanted = !module.attempts || module.best < 50 ? 'practice' : module.best < 70 ? 'mock' : 'exam';
  if (available.has(wanted)) return wanted;
  return TRACK_ORDER.find((mode) => available.has(mode as ModuleItem['assessments'][number]['mode'])) || '';
}

function paperToLaunch(exam: PendingExamItem): ExamLaunch {
  return {
    kind: 'paper',
    id: exam.slug || exam.id,
    courseCode: exam.courseCode,
    courseTitle: exam.courseTitle,
    examTitle: exam.examTitle,
    durationMinutes: exam.durationMinutes,
    questionCount: exam.questionCount,
    mode: 'practice',
    hintsAllowed: true,
  };
}

// ---- Formatting helpers for backend values (ISO dates, minutes, statuses) ----
function formatDate(iso?: string, withTime = false): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

function formatMinutes(minutes?: number): string {
  const total = Math.max(0, Math.round(minutes || 0));
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')} min`;
}

const ENROLLMENT_STYLES: Record<string, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-green-50 border-green-200 text-green-700' },
  inactive: { label: 'Inactive', className: 'bg-red-50 border-red-200 text-red-700' },
  suspended: { label: 'Suspended', className: 'bg-red-50 border-red-200 text-red-700' },
  graduated: { label: 'Graduated', className: 'bg-slate-100 border-slate-200 text-ur-primary-dark' },
};

const ERROR_TEXT = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
  (err instanceof Error ? err.message : fallback);

// Option keys (a, b, true...) are what the backend stores as answers.
function optionText(question: ReviewQuestion, value?: string): string {
  if (!value) return '';
  const match = question.options.find((option) =>
    typeof option === 'string' ? option === value : option.key === value
  );
  if (!match) return value;
  return typeof match === 'string' ? match : `${match.key.length <= 2 ? `${match.key.toUpperCase()}. ` : ''}${match.text}`;
}

export default function StudentDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const tabRoutes = ['modules', 'remaining', 'done', 'certificates', 'profile'] as const;
  const pathSegment = location.pathname.replace(/\/+$/, '').split('/').pop() || '';
  const queryTab = searchParams.get('tab');
  const activeTab = tabRoutes.includes(pathSegment as (typeof tabRoutes)[number])
    ? pathSegment
    : queryTab || 'overview';

  const [student, setStudent] = useState<Student | null>(() => authService.getStoredStudent());
  const brand = useBrand();
  const institution = useInstitution();
  const labels = labelsOf(institution);
  const schoolShort = institution?.shortName || 'your school';
  const [pendingExams, setPendingExams] = useState<PendingExamItem[]>([]);
  const [completedExams, setCompletedExams] = useState<CompletedExamItem[]>([]);
  const [analytics, setAnalytics] = useState<StudentAnalytics | null>(null);
  const [certificate, setCertificate] = useState<CertificateEligibility | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExamBrief, setSelectedExamBrief] = useState<ExamLaunch | null>(null);
  const [doneFilter, setDoneFilter] = useState<'all' | 'passed' | 'failed' | 'held'>('all');
  const [doneModule, setDoneModule] = useState('all');
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [moduleQuery, setModuleQuery] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [activeSession, setActiveSession] = useState<ExamSessionData | null>(null);
  const [selectedReviewExam, setSelectedReviewExam] = useState<CompletedExamItem | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const [review, setReview] = useState<{ loading: boolean; data: AttemptReview | null; error: string | null }>({
    loading: false,
    data: null,
    error: null,
  });
  const [claimingCredential, setClaimingCredential] = useState(false);
  const [credentialMessage, setCredentialMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const [signingOut, setSigningOut] = useState(false);

  // Sync local profile updates (such as profile picture changes) live across navbar and dashboard
  useEffect(() => {
    const syncStudent = () => {
      setStudent(authService.getStoredStudent());
    };
    window.addEventListener('auth-change', syncStudent);
    window.addEventListener('storage', syncStudent);
    return () => {
      window.removeEventListener('auth-change', syncStudent);
      window.removeEventListener('storage', syncStudent);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const filterByActiveStudentLevel = (
      items: PendingExamItem[],
      studentYear: number,
      isStudentActive: boolean
    ): PendingExamItem[] => {
      if (!isStudentActive) return [];
      return items.filter((item) => {
        if (item.yearOfStudy !== undefined && item.yearOfStudy !== null) {
          return Number(item.yearOfStudy) === studentYear;
        }
        return true;
      });
    };

    async function loadDashboardData() {
      setIsLoading(true);
      setDataError(null);
      const token = localStorage.getItem('auth_token');
      const cachedStudent = authService.getStoredStudent();
      if (!token || token === 'local-workspace-session') {
        // No real session: DashboardPage redirects to /login.
        setIsLoading(false);
        return;
      }

      try {
        // The API scopes papers to the authenticated student's school, programme and level.
        let activeStudent = cachedStudent;
        try {
          const liveProfile = await authService.getProfile();
          if (liveProfile && isMounted) {
            activeStudent = liveProfile;
            setStudent(liveProfile);
          }
        } catch {
          // Keep cached student profile if /auth/me fails gracefully
        }

        const studentYear = Number(activeStudent?.yearOfStudy || activeStudent?.academicYear || 2);
        const isStudentActive = activeStudent?.isActive !== false;

        if (!isStudentActive) {
          if (isMounted) {
            setPendingExams([]);
            setCompletedExams([]);
            setIsLoading(false);
          }
          return;
        }

        const [papersRes, analyticsRes, certRes, modulesRes, activeRes] = await Promise.allSettled([
          studentService.getPastPapers(),
          studentService.getAnalytics(),
          studentService.getCertificateEligibility(),
          studentService.getModules(),
          examService.getActive(),
        ]);

        if (!isMounted) return;

        if (modulesRes.status === 'fulfilled') setModules(modulesRes.value);
        if (activeRes.status === 'fulfilled') setActiveSession(activeRes.value);

        if (papersRes.status === 'fulfilled') {
          setPendingExams(
            filterByActiveStudentLevel(papersRes.value, studentYear, isStudentActive)
          );
        } else {
          setPendingExams([]);
          setDataError('Could not load past papers from the exam service. Please try again later.');
        }

        if (analyticsRes.status === 'fulfilled' && analyticsRes.value) {
          setAnalytics(analyticsRes.value);
        }

        if (certRes.status === 'fulfilled' && certRes.value) {
          setCertificate(certRes.value);
        }

        // Completed attempts come from the analytics overview (recentAttempts).
        setCompletedExams(
          analyticsRes.status === 'fulfilled' ? analyticsRes.value?.completedExams || [] : []
        );
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadDashboardData();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleProfilePictureUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoMessage({ type: 'error', text: 'Please select a valid image file (JPG, PNG, or WebP).' });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setPhotoMessage({ type: 'error', text: 'Choose an image smaller than 10 MB.' });
      return;
    }

    setPhotoUploading(true);
    setPhotoMessage(null);
    try {
      // Resized in the browser to a 256 px JPEG, then stored by PUT /auth/me/photo.
      const dataUrl = await resizeImageToDataUrl(file);
      const saved = await studentService.uploadProfilePhoto(dataUrl);
      authService.updateProfilePicture(saved);
      setPhotoMessage({ type: 'success', text: 'Profile photo updated.' });
    } catch (err) {
      setPhotoMessage({ type: 'error', text: ERROR_TEXT(err, 'The photo could not be uploaded. Please try again.') });
    } finally {
      setPhotoUploading(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoUploading(true);
    setPhotoMessage(null);
    try {
      await studentService.removeProfilePhoto();
      authService.updateProfilePicture('');
      setPhotoMessage({ type: 'success', text: 'Profile photo removed.' });
    } catch (err) {
      setPhotoMessage({ type: 'error', text: ERROR_TEXT(err, 'The photo could not be removed.') });
    } finally {
      setPhotoUploading(false);
    }
  };

  const openReview = async (item: CompletedExamItem) => {
    setSelectedReviewExam(item);
    setReview({ loading: true, data: null, error: null });
    try {
      const data = await studentService.getAttemptReview(item.id);
      setReview({ loading: false, data, error: null });
    } catch (err) {
      setReview({ loading: false, data: null, error: ERROR_TEXT(err, 'The worked answers could not be loaded.') });
    }
  };

  const closeReview = () => {
    setSelectedReviewExam(null);
    setReview({ loading: false, data: null, error: null });
  };

  const handleClaimCredential = async () => {
    setClaimingCredential(true);
    setCredentialMessage(null);
    try {
      await studentService.issueCredential();
      setCertificate(await studentService.getCertificateEligibility());
      setCredentialMessage({ type: 'success', text: 'Your exam-readiness credential has been issued.' });
    } catch (err) {
      setCredentialMessage({ type: 'error', text: ERROR_TEXT(err, 'The credential could not be issued.') });
    } finally {
      setClaimingCredential(false);
    }
  };

  // Print only the certificate, on A4 landscape with no margins.
  const printCertificate = () => {
    const pageStyle = document.createElement('style');
    pageStyle.textContent = '@page { size: A4 landscape; margin: 0; }';
    document.head.appendChild(pageStyle);
    document.body.classList.add('printing-certificate');
    const cleanup = () => {
      document.body.classList.remove('printing-certificate');
      pageStyle.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  const copyVerificationLink = async () => {
    if (!certificate?.verificationCode) return;
    const url = `${window.location.origin}/verify/${certificate.verificationCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2500);
    } catch {
      setCredentialMessage({ type: 'success', text: `Verification link: ${url}` });
    }
  };

  const handleSignOutEverywhere = async () => {
    setSigningOut(true);
    try {
      await authService.signOutEverywhere();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({ type: 'error', text: 'Please enter your current PIN.' });
      return;
    }

    const validationError = getPasswordValidationError(newPassword, confirmNewPassword);
    if (validationError) {
      setPasswordFeedback({ type: 'error', text: validationError });
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'Your new PIN must be different from your current PIN.',
      });
      return;
    }

    setPasswordUpdating(true);
    try {
      const result = await authService.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFeedback({
        type: 'success',
        text: result.message?.replace(/password/gi, 'PIN') || 'Your PIN has been updated.',
      });
    } catch (err: unknown) {
      setPasswordFeedback({
        type: 'error',
        text: ERROR_TEXT(err, 'Your PIN could not be updated. Check your current PIN and try again.').replace(
          /password/gi,
          'PIN'
        ),
      });
    } finally {
      setPasswordUpdating(false);
    }
  };

  const displayName = authService.getStudentDisplayName(student);
  const activeYear = Number(student?.yearOfStudy) || 1;
  // "Year 4" at a university, "Senior 5" at a secondary school.
  const yearLabel = `${labels.level} ${activeYear}`;
  const enrollmentStatus = student?.enrollmentStatus || (student?.isActive === false ? 'inactive' : 'active');
  const enrollmentStyle = ENROLLMENT_STYLES[enrollmentStatus] || ENROLLMENT_STYLES.inactive;
  const isActiveStudent = enrollmentStatus === 'active';
  const checksMet = certificate?.checks.filter((check) => check.met).length ?? 0;
  const checksTotal = certificate?.checks.length ?? 0;
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'ME';
  const pastPaperCount =
    pendingExams.length ||
    analytics?.totalRemaining ||
    analytics?.stats?.totalRemaining ||
    0;
  const doneCount =
    analytics?.totalCompleted ?? analytics?.stats?.totalCompleted ?? completedExams.length;
  const averageScore = analytics?.averageScore ?? analytics?.stats?.averageScore ?? 0;
  const isCertEligible = certificate?.isEligible ?? false;

  const filteredModules = modules.filter((module) => {
    const q = moduleQuery.trim().toLowerCase();
    if (!q) return true;
    return [module.code, module.title, module.description || '', ...module.topics.map((t) => t.title)]
      .some((text) => text.toLowerCase().includes(q));
  });

  // The same topic can arrive twice (once from a past paper, once from the
  // module bank). Merge by module + title, weighting by questions graded.
  const focusTopics = (() => {
    const merged = new Map<string, { courseCode: string; title: string; questions: number; weighted: number }>();
    for (const topic of analytics?.weakTopics || []) {
      const key = `${topic.courseCode}|${topic.title.trim().toLowerCase()}`;
      const row = merged.get(key) || { courseCode: topic.courseCode, title: topic.title, questions: 0, weighted: 0 };
      row.questions += topic.questions;
      row.weighted += topic.percentage * topic.questions;
      merged.set(key, row);
    }
    return [...merged.values()]
      .map((row) => ({
        ...row,
        percentage: row.questions ? Math.round((row.weighted / row.questions) * 10) / 10 : 0,
      }))
      .sort((a, b) => a.percentage - b.percentage)
      .slice(0, 4);
  })();

  const filteredRemaining = pendingExams.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.courseCode.toLowerCase().includes(q) ||
      item.courseTitle.toLowerCase().includes(q) ||
      item.examTitle.toLowerCase().includes(q)
    );
  });

  type Track = ModuleItem['assessments'][number];
  const isOpen = (a: Track) => (a.availability ?? 'open') === 'open';
  const launchAssessment = (module: ModuleItem, a: Track) =>
    setSelectedExamBrief({
      kind: 'assessment',
      id: a.id,
      courseCode: module.code,
      courseTitle: module.title,
      examTitle: a.title,
      durationMinutes: a.durationMinutes,
      questionCount: a.questionCount,
      mode: a.mode,
      hintsAllowed: a.hintsAllowed || a.mode === 'practice',
      requiresCode: a.requiresCode,
      closesAt: a.closesAt,
      maxAttempts: a.maxAttempts,
      attemptsUsed: a.attemptsUsed,
      resultsRelease: a.resultsRelease,
    });

  // The one thing to do next: the weakest module (untried first), on the
  // track its best score calls for.
  const nextStep = (() => {
    const candidates = modules.filter((m) => m.assessments.some(isOpen));
    const weakest = [...candidates].sort((a, b) => (a.attempts ? a.best : -1) - (b.attempts ? b.best : -1))[0];
    if (!weakest) return null;
    const mode = recommendedMode(weakest);
    const assessment = weakest.assessments.find((a) => a.mode === mode && isOpen(a)) || weakest.assessments.find(isOpen);
    return assessment ? { module: weakest, assessment } : null;
  })();

  const useDashboardPrefix = location.pathname.startsWith('/dashboard');

  const switchTab = (tab: string) => {
    if (tab === 'overview') {
      navigate(useDashboardPrefix ? '/dashboard' : '/');
    } else {
      navigate(useDashboardPrefix ? `/dashboard/${tab}` : `/${tab}`);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-clip bg-ur-bg min-h-[calc(100vh-140px)] text-black font-sans pb-14">
      {/* Top Institutional Welcome Strip */}
      <section className="relative overflow-hidden bg-gradient-to-br from-ur-navy-deep via-ur-primary-dark to-ur-royal text-white px-4 sm:px-8 py-8">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-10 h-72 w-72 rounded-full bg-ur-primary/30 blur-3xl" />
        <div className="relative max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-5 min-w-0">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-full bg-ur-primary text-white font-extrabold text-base flex items-center justify-center shrink-0 overflow-hidden ring-4 ring-white/15">
              {student?.profilePicture ? (
                <img
                  src={student.profilePicture}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="space-y-1.5 min-w-0">
              <h1 className="text-2xl sm:text-[1.75rem] font-extrabold text-white tracking-[-0.03em] break-words">
                Hi, {displayName.split(' ').slice(-1)[0] || displayName}
              </h1>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className="px-2.5 py-1 rounded-full bg-white/10 tabular-nums">{student?.registrationNumber || 'N/A'}</span>
                {student?.program && <span className="px-2.5 py-1 rounded-full bg-white/10">{student.program}</span>}
                <span className="px-2.5 py-1 rounded-full bg-white/10">{yearLabel}</span>
              </div>
            </div>
          </div>

          {/* One clear next action */}
          {activeSession ? (
            <Link
              to={`/exam/session/${activeSession.id}`}
              className="group flex items-center gap-4 rounded-2xl bg-white text-ur-navy pl-5 pr-4 py-3.5 shadow-lg hover:-translate-y-0.5 transition-transform min-w-0 md:max-w-md"
            >
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700">Exam in progress</span>
                <span className="block text-sm font-extrabold truncate">{activeSession.theme.course.code} · {activeSession.theme.assessment.title}</span>
              </span>
              <span className="ml-auto shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-amber-500 group-hover:bg-amber-600 text-white px-4 py-2.5 text-sm font-bold">
                Resume <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          ) : nextStep && isActiveStudent ? (
            <button
              type="button"
              onClick={() => launchAssessment(nextStep.module, nextStep.assessment)}
              className="group text-left flex items-center gap-4 rounded-2xl bg-white text-ur-navy pl-5 pr-4 py-3.5 shadow-lg hover:-translate-y-0.5 transition-transform cursor-pointer min-w-0 md:max-w-md"
            >
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-ur-ink">Next step</span>
                <span className="block text-sm font-extrabold truncate">{nextStep.module.code} · {MODE_META[nextStep.assessment.mode]?.label || 'Practice'}</span>
                <span className="block text-[11px] text-ur-muted tabular-nums">{nextStep.assessment.durationMinutes} min · {nextStep.assessment.questionCount} questions</span>
              </span>
              <span className="ml-auto shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-ur-accent group-hover:bg-ur-accent-hover text-white px-4 py-2.5 text-sm font-bold">
                Start <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          ) : null}
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 space-y-6 min-w-0">
        {dataError && (
          <div className="p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700 rounded-lg">
            {dataError}
          </div>
        )}
        {activeSession && activeTab !== 'overview' && (
          <div
            role="status"
            className="p-4 bg-amber-50 border border-amber-300 border-l-4 border-l-amber-500 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-amber-950">
                  {activeSession.begun ? 'You have an exam in progress' : 'You opened an exam but have not started it'}
                </p>
                <p className="text-xs text-amber-900/80 break-words">
                  {activeSession.theme.course.code} · {activeSession.theme.assessment.title} ·{' '}
                  {activeSession.answeredCount}/{activeSession.totalQuestions} answered
                  {activeSession.begun &&
                    ` · about ${Math.max(1, Math.ceil(activeSession.remainingSeconds / 60))} min left on the server clock`}
                </p>
              </div>
            </div>
            <Link
              to={`/exam/session/${activeSession.id}`}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shrink-0 self-start sm:self-center inline-flex items-center gap-1.5"
            >
              {activeSession.begun ? 'Resume exam' : 'Open exam'}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {!isActiveStudent && (
          <div className="p-4 bg-red-50 border border-red-300 text-xs font-bold text-red-700 rounded-lg">
            Your enrollment status is {enrollmentStyle.label.toLowerCase()}. Past paper exams are only available to
            actively enrolled students of {institution?.name || 'your school'}.
          </div>
        )}

        {/* Mobile/Quick Sub-Navigation Strip */}
        <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-200 lg:hidden">
          {[
            { id: 'overview', label: 'Dashboard' },
            { id: 'modules', label: `Modules (${modules.length})` },
            { id: 'remaining', label: `Past Papers (${pastPaperCount})` },
            { id: 'done', label: `Done (${doneCount})` },
            { id: 'certificates', label: 'Certificates' },
            { id: 'profile', label: 'Profile' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-bold whitespace-nowrap rounded-lg transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-ur-primary text-white'
                  : 'bg-white text-black/70 hover:text-black border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* 4 Key Institutional Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => switchTab('modules')}
                className="text-left bg-white border border-slate-200 px-5 py-4 rounded-2xl space-y-1 shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] hover:border-slate-300 hover:shadow-sm transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-ur-muted">
                  <span>Registered Modules</span>
                  <BookOpen className="w-5 h-5 text-ur-ink" strokeWidth={1.8} />
                </div>
                <p className="text-3xl font-extrabold tracking-[-0.03em] text-ur-primary-dark leading-tight tabular-nums">
                  {isLoading ? '...' : modules.length}
                </p>
              </button>

              <button
                type="button"
                onClick={() => switchTab('done')}
                className="text-left bg-white border border-slate-200 px-5 py-4 rounded-2xl space-y-1 shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] hover:border-slate-300 hover:shadow-sm transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-ur-muted">
                  <span>Exams done</span>
                  <CheckCircle2 className="w-5 h-5 text-ur-accent" strokeWidth={1.8} />
                </div>
                <p className="text-3xl font-extrabold tracking-[-0.03em] text-ur-primary-dark leading-tight tabular-nums">
                  {isLoading ? '...' : doneCount}
                </p>
              </button>

              <div className="bg-white border border-slate-200 px-5 py-4 rounded-2xl space-y-1 shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a]">
                <div className="flex items-center justify-between text-xs font-semibold text-ur-muted">
                  <span>Average</span>
                  <TrendingUp className="w-5 h-5 text-ur-ink" strokeWidth={1.8} />
                </div>
                <p className="text-3xl font-extrabold tracking-[-0.03em] text-ur-primary-dark leading-tight tabular-nums">
                  {isLoading ? '...' : `${averageScore}%`}
                  {doneCount > 0 && (
                    <span className="ml-2 text-xs font-bold text-ur-accent align-middle">best {analytics?.bestScore ?? 0}%</span>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => switchTab('certificates')}
                className="text-left bg-gradient-to-br from-ur-primary to-ur-accent text-white px-5 py-4 rounded-2xl space-y-2 shadow-[0_10px_25px_-8px_#23a8de66] hover:-translate-y-0.5 transition-transform cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-white/85">
                  <span>Certificate</span>
                  <Award className="w-5 h-5 text-white" strokeWidth={1.8} />
                </div>
                <p className="text-xl font-extrabold text-white leading-tight tracking-tight flex items-center gap-2">
                  {certificate?.alreadyIssued
                    ? 'Issued'
                    : isCertEligible
                      ? 'Claim now'
                      : checksTotal
                        ? `${checksMet}/${checksTotal} done`
                        : 'In progress'}
                  <ArrowRight className="w-4 h-4" />
                </p>
                {!certificate?.alreadyIssued && checksTotal > 0 && (
                  <span className="block h-1.5 rounded-full bg-white/25 overflow-hidden" aria-hidden>
                    <span className="block h-full bg-white rounded-full" style={{ width: `${(checksMet / checksTotal) * 100}%` }} />
                  </span>
                )}
              </button>
            </div>

            {/* Two-Column Overview Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 columns: what to practise next */}
              <div className="lg:col-span-7 space-y-6 min-w-0">
                {/* Registered modules with one-click tracks */}
                <section className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a]" aria-labelledby="ov-modules">
                  <div className="px-5 py-4 border-b border-ur-border flex items-center justify-between gap-3">
                    <h2 id="ov-modules" className="text-base font-extrabold text-ur-primary-dark">
                      My modules
                    </h2>
                    <button
                      type="button"
                      onClick={() => switchTab('modules')}
                      className="text-xs font-bold text-ur-ink hover:underline cursor-pointer shrink-0"
                    >
                      All modules
                    </button>
                  </div>
                  {isLoading ? (
                    <div className="py-10 text-center text-xs text-black/60">Loading your modules…</div>
                  ) : modules.length === 0 ? (
                    <div className="py-10 text-center space-y-2 px-5">
                      <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-black">No modules registered for {yearLabel} yet</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {modules.slice(0, 4).map((module) => {
                        const tracks = (['practice', 'mock', 'exam'] as const)
                          .map((m) => module.assessments.find((a) => a.mode === m && isOpen(a)) ?? module.assessments.find((a) => a.mode === m))
                          .filter((a): a is Track => Boolean(a));
                        const label: Record<string, string> = { practice: 'Practice', mock: 'Mock', exam: 'Exam' };
                        return (
                          <li key={module.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 bg-ur-primary-dark text-white text-[10px] font-bold uppercase rounded-lg">
                                  {module.code}
                                </span>
                                <h3 className="text-sm font-bold text-black truncate">{module.title}</h3>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <div className="h-1.5 flex-1 max-w-[180px] bg-slate-100 rounded-full overflow-hidden">
                                  {module.best > 0 && (
                                    <div
                                      className={`h-full rounded-full ${module.best >= 50 ? 'bg-green-600' : 'bg-amber-500'}`}
                                      style={{ width: `${Math.min(100, module.best)}%` }}
                                    />
                                  )}
                                </div>
                                <span className="text-[11px] font-bold text-black/60 tabular-nums">
                                  {module.attempts ? `${module.best}%` : 'New'}
                                </span>
                              </div>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              {tracks.map((a) => {
                                const open = isOpen(a);
                                const primary = a.mode === 'practice';
                                return (
                                  <button
                                    key={a.id}
                                    type="button"
                                    disabled={!isActiveStudent || !open}
                                    title={open ? a.title : availabilityText(a) ?? undefined}
                                    onClick={() => launchAssessment(module, a)}
                                    className={`px-3 py-1.5 text-[11px] font-bold rounded-lg cursor-pointer inline-flex items-center gap-1 disabled:cursor-not-allowed ${
                                      primary
                                        ? 'bg-ur-primary hover:bg-ur-primary-dark disabled:bg-slate-300 text-white'
                                        : 'bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45'
                                    }`}
                                  >
                                    {a.requiresCode && <KeyRound className="w-3 h-3" />}
                                    {label[a.mode] ?? a.mode}
                                  </button>
                                );
                              })}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {/* Past papers */}
                <section className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a]" aria-labelledby="ov-papers">
                  <div className="px-5 py-4 border-b border-ur-border flex items-center justify-between gap-3">
                    <h2 id="ov-papers" className="text-base font-extrabold text-ur-primary-dark">
                      Past papers
                    </h2>
                    <button
                      type="button"
                      onClick={() => switchTab('remaining')}
                      className="text-xs font-bold text-ur-ink hover:underline cursor-pointer shrink-0"
                    >
                      View all
                    </button>
                  </div>
                  {isLoading ? (
                    <div className="py-10 text-center text-xs text-black/60">Loading past papers…</div>
                  ) : pendingExams.length > 0 ? (
                    <ul className="divide-y divide-slate-100">
                      {pendingExams.slice(0, 3).map((exam) => (
                        <li key={exam.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <FileText className="w-6 h-6 text-ur-ink shrink-0 mt-0.5" strokeWidth={1.7} />
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-[11px] font-bold text-black/55 uppercase tracking-wide">
                                {exam.courseCode} · {exam.courseTitle}
                              </p>
                              <h3 className="text-sm font-bold text-black">{exam.examTitle}</h3>
                              <div className="flex gap-1.5 pt-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-[11px] font-semibold text-black/70 rounded-md">
                                  <Clock className="w-3 h-3" /> {exam.durationMinutes} min
                                </span>
                                <span className="px-2 py-0.5 bg-slate-100 text-[11px] font-semibold text-black/70 rounded-md">
                                  {exam.questionCount} Q
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!isActiveStudent}
                            onClick={() => setSelectedExamBrief(paperToLaunch(exam))}
                            className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark disabled:bg-slate-300 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0 self-start sm:self-center inline-flex items-center gap-1.5"
                          >
                            Start <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="py-10 text-center space-y-2 px-5">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-black">No past papers for {yearLabel} yet</p>
                    </div>
                  )}
                </section>
              </div>

              {/* Right 5 columns: results and focus */}
              <div className="lg:col-span-5 space-y-6 min-w-0">
                <section className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a]" aria-labelledby="ov-done">
                  <div className="px-5 py-4 border-b border-ur-border flex items-center justify-between">
                    <h2 id="ov-done" className="text-base font-extrabold text-ur-primary-dark">Recent results</h2>
                    <button
                      type="button"
                      onClick={() => switchTab('done')}
                      className="text-xs font-bold text-ur-ink hover:underline cursor-pointer"
                    >
                      All results
                    </button>
                  </div>
                  {isLoading ? (
                    <div className="py-8 text-center text-xs text-black/60">Checking completed exam records…</div>
                  ) : completedExams.length > 0 ? (
                    <ul className="divide-y divide-slate-100">
                      {completedExams.slice(0, 4).map((item) => (
                        <li key={item.id} className="px-5 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-black truncate">{item.examTitle}</p>
                            <p className="text-[11px] text-black/55">
                              {item.courseCode} · {formatDate(item.completedAt)}
                              {item.autoSubmitted && ' · auto-submitted'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.withheld ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 rounded-lg">
                                <EyeOff className="w-3 h-3" /> Awaiting result
                              </span>
                            ) : (
                            <span
                              className={`min-w-[52px] text-center px-2 py-1 border text-xs font-extrabold tabular-nums rounded-lg ${
                                item.passed
                                  ? 'bg-green-50 border-green-200 text-green-800'
                                  : 'bg-red-50 border-red-200 text-red-700'
                              }`}
                              title={item.passed ? 'Passed' : 'Below pass mark'}
                            >
                              {item.percentage}%
                            </span>
                            )}
                            {!item.withheld && <button
                              type="button"
                              onClick={() => openReview(item)}
                              className="px-2.5 py-1 border border-slate-300 hover:bg-slate-50 text-[11px] font-bold rounded-lg cursor-pointer"
                            >
                              Review
                            </button>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="py-8 text-center space-y-2 px-5">
                      <CheckCircle2 className="w-7 h-7 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-black">No results yet</p>
                    </div>
                  )}
                </section>

                {/* Focus areas: weakest topics, merged across papers and module banks */}
                {!isLoading && focusTopics.length > 0 && (
                  <section className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a]" aria-labelledby="ov-focus">
                    <div className="px-5 py-4 border-b border-ur-border flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Target className="w-4 h-4 text-ur-ink" />
                        <h2 id="ov-focus" className="text-base font-extrabold text-ur-primary-dark">Revise these</h2>
                      </div>
                    </div>
                    <ul className="p-5 space-y-4">
                      {focusTopics.map((topic) => {
                        const tone =
                          topic.percentage >= 50 ? 'bg-amber-500' : 'bg-red-500';
                        return (
                          <li key={`${topic.courseCode}-${topic.title}`} className="space-y-1.5">
                            <div className="flex items-baseline justify-between gap-2 text-xs">
                              <span className="font-bold text-black truncate">{topic.title}</span>
                              <span
                                className={`font-bold tabular-nums shrink-0 ${
                                  topic.percentage >= 50 ? 'text-amber-700' : 'text-red-600'
                                }`}
                              >
                                {topic.percentage}%
                              </span>
                            </div>
                            <div className="relative h-1.5 bg-slate-100 rounded-full">
                              {topic.percentage > 0 && (
                                <div
                                  className={`absolute inset-y-0 left-0 rounded-full ${tone}`}
                                  style={{ width: `${Math.min(100, topic.percentage)}%` }}
                                />
                              )}
                              <div className="absolute -top-0.5 -bottom-0.5 left-1/2 w-px bg-slate-400" aria-hidden />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="px-5 pb-5">
                      <button
                        type="button"
                        onClick={() => switchTab('modules')}
                        className="w-full py-2 border border-slate-300 hover:bg-slate-50 text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Practise now <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </section>
                )}

              </div>
            </div>
          </div>
        )}

        {/* MY MODULES TAB: GET /courses, filtered by the server to the student's school, programme and level */}
        {activeTab === 'modules' && (
          <div className="space-y-5">
            {/* Toolbar: summary + search */}
            <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-black">My Registered Modules</h2>
                <p className="text-xs text-black/60">
                  {student?.program || 'Your programme'} · {yearLabel} · {modules.length} module
                  {modules.length === 1 ? '' : 's'} from the {schoolShort} registry
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <ol className="hidden lg:flex items-center gap-1.5 text-[11px] font-semibold text-black/60" aria-label="How to progress">
                  {['Practice', 'Mock', 'Final'].map((step, i) => (
                    <li key={step} className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-ur-primary-dark text-white text-[9px] font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      {step}
                      {i < 2 && <ArrowRight className="w-3 h-3 text-black/30" />}
                    </li>
                  ))}
                </ol>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={moduleQuery}
                    onChange={(e) => setModuleQuery(e.target.value)}
                    placeholder="Search modules or topics…"
                    aria-label="Search modules"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-ur-primary"
                  />
                </div>
              </div>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-busy="true">
                {[0, 1].map((i) => (
                  <div key={i} className="h-80 bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] animate-pulse" />
                ))}
              </div>
            ) : filteredModules.length === 0 ? (
              <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] py-14 text-center space-y-2">
                <BookOpen className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-black">
                  {moduleQuery ? 'No modules match your search' : `No modules are registered for ${yearLabel} yet`}
                </p>
                <p className="text-xs text-black/60 max-w-md mx-auto">
                  {moduleQuery
                    ? 'Try a module code, title or topic.'
                    : 'Modules appear once your department publishes them for your study year.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {filteredModules.map((module) => {
                  const readiness = moduleReadiness(module);
                  const recommended = recommendedMode(module);
                  const tracks = [...module.assessments].sort(
                    (a, b) => TRACK_ORDER.indexOf(a.mode) - TRACK_ORDER.indexOf(b.mode)
                  );
                  return (
                    <article key={module.id} className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
                      <div className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-black/55">
                              <span className="px-2 py-0.5 bg-ur-primary-dark text-white text-[10px] font-bold uppercase rounded-lg">
                                {module.code}
                              </span>
                              {[module.semester && `Semester ${module.semester}`, module.credits && `${module.credits} credits`]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                            <h3 className="text-lg font-extrabold text-black leading-snug">{module.title}</h3>
                          </div>
                          <span
                            className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 border text-[10px] font-bold uppercase tracking-wide rounded-lg ${readiness.className}`}
                          >
                            <readiness.icon className="w-3 h-3" />
                            {readiness.label}
                          </span>
                        </div>

                        {module.description && (
                          <p className="text-xs text-black/65 leading-relaxed">{module.description}</p>
                        )}

                        {/* Best score bar against the 50% pass line */}
                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between text-[11px]">
                            <span className="font-bold text-black/70">Best score</span>
                            <span className="text-black/55 tabular-nums">
                              {module.attempts ? (
                                <>
                                  <strong className="text-black">{module.best}%</strong> best · {module.average}% average ·{' '}
                                  {module.attempts} attempt{module.attempts === 1 ? '' : 's'}
                                </>
                              ) : (
                                'No attempts yet'
                              )}
                            </span>
                          </div>
                          <div className="relative h-2 bg-slate-100 rounded-full">
                            {module.best > 0 && (
                              <div
                                className={`absolute inset-y-0 left-0 rounded-full ${
                                  module.best >= 70 ? 'bg-green-600' : module.best >= 50 ? 'bg-ur-primary' : 'bg-amber-500'
                                }`}
                                style={{ width: `${Math.min(100, module.best)}%` }}
                              />
                            )}
                            <div className="absolute -top-0.5 -bottom-0.5 left-1/2 w-px bg-slate-400" title="50% pass mark" />
                          </div>
                        </div>

                        {module.topics.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {module.topics.slice(0, 6).map((topic) => (
                              <span
                                key={topic.key}
                                className="px-2 py-0.5 bg-slate-50 border border-slate-200 text-[10px] font-semibold text-black/65 rounded-full"
                              >
                                {topic.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Tracks as a progression */}
                      <ol className="border-t border-slate-200 bg-slate-50/60 p-3 space-y-2">
                        {tracks.length === 0 && (
                          <li className="px-2 py-2 text-xs text-black/55">No tracks published for this module yet.</li>
                        )}
                        {tracks.map((assessment, index) => {
                          const meta = MODE_META[assessment.mode] || MODE_META.practice;
                          const isNext = assessment.mode === recommended;
                          const TrackIcon = meta.icon;
                          return (
                            <li
                              key={assessment.id}
                              className={`flex items-center gap-3 p-3 bg-white border rounded-lg ${
                                isNext ? 'border-ur-primary ring-1 ring-ur-primary/30' : 'border-slate-200'
                              }`}
                            >
                              <span
                                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${meta.className}`}
                                aria-hidden
                              >
                                <TrackIcon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-black/40">STEP {index + 1}</span>
                                  <span className="text-xs font-bold text-black">{assessment.title}</span>
                                  {isNext && (
                                    <span className="px-1.5 py-0.5 bg-ur-primary text-white text-[9px] font-bold uppercase tracking-wide rounded-lg">
                                      Recommended
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-black/55 mt-0.5 flex flex-wrap items-center gap-x-2">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {assessment.durationMinutes} min
                                  </span>
                                  <span>{assessment.questionCount} questions</span>
                                  {assessment.maxAttempts ? (
                                    <span>· {assessment.attemptsUsed || 0}/{assessment.maxAttempts} attempts</span>
                                  ) : (
                                    <span className="hidden sm:inline">· {meta.blurb}</span>
                                  )}
                                  {assessment.requiresCode && (
                                    <span className="inline-flex items-center gap-1" title="Your invigilator gives you an access code">
                                      <KeyRound className="w-3 h-3" /> Code
                                    </span>
                                  )}
                                </p>
                                {availabilityText(assessment) && (
                                  <p className={`text-[11px] mt-0.5 font-semibold inline-flex items-center gap-1 ${assessment.availability === 'open' ? 'text-ur-ink' : 'text-amber-700'}`}>
                                    <CalendarClock className="w-3 h-3" /> {availabilityText(assessment)}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={!isActiveStudent || (assessment.availability !== undefined && assessment.availability !== 'open')}
                                onClick={() =>
                                  setSelectedExamBrief({
                                    kind: 'assessment',
                                    id: assessment.id,
                                    courseCode: module.code,
                                    courseTitle: module.title,
                                    examTitle: assessment.title,
                                    durationMinutes: assessment.durationMinutes,
                                    questionCount: assessment.questionCount,
                                    mode: assessment.mode,
                                    hintsAllowed: assessment.hintsAllowed || assessment.mode === 'practice',
                                    requiresCode: assessment.requiresCode,
                                    closesAt: assessment.closesAt,
                                    maxAttempts: assessment.maxAttempts,
                                    attemptsUsed: assessment.attemptsUsed,
                                    resultsRelease: assessment.resultsRelease,
                                  })
                                }
                                aria-label={`Start ${assessment.title} for ${module.code}`}
                                className={`px-3.5 py-2 text-[11px] font-bold rounded-lg shrink-0 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                  isNext
                                    ? 'bg-ur-primary hover:bg-ur-primary-dark text-white'
                                    : 'bg-white border border-slate-300 hover:bg-slate-50 text-black'
                                }`}
                              >
                                Start <ArrowRight className="w-3 h-3" />
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* PAST PAPER EXAMS TAB */}
        {activeTab === 'remaining' && (
          <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a]">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-black">
                  Past Paper Exams — {yearLabel}
                </h2>
                <p className="text-xs text-black/60">
                  Verified past papers for {student?.program || 'your programme'}, {yearLabel}.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search module code or title..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-ur-primary"
                />
              </div>
            </div>

            <div className="p-5">
              {isLoading ? (
                <div className="py-12 text-center text-xs text-black/60">
                  Loading {yearLabel} past paper exams...
                </div>
              ) : filteredRemaining.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredRemaining.map((exam) => (
                    <div
                      key={exam.id}
                      className="border border-slate-200 rounded-lg flex flex-col justify-between bg-white hover:border-ur-primary transition-colors"
                    >
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 bg-ur-primary-dark text-white text-[10px] font-bold uppercase rounded-lg">
                            {exam.courseCode}
                          </span>
                          <span className="text-[11px] font-semibold text-ur-ink">
                            {labels.level} {exam.yearOfStudy || activeYear} Past Paper
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-black leading-snug">{exam.examTitle}</h3>
                        <p className="text-xs text-black/60">{exam.courseTitle}</p>
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-black/70">
                          <span>{exam.questionCount} Questions</span>
                          <span>{exam.durationMinutes} Mins Timer</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedExamBrief(paperToLaunch(exam))}
                        className="w-full py-2.5 px-4 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Start Exam</span>
                        <span>&gt;</span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-14 text-center space-y-2">
                  <FileText className="w-9 h-9 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-black">
                    No Matching Past Paper Exams for {yearLabel}
                  </p>
                  <p className="text-xs text-black/60 max-w-md mx-auto">
                    {searchQuery
                      ? 'No past papers matched your search filter. Try clearing the search box.'
                      : `No past papers are currently available for ${yearLabel} in your department.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* DONE EXAMS TAB */}
        {activeTab === 'done' && (() => {
          const graded = completedExams.filter((e) => !e.withheld);
          const passedCount = graded.filter((e) => e.passed).length;
          const avg = graded.length ? Math.round(graded.reduce((s, e) => s + e.percentage, 0) / graded.length) : 0;
          const best = graded.length ? Math.max(...graded.map((e) => e.percentage)) : 0;
          const doneModules = Array.from(new Set(completedExams.map((e) => e.courseCode))).sort();
          const rows = completedExams.filter(
            (e) =>
              (doneModule === 'all' || e.courseCode === doneModule) &&
              (doneFilter === 'all' ||
                (doneFilter === 'held' ? e.withheld : !e.withheld && (doneFilter === 'passed' ? e.passed : !e.passed)))
          );
          const modeChip: Record<string, string> = {
            practice: 'bg-sky-50 text-sky-800',
            mock: 'bg-violet-50 text-violet-800',
            exam: 'bg-ur-primary-dark text-white',
            past_paper: 'bg-slate-100 text-slate-700',
          };
          const modeName: Record<string, string> = { practice: 'Practice', mock: 'Mock', exam: 'Exam', past_paper: 'Past paper' };
          const tabs: { id: typeof doneFilter; label: string; n: number }[] = [
            { id: 'all', label: 'All', n: completedExams.length },
            { id: 'passed', label: 'Passed', n: passedCount },
            { id: 'failed', label: 'Below pass', n: graded.length - passedCount },
            { id: 'held', label: 'Awaiting', n: completedExams.length - graded.length },
          ];
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Attempts', value: String(completedExams.length), icon: FileText, tone: 'text-ur-ink' },
                  { label: 'Passed', value: `${passedCount}/${graded.length}`, icon: CheckCircle2, tone: 'text-ur-accent' },
                  { label: 'Average', value: `${avg}%`, icon: TrendingUp, tone: 'text-ur-ink' },
                  { label: 'Best', value: `${best}%`, icon: Award, tone: 'text-amber-500' },
                ].map((t) => (
                  <div key={t.label} className="bg-white border border-ur-border rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-[0_1px_2px_#0000000a]">
                    <t.icon className={`w-7 h-7 shrink-0 ${t.tone}`} strokeWidth={1.7} />
                    <div>
                      <p className="text-[11px] font-semibold text-black/50">{t.label}</p>
                      <p className="text-xl font-extrabold tabular-nums text-ur-primary-dark leading-tight">{t.value}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-extrabold text-ur-primary-dark">Results</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex gap-1 p-1 bg-slate-100 rounded-xl text-xs font-bold" role="group" aria-label="Filter by result">
                      {tabs
                        .filter((t) => t.id === 'all' || t.n > 0)
                        .map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setDoneFilter(t.id)}
                            aria-pressed={doneFilter === t.id}
                            className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition ${
                              doneFilter === t.id ? 'bg-white text-ur-primary-dark shadow-sm' : 'text-black/55 hover:text-black'
                            }`}
                          >
                            {t.label}
                            <span className="text-black/35 tabular-nums">{t.n}</span>
                          </button>
                        ))}
                    </div>
                    {doneModules.length > 1 && (
                      <select
                        value={doneModule}
                        onChange={(e) => setDoneModule(e.target.value)}
                        aria-label="Filter by module"
                        className="h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-ur-primary-dark cursor-pointer focus:outline-none focus:border-ur-primary"
                      >
                        <option value="all">All modules</option>
                        {doneModules.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {completedExams.length === 0 ? (
                  <div className="py-14 text-center space-y-3">
                    <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto" strokeWidth={1.5} />
                    <p className="text-sm font-bold text-black">No results yet</p>
                    <button
                      type="button"
                      onClick={() => switchTab('modules')}
                      className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                    >
                      Start practising <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : rows.length === 0 ? (
                  <p className="py-12 text-center text-sm text-black/50">No results match.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {rows.map((item) => {
                      const pct = Math.max(0, Math.min(100, item.percentage));
                      const tone = item.withheld ? 'slate' : item.passed ? 'green' : 'red';
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            disabled={item.withheld}
                            onClick={() => openReview(item)}
                            className="group w-full text-left px-5 py-4 grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_minmax(0,1fr)_200px_auto] items-center gap-4 hover:bg-slate-50 disabled:hover:bg-white disabled:cursor-default cursor-pointer transition-colors"
                          >
                            <span
                              className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 tabular-nums ${
                                tone === 'green'
                                  ? 'bg-green-50 text-green-700'
                                  : tone === 'red'
                                    ? 'bg-red-50 text-red-600'
                                    : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {item.withheld ? (
                                <EyeOff className="w-5 h-5" />
                              ) : (
                                <span className="text-sm font-extrabold leading-none">{Math.round(pct)}%</span>
                              )}
                            </span>

                            <span className="min-w-0 space-y-1">
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-bold text-black truncate">{item.examTitle}</span>
                                {item.mode && (
                                  <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${modeChip[item.mode] ?? 'bg-slate-100 text-slate-700'}`}>
                                    {modeName[item.mode] ?? item.mode}
                                  </span>
                                )}
                              </span>
                              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-black/50">
                                <span className="text-ur-primary-dark font-bold">{item.courseCode}</span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3" /> {formatDate(item.completedAt, true)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {formatMinutes(item.durationUsedMinutes)}
                                </span>
                                {item.autoSubmitted && (
                                  <span className="inline-flex items-center gap-1 text-amber-700">
                                    <Timer className="w-3 h-3" /> Timed out
                                  </span>
                                )}
                              </span>
                            </span>

                            <span className="hidden sm:block space-y-1.5">
                              {item.withheld ? (
                                <span className="text-xs font-bold text-slate-500">Awaiting result</span>
                              ) : (
                                <>
                                  <span className="flex items-baseline justify-between text-xs">
                                    <span className={`font-bold ${tone === 'green' ? 'text-green-700' : 'text-red-600'}`}>
                                      {item.passed ? 'Passed' : 'Below pass'}
                                    </span>
                                    <span className="font-bold tabular-nums text-black/60">
                                      {item.score}/{item.totalMarks}
                                    </span>
                                  </span>
                                  <span className="relative block h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <span
                                      className={`absolute inset-y-0 left-0 rounded-full ${tone === 'green' ? 'bg-green-500' : 'bg-red-500'}`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </span>
                                </>
                              )}
                            </span>

                            <span
                              className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                                item.withheld
                                  ? 'text-slate-400'
                                  : 'text-ur-ink group-hover:bg-ur-primary group-hover:text-white'
                              }`}
                            >
                              {item.withheld ? <Lock className="w-3.5 h-3.5" /> : <>Review <ArrowRight className="w-3.5 h-3.5" /></>}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          );
        })()}

        {/* CERTIFICATES TAB */}
        {activeTab === 'certificates' && (
          <div className="space-y-6">
            {/* Status and actions */}
            <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
              <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center gap-5">
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    className={`w-12 h-12 shrink-0 rounded-full flex items-center justify-center ${
                      certificate?.alreadyIssued
                        ? 'bg-green-50 text-green-700'
                        : isCertEligible
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-ur-primary/10 text-ur-ink'
                    }`}
                  >
                    {certificate?.alreadyIssued ? <BadgeCheck className="w-6 h-6" /> : <Award className="w-6 h-6" />}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-ur-ink">
                      Exam Readiness Certificate{certificate?.academicYear ? ` · ${certificate.academicYear}` : ''}
                    </span>
                    <h2 className="text-lg font-extrabold text-black leading-snug">
                      {isLoading
                        ? 'Checking your eligibility...'
                        : certificate?.alreadyIssued
                          ? 'Your certificate has been issued'
                          : isCertEligible
                            ? 'You have met every requirement'
                            : `${checksMet} of ${checksTotal || 6} requirements met`}
                    </h2>
                    <p className="text-xs text-black/65 leading-relaxed max-w-2xl">
                      {certificate?.alreadyIssued
                        ? `Issued ${formatDate(certificate.issuedAt)}. Anyone can confirm it is genuine with the verification code, so you can share it with employers or other institutions.`
                        : isCertEligible
                          ? `Claim your certificate to have it signed and recorded by ${schoolShort}. The evidence below is frozen at the moment of issue.`
                          : `Complete your module practice, mock and final-simulation assessments with strong results to unlock a verifiable ${institution?.name || 'school'} certificate.`}
                    </p>
                    {!certificate?.alreadyIssued && checksTotal > 0 && (
                      <div className="pt-2 flex items-center gap-3 max-w-md">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${isCertEligible ? 'bg-green-600' : 'bg-ur-primary'}`}
                            style={{ width: `${Math.round((checksMet / checksTotal) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold tabular-nums text-black/60">
                          {checksMet}/{checksTotal}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 lg:justify-end shrink-0">
                  {certificate?.alreadyIssued ? (
                    <>
                      <button
                        type="button"
                        onClick={printCertificate}
                        className="px-4 py-2.5 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        Print or save as PDF
                      </button>
                      <button
                        type="button"
                        onClick={copyVerificationLink}
                        className="px-4 py-2.5 bg-white border border-slate-300 hover:border-ur-primary hover:text-ur-ink text-black text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        {linkCopied ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                        {linkCopied ? 'Link copied' : 'Copy verification link'}
                      </button>
                      {certificate.verificationCode && (
                        <Link
                          to={`/verify/${certificate.verificationCode}`}
                          target="_blank"
                          rel="noopener"
                          className="px-4 py-2.5 bg-white border border-slate-300 hover:border-ur-primary hover:text-ur-ink text-black text-xs font-bold rounded-lg flex items-center gap-2"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Verify
                        </Link>
                      )}
                    </>
                  ) : isCertEligible ? (
                    <button
                      type="button"
                      onClick={handleClaimCredential}
                      disabled={claimingCredential}
                      className="px-5 py-2.5 bg-ur-primary hover:bg-ur-primary-dark disabled:bg-slate-300 text-white text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer"
                    >
                      <Award className="w-4 h-4" />
                      {claimingCredential ? 'Issuing certificate...' : 'Claim my certificate'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchTab('modules')}
                      className="px-5 py-2.5 bg-ur-primary-dark hover:bg-ur-primary text-white text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer"
                    >
                      Continue with my modules
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {credentialMessage && (
                <div
                  role="status"
                  className={`px-5 sm:px-6 py-3 text-xs font-semibold border-t ${
                    credentialMessage.type === 'error'
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-green-50 border-green-200 text-green-700'
                  }`}
                >
                  {credentialMessage.text}
                </div>
              )}
            </div>

            {/* Certificate */}
            <div className="bg-slate-100 border border-slate-200 rounded-lg p-3 sm:p-6 lg:p-8">
              <div className="max-w-5xl mx-auto shadow-[0_12px_40px_-12px_rgba(0,56,82,0.35)] ur-certificate-print">
                <CertificateDocument
                  fullName={displayName}
                  registrationNumber={student?.registrationNumber}
                  program={student?.program}
                  yearOfStudy={student?.yearOfStudy}
                  college={student?.college}
                  institution={institution}
                  platformName={brand.name}
                  academicYear={certificate?.academicYear || (student?.academicYear ? String(student.academicYear) : undefined)}
                  metrics={
                    certificate?.metrics || {
                      gradedAttempts: 0,
                      averagePercentage: 0,
                      bestPercentage: 0,
                      passRate: 0,
                      studyMinutes: 0,
                    }
                  }
                  code={certificate?.verificationCode}
                  signature={certificate?.signature}
                  issuedAt={certificate?.issuedAt}
                  expiresAt={certificate?.expiresAt}
                  issued={Boolean(certificate?.alreadyIssued)}
                />
              </div>
              {!certificate?.alreadyIssued && (
                <p className="mt-3 text-center text-[11px] text-black/55">
                  Specimen preview. The watermark is removed and a verification code is assigned once the certificate is issued.
                </p>
              )}
            </div>

            {/* Requirements */}
            <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-black">Requirements</h3>
                  <p className="text-xs text-black/60">
                    Measured from your graded sessions this academic year. All must be met.
                  </p>
                </div>
                {checksTotal > 0 && (
                  <span className="text-[11px] font-bold text-ur-ink tabular-nums">
                    {checksMet}/{checksTotal} met
                  </span>
                )}
              </div>

              {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[0, 1, 2].map((key) => (
                    <div key={key} className="h-20 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : checksTotal > 0 ? (
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {certificate!.checks.map((check) => {
                    const unit = /percentage|passRate/i.test(check.key) ? '%' : check.key === 'studyMinutes' ? ' min' : '';
                    const numeric = typeof check.target === 'number' && typeof check.value === 'number';
                    const progress = numeric
                      ? Math.min(100, Math.round(((check.value as number) / (check.target as number)) * 100))
                      : check.met
                        ? 100
                        : 0;
                    return (
                      <li
                        key={check.key}
                        className={`p-4 border rounded-lg ${check.met ? 'border-green-200 bg-green-50/40' : 'border-slate-200 bg-white'}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-xs font-semibold text-black/80 leading-snug">{check.label}</span>
                          {check.met ? (
                            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" aria-label="Met" />
                          ) : (
                            <CircleDashed className="w-4 h-4 text-slate-400 shrink-0" aria-label="Not yet met" />
                          )}
                        </div>
                        <p className="mt-2 text-lg font-extrabold tabular-nums text-black">
                          {numeric ? `${check.value}${unit}` : check.value}
                          {numeric && (
                            <span className="text-xs font-semibold text-black/50">
                              {' '}/ {check.target}{unit} required
                            </span>
                          )}
                        </p>
                        <div className="mt-2 h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${check.met ? 'bg-green-600' : 'bg-ur-primary'}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-black/60">Eligibility could not be loaded. Please refresh the page.</p>
              )}

              <p className="flex items-start gap-2 text-[11px] text-black/55 leading-relaxed pt-1">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                Certificates are signed by the platform and recorded against your registration number. The public
                verification page confirms the holder, evidence and validity without exposing any other personal data.
              </p>
            </div>
          </div>
        )}

        {/* MY PROFILE TAB: registry record from GET /auth/me (read-only), photo, PIN, sessions */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
            <div className="xl:col-span-2 space-y-6 min-w-0">
              {/* Identity header */}
              <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
                <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                  <div className="relative shrink-0 self-start">
                    <div className="w-20 h-20 rounded-full bg-ur-primary-dark text-white font-extrabold text-xl flex items-center justify-center overflow-hidden border-2 border-slate-200">
                      {student?.profilePicture ? (
                        <img src={student.profilePicture} alt={displayName} className="w-full h-full object-cover" />
                      ) : (
                        initials
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={photoUploading}
                      title="Change profile photo"
                      aria-label="Change profile photo"
                      className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-ur-primary hover:bg-ur-primary-dark disabled:bg-slate-400 text-white border-2 border-white flex items-center justify-center shadow-sm cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleProfilePictureUpload}
                      className="hidden"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg sm:text-xl font-extrabold text-black break-words">{displayName}</h2>
                      <span
                        className={`px-2 py-0.5 border text-[10px] font-bold uppercase tracking-wider rounded-lg ${enrollmentStyle.className}`}
                      >
                        {enrollmentStyle.label}
                      </span>
                    </div>
                    <p className="text-xs text-black/70 break-words">
                      {student?.program || 'Programme not on record'} · {yearLabel}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={photoUploading}
                        className="text-[11px] font-bold text-ur-ink hover:underline cursor-pointer inline-flex items-center gap-1 disabled:text-slate-400"
                      >
                        <Camera className="w-3 h-3" />
                        <span>{photoUploading ? 'Saving photo...' : student?.profilePicture ? 'Change photo' : 'Add a photo'}</span>
                      </button>
                      {student?.profilePicture && (
                        <button
                          type="button"
                          onClick={handleRemovePhoto}
                          disabled={photoUploading}
                          className="text-[11px] font-bold text-black/60 hover:text-red-700 hover:underline cursor-pointer inline-flex items-center gap-1"
                        >
                          <Trash className="w-3 h-3" />
                          <span>Remove photo</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {photoMessage && (
                  <div
                    role="status"
                    className={`px-4 sm:px-6 py-2.5 text-xs font-semibold border-t ${
                      photoMessage.type === 'error'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-green-50 border-green-200 text-green-700'
                    }`}
                  >
                    {photoMessage.text}
                  </div>
                )}
              </div>

              {/* Registry record */}
              <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-ur-border">
                  <h3 className="text-sm sm:text-base font-extrabold text-black">Academic Record</h3>
                  <p className="text-xs text-black/60">As held in the {institution?.name || 'school'} student registry</p>
                </div>
                <dl className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[
                    { icon: Hash, label: labels.studentId, value: student?.registrationNumber, mono: true },
                    { icon: IdCard, label: 'Student ID', value: student?.studentId, mono: true },
                    { icon: Mail, label: 'School Email', value: student?.email },
                    { icon: GraduationCap, label: labels.group, value: student?.program },
                    { icon: BookOpen, label: 'Department', value: student?.department },
                    { icon: Building2, label: labels.division, value: student?.college },
                    { icon: MapPin, label: 'Campus', value: student?.campus },
                    { icon: Calendar, label: `${labels.level} of Study`, value: student?.yearOfStudy ? `${labels.level} ${student.yearOfStudy}` : undefined },
                    { icon: Calendar, label: 'Academic Year', value: student?.academicYear ? String(student.academicYear) : undefined },
                    { icon: ShieldCheck, label: 'Enrollment Status', value: enrollmentStyle.label },
                  ].map(({ icon: Icon, label, value, mono }) => (
                    <div key={label} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1 min-w-0">
                      <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/60">
                        <Icon className="w-3.5 h-3.5 text-ur-ink shrink-0" />
                        {label}
                      </dt>
                      <dd
                        className={`font-bold text-sm break-words ${value ? 'text-black' : 'text-black/40'} ${
                          mono ? 'tabular-nums tracking-wide break-all' : ''
                        }`}
                      >
                        {value || 'Not on record'}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-start gap-2 text-[11px] text-black/65 leading-relaxed">
                  <Info className="w-3.5 h-3.5 text-ur-ink shrink-0 mt-px" />
                  <span>
                    These details come from the {schoolShort} student registry and cannot be edited here. If anything is wrong,
                    contact your school’s registrar or examinations office. Past papers are matched to your
                    {' '}{labels.group.toLowerCase()} and {labels.level.toLowerCase()}.
                  </span>
                </div>
              </div>

              {/* Change PIN */}
              <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-ur-border flex items-center gap-2.5">
                  <Lock className="w-6 h-6 text-ur-ink shrink-0" strokeWidth={1.7} />
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-black">Change PIN</h3>
                    <p className="text-xs text-black/60">You stay signed in on this device after changing it.</p>
                  </div>
                </div>

                <form onSubmit={handleChangePassword} noValidate className="p-4 sm:p-6 space-y-4">
                  {passwordFeedback && (
                    <div
                      role="status"
                      className={`p-3 rounded-lg border-l-4 text-xs font-semibold ${
                        passwordFeedback.type === 'error'
                          ? 'bg-red-50 border-red-600 text-red-700'
                          : 'bg-green-50 border-green-600 text-green-700'
                      }`}
                    >
                      {passwordFeedback.text}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="currentPassword" className="block text-[11px] font-bold text-black uppercase tracking-wider">
                      Current PIN
                    </label>
                    <div className="relative">
                      <input
                        id="currentPassword"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter your current PIN"
                        className="ur-input w-full px-3.5 py-3 sm:py-2.5 pr-10 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(!showPasswords)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-black hover:bg-slate-100 cursor-pointer"
                        aria-label={showPasswords ? 'Hide PINs' : 'Show PINs'}
                        aria-pressed={showPasswords}
                      >
                        {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="profileNewPassword" className="block text-[11px] font-bold text-black uppercase tracking-wider">
                        New PIN
                      </label>
                      <input
                        id="profileNewPassword"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="ur-input w-full px-3.5 py-3 sm:py-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="profileConfirmPassword" className="block text-[11px] font-bold text-black uppercase tracking-wider">
                        Confirm New PIN
                      </label>
                      <input
                        id="profileConfirmPassword"
                        type={showPasswords ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Repeat the new PIN"
                        className="ur-input w-full px-3.5 py-3 sm:py-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-ur-primary focus:ring-2 focus:ring-ur-primary/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
                      />
                    </div>
                  </div>

                  <PasswordChecklist password={newPassword} />

                  <div className="pt-1 flex justify-end">
                    <button
                      type="submit"
                      disabled={passwordUpdating}
                      className="w-full sm:w-auto px-6 py-3 sm:py-2.5 bg-ur-primary hover:bg-ur-primary-dark disabled:bg-slate-300 text-white font-bold text-sm sm:text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      {passwordUpdating ? 'Updating PIN...' : 'Update PIN'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Right column: practice summary and session security */}
            <div className="space-y-6 min-w-0">
              <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
                <div className="px-5 py-4 border-b border-ur-border flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-ur-ink" />
                  <h3 className="text-sm sm:text-base font-extrabold text-black">Practice Summary</h3>
                </div>
                {isLoading ? (
                  <p className="p-5 text-xs text-black/60">Loading your results...</p>
                ) : (
                  <dl className="p-5 grid grid-cols-2 gap-3 text-xs">
                    {[
                      { label: 'Graded attempts', value: String(doneCount) },
                      { label: 'Average score', value: `${averageScore}%` },
                      { label: 'Best result', value: `${analytics?.bestScore ?? 0}%` },
                      { label: 'Pass rate', value: `${analytics?.passRate ?? 0}%` },
                      { label: 'Questions answered', value: String(analytics?.questionsAnswered ?? 0) },
                      { label: 'Timed practice', value: formatMinutes(analytics?.studyMinutes) },
                    ].map((item) => (
                      <div key={item.label} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-black/55">{item.label}</dt>
                        <dd className="text-base font-extrabold text-black tabular-nums">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => switchTab('certificates')}
                    className="w-full py-2 border border-slate-300 hover:bg-slate-50 text-xs font-bold text-black rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-ur-ink" />
                    {certificate?.alreadyIssued
                      ? 'View your credential'
                      : checksTotal
                        ? `Credential: ${checksMet}/${checksTotal} criteria met`
                        : 'Readiness credential'}
                  </button>
                </div>
              </div>

              <div className="bg-white border border-ur-border rounded-2xl shadow-[0_1px_3px_#00000014,0_1px_2px_#0000000a] overflow-hidden">
                <div className="px-5 py-4 border-b border-ur-border flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-ur-ink" />
                  <h3 className="text-sm sm:text-base font-extrabold text-black">Sign-in & Sessions</h3>
                </div>
                <div className="p-5 space-y-3 text-xs text-black/70 leading-relaxed">
                  <p className="flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 shrink-0 mt-px text-ur-ink" />
                    Your account allows one active session. Signing in on another device ends this one.
                  </p>
                  <p>If you think someone else signed in with your registration number, sign out everywhere and change your PIN.</p>
                  <button
                    type="button"
                    onClick={handleSignOutEverywhere}
                    disabled={signingOut}
                    className="w-full py-2 border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-xs font-bold text-red-700 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {signingOut ? 'Signing out...' : 'Sign out on all devices'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Exam Launch Briefing Modal */}
      {selectedExamBrief && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            className="bg-white max-w-md w-full border-0 rounded-lg shadow-2xl overflow-hidden"
            style={{ borderRadius: '2px' }}
          >
            <div className="bg-ur-primary-dark text-white px-5 py-4 flex items-center justify-between rounded-t-[2px]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                  {selectedExamBrief.courseCode}
                </span>
                <h3 className="text-base font-extrabold">{selectedExamBrief.examTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExamBrief(null)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-black">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[10px] uppercase font-bold text-black/60 block">Questions</span>
                  <span className="text-sm font-extrabold text-black">
                    {selectedExamBrief.questionCount} Items
                  </span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-[10px] uppercase font-bold text-black/60 block">Time Limit</span>
                  <span className="text-sm font-extrabold text-black">
                    {selectedExamBrief.durationMinutes} Minutes
                  </span>
                </div>
              </div>

              {selectedExamBrief.mode && (
                <p className="text-black/75">
                  <span className="font-bold text-black">{MODE_META[selectedExamBrief.mode]?.label || 'Practice'}:</span>{' '}
                  {selectedExamBrief.hintsAllowed ? 'AI Socratic hints are available.' : 'No hints.'}{' '}
                  {selectedExamBrief.kind === 'paper' && 'Questions appear exactly as set in the original paper.'}
                </p>
              )}

              {(selectedExamBrief.requiresCode || selectedExamBrief.closesAt || selectedExamBrief.maxAttempts || (selectedExamBrief.resultsRelease && selectedExamBrief.resultsRelease !== 'immediate')) && (
                <ul className="space-y-1 text-black/75">
                  {selectedExamBrief.requiresCode && (
                    <li className="flex items-start gap-1.5"><KeyRound className="w-3.5 h-3.5 mt-px text-ur-ink" />You need the access code from your invigilator.</li>
                  )}
                  {selectedExamBrief.closesAt && (
                    <li className="flex items-start gap-1.5"><CalendarClock className="w-3.5 h-3.5 mt-px text-ur-ink" />Closes {new Date(selectedExamBrief.closesAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}. The exam ends then, even if you start late.</li>
                  )}
                  {selectedExamBrief.maxAttempts ? (
                    <li className="flex items-start gap-1.5"><RotateCcw className="w-3.5 h-3.5 mt-px text-ur-ink" />Attempt {(selectedExamBrief.attemptsUsed || 0) + 1} of {selectedExamBrief.maxAttempts}.</li>
                  ) : null}
                  {selectedExamBrief.resultsRelease && selectedExamBrief.resultsRelease !== 'immediate' && (
                    <li className="flex items-start gap-1.5"><EyeOff className="w-3.5 h-3.5 mt-px text-ur-ink" />Results appear after your teacher marks and releases them.</li>
                  )}
                </ul>
              )}

              <div className="space-y-1.5 text-black/75 leading-relaxed">
                <p className="font-bold text-black">Exam hall rules:</p>
                <ul className="space-y-1 list-disc pl-4">
                  <li>The clock runs on the university server and starts when you press Start on the next screen.</li>
                  <li>Answers save automatically. If you lose connection, reopen the exam to continue.</li>
                  <li>Leaving the exam tab is a strike. Repeated strikes submit the exam automatically.</li>
                </ul>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedExamBrief(null)}
                  className="px-4 py-2 border border-slate-300 text-xs font-bold text-black rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <Link
                  to={
                    selectedExamBrief.kind === 'assessment'
                      ? `/exam/assessment/${encodeURIComponent(selectedExamBrief.id)}`
                      : `/exam/${encodeURIComponent(selectedExamBrief.id)}`
                  }
                  onClick={() => setSelectedExamBrief(null)}
                  className="px-4 py-2 bg-ur-primary hover:bg-ur-primary-dark text-white text-xs font-bold rounded-lg"
                >
                  Continue
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Completed Exam Review Modal */}
      {selectedReviewExam && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-title"
          onClick={(e) => e.target === e.currentTarget && closeReview()}
        >
          <div className="bg-white max-w-2xl w-full max-h-[88vh] flex flex-col rounded-lg shadow-2xl overflow-hidden">
            <div className="bg-ur-primary text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                  {selectedReviewExam.courseCode} · Submitted {formatDate(selectedReviewExam.completedAt, true)}
                </span>
                <h3 id="review-title" className="text-base font-extrabold break-words">
                  {selectedReviewExam.examTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeReview}
                aria-label="Close review"
                className="p-1 hover:bg-white/10 rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-200 grid grid-cols-3 gap-3 text-xs shrink-0">
              <div>
                <span className="block text-[10px] font-bold uppercase text-black/55">Score</span>
                <span className="font-extrabold text-black tabular-nums">
                  {selectedReviewExam.score} / {selectedReviewExam.totalMarks}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-black/55">Percentage</span>
                <span className="font-extrabold text-ur-ink tabular-nums">{selectedReviewExam.percentage}%</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-black/55">Result</span>
                <span className={`font-extrabold ${selectedReviewExam.passed ? 'text-green-700' : 'text-red-600'}`}>
                  {selectedReviewExam.passed ? 'Passed' : 'Below pass mark'}
                </span>
              </div>
            </div>

            <div className="p-5 overflow-y-auto text-xs text-black space-y-3">
              {review.loading && <p className="py-8 text-center text-black/60">Loading worked answers...</p>}
              {review.error && (
                <p className="p-3 bg-red-50 border border-red-200 text-red-700 font-semibold rounded-lg">{review.error}</p>
              )}
              {review.data?.questions.map((question, index) => {
                const correct = question.feedback?.correct;
                const isChoice = question.options.length > 0;
                return (
                  <div
                    key={question.instanceId}
                    className={`p-3.5 border rounded-lg space-y-2 ${
                      correct ? 'border-green-200 bg-green-50/40' : 'border-red-200 bg-red-50/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-bold text-black leading-relaxed">
                        <span className="text-black/50 mr-1">Q{index + 1}.</span>
                        {question.prompt}
                      </p>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 font-bold tabular-nums ${
                          correct ? 'text-green-700' : 'text-red-600'
                        }`}
                      >
                        {correct ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleX className="w-3.5 h-3.5" />}
                        {question.feedback ? `${question.feedback.awarded}/${question.feedback.max}` : `0/${question.marks}`}
                      </span>
                    </div>
                    <p>
                      <span className="text-black/55">Your answer: </span>
                      <span className="font-semibold">
                        {question.answer ? (isChoice ? optionText(question, question.answer) : question.answer) : 'Not answered'}
                      </span>
                    </p>
                    {!correct && question.correctAnswer && (
                      <p>
                        <span className="text-black/55">Correct answer: </span>
                        <span className="font-semibold text-green-800">
                          {isChoice ? optionText(question, question.correctAnswer) : question.correctAnswer}
                        </span>
                      </p>
                    )}
                    {question.feedback?.aiFeedback && question.feedback.aiFeedback !== 'No answer submitted.' && (
                      <p className="text-black/70">{question.feedback.aiFeedback}</p>
                    )}
                    {question.explanation && (
                      <p className="pt-1.5 border-t border-black/5 text-black/75 leading-relaxed">
                        <span className="font-bold text-ur-primary-dark">Worked solution: </span>
                        {question.explanation}
                      </p>
                    )}
                    {question.topicTitle && <p className="text-[10px] uppercase tracking-wide text-black/45">{question.topicTitle}</p>}
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={closeReview}
                className="px-4 py-2 bg-ur-primary-dark text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
