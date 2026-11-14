import { useState, useEffect, useRef, type ChangeEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Award,
  BookOpen,
  User,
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
} from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import { authService } from '@/services/authService';
import PasswordChecklist from '@/components/auth/PasswordChecklist';
import { getPasswordValidationError } from '@/utils/passwordValidation';
import {
  studentService,
  type PendingExamItem,
  type CompletedExamItem,
  type StudentAnalytics,
  type CertificateEligibility,
} from '@/services/studentService';
import type { Student } from '@/types';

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
      const token = localStorage.getItem('auth_token');
      const cachedStudent = authService.getStoredStudent();
      const fallbackYear = Number(cachedStudent?.yearOfStudy || cachedStudent?.academicYear || 2);
      const fallbackActive = cachedStudent?.isActive !== false;

      if (!token || token === 'local-workspace-session') {
        // Multi-level workspace past paper bank filtered strictly by active student's year of study
        const allPastPapers: PendingExamItem[] = [
          {
            id: 'cst-1101',
            courseCode: 'CST 1101',
            courseTitle: 'Computer Science',
            examTitle: 'Introduction to Programming (C/Python) - Past Paper (2024)',
            durationMinutes: 90,
            questionCount: 40,
            yearOfStudy: 1,
            level: 'Year 1',
            paperYear: 2024,
            department: 'Computer Science',
            status: 'remaining',
          },
          {
            id: 'cst-2201',
            courseCode: 'CST 2201',
            courseTitle: 'Computer Science',
            examTitle: 'Data Structures & Algorithms - Past Paper Exam (2024)',
            durationMinutes: 60,
            questionCount: 40,
            yearOfStudy: 2,
            level: 'Year 2',
            paperYear: 2024,
            department: 'Computer Science',
            status: 'remaining',
          },
          {
            id: 'cst-2204',
            courseCode: 'CST 2204',
            courseTitle: 'Computer Science',
            examTitle: 'Database Management Systems - Past Paper (2024)',
            durationMinutes: 90,
            questionCount: 50,
            yearOfStudy: 2,
            level: 'Year 2',
            paperYear: 2024,
            department: 'Computer Science',
            status: 'remaining',
          },
          {
            id: 'mat-1102',
            courseCode: 'MAT 2102',
            courseTitle: 'Computer Science',
            examTitle: 'Discrete Mathematics & Logic - Past Paper Practice',
            durationMinutes: 45,
            questionCount: 30,
            yearOfStudy: 2,
            level: 'Year 2',
            paperYear: 2023,
            department: 'Computer Science',
            status: 'remaining',
          },
          {
            id: 'cst-3102',
            courseCode: 'CST 3102',
            courseTitle: 'Computer Science',
            examTitle: 'Operating Systems & Architecture - Past Paper (2024)',
            durationMinutes: 90,
            questionCount: 45,
            yearOfStudy: 3,
            level: 'Year 3',
            paperYear: 2024,
            department: 'Computer Science',
            status: 'remaining',
          },
        ];

        const studentLevelPapers = filterByActiveStudentLevel(
          allPastPapers,
          fallbackYear,
          fallbackActive
        );

        setPendingExams(studentLevelPapers);
        setCompletedExams([
          {
            id: 'cst-2101-done',
            courseCode: 'CST 2101',
            examTitle: 'Object-Oriented Programming - Past Paper',
            score: 34,
            totalMarks: 40,
            percentage: 85,
            completedAt: '2026-11-08',
            durationUsedMinutes: 42,
          },
        ]);
        setAnalytics({
          totalCompleted: 1,
          totalRemaining: studentLevelPapers.length,
          averageScore: 85,
          readinessLevel: 'On Track',
          weakTopics: [],
        });
        setIsLoading(false);
        return;
      }

      try {
        // Resolve active student and year/level first so API queries request only matching year past papers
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
        const filterParams = {
          yearOfStudy: studentYear,
          level: activeStudent?.level || `Year ${studentYear}`,
          department: activeStudent?.department,
        };

        if (!isStudentActive) {
          if (isMounted) {
            setPendingExams([]);
            setCompletedExams([]);
            setIsLoading(false);
          }
          return;
        }

        const [coursesRes, papersRes, analyticsRes, certRes] = await Promise.allSettled([
          studentService.getCourses(filterParams),
          studentService.getPastPapers(filterParams),
          studentService.getAnalytics(),
          studentService.getCertificateEligibility(),
        ]);

        if (!isMounted) return;

        // Map live courses and past papers filtered strictly by student's active academic year
        const loadedExams: PendingExamItem[] = [];
        if (papersRes.status === 'fulfilled' && Array.isArray(papersRes.value)) {
          papersRes.value.forEach((p, idx) => {
            loadedExams.push({
              id: p.id || `paper-${idx}`,
              courseCode: p.courseCode || 'UR MODULE',
              courseTitle: p.courseTitle || 'University Module',
              examTitle: p.examTitle || 'Past Paper Practice',
              durationMinutes: p.durationMinutes || 60,
              questionCount: p.questionCount || 40,
              yearOfStudy: p.yearOfStudy,
              level: p.level,
              department: p.department,
              paperYear: p.paperYear,
              status: p.status || 'remaining',
              slug: p.slug,
            });
          });
        }

        if (coursesRes.status === 'fulfilled' && Array.isArray(coursesRes.value)) {
          coursesRes.value.forEach((c, idx) => {
            loadedExams.push({
              id: c._id || c.id || `course-${idx}`,
              courseCode: c.code || 'MODULE',
              courseTitle: c.title,
              examTitle: `${c.code} Past Paper Practice`,
              durationMinutes: 60,
              questionCount: 40,
              yearOfStudy: c.yearOfStudy,
              level: c.level,
              department: c.department,
              status: 'remaining',
            });
          });
        }

        setPendingExams(filterByActiveStudentLevel(loadedExams, studentYear, isStudentActive));

        if (analyticsRes.status === 'fulfilled' && analyticsRes.value) {
          setAnalytics(analyticsRes.value);
        }

        if (certRes.status === 'fulfilled' && certRes.value) {
          setCertificate(certRes.value);
        }

        // Keep completed exams empty array unless returned by analytics/API
        setCompletedExams([]);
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

    if (file.size > 2 * 1024 * 1024) {
      setPhotoMessage({ type: 'error', text: 'Profile picture must be smaller than 2 MB.' });
      return;
    }

    setPhotoUploading(true);
    setPhotoMessage(null);
    const token = localStorage.getItem('auth_token');

    try {
      if (token && token !== 'local-workspace-session') {
        const res = await studentService.uploadProfilePicture(file);
        if (res.profilePicture) {
          authService.updateProfilePicture(res.profilePicture);
          setPhotoMessage({ type: 'success', text: 'Profile picture updated successfully.' });
          return;
        }
      }

      // Convert locally for instant preview and workspace persistence
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          authService.updateProfilePicture(reader.result);
          setPhotoMessage({ type: 'success', text: 'Profile picture updated.' });
        }
      };
      reader.readAsDataURL(file);
    } catch {
      // Fallback to local image preview if upload endpoint is not live yet
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          authService.updateProfilePicture(reader.result);
          setPhotoMessage({ type: 'success', text: 'Profile picture saved locally.' });
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setPhotoUploading(false);
      e.target.value = '';
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({ type: 'error', text: 'Please enter your current password.' });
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
        text: 'New password must be different from your current password.',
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
        text: result.message || 'Your password has been updated successfully.',
      });
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } }; message?: string };
      const serverMessage = errorObj?.response?.data?.message;
      setPasswordFeedback({
        type: 'error',
        text:
          serverMessage ||
          'Unable to update password. Please verify your current password and try again.',
      });
    } finally {
      setPasswordUpdating(false);
    }
  };

  const displayName = authService.getStudentDisplayName(student);
  const activeYear = Number(student?.yearOfStudy || (typeof student?.academicYear === 'number' ? student.academicYear : 2));
  const isActiveStudent = student?.isActive !== false && student?.enrollmentStatus !== 'inactive';
  const pastPaperCount = pendingExams.length || (analytics?.totalRemaining ?? 0);
  const doneCount = analytics?.totalCompleted ?? completedExams.length;
  const averageScore = analytics?.averageScore ?? 0;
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
                displayName.slice(0, 2).toUpperCase()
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
        {!isActiveStudent && (
          <div className="p-4 bg-red-50 border border-red-300 text-xs font-bold text-red-700 rounded-[2px]">
            Your student enrollment status is currently inactive. Past paper exams are only accessible to active UR students in their registered study year.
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
                <p className="text-[11px] text-black/60">Year {activeYear} timed CBT practice</p>
              </div>

              <div className="bg-white border border-slate-200 border-l-4 border-l-[#004D70] px-4 py-3 rounded-[2px] space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-black/60 uppercase tracking-wider">
                  <span>Done Exams</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#004D70]" />
                </div>
                <p className="text-xl font-extrabold text-black leading-tight">
                  {isLoading ? '...' : doneCount}
                </p>
                <p className="text-[11px] text-black/60">Completed past paper tests</p>
              </div>

              <div className="bg-white border border-slate-200 border-l-4 border-l-[#00618B] px-4 py-3 rounded-[2px] space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-black/60 uppercase tracking-wider">
                  <span>Average Score</span>
                  <BookOpen className="w-3.5 h-3.5 text-[#00618B]" />
                </div>
                <p className="text-xl font-extrabold text-black leading-tight">
                  {isLoading ? '...' : `${averageScore}%`}
                </p>
                <p className="text-[11px] text-black/60">Cumulative practice accuracy</p>
              </div>

              <div className="bg-[#004D70] text-white px-4 py-3 rounded-[2px] space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-white/80 uppercase tracking-wider">
                  <span>Certificate</span>
                  <Award className="w-3.5 h-3.5 text-white" />
                </div>
                <p className="text-lg font-extrabold text-white leading-tight">
                  {isCertEligible ? 'Ready to Claim' : 'In Progress'}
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
                                {item.courseCode} · {item.completedAt}
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="text-sm font-extrabold text-[#00618B] block">
                                {item.percentage}%
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedReviewExam(item)}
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
                  Timed past papers assigned to your level ({student?.department || 'Computer Science'} - Year {activeYear}).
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
                        <th className="py-3 pr-4">Date Completed</th>
                        <th className="py-3 pr-4">Score</th>
                        <th className="py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {completedExams.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-3.5 pr-4 font-bold text-[#004D70]">{item.courseCode}</td>
                          <td className="py-3.5 pr-4 font-semibold text-black">{item.examTitle}</td>
                          <td className="py-3.5 pr-4 text-black/70">{item.completedAt}</td>
                          <td className="py-3.5 pr-4 font-bold text-[#00618B]">
                            {item.score}/{item.totalMarks} ({item.percentage}%)
                          </td>
                          <td className="py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedReviewExam(item)}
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
                <h3 className="text-xs font-bold uppercase tracking-wider text-black">
                  Qualification Requirements
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-[2px]">
                    <span className="text-black/80">Minimum Average Score</span>
                    <span className="font-bold text-[#00618B]">
                      {averageScore}% / {certificate?.requiredScore ?? 70}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-[2px]">
                    <span className="text-black/80">Completed Assessments</span>
                    <span className="font-bold text-[#00618B]">{doneCount} Completed</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-[2px]">
                    <span className="text-black/80">Credential Status</span>
                    <span className="font-bold text-black">
                      {isCertEligible ? 'Verified & Eligible' : 'In Progress'}
                    </span>
                  </div>
                </div>
              </div>

              {isCertEligible ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2.5 bg-[#00618B] hover:bg-[#004D70] text-white text-xs font-bold rounded-[2px] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Official Certificate</span>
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
                {student?.department && (
                  <p className="text-xs text-black/70">Department of {student.department}</p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-black/60">
                <span>
                  Verification Code:{' '}
                  <strong className="text-black tabular-nums">
                    {certificate?.verificationCode || 'PENDING-COMPLETION'}
                  </strong>
                </span>
                <span>Status: {isCertEligible ? 'Issued' : 'Locked until requirements met'}</span>
              </div>
            </div>
          </div>
        )}

        {/* MY PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-[2px] overflow-hidden">
              <div className="p-4 sm:p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#004D70] text-white font-extrabold text-lg flex items-center justify-center overflow-hidden border-2 border-slate-200">
                      {student?.profilePicture ? (
                        <img
                          src={student.profilePicture}
                          alt={displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        displayName.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={photoUploading}
                      title="Upload Profile Picture"
                      className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#00618B] hover:bg-[#004D70] text-white border-2 border-white flex items-center justify-center shadow-xs cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleProfilePictureUpload}
                      className="hidden"
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <h2 className="text-base sm:text-lg font-extrabold text-black break-words">{displayName}</h2>
                    <p className="text-xs text-[#00618B] font-semibold tabular-nums break-all">
                      Student ID: {student?.registrationNumber || 'N/A'}
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={photoUploading}
                      className="text-[11px] font-bold text-[#00618B] hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <Camera className="w-3 h-3" />
                      <span>{photoUploading ? 'Uploading photo...' : 'Change Profile Photo'}</span>
                    </button>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 border text-xs font-bold rounded-[2px] shrink-0 ${
                    isActiveStudent
                      ? 'bg-slate-100 border-slate-200 text-[#004D70]'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {isActiveStudent ? `Active Student - Year ${activeYear}` : 'Inactive Student'}
                </span>
              </div>

              {photoMessage && (
                <div
                  className={`px-4 sm:px-6 py-2.5 text-xs font-semibold border-b ${
                    photoMessage.type === 'error'
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-slate-50 border-slate-200 text-[#00618B]'
                  }`}
                >
                  {photoMessage.text}
                </div>
              )}

              <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-[2px] space-y-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-black/60">
                    <Hash className="w-3.5 h-3.5 text-[#00618B] shrink-0" />
                    Registration Number
                  </span>
                  <p className="font-bold text-black tabular-nums text-sm break-all">
                    {student?.registrationNumber || 'Not available'}
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-[2px] space-y-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-black/60">
                    <Mail className="w-3.5 h-3.5 text-[#00618B] shrink-0" />
                    University Email
                  </span>
                  <p className="font-bold text-black text-sm break-all">{student?.email || 'Not available'}</p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-[2px] space-y-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-black/60">
                    <Building2 className="w-3.5 h-3.5 text-[#00618B] shrink-0" />
                    College & Department
                  </span>
                  <p className="font-bold text-black text-sm break-words">
                    {student?.college || student?.program || 'University of Rwanda'}
                    {student?.department ? ` — ${student.department}` : ''}
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-[2px] space-y-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-black/60">
                    <Calendar className="w-3.5 h-3.5 text-[#00618B] shrink-0" />
                    Year of Study & Level
                  </span>
                  <p className="font-bold text-black text-sm">
                    Year {activeYear} ({student?.level || `Level ${activeYear}`})
                  </p>
                </div>
              </div>

              <div className="px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-black/60">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#00618B] shrink-0" />
                  Only Past Paper Exams matching Year {activeYear} are shown on your workspace.
                </span>
              </div>
            </div>

            {/* Change Password Card */}
            <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-[2px] overflow-hidden">
              <div className="p-4 sm:p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-[2px] bg-[#004D70] text-white flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-black">Change Password</h3>
                    <p className="text-xs text-black/60">
                      Update your account password anytime to keep your student portal secure.
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleChangePassword} className="p-4 sm:p-6 space-y-4">
                {passwordFeedback && (
                  <div
                    className={`p-3 rounded-[2px] border-l-4 text-xs font-semibold ${
                      passwordFeedback.type === 'error'
                        ? 'bg-red-50 border-red-600 text-red-700'
                        : 'bg-slate-50 border-[#00618B] text-[#004D70]'
                    }`}
                  >
                    {passwordFeedback.text}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="currentPassword"
                    className="block text-xs sm:text-[11px] font-bold text-black uppercase tracking-wider"
                  >
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      id="currentPassword"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your current password"
                      required
                      className="w-full px-3.5 py-3 sm:py-2 pr-10 rounded-[2px] border border-slate-300 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(!showPasswords)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-black cursor-pointer"
                      aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                    >
                      {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profileNewPassword"
                      className="block text-xs sm:text-[11px] font-bold text-black uppercase tracking-wider"
                    >
                      New Password
                    </label>
                    <input
                      id="profileNewPassword"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      required
                      className="w-full px-3.5 py-3 sm:py-2 rounded-[2px] border border-slate-300 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profileConfirmPassword"
                      className="block text-xs sm:text-[11px] font-bold text-black uppercase tracking-wider"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="profileConfirmPassword"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Repeat new password"
                      required
                      className="w-full px-3.5 py-3 sm:py-2 rounded-[2px] border border-slate-300 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-base sm:text-sm text-black placeholder:text-sm sm:placeholder:text-xs placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <PasswordChecklist password={newPassword} />

                <div className="pt-1 flex justify-end">
                  <button
                    type="submit"
                    disabled={passwordUpdating}
                    className="w-full sm:w-auto px-6 py-3 sm:py-2.5 bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-300 text-white font-bold text-sm sm:text-xs rounded-[2px] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    {passwordUpdating ? 'Updating Password...' : 'Update Password'}
                  </button>
                </div>
              </form>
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
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            className="bg-white max-w-md w-full border-0 rounded-[2px] shadow-2xl overflow-hidden"
            style={{ borderRadius: '2px' }}
          >
            <div className="bg-[#00618B] text-white px-5 py-4 flex items-center justify-between rounded-t-[2px]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                  {selectedReviewExam.courseCode}
                </span>
                <h3 className="text-base font-extrabold">{selectedReviewExam.examTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReviewExam(null)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-black">
              <p>
                Score Achieved:{' '}
                <strong className="text-[#00618B]">
                  {selectedReviewExam.score} / {selectedReviewExam.totalMarks} (
                  {selectedReviewExam.percentage}%)
                </strong>
              </p>
              <p className="text-black/70">Completed on {selectedReviewExam.completedAt}</p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedReviewExam(null)}
                  className="px-4 py-2 bg-[#004D70] text-white font-bold rounded-[2px] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
