// ==========================================
// Staff authentication and data service
// ==========================================
import axios, { type AxiosRequestConfig } from 'axios';
import apiClient from './api';
import type { Staff } from '@/types';
import type { Institution } from './platformService';

const INSTITUTION_KEY = 'staff_institution';

interface StaffLoginResponse {
  message: string;
  emailMasked: string;
  staffId: string;
}

interface StaffOtpResponse {
  token: string;
  staff?: Staff;
  student?: Staff; // backend may return 'student' key even for staff
  /** The staff member's school; null for the platform super-admin. */
  institution?: Institution | null;
}

export interface StaffOverviewData {
  staff?: StaffProfile;
  cohort: {
    scope?: string;
    students?: number;
    activeStudents?: number;
    courses?: number;
    gradedAttempts?: number;
    averageScore?: number;
    passRate?: number;
  };
}

export interface StaffProfile {
  registrationNumber: string;
  fullName: string;
  email?: string;
  program?: string;
  department?: string;
  college?: string;
  campus?: string;
  role: 'lecturer' | 'admin' | string;
  enrollmentStatus?: string;
}

export interface StudentRecord {
  registrationNumber: string;
  fullName?: string;
  email?: string;
  program?: string;
  college?: string;
  department?: string;
  yearOfStudy?: number;
  enrollmentStatus?: string;
  academicYear?: string;
  lastLoginAt?: string;
  /** Exam access arrangement: % extra time on timed attempts. */
  extraTimePercent?: number;
  account?: { locked: boolean; lockedUntil: string | null; failedLoginAttempts: number };
  performance?: {
    attempts: number;
    average: number;
    best: number;
    passRate: number;
    integrityFlags: number;
    lastAttemptAt: string | null;
  };
}

export interface StudentDetail {
  student: StaffProfile & { yearOfStudy?: number; academicYear?: string };
  stats: {
    attempts: number;
    averagePercentage: number;
    bestPercentage: number;
    passRate: number;
    studyMinutes: number;
    questionsAnswered: number;
  };
  coursePerformance: Array<{ code: string; title: string; attempts: number; average: number; best: number }>;
  recentAttempts: Array<{
    id: string;
    courseCode?: string;
    assessmentTitle?: string;
    mode?: string;
    percentage?: number;
    passed?: boolean;
    autoSubmitted?: boolean;
    submittedAt?: string;
  }>;
  weakTopics: Array<{ key: string; courseCode: string; title: string; percentage: number; questions: number }>;
}

export interface CourseStat {
  id: string;
  code: string;
  title: string;
  program: string;
  yearOfStudy: number;
  attempts: number;
  students: number;
  average: number;
  passRate: number;
  weakestTopics: Array<{ topic: string; title: string; questions: number; percentage: number }>;
}

export interface IntegritySession {
  id: string;
  student: { registrationNumber: string; fullName: string; program?: string; yearOfStudy?: number } | null;
  courseCode: string;
  assessmentTitle: string;
  mode: string;
  status: 'in_progress' | 'submitted' | 'expired';
  begun: boolean;
  tabSwitchCount: number;
  autoSubmittedForIntegrity: boolean;
  eventCounts: Record<string, number>;
  percentage: number | null;
  answeredCount: number;
  totalQuestions: number;
  remainingSeconds: number;
  startedAt: string;
  submittedAt: string | null;
  recentEvents: Array<{ type: string; at: string; message: string }>;
}

export type AssessmentMode = 'practice' | 'mock' | 'exam';

export interface StaffModule {
  id: string;
  code: string;
  title: string;
  program: string;
  yearOfStudy: number;
  topics: Array<{ key: string; title: string }>;
  activeQuestions: number;
  archivedQuestions: number;
}

export interface StaffAssessment {
  id: string;
  title: string;
  mode: AssessmentMode;
  description: string;
  durationMinutes: number;
  questionCount: number;
  passMark: number;
  hintsAllowed: boolean;
  published: boolean;
  order: number;
  course: { id: string; code?: string; title?: string; program?: string; yearOfStudy?: number };
  bankSize: number;
  attempts: number;
  liveSessions: number;
  averageScore: number | null;
  /** Attempts with written answers waiting for a teacher. */
  toMark: number;
  /** Submitted attempts whose results students cannot see yet. */
  heldResults: number;
  opensAt: string | null;
  closesAt: string | null;
  maxAttempts: number;
  accessCode: string;
  questionMode: QuestionMode;
  fixedQuestions: string[];
  blueprint: BlueprintRule[];
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  requireCamera: boolean;
  /** Staff-facing kind set by the form builder ('' = show the mode). */
  kind: AssessmentKind;
  resultsRelease: ResultsRelease;
  resultsReleasedAt: string | null;
  /** Questions in one attempt (fixed list, blueprint total or questionCount). */
  paperSize: number;
  updatedAt: string;
}

export type QuestionMode = 'random' | 'fixed';
export type AssessmentKind = '' | 'quiz' | 'cat' | 'exam';
export type ResultsRelease = 'immediate' | 'after_marking' | 'manual';
export interface BlueprintRule {
  topic: string;
  difficulty: '' | 'easy' | 'medium' | 'hard';
  count: number;
}

export interface AssessmentInput {
  courseId?: string;
  title: string;
  mode: AssessmentMode;
  description?: string;
  durationMinutes: number;
  questionCount: number;
  passMark: number;
  hintsAllowed?: boolean;
  published?: boolean;
  opensAt?: string | null;
  closesAt?: string | null;
  maxAttempts?: number;
  accessCode?: string;
  questionMode?: QuestionMode;
  fixedQuestions?: string[];
  blueprint?: BlueprintRule[];
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  requireCamera?: boolean;
  kind?: AssessmentKind;
  resultsRelease?: ResultsRelease;
}

export interface ResultStudentRow {
  registrationNumber: string;
  fullName: string;
  attempts: number;
  best: number;
  last: number;
  lastSubmittedAt: string | null;
  toMark: number;
  passed: boolean;
}

export interface ResultAttemptRow {
  id: string;
  registrationNumber: string;
  fullName: string;
  status: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  released: boolean;
  markingStatus: 'none' | 'pending' | 'done';
  tabSwitchCount: number;
  autoSubmitted: boolean;
  extraMinutes: number;
  timeUsedSeconds: number | null;
  submittedAt: string | null;
}

export interface QuestionAnalysis {
  questionId: string | null;
  prompt: string;
  type: QuestionType;
  topic: string;
  difficulty: string;
  marks: number;
  correctAnswer: string;
  attempts: number;
  answeredRate: number;
  /** % of available marks earned (higher = easier). */
  facility: number;
  /** -1..1: upper group minus lower group; null with too few attempts. */
  discrimination: number | null;
  options: Array<{ key: string; text: string; picks: number }>;
  flags: string[];
}

export interface AssessmentAnalysis {
  summary: {
    attempts: number;
    average: number;
    median: number;
    highest: number;
    lowest: number;
    passRate: number;
    passMark: number;
    flagged: number;
  };
  distribution: Array<{ from: number; to: number; count: number }>;
  questions: QuestionAnalysis[];
}

export interface MarkingQueueItem {
  id: string;
  student: { registrationNumber: string; fullName: string };
  course: { code: string; title: string };
  assessment: { id: string; title: string; mode: AssessmentMode; resultsRelease: ResultsRelease };
  submittedAt: string;
  toMark: number;
  marked: number;
  percentage: number;
  released: boolean;
}

export interface MarkingAnswer {
  instanceId: string;
  type: 'short' | 'essay';
  prompt: string;
  topic: string;
  marks: number;
  modelAnswer: string;
  keywords: string[];
  answer: string;
  suggested: number;
  aiFeedback: string;
  awarded: number;
  teacherComment: string;
  needsMarking: boolean;
  markedAt: string | null;
}

export interface MarkingAttempt {
  id: string;
  student: { registrationNumber: string; fullName: string };
  course: { code: string; title: string };
  assessment: { id: string; title: string; passMark: number; resultsRelease: ResultsRelease };
  submittedAt: string;
  score: number;
  maxScore: number;
  percentage: number;
  released: boolean;
  markingStatus: 'none' | 'pending' | 'done';
  answers: MarkingAnswer[];
  objectiveScore: number;
}

export type QuestionType = 'mcq' | 'truefalse' | 'numeric' | 'short' | 'essay';

export interface BankQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: Array<{ key: string; text: string }>;
  correctAnswer: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  topicTitle: string;
  explanation: string;
  keywords: string[];
  modelAnswer: string;
  mutated: boolean;
  active: boolean;
  updatedAt: string;
}

/** Shape accepted by the import endpoint (JSON file, CSV row or the form). */
export interface QuestionInput {
  type: QuestionType | string;
  prompt: string;
  options?: string[] | Array<{ key: string; text: string }> | string;
  correctAnswer?: string;
  modelAnswer?: string;
  keywords?: string[] | string;
  marks?: number | string;
  difficulty?: string;
  topic: string;
  explanation?: string;
}

export interface ImportRowError {
  row: number;
  message: string;
}

export interface ExamRules {
  maxTabSwitches: number;
  integrityAction: 'auto_submit' | 'flag_only';
  maxHintsPerSession: number;
  integrityNotice: string;
  updatedAt: string | null;
  updatedBy: { registrationNumber: string; fullName: string } | null;
}

// ------------------------------------------------------------------
// Transport: every staff call carries the staff token (never the student
// one), and an expired/revoked staff session returns to the staff sign-in.
// ------------------------------------------------------------------
class StaffSessionError extends Error {}

export async function staffRequest<T>(config: AxiosRequestConfig): Promise<T> {
  const token = localStorage.getItem('staff_token');
  if (!token) {
    redirectToStaffLogin('expired');
    throw new StaffSessionError('Staff session missing. Please sign in again.');
  }
  try {
    const response = await apiClient.request<T>({
      ...config,
      headers: { ...(config.headers || {}), Authorization: `Bearer ${token}` },
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const reason = error.response.data?.code === 'SESSION_LOCKED' ? 'elsewhere' : 'expired';
      clearStaffSession();
      redirectToStaffLogin(reason);
      throw new StaffSessionError('Your staff session has ended. Please sign in again.');
    }
    throw error;
  }
}

function redirectToStaffLogin(reason: string) {
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/staff/login')) {
    window.location.href = `/staff/login?reason=${reason}`;
  }
}

/** Human-readable message from any staff API error. */
export function staffErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'The server could not be reached. Check your connection and try again.';
    return (error.response.data as { message?: string })?.message || fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Per-row problems from a rejected question import, if any. */
export function importRowErrors(error: unknown): ImportRowError[] {
  if (axios.isAxiosError(error)) {
    const details = (error.response?.data as { details?: { errors?: ImportRowError[] } })?.details;
    return Array.isArray(details?.errors) ? details.errors : [];
  }
  return [];
}

// ------------------------------------------------------------------
// Authentication
// ------------------------------------------------------------------
async function staffLogin(email: string, password: string): Promise<StaffLoginResponse> {
  const response = await apiClient.post<StaffLoginResponse>('/auth/staff/login', { email, password });
  return response.data;
}

// The backend returns the profile under `student` with `registrationNumber`
// (e.g. STAFF001); normalise it to the frontend's Staff shape.
async function verifyOtp(staffId: string, code: string): Promise<StaffOtpResponse> {
  const response = await apiClient.post<StaffOtpResponse>('/auth/staff/otp/verify', { staffId, code });
  const profile = (response.data.staff || response.data.student) as (Staff & { registrationNumber?: string }) | undefined;
  const staff: Staff | undefined = profile
    ? { ...profile, staffId: profile.staffId || profile.registrationNumber || staffId }
    : undefined;
  return { token: response.data.token, staff, institution: response.data.institution ?? null };
}

function saveStaffSession(token: string, staff: Staff, institution?: Institution | null): void {
  localStorage.setItem('staff_token', token);
  localStorage.setItem('staff_profile', JSON.stringify(staff));
  if (institution !== undefined) {
    if (institution) localStorage.setItem(INSTITUTION_KEY, JSON.stringify(institution));
    else localStorage.removeItem(INSTITUTION_KEY);
  }
}

/** The signed-in staff member's school (null for the platform super-admin). */
function getStoredInstitution(): Institution | null {
  try {
    const raw = localStorage.getItem(INSTITUTION_KEY);
    return raw ? (JSON.parse(raw) as Institution) : null;
  } catch {
    return null;
  }
}

function isSuperAdmin(): boolean {
  return getStoredStaff()?.role === 'superadmin';
}

function getStoredStaff(): Staff | null {
  try {
    const raw = localStorage.getItem('staff_profile');
    return raw ? (JSON.parse(raw) as Staff) : null;
  } catch {
    return null;
  }
}

function isStaffAuthenticated(): boolean {
  const token = localStorage.getItem('staff_token');
  return !!token && token.length > 5;
}

function isAdmin(): boolean {
  return getStoredStaff()?.role === 'admin';
}

function clearStaffSession(): void {
  localStorage.removeItem('staff_token');
  localStorage.removeItem('staff_profile');
  localStorage.removeItem(INSTITUTION_KEY);
}

// Revokes the token server-side (every device), then clears it locally.
async function staffLogout(): Promise<void> {
  const token = localStorage.getItem('staff_token');
  if (token) {
    try {
      await apiClient.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } });
    } catch {
      // Already invalid: nothing to revoke.
    }
  }
  clearStaffSession();
}

async function getMe(): Promise<StaffProfile> {
  const data = await staffRequest<{ student: StaffProfile; institution?: Institution | null }>({ method: 'GET', url: '/auth/me' });
  const stored = getStoredStaff();
  // Keep the cached profile (top bar, role checks) in step with the server.
  saveStaffSession(localStorage.getItem('staff_token') || '', {
    ...stored,
    staffId: data.student.registrationNumber,
    fullName: data.student.fullName,
    email: data.student.email,
    role: data.student.role,
    department: data.student.department,
    college: data.student.college,
  }, data.institution ?? null);
  return data.student;
}

async function changePassword(currentPassword: string, newPassword: string): Promise<string> {
  const data = await staffRequest<{ message: string }>({
    method: 'POST',
    url: '/auth/change-password',
    data: { currentPassword, newPassword },
  });
  return data.message;
}

// ------------------------------------------------------------------
// Cohort data
// ------------------------------------------------------------------
async function getOverview(): Promise<StaffOverviewData> {
  const data = await staffRequest<StaffOverviewData>({ method: 'GET', url: '/staff/overview' });
  if (!data?.cohort) throw new Error('The staff API returned an invalid overview response.');
  return data;
}

async function getCourseStats(): Promise<CourseStat[]> {
  const data = await staffRequest<{ courses: CourseStat[] }>({ method: 'GET', url: '/staff/courses' });
  return data.courses || [];
}

async function getStudents(): Promise<StudentRecord[]> {
  const data = await staffRequest<{ students: StudentRecord[] }>({ method: 'GET', url: '/staff/students' });
  if (!Array.isArray(data?.students)) throw new Error('The staff API returned an invalid student roster.');
  return data.students;
}

async function getStudentDetail(registrationNumber: string): Promise<StudentDetail> {
  return staffRequest<StudentDetail>({
    method: 'GET',
    url: `/staff/students/${encodeURIComponent(registrationNumber)}`,
  });
}

export interface SignupRequest {
  registrationNumber: string;
  fullName: string;
  email: string;
  phone: string;
  program: string;
  yearOfStudy: number;
  requestedAt: string;
}

async function getSignups(): Promise<SignupRequest[]> {
  const data = await staffRequest<{ signups: SignupRequest[] }>({ method: 'GET', url: '/staff/signups' });
  return data.signups || [];
}

async function decideSignup(registrationNumber: string, decision: 'approve' | 'reject'): Promise<string> {
  const data = await staffRequest<{ message: string }>({
    method: 'POST',
    url: `/staff/students/${encodeURIComponent(registrationNumber)}/${decision}`,
  });
  return data.message;
}

async function unlockStudent(registrationNumber: string): Promise<string> {
  const data = await staffRequest<{ message: string }>({
    method: 'POST',
    url: `/staff/students/${encodeURIComponent(registrationNumber)}/unlock`,
  });
  return data.message;
}

async function revokeStudentSessions(registrationNumber: string): Promise<string> {
  const data = await staffRequest<{ message: string }>({
    method: 'POST',
    url: `/staff/students/${encodeURIComponent(registrationNumber)}/revoke-sessions`,
  });
  return data.message;
}

async function getIntegritySessions(): Promise<IntegritySession[]> {
  const data = await staffRequest<{ sessions?: IntegritySession[] }>({
    method: 'GET',
    url: '/staff/integrity?include=active&limit=100',
  });
  if (!Array.isArray(data?.sessions)) throw new Error('The staff API returned an invalid integrity response.');
  return data.sessions;
}

// ------------------------------------------------------------------
// Assessments and question bank
// ------------------------------------------------------------------
async function getModules(): Promise<StaffModule[]> {
  const data = await staffRequest<{ modules: StaffModule[] }>({ method: 'GET', url: '/staff/modules' });
  return data.modules || [];
}

async function getAssessments(): Promise<StaffAssessment[]> {
  const data = await staffRequest<{ assessments: StaffAssessment[] }>({ method: 'GET', url: '/staff/assessments' });
  return data.assessments || [];
}

async function createAssessment(input: AssessmentInput): Promise<StaffAssessment> {
  const data = await staffRequest<{ assessment: StaffAssessment }>({ method: 'POST', url: '/staff/assessments', data: input });
  return data.assessment;
}

async function updateAssessment(id: string, patch: Partial<AssessmentInput>): Promise<StaffAssessment> {
  const data = await staffRequest<{ assessment: StaffAssessment }>({
    method: 'PATCH',
    url: `/staff/assessments/${id}`,
    data: patch,
  });
  return data.assessment;
}

async function deleteAssessment(id: string): Promise<string> {
  const data = await staffRequest<{ message: string }>({ method: 'DELETE', url: `/staff/assessments/${id}` });
  return data.message;
}

async function releaseResults(id: string): Promise<{ released: number; waiting: number; message: string }> {
  return staffRequest({ method: 'POST', url: `/staff/assessments/${id}/release` });
}

async function getResults(id: string): Promise<{ passMark: number; students: ResultStudentRow[]; attempts: ResultAttemptRow[] }> {
  return staffRequest({ method: 'GET', url: `/staff/assessments/${id}/results` });
}

async function getAnalysis(id: string): Promise<AssessmentAnalysis> {
  return staffRequest({ method: 'GET', url: `/staff/assessments/${id}/analysis` });
}

async function getMarkingQueue(status: 'pending' | 'done' = 'pending'): Promise<MarkingQueueItem[]> {
  const data = await staffRequest<{ sessions: MarkingQueueItem[] }>({ method: 'GET', url: `/staff/marking?status=${status}` });
  return data.sessions || [];
}

async function getMarkingAttempt(sessionId: string): Promise<MarkingAttempt> {
  const data = await staffRequest<{ attempt: MarkingAttempt }>({ method: 'GET', url: `/staff/marking/${sessionId}` });
  return data.attempt;
}

async function saveMarks(
  sessionId: string,
  marks: Array<{ instanceId: string; awarded: number; comment: string }>
): Promise<{ attempt: MarkingAttempt; message: string }> {
  return staffRequest({ method: 'POST', url: `/staff/marking/${sessionId}`, data: { marks } });
}

async function setExtraTime(registrationNumber: string, extraTimePercent: number): Promise<{ extraTimePercent: number; message: string }> {
  return staffRequest({
    method: 'PUT',
    url: `/staff/students/${encodeURIComponent(registrationNumber)}/extra-time`,
    data: { extraTimePercent },
  });
}

// ------------------------------------------------------------------
// Certificates: register, revocation, signatory
// ------------------------------------------------------------------
export interface IssuedCertificate {
  code: string;
  title: string;
  academicYear: string;
  status: 'issued' | 'revoked';
  issuedAt: string;
  expiresAt?: string;
  revokedAt?: string | null;
  revokedReason?: string;
  revokedBy?: string;
  holder: string;
  registrationNumber: string;
  program: string;
}

export interface CertificateSettings {
  signatoryName: string;
  signatoryTitle: string;
  signatureImage: string;
}

async function getCertificates(params: { q?: string; status?: 'issued' | 'revoked' | '' } = {}): Promise<{
  credentials: IssuedCertificate[];
  totals: { issued: number; revoked: number };
  canEdit: boolean;
}> {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.status) query.set('status', params.status);
  return staffRequest({ method: 'GET', url: `/staff/credentials${query.toString() ? `?${query}` : ''}` });
}

async function setCertificateStatus(code: string, action: 'revoke' | 'reinstate', reason?: string): Promise<{ message: string }> {
  return staffRequest({ method: 'POST', url: `/staff/credentials/${encodeURIComponent(code)}/${action}`, data: { reason } });
}

async function getCertificateSettings(): Promise<{ settings: CertificateSettings; canEdit: boolean }> {
  return staffRequest({ method: 'GET', url: '/staff/certificate-settings' });
}

async function saveCertificateSettings(settings: CertificateSettings): Promise<{ settings: CertificateSettings; message: string }> {
  return staffRequest({ method: 'PUT', url: '/staff/certificate-settings', data: settings });
}

async function getQuestions(
  moduleId: string,
  status: 'active' | 'archived' | 'all' = 'active'
): Promise<{ module: { id: string; code: string; title: string; topics: Array<{ key: string; title: string }> }; questions: BankQuestion[] }> {
  return staffRequest({ method: 'GET', url: `/staff/modules/${moduleId}/questions?status=${status}` });
}

async function importQuestions(
  moduleId: string,
  questions: QuestionInput[]
): Promise<{ created: number; ids: string[]; newTopics: string[]; message: string }> {
  return staffRequest({ method: 'POST', url: `/staff/modules/${moduleId}/questions`, data: { questions } });
}

async function updateQuestion(id: string, patch: Partial<QuestionInput> & { active?: boolean }): Promise<BankQuestion> {
  const data = await staffRequest<{ question: BankQuestion }>({ method: 'PATCH', url: `/staff/questions/${id}`, data: patch });
  return data.question;
}

/** A question found in a paper, not yet saved (same shape as the import). */
export interface PaperDraft {
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  modelAnswer: string;
  keywords: string[];
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  explanation: string;
  /** AI warning for the teacher, e.g. "answer not given in the paper". */
  note?: string;
  /** Why the server would reject it as it stands ('' when fine). */
  error?: string;
  /** Client-only stable id for lists. */
  uid?: number;
}

/** Whether the server has an AI model configured (otherwise the built-in parser is used). */
async function getAiStatus(): Promise<{ available: boolean; model: string }> {
  const data = await staffRequest<{ engine: string; model: string }>({ method: 'GET', url: '/ai/status' });
  return { available: data.engine === 'llm', model: data.model };
}

/** Reads a Word (.docx), PDF or text file into plain text for the paper editor. */
async function extractPaperText(file: File): Promise<{ name: string; text: string; characters: number }> {
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
  return staffRequest({ method: 'POST', url: '/staff/papers/extract-text', data: { file: { name: file.name, data } }, timeout: 120000 });
}

/** Turns paper text into draft questions (AI when available, else the built-in parser). */
async function convertPaper(
  moduleId: string,
  options: { text: string; useAi: boolean; rewrite: boolean }
): Promise<{ drafts: PaperDraft[]; method: 'ai' | 'parser'; warnings: string[]; aiAvailable: boolean; message: string }> {
  return staffRequest({ method: 'POST', url: `/staff/modules/${moduleId}/questions/convert`, data: options, timeout: 600000 });
}

// ------------------------------------------------------------------
// Exam rules
// ------------------------------------------------------------------
async function getRules(): Promise<{ settings: ExamRules; canEdit: boolean }> {
  return staffRequest({ method: 'GET', url: '/staff/settings' });
}

async function updateRules(patch: Partial<ExamRules>): Promise<{ settings: ExamRules; message: string }> {
  return staffRequest({ method: 'PUT', url: '/staff/settings', data: patch });
}

export const staffService = {
  staffLogin,
  verifyOtp,
  saveStaffSession,
  getStoredStaff,
  getStoredInstitution,
  isStaffAuthenticated,
  isAdmin,
  isSuperAdmin,
  clearStaffSession,
  staffLogout,
  getMe,
  changePassword,
  getOverview,
  getCourseStats,
  getStudents,
  getStudentDetail,
  unlockStudent,
  getSignups,
  decideSignup,
  revokeStudentSessions,
  getIntegritySessions,
  getModules,
  getAssessments,
  createAssessment,
  updateAssessment,
  deleteAssessment,
  releaseResults,
  getResults,
  getAnalysis,
  getMarkingQueue,
  getMarkingAttempt,
  saveMarks,
  setExtraTime,
  getCertificates,
  setCertificateStatus,
  getCertificateSettings,
  saveCertificateSettings,
  getQuestions,
  importQuestions,
  updateQuestion,
  getAiStatus,
  extractPaperText,
  convertPaper,
  getRules,
  updateRules,
};
