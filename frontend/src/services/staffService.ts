// ==========================================
// Staff authentication and data service
// ==========================================
import axios, { type AxiosRequestConfig } from 'axios';
import apiClient from './api';
import type { Staff } from '@/types';

interface StaffLoginResponse {
  message: string;
  emailMasked: string;
  staffId: string;
}

interface StaffOtpResponse {
  token: string;
  staff?: Staff;
  student?: Staff; // backend may return 'student' key even for staff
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
  updatedAt: string;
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

async function staffRequest<T>(config: AxiosRequestConfig): Promise<T> {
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
  return { token: response.data.token, staff };
}

function saveStaffSession(token: string, staff: Staff): void {
  localStorage.setItem('staff_token', token);
  localStorage.setItem('staff_profile', JSON.stringify(staff));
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
  const data = await staffRequest<{ student: StaffProfile }>({ method: 'GET', url: '/auth/me' });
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
  });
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

async function getQuestions(
  moduleId: string,
  status: 'active' | 'archived' | 'all' = 'active'
): Promise<{ module: { id: string; code: string; title: string; topics: Array<{ key: string; title: string }> }; questions: BankQuestion[] }> {
  return staffRequest({ method: 'GET', url: `/staff/modules/${moduleId}/questions?status=${status}` });
}

async function importQuestions(
  moduleId: string,
  questions: QuestionInput[]
): Promise<{ created: number; newTopics: string[]; message: string }> {
  return staffRequest({ method: 'POST', url: `/staff/modules/${moduleId}/questions`, data: { questions } });
}

async function updateQuestion(id: string, patch: Partial<QuestionInput> & { active?: boolean }): Promise<BankQuestion> {
  const data = await staffRequest<{ question: BankQuestion }>({ method: 'PATCH', url: `/staff/questions/${id}`, data: patch });
  return data.question;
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
  isStaffAuthenticated,
  isAdmin,
  clearStaffSession,
  staffLogout,
  getMe,
  changePassword,
  getOverview,
  getCourseStats,
  getStudents,
  getStudentDetail,
  unlockStudent,
  revokeStudentSessions,
  getIntegritySessions,
  getModules,
  getAssessments,
  createAssessment,
  updateAssessment,
  deleteAssessment,
  getQuestions,
  importQuestions,
  updateQuestion,
  getRules,
  updateRules,
};
