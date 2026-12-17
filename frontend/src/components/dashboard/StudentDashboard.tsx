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
} from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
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
} from '@/services/studentService';
import type { Student } from '@/types';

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
  graduated: { label: 'Graduated', className: 'bg-slate-100 border-slate-200 text-[#004D70]' },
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

  const tabRoutes = ['remaining', 'done', 'certificates', 'profile'] as const;
  const pathSegment = location.pathname.replace(/\/+$/, '').split('/').pop() || '';
  const queryTab = searchParams.get('tab');
  const activeTab = tabRoutes.includes(pathSegment as (typeof tabRoutes)[number])
    ? pathSegment
    : queryTab || 'overview';

  const [student, setStudent] = useState<Student | null>(() => authService.getStoredStudent());
  const [pendingExams, setPendingExams] = useState<PendingExamItem[]>([]);
  const [completedExams, setCompletedExams] = useState<CompletedExamItem[]>([]);
  const [analytics, setAnalytics] = useState<StudentAnalytics | null>(null);
  const [certificate, setCertificate] = useState<CertificateEligibility | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExamBrief, setSelectedExamBrief] = useState<PendingExamItem | null>(null);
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
        // The API scopes papers to the authenticated student's registered programme and year.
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

        const [papersRes, analyticsRes, certRes] = await Promise.allSettled([
          studentService.getPastPapers(),
          studentService.getAnalytics(),
          studentService.getCertificateEligibility(),
        ]);

        if (!isMounted) return;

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
      .toUpperCase() || 'UR';
  const pastPaperCount =
    pendingExams.length ||
    analytics?.totalRemaining ||
    analytics?.stats?.totalRemaining ||
    0;
  const doneCount =
    analytics?.totalCompleted ?? analytics?.stats?.totalCompleted ?? completedExams.length;
  const averageScore = analytics?.averageScore ?? analytics?.stats?.averageScore ?? 0;
  const isCertEligible = certificate?.isEligible ?? false;

  const filteredRemaining = pendingExams.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.courseCode.toLowerCase().includes(q) ||
      item.courseTitle.toLowerCase().includes(q) ||
      item.examTitle.toLowerCase().includes(q)
    );
  });

  const useDashboardPrefix = location.pathname.startsWith('/dashboard');

  const switchTab = (tab: string) => {
    if (tab === 'overview') {
      navigate(useDashboardPrefix ? '/dashboard' : '/');
    } else {
      navigate(useDashboardPrefix ? `/dashboard/${tab}` : `/${tab}`);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-clip bg-slate-50 min-h-[calc(100vh-140px)] text-black font-sans pb-14">
      {/* Top Institutional Welcome Strip */}
      <section className="bg-white border-b border-slate-200 px-4 sm:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#004D70] text-white font-extrabold text-sm flex items-center justify-center shrink-0 overflow-hidden border border-slate-200">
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
            <div className="space-y-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-black tracking-tight break-words">
                Welcome back, {displayName}
              </h1>
              <p className="text-xs sm:text-sm text-black/70 break-words">
                Reg No:{' '}
                <span className="font-semibold text-black tabular-nums">
                  {student?.registrationNumber || 'N/A'}
                </span>
                {student?.program && (
                  <>
                    {' '}· {student.program} · Year {activeYear}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => switchTab('remaining')}
              className="px-4 py-2 text-xs font-bold bg-[#00618B] hover:bg-[#004D70] text-white rounded-[2px] transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <span>Browse Past Paper Exams</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => switchTab('profile')}
              className="px-4 py-2 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-50 text-black rounded-[2px] transition-colors cursor-pointer"
            >
              My Profile
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 space-y-6 min-w-0">
        {dataError && (
          <div className="p-3 bg-red-50 border border-red-200 text-xs font-semibold text-red-700 rounded-[2px]">
            {dataError}
          </div>
        )}
        {!isActiveStudent && (
          <div className="p-4 bg-red-50 border border-red-300 text-xs font-bold text-red-700 rounded-[2px]">
            Your enrollment status is {enrollmentStyle.label.toLowerCase()}. Past paper exams are only available to
            actively enrolled UR students.
          </div>
        )}

        {/* Mobile/Quick Sub-Navigation Strip */}
        <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-200 lg:hidden">
          {[
            { id: 'overview', label: 'Dashboard' },
            { id: 'remaining', label: `Past Papers (${pastPaperCount})` },
            { id: 'done', label: `Done (${doneCount})` },
            { id: 'certificates', label: 'Certificates' },
            { id: 'profile', label: 'Profile' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-bold whitespace-nowrap rounded-[2px] transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#00618B] text-white'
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
              <div className="bg-white border border-slate-200 border-l-4 border-l-[#00618B] px-4 py-3 rounded-[2px] space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-black/60 uppercase tracking-wider">
                  <span>Past Paper Exams</span>
                  <FileText className="w-3.5 h-3.5 text-[#00618B]" />
                </div>
                <p className="text-xl font-extrabold text-black leading-tight">
                  {isLoading ? '...' : pastPaperCount}
                </p>
                <p className="text-[11px] text-black/60">Available for Year {activeYear}</p>
              </div>

              <div className="bg-white border border-slate-200 border-l-4 border-l-[#004D70] px-4 py-3 rounded-[2px] space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-black/60 uppercase tracking-wider">
                  <span>Graded Attempts</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#004D70]" />
                </div>
                <p className="text-xl font-extrabold text-black leading-tight">
                  {isLoading ? '...' : doneCount}
                </p>
                <p className="text-[11px] text-black/60">
                  {doneCount ? `${analytics?.passRate ?? 0}% passed · ${formatMinutes(analytics?.studyMinutes)} timed` : 'No attempts yet'}
                </p>
              </div>

              <div className="bg-white border border-slate-200 border-l-4 border-l-[#00618B] px-4 py-3 rounded-[2px] space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-black/60 uppercase tracking-wider">
                  <span>Average Score</span>
                  <BookOpen className="w-3.5 h-3.5 text-[#00618B]" />
                </div>
                <p className="text-xl font-extrabold text-black leading-tight">
                  {isLoading ? '...' : `${averageScore}%`}
                </p>
                <p className="text-[11px] text-black/60">
                  {doneCount ? `Best result ${analytics?.bestScore ?? 0}%` : 'Across all graded attempts'}
                </p>
              </div>

              <div className="bg-[#004D70] text-white px-4 py-3 rounded-[2px] space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-white/80 uppercase tracking-wider">
                  <span>Readiness Credential</span>
                  <Award className="w-3.5 h-3.5 text-white" />
                </div>
                <p className="text-lg font-extrabold text-white leading-tight">
                  {certificate?.alreadyIssued
                    ? 'Issued'
                    : isCertEligible
                      ? 'Ready to Claim'
                      : checksTotal
                        ? `${checksMet} of ${checksTotal} criteria met`
                        : 'In Progress'}
                </p>
                <button
                  type="button"
                  onClick={() => switchTab('certificates')}
                  className="text-[11px] font-semibold text-white/90 hover:underline cursor-pointer inline-flex items-center gap-1"
                >
                  <span>Check eligibility</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Two-Column Overview Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 Columns: Past Paper Exams filtered by active student year */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-[2px] flex flex-col">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-black">
                      Past Paper Exams — Year {activeYear}
                    </h2>
                    <p className="text-xs text-black/60">
                      Timed computer-based past examination papers for your study level
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab('remaining')}
                    className="text-xs font-bold text-[#00618B] hover:underline cursor-pointer shrink-0"
                  >
                    View all
                  </button>
                </div>

                <div className="p-5 flex-1">
                  {isLoading ? (
                    <div className="py-10 text-center text-xs text-black/60">
                      Loading past paper exams for Year {activeYear}...
                    </div>
                  ) : pendingExams.length > 0 ? (
                    <div className="divide-y divide-slate-200">
                      {pendingExams.slice(0, 4).map((exam) => (
                        <div
                          key={exam.id}
                          className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 bg-[#004D70] text-white text-[10px] font-bold uppercase rounded-[2px]">
                                {exam.courseCode}
                              </span>
                              <span className="text-xs font-semibold text-black/60">
                                {exam.courseTitle} - Year {exam.yearOfStudy || activeYear}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-black">{exam.examTitle}</h3>
                            <p className="text-xs text-black/60">
                              {exam.questionCount} Questions · {exam.durationMinutes} Minutes Countdown
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedExamBrief(exam)}
                            className="px-4 py-2 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold rounded-[2px] transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                          >
                            Start Exam &gt;
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-10 text-center space-y-2">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-black">
                        No Past Paper Exams Found for Year {activeYear}
                      </p>
                      <p className="text-xs text-black/60 max-w-sm mx-auto">
                        Past paper exams assigned to your registered study year and department will appear here once published.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right 5 Columns: Done Exams & Quick Actions */}
              <div className="lg:col-span-5 space-y-6">
                {/* Done Exams Summary Card */}
                <div className="bg-white border border-slate-200 rounded-[2px]">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-extrabold text-black">Done Exams</h2>
                      <p className="text-xs text-black/60">Recent completed tests</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab('done')}
                      className="text-xs font-bold text-[#00618B] hover:underline cursor-pointer"
                    >
                      View history
                    </button>
                  </div>

                  <div className="p-5">
                    {isLoading ? (
                      <div className="py-8 text-center text-xs text-black/60">
                        Checking completed exam records...
                      </div>
                    ) : completedExams.length > 0 ? (
                      <div className="divide-y divide-slate-200">
                        {completedExams.slice(0, 3).map((item) => (
                          <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-black">{item.examTitle}</p>
                              <p className="text-[11px] text-black/60">
                                {item.courseCode} · {formatDate(item.completedAt)}
                              </p>
                            </div>
                            <div className="text-right">
                              <span
                                className={`text-sm font-extrabold block ${
                                  item.passed === false ? 'text-red-600' : 'text-[#00618B]'
                                }`}
                              >
                                {item.percentage}%
                              </span>
                              <button
                                type="button"
                                onClick={() => openReview(item)}
                                className="text-[11px] font-semibold text-black hover:underline cursor-pointer"
                              >
                                Review
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 text-center space-y-2">
                        <CheckCircle2 className="w-7 h-7 text-slate-300 mx-auto" />
                        <p className="text-xs font-bold text-black">No Completed Exams Yet</p>
                        <p className="text-[11px] text-black/60">
                          Your scores and worked solutions will appear here after you submit an exam.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Focus areas: weakest topics from GET /analytics/overview */}
                {!isLoading && (analytics?.weakTopics?.length ?? 0) > 0 && (
                  <div className="bg-white border border-slate-200 rounded-[2px]">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                      <Target className="w-4 h-4 text-[#00618B]" />
                      <div>
                        <h2 className="text-base font-extrabold text-black">Focus Areas</h2>
                        <p className="text-xs text-black/60">Topics where your graded answers score lowest</p>
                      </div>
                    </div>
                    <ul className="p-5 space-y-3">
                      {analytics!.weakTopics!.map((topic) => (
                        <li key={`${topic.courseCode}-${topic.title}`} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-black truncate">{topic.title}</span>
                            <span className="font-bold text-red-600 tabular-nums shrink-0">{topic.percentage}%</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-red-500 rounded-full"
                              style={{ width: `${Math.max(4, Math.min(100, topic.percentage))}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-black/55">
                            {topic.courseCode} · {topic.questions} question{topic.questions === 1 ? '' : 's'} answered
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Academic Integrity & Guidelines Reminder */}
                <div className="bg-white border border-slate-200 border-l-4 border-l-[#004D70] p-5 rounded-[2px] space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#004D70]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Examination Readiness Rules</span>
                  </div>
                  <p className="text-xs text-black/70 leading-relaxed">
                    Every practice session runs on a server-synchronized countdown timer with automatic answer saving and integrity checks.
                  </p>
                  <Link
                    to="/guidelines"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#00618B] hover:underline"
                  >
                    <span>Read Full Exam Guidelines</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PAST PAPER EXAMS TAB */}
        {activeTab === 'remaining' && (
          <div className="bg-white border border-slate-200 rounded-[2px]">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-black">
                  Past Paper Exams — Year {activeYear}
                </h2>
                <p className="text-xs text-black/60">
                  Verified past papers for {student?.program || 'your programme'}, Year {activeYear}.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search module code or title..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-[2px] bg-slate-50 focus:bg-white focus:outline-none focus:border-[#00618B]"
                />
              </div>
            </div>

            <div className="p-5">
              {isLoading ? (
                <div className="py-12 text-center text-xs text-black/60">
                  Loading Year {activeYear} past paper exams...
                </div>
              ) : filteredRemaining.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredRemaining.map((exam) => (
                    <div
                      key={exam.id}
                      className="border border-slate-200 rounded-[2px] flex flex-col justify-between bg-white hover:border-[#00618B] transition-colors"
                    >
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 bg-[#004D70] text-white text-[10px] font-bold uppercase rounded-[2px]">
                            {exam.courseCode}
                          </span>
                          <span className="text-[11px] font-semibold text-[#00618B]">
                            Year {exam.yearOfStudy || activeYear} Past Paper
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
                        onClick={() => setSelectedExamBrief(exam)}
                        className="w-full py-2.5 px-4 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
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
                    No Matching Past Paper Exams for Year {activeYear}
                  </p>
                  <p className="text-xs text-black/60 max-w-md mx-auto">
                    {searchQuery
                      ? 'No past papers matched your search filter. Try clearing the search box.'
                      : `No past papers are currently available for Year ${activeYear} in your department.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* DONE EXAMS TAB */}
        {activeTab === 'done' && (
          <div className="bg-white border border-slate-200 rounded-[2px]">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-lg font-extrabold text-black">Done Exams & Performance History</h2>
              <p className="text-xs text-black/60">
                Review scores, completion dates, and step by step worked answers for submitted tests.
              </p>
            </div>

            <div className="p-5">
              {completedExams.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-black/60">
                        <th className="py-3 pr-4">Module</th>
                        <th className="py-3 pr-4">Exam Title</th>
                        <th className="py-3 pr-4">Submitted</th>
                        <th className="py-3 pr-4">Time Used</th>
                        <th className="py-3 pr-4">Score</th>
                        <th className="py-3 pr-4">Result</th>
                        <th className="py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {completedExams.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-3.5 pr-4 font-bold text-[#004D70]">{item.courseCode}</td>
                          <td className="py-3.5 pr-4 font-semibold text-black">{item.examTitle}</td>
                          <td className="py-3.5 pr-4 text-black/70 whitespace-nowrap">
                            {formatDate(item.completedAt, true)}
                          </td>
                          <td className="py-3.5 pr-4 text-black/70 whitespace-nowrap">
                            {formatMinutes(item.durationUsedMinutes)}
                          </td>
                          <td className="py-3.5 pr-4 font-bold text-[#00618B] whitespace-nowrap tabular-nums">
                            {item.score}/{item.totalMarks} ({item.percentage}%)
                          </td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`inline-block px-2 py-0.5 border text-[10px] font-bold uppercase rounded-[2px] ${
                                item.passed
                                  ? 'bg-green-50 border-green-200 text-green-700'
                                  : 'bg-red-50 border-red-200 text-red-700'
                              }`}
                            >
                              {item.passed ? 'Passed' : 'Below pass mark'}
                            </span>
                            {item.autoSubmitted && (
                              <span className="block pt-1 text-[10px] text-black/55">Auto-submitted at time-out</span>
                            )}
                          </td>
                          <td className="py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => openReview(item)}
                              className="px-3 py-1.5 bg-[#00618B] text-white text-[11px] font-bold rounded-[2px] hover:bg-[#004D70] cursor-pointer"
                            >
                              View Answers
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-14 text-center space-y-2.5">
                  <CheckCircle2 className="w-9 h-9 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-black">You Have Not Completed Any Exams Yet</p>
                  <p className="text-xs text-black/60 max-w-md mx-auto">
                    Once you complete and submit a practice exam, your official score transcript and detailed solution explanations will be stored here.
                  </p>
                  <button
                    type="button"
                    onClick={() => switchTab('remaining')}
                    className="mt-2 px-4 py-2 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold rounded-[2px] cursor-pointer"
                  >
                    Go to Past Paper Exams
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CERTIFICATES TAB */}
        {activeTab === 'certificates' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Certificate Eligibility Details */}
            <div className="lg:col-span-5 bg-white border border-slate-200 p-6 rounded-[2px] space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#00618B]">
                  Readiness Credential
                </span>
                <h2 className="text-lg font-extrabold text-black">
                  Exam Readiness Certificate
                </h2>
                <p className="text-xs text-black/70 leading-relaxed">
                  Students who consistently demonstrate readiness across their module practice assessments earn a verifiable University of Rwanda readiness certificate.
                </p>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-black">
                    Requirements{certificate?.academicYear ? ` · ${certificate.academicYear}` : ''}
                  </h3>
                  {checksTotal > 0 && (
                    <span className="text-[11px] font-bold text-[#00618B] tabular-nums">
                      {checksMet}/{checksTotal} met
                    </span>
                  )}
                </div>
                {isLoading ? (
                  <p className="text-xs text-black/60">Checking your eligibility...</p>
                ) : checksTotal > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {certificate!.checks.map((check) => {
                      const unit = typeof check.target === 'number' && /percentage|passRate/i.test(check.key)
                        ? '%'
                        : check.key === 'studyMinutes'
                          ? ' min'
                          : '';
                      return (
                        <li
                          key={check.key}
                          className="flex items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-[2px]"
                        >
                          <span className="flex items-center gap-2 text-black/80">
                            {check.met ? (
                              <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                            ) : (
                              <CircleX className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            {check.label}
                          </span>
                          <span className={`font-bold tabular-nums shrink-0 ${check.met ? 'text-green-700' : 'text-black/70'}`}>
                            {typeof check.target === 'number'
                              ? `${check.value}${unit} / ${check.target}${unit}`
                              : check.value}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-xs text-black/60">Eligibility could not be loaded. Please refresh the page.</p>
                )}
              </div>

              {credentialMessage && (
                <div
                  className={`p-3 text-xs font-semibold border rounded-[2px] ${
                    credentialMessage.type === 'error'
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-green-50 border-green-200 text-green-700'
                  }`}
                >
                  {credentialMessage.text}
                </div>
              )}

              {certificate?.alreadyIssued ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2.5 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold rounded-[2px] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Certificate</span>
                </button>
              ) : isCertEligible ? (
                <button
                  type="button"
                  onClick={handleClaimCredential}
                  disabled={claimingCredential}
                  className="w-full py-2.5 bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-300 text-white text-xs font-bold rounded-[2px] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>{claimingCredential ? 'Issuing credential...' : 'Claim Your Credential'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchTab('remaining')}
                  className="w-full py-2.5 bg-[#004D70] hover:bg-[#00618B] text-white text-xs font-bold rounded-[2px] cursor-pointer"
                >
                  Complete Past Paper Exams to Unlock
                </button>
              )}
            </div>

            {/* Institutional Certificate Preview */}
            <div className="lg:col-span-7 bg-white border-4 border-[#004D70] p-6 sm:p-10 rounded-[2px] flex flex-col justify-between text-center space-y-6">
              <div className="space-y-3">
                <img
                  src={urLogo}
                  alt="University of Rwanda Crest"
                  className="h-14 w-14 mx-auto object-contain"
                />
                <p className="text-xs font-bold uppercase tracking-widest text-[#00618B]">
                  University of Rwanda
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-black tracking-tight">
                  Certificate of Digital Exam Readiness
                </h3>
              </div>

              <div className="space-y-2 py-4 border-y border-slate-200">
                <p className="text-xs text-black/60 uppercase tracking-wider">Awarded To</p>
                <p className="text-lg sm:text-xl font-extrabold text-black">{displayName}</p>
                <p className="text-xs tabular-nums text-[#004D70] font-semibold">
                  Registration Number: {student?.registrationNumber || 'Pending Verification'}
                </p>
                {student?.program && <p className="text-xs text-black/70">{student.program}</p>}
                {student?.college && <p className="text-xs text-black/55">{student.college}</p>}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-black/60">
                <span>
                  Verification Code:{' '}
                  <strong className="text-black tabular-nums">
                    {certificate?.verificationCode || 'Issued once all requirements are met'}
                  </strong>
                </span>
                <span>
                  {certificate?.alreadyIssued
                    ? `Issued ${formatDate(certificate.issuedAt)}`
                    : isCertEligible
                      ? 'Ready to claim'
                      : 'Not yet issued'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* MY PROFILE TAB: registry record from GET /auth/me (read-only), photo, PIN, sessions */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
            <div className="xl:col-span-2 space-y-6 min-w-0">
              {/* Identity header */}
              <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
                <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                  <div className="relative shrink-0 self-start">
                    <div className="w-20 h-20 rounded-full bg-[#004D70] text-white font-extrabold text-xl flex items-center justify-center overflow-hidden border-2 border-slate-200">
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
                      className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-400 text-white border-2 border-white flex items-center justify-center shadow-sm cursor-pointer"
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
                        className={`px-2 py-0.5 border text-[10px] font-bold uppercase tracking-wider rounded-[2px] ${enrollmentStyle.className}`}
                      >
                        {enrollmentStyle.label}
                      </span>
                    </div>
                    <p className="text-xs text-black/70 break-words">
                      {student?.program || 'Programme not on record'} · Year {activeYear}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={photoUploading}
                        className="text-[11px] font-bold text-[#00618B] hover:underline cursor-pointer inline-flex items-center gap-1 disabled:text-slate-400"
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
              <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-slate-200">
                  <h3 className="text-sm sm:text-base font-extrabold text-black">Academic Record</h3>
                  <p className="text-xs text-black/60">As held in the University of Rwanda student registry</p>
                </div>
                <dl className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[
                    { icon: Hash, label: 'Registration Number', value: student?.registrationNumber, mono: true },
                    { icon: IdCard, label: 'Student ID', value: student?.studentId, mono: true },
                    { icon: Mail, label: 'University Email', value: student?.email },
                    { icon: GraduationCap, label: 'Programme', value: student?.program },
                    { icon: BookOpen, label: 'Department', value: student?.department },
                    { icon: Building2, label: 'College', value: student?.college },
                    { icon: MapPin, label: 'Campus', value: student?.campus },
                    { icon: Calendar, label: 'Year of Study', value: student?.yearOfStudy ? `Year ${student.yearOfStudy}` : undefined },
                    { icon: Calendar, label: 'Academic Year', value: student?.academicYear ? String(student.academicYear) : undefined },
                    { icon: ShieldCheck, label: 'Enrollment Status', value: enrollmentStyle.label },
                  ].map(({ icon: Icon, label, value, mono }) => (
                    <div key={label} className="p-3.5 bg-slate-50 border border-slate-200 rounded-[2px] space-y-1 min-w-0">
                      <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-black/60">
                        <Icon className="w-3.5 h-3.5 text-[#00618B] shrink-0" />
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
                  <Info className="w-3.5 h-3.5 text-[#00618B] shrink-0 mt-px" />
                  <span>
                    These details come from the UR student registry and cannot be edited here. If anything is wrong,
                    contact your college registrar. Past papers are matched to your programme and year of study.
                  </span>
                </div>
              </div>

              {/* Change PIN */}
              <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-[2px] bg-[#004D70] text-white flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-black">Change PIN</h3>
                    <p className="text-xs text-black/60">You stay signed in on this device after changing it.</p>
                  </div>
                </div>

                <form onSubmit={handleChangePassword} noValidate className="p-4 sm:p-6 space-y-4">
                  {passwordFeedback && (
                    <div
                      role="status"
                      className={`p-3 rounded-[2px] border-l-4 text-xs font-semibold ${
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
                        className="ur-input w-full px-3.5 py-3 sm:py-2.5 pr-10 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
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
                        className="ur-input w-full px-3.5 py-3 sm:py-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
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
                        className="ur-input w-full px-3.5 py-3 sm:py-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
                      />
                    </div>
                  </div>

                  <PasswordChecklist password={newPassword} />

                  <div className="pt-1 flex justify-end">
                    <button
                      type="submit"
                      disabled={passwordUpdating}
                      className="w-full sm:w-auto px-6 py-3 sm:py-2.5 bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-300 text-white font-bold text-sm sm:text-xs rounded-[2px] transition-colors cursor-pointer"
                    >
                      {passwordUpdating ? 'Updating PIN...' : 'Update PIN'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Right column: practice summary and session security */}
            <div className="space-y-6 min-w-0">
              <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#00618B]" />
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
                      <div key={item.label} className="p-3 bg-slate-50 border border-slate-200 rounded-[2px]">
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
                    className="w-full py-2 border border-slate-300 hover:bg-slate-50 text-xs font-bold text-black rounded-[2px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-[#00618B]" />
                    {certificate?.alreadyIssued
                      ? 'View your credential'
                      : checksTotal
                        ? `Credential: ${checksMet}/${checksTotal} criteria met`
                        : 'Readiness credential'}
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-[2px] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#00618B]" />
                  <h3 className="text-sm sm:text-base font-extrabold text-black">Sign-in & Sessions</h3>
                </div>
                <div className="p-5 space-y-3 text-xs text-black/70 leading-relaxed">
                  <p className="flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 shrink-0 mt-px text-[#00618B]" />
                    Your account allows one active session. Signing in on another device ends this one.
                  </p>
                  <p>If you think someone else signed in with your registration number, sign out everywhere and change your PIN.</p>
                  <button
                    type="button"
                    onClick={handleSignOutEverywhere}
                    disabled={signingOut}
                    className="w-full py-2 border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-xs font-bold text-red-700 rounded-[2px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
            className="bg-white max-w-md w-full border-0 rounded-[2px] shadow-2xl overflow-hidden"
            style={{ borderRadius: '2px' }}
          >
            <div className="bg-[#004D70] text-white px-5 py-4 flex items-center justify-between rounded-t-[2px]">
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
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-[2px]">
                  <span className="text-[10px] uppercase font-bold text-black/60 block">Questions</span>
                  <span className="text-sm font-extrabold text-black">
                    {selectedExamBrief.questionCount} Items
                  </span>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-[2px]">
                  <span className="text-[10px] uppercase font-bold text-black/60 block">Time Limit</span>
                  <span className="text-sm font-extrabold text-black">
                    {selectedExamBrief.durationMinutes} Minutes
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-black/75 leading-relaxed">
                <p className="font-bold text-black">Exam Hall Instructions:</p>
                <ul className="space-y-1">
                  <li>- Each question has its own countdown timer alongside the total exam timer.</li>
                  <li>- Copying, screenshots, and right-clicking are restricted during the exam.</li>
                  <li>- Switching browser tabs or leaving the exam window triggers integrity warnings.</li>
                </ul>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedExamBrief(null)}
                  className="px-4 py-2 border border-slate-300 text-xs font-bold text-black rounded-[2px] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <Link
                  to={`/exam/${selectedExamBrief.id}`}
                  state={{ exam: selectedExamBrief }}
                  onClick={() => setSelectedExamBrief(null)}
                  className="px-4 py-2 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold rounded-[2px]"
                >
                  Start Exam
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
          <div className="bg-white max-w-2xl w-full max-h-[88vh] flex flex-col rounded-[2px] shadow-2xl overflow-hidden">
            <div className="bg-[#00618B] text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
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
                <span className="font-extrabold text-[#00618B] tabular-nums">{selectedReviewExam.percentage}%</span>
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
                <p className="p-3 bg-red-50 border border-red-200 text-red-700 font-semibold rounded-[2px]">{review.error}</p>
              )}
              {review.data?.questions.map((question, index) => {
                const correct = question.feedback?.correct;
                const isChoice = question.options.length > 0;
                return (
                  <div
                    key={question.instanceId}
                    className={`p-3.5 border rounded-[2px] space-y-2 ${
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
                        <span className="font-bold text-[#004D70]">Worked solution: </span>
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
                className="px-4 py-2 bg-[#004D70] text-white text-xs font-bold rounded-[2px] cursor-pointer"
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
