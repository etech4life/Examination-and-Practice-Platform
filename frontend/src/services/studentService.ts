import apiClient from './api';

export interface ModuleAssessment {
  id: string;
  title: string;
  mode: 'practice' | 'mock' | 'exam';
  durationMinutes: number;
  questionCount: number;
  hintsAllowed: boolean;
  description?: string;
  passMark?: number;
  opensAt?: string | null;
  closesAt?: string | null;
  /** 0 = unlimited. */
  maxAttempts?: number;
  attemptsUsed?: number;
  /** An invigilator's code is needed to start. */
  requiresCode?: boolean;
  resultsRelease?: 'immediate' | 'after_marking' | 'manual';
  availability?: 'open' | 'upcoming' | 'closed' | 'used';
}

export interface ModuleItem {
  id: string;
  code: string;
  title: string;
  description?: string;
  credits?: number;
  semester?: string;
  topics: Array<{ key: string; title: string }>;
  questionCount: number;
  assessments: ModuleAssessment[];
  attempts: number;
  average: number;
  best: number;
}

/** What the "start exam" briefing shows, for a past paper or a module track. */
export interface ExamLaunch {
  kind: 'paper' | 'assessment';
  id: string;
  courseCode: string;
  courseTitle: string;
  examTitle: string;
  durationMinutes: number;
  questionCount: number;
  mode?: 'practice' | 'mock' | 'exam';
  hintsAllowed?: boolean;
  requiresCode?: boolean;
  closesAt?: string | null;
  maxAttempts?: number;
  attemptsUsed?: number;
  resultsRelease?: 'immediate' | 'after_marking' | 'manual';
}

export interface PendingExamItem {
  id: string;
  courseCode: string;
  courseTitle: string;
  examTitle: string;
  durationMinutes: number;
  questionCount: number;
  yearOfStudy?: number;
  level?: string;
  department?: string;
  paperYear?: number;
  dueDate?: string;
  status: 'remaining' | 'in-progress';
  slug?: string;
}

export interface PastPaperRecord {
  id: string;
  slug: string;
  moduleCode?: string;
  moduleTitle?: string;
  yearOfStudy?: number;
  department?: string;
  academicYear?: string;
  examSession?: string;
  semester?: string;
  durationMinutes?: number;
  questionCount?: number;
}

export interface CompletedExamItem {
  id: string;
  courseCode: string;
  examTitle: string;
  score: number;
  totalMarks: number;
  percentage: number;
  completedAt: string;
  durationUsedMinutes: number;
  passed?: boolean;
  autoSubmitted?: boolean;
  mode?: string;
  /** Submitted; the teacher has not released the result yet. */
  withheld?: boolean;
}

export interface WeakTopic {
  courseCode: string;
  courseTitle: string;
  title: string;
  percentage: number;
  questions: number;
}

export interface StudentAnalytics {
  completedExams?: CompletedExamItem[];
  totalCompleted?: number;
  totalRemaining?: number;
  averageScore?: number;
  bestScore?: number;
  passRate?: number;
  studyMinutes?: number;
  questionsAnswered?: number;
  readinessLevel?: string;
  weakTopics?: WeakTopic[];
  stats?: {
    totalCompleted?: number;
    totalRemaining?: number;
    averageScore?: number;
    readinessLevel?: string;
  };
}

export interface EligibilityCheck {
  key: string;
  label: string;
  value: number | string;
  target: number | string;
  met: boolean;
}

export interface CertificateMetrics {
  gradedAttempts: number;
  averagePercentage: number;
  bestPercentage: number;
  passRate: number;
  studyMinutes: number;
}

export interface CertificateEligibility {
  isEligible: boolean;
  completionRate: number;
  averageScore: number;
  requiredScore: number;
  /** Evidence printed on the certificate: frozen at issue time once issued. */
  metrics: CertificateMetrics;
  verificationCode?: string;
  signature?: string;
  issuedAt?: string;
  expiresAt?: string;
  academicYear?: string;
  alreadyIssued?: boolean;
  /** This year's certificate exists but the school revoked it. */
  revoked?: boolean;
  revokedAt?: string | null;
  revokedReason?: string;
  /** Snapshot printed on the issued certificate (or the school's current one for a preview). */
  signatory?: CertificateSignatory | null;
  recipient?: CertificateRecipient | null;
  checks: EligibilityCheck[];
}

export interface CertificateSignatory {
  name: string;
  title: string;
  signatureImage?: string;
}

export interface CertificateRecipient {
  fullName: string;
  registrationNumber: string;
  program?: string;
  yearOfStudy?: number | null;
  college?: string;
}

export type CredentialStatus = 'issued' | 'revoked';

export interface StudentCredential {
  id: string;
  code: string;
  title: string;
  academicYear: string;
  status: CredentialStatus;
  issuedAt: string;
  expiresAt?: string;
  revokedAt?: string | null;
  revokedReason?: string;
  evidence: CertificateMetrics;
  recipient?: CertificateRecipient | null;
  signatory?: CertificateSignatory | null;
  signature?: string;
}

export interface ReviewQuestion {
  instanceId: string;
  type: string;
  prompt: string;
  options: Array<string | { key: string; text: string }>;
  marks: number;
  topicTitle?: string;
  answer: string;
  correctAnswer?: string;
  explanation?: string;
  feedback?: { correct: boolean; awarded: number; max: number; aiFeedback?: string } | null;
}

export interface AttemptReview {
  id: string;
  title: string;
  courseCode?: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  autoSubmitted: boolean;
  submittedAt?: string;
  questions: ReviewQuestion[];
}

// ---- Backend response shapes (see backend/src/routes) ----

interface BackendAttempt {
  id: string;
  withheld?: boolean;
  courseCode?: string;
  courseTitle?: string;
  assessmentTitle?: string;
  score?: number;
  maxScore?: number;
  percentage?: number;
  passed?: boolean;
  autoSubmitted?: boolean;
  mode?: string;
  submittedAt?: string;
  timeUsedSeconds?: number | null;
}

interface BackendOverview {
  stats?: {
    attempts?: number;
    averagePercentage?: number;
    bestPercentage?: number;
    passRate?: number;
    studyMinutes?: number;
    questionsAnswered?: number;
  };
  weakTopics?: WeakTopic[];
  recentAttempts?: BackendAttempt[];
}

interface BackendEligibility {
  academicYear?: string;
  eligible?: boolean;
  alreadyIssued?: boolean;
  checks?: EligibilityCheck[];
  metrics?: Partial<CertificateMetrics>;
  revoked?: boolean;
  signatory?: CertificateSignatory | null;
  credential?: {
    code?: string;
    signature?: string;
    issuedAt?: string;
    expiresAt?: string;
    revokedAt?: string | null;
    revokedReason?: string;
    evidence?: Partial<CertificateMetrics>;
    recipient?: CertificateRecipient | null;
  } | null;
}

function readinessLevel(attempts: number, average: number): string {
  if (!attempts) return 'Not started';
  if (average >= 70) return 'Exam Ready';
  if (average >= 50) return 'On Track';
  return 'Needs Practice';
}

export const studentService = {
  // GET /courses: the modules of the student's registered programme and year,
  // each with its published practice / mock / exam tracks.
  async getModules(): Promise<ModuleItem[]> {
    const response = await apiClient.get('/courses');
    const courses: ModuleItem[] = response.data?.courses || [];
    return courses.map((course) => ({
      ...course,
      topics: course.topics || [],
      assessments: course.assessments || [],
      attempts: course.attempts ?? 0,
      average: course.average ?? 0,
      best: course.best ?? 0,
    }));
  },

  async getPastPapers(): Promise<PendingExamItem[]> {
    const response = await apiClient.get('/past-papers');
    const papers: PastPaperRecord[] = Array.isArray(response.data)
      ? response.data
      : response.data?.pastPapers || response.data?.data;

    if (!Array.isArray(papers)) {
      throw new Error('The exam API returned an invalid past-paper list.');
    }

    return papers.map((paper) => {
      if (!paper.slug) {
        throw new Error('A past-paper record is missing its required slug.');
      }

      const sessionLabel = [paper.examSession, paper.semester && `Semester ${paper.semester}`]
        .filter(Boolean)
        .join(' · ');

      return {
        id: paper.slug,
        slug: paper.slug,
        courseCode: paper.moduleCode || 'MODULE',
        courseTitle: paper.moduleTitle || 'University Module',
        examTitle: sessionLabel || 'Past Paper Practice',
        durationMinutes: paper.durationMinutes || 60,
        questionCount: paper.questionCount || 0,
        yearOfStudy: paper.yearOfStudy,
        department: paper.department,
        status: 'remaining',
      };
    });
  },

  // Maps GET /analytics/overview to the dashboard's summary + completed list.
  async getAnalytics(): Promise<StudentAnalytics | null> {
    const response = await apiClient.get('/analytics/overview');
    const data: BackendOverview | undefined = response.data?.data || response.data;
    if (!data) return null;
    const attempts = data.stats?.attempts ?? 0;
    const average = data.stats?.averagePercentage ?? 0;
    return {
      totalCompleted: attempts,
      averageScore: average,
      bestScore: data.stats?.bestPercentage ?? 0,
      passRate: data.stats?.passRate ?? 0,
      studyMinutes: data.stats?.studyMinutes ?? 0,
      questionsAnswered: data.stats?.questionsAnswered ?? 0,
      readinessLevel: readinessLevel(attempts, average),
      weakTopics: data.weakTopics || [],
      completedExams: (data.recentAttempts || []).map((attempt) => ({
        id: attempt.id,
        courseCode: attempt.courseCode || 'MODULE',
        examTitle: attempt.assessmentTitle || attempt.courseTitle || 'Practice session',
        score: attempt.score ?? 0,
        totalMarks: attempt.maxScore ?? 0,
        percentage: attempt.percentage ?? 0,
        completedAt: attempt.submittedAt || '',
        durationUsedMinutes: Math.round((attempt.timeUsedSeconds ?? 0) / 60),
        passed: attempt.passed,
        autoSubmitted: attempt.autoSubmitted,
        mode: attempt.mode,
        withheld: Boolean(attempt.withheld),
      })),
    };
  },

  // Maps GET /credentials/eligibility (annual criteria checks) to the
  // dashboard's certificate card.
  async getCertificateEligibility(): Promise<CertificateEligibility | null> {
    const response = await apiClient.get('/credentials/eligibility');
    const data: BackendEligibility | undefined = response.data?.data || response.data;
    if (!data) return null;
    const checks = data.checks || [];
    const averageTarget = checks.find((check) => check.key === 'averagePercentage')?.target;
    const evidence = { ...data.metrics, ...(data.credential?.evidence || {}) };
    return {
      metrics: {
        gradedAttempts: evidence.gradedAttempts ?? 0,
        averagePercentage: evidence.averagePercentage ?? 0,
        bestPercentage: evidence.bestPercentage ?? 0,
        passRate: evidence.passRate ?? 0,
        studyMinutes: evidence.studyMinutes ?? 0,
      },
      expiresAt: data.credential?.expiresAt,
      isEligible: Boolean(data.eligible),
      completionRate: checks.length
        ? Math.round((checks.filter((check) => check.met).length / checks.length) * 100)
        : 0,
      averageScore: data.metrics?.averagePercentage ?? 0,
      requiredScore: typeof averageTarget === 'number' ? averageTarget : 70,
      verificationCode: data.credential?.code,
      signature: data.credential?.signature,
      issuedAt: data.credential?.issuedAt,
      academicYear: data.academicYear,
      alreadyIssued: Boolean(data.alreadyIssued),
      revoked: Boolean(data.revoked),
      revokedAt: data.credential?.revokedAt ?? null,
      revokedReason: data.credential?.revokedReason || '',
      signatory: data.signatory?.name || data.signatory?.title ? data.signatory : null,
      recipient: data.credential?.recipient?.fullName ? data.credential.recipient : null,
      checks,
    };
  },

  // GET /credentials/mine: every certificate this student holds, revoked included.
  async getMyCredentials(): Promise<StudentCredential[]> {
    const response = await apiClient.get('/credentials/mine');
    return (response.data?.credentials || []) as StudentCredential[];
  },

  // POST /credentials/issue: mints the signed annual credential once eligible.
  async issueCredential(): Promise<{ code: string; issuedAt: string }> {
    const response = await apiClient.post('/credentials/issue', {});
    const credential = response.data?.credential || {};
    return { code: credential.code, issuedAt: credential.issuedAt };
  },

  // GET /exams/:id returns the full graded review once a session is submitted.
  async getAttemptReview(sessionId: string): Promise<AttemptReview> {
    const response = await apiClient.get(`/exams/${encodeURIComponent(sessionId)}`);
    const session = response.data?.session;
    if (session?.withheld) {
      throw new Error('Your teacher has not released this result yet.');
    }
    if (!session?.review || !session.result) {
      throw new Error('This attempt has not been graded yet.');
    }
    return {
      id: session.id,
      title: session.theme?.assessment?.title || 'Practice session',
      courseCode: session.theme?.course?.code,
      score: session.result.score ?? 0,
      maxScore: session.result.maxScore ?? 0,
      percentage: session.result.percentage ?? 0,
      passed: Boolean(session.result.passed),
      autoSubmitted: Boolean(session.result.autoSubmitted),
      submittedAt: session.result.submittedAt,
      questions: session.questions || [],
    };
  },

  // PUT /auth/me/photo: expects a data URL (JPG/PNG/WebP, <= 200 KB).
  async uploadProfilePhoto(dataUrl: string): Promise<string> {
    const response = await apiClient.put('/auth/me/photo', { image: dataUrl });
    return response.data?.profilePicture || dataUrl;
  },

  async removeProfilePhoto(): Promise<void> {
    await apiClient.delete('/auth/me/photo');
  },
};

// Downscales a picked image to a square JPEG data URL so uploads stay well
// under the backend's 200 KB limit regardless of the camera's resolution.
// Reads the file as a data: URL (not blob:), because the server's Content
// Security Policy (helmet default: img-src 'self' data:) blocks blob: images.
export function resizeImageToDataUrl(file: File, size = 256, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Your browser could not process this image.'));
          return;
        }
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('That file could not be read as an image.'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
