// ==========================================
// Core domain types for the exam platform
// ==========================================

// ---------- Authentication ----------
export interface Staff {
  staffId?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  department?: string;
  college?: string;
}

export interface Student {
  id?: string;
  institutionId?: string | null;
  _id?: string;
  registrationNumber: string;
  studentId?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  college?: string;
  department?: string;
  program?: string;
  campus?: string;
  yearOfStudy?: number;
  academicYear?: string | number;
  enrollmentStatus?: string;
  role?: string;
  level?: string;
  isActive?: boolean;
  profilePicture?: string;
  hasProfilePicture?: boolean;
}

export interface AuthState {
  student: Student | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  institutionCode?: string;
  registrationNumber: string;
  password: string;
}

export interface RegisterCredentials {
  registrationNumber: string;
  email: string;
  password: string;
  confirmPassword?: string;
  firstName?: string;
  lastName?: string;
  college?: string;
  department?: string;
}

// ---------- Past Papers / Library ----------
export interface Module {
  id: string;
  code: string;
  name: string;
  department: string;
  college: string;
  academicYear: number;
}

export interface PastPaper {
  id: string;
  module: Module;
  year: number;
  semester: number;
  title: string;
  questionCount: number;
  duration: number; // in minutes
  hasWorkedSolutions: boolean;
  createdAt: string;
}

// ---------- Questions & Exams ----------
export interface QuestionOption {
  id: string;
  label: string; // A, B, C, D, E
  text: string;
}

export interface Question {
  id: string;
  number: number;
  text: string;
  options: QuestionOption[];
  answerType?: 'choice' | 'numeric' | 'text';
  marks: number;
  section?: string;
  imageUrl?: string;
  perQuestionSeconds?: number;
}

export interface QuestionWithAnswer extends Question {
  correctOptionId?: string;
  explanation?: string;
}

// ---------- Exam Session ----------
export type ExamType = 'past-paper' | 'mock-exam';
export type ExamStatus = 'not-started' | 'in-progress' | 'submitted' | 'timed-out';

export interface ExamSession {
  id: string;
  type: ExamType;
  status: ExamStatus;
  paperId?: string;
  startedAt: string | null;
  submittedAt: string | null;
  totalDuration: number; // in seconds
  remainingTime: number; // in seconds
  currentQuestionIndex: number;
  answers: Record<string, string>; // questionId -> selectedOptionId
}

// ---------- Results ----------
export interface ExamResult {
  id: string;
  sessionId: string;
  examType: ExamType;
  paperTitle: string;
  score: number;
  totalMarks: number;
  percentage: number;
  timeTaken: number; // in seconds
  completedAt: string;
  answers: AnswerResult[];
  questionCount?: number;
  correctCount?: number;
}

export interface AnswerResult {
  questionId: string;
  questionNumber: number;
  questionText: string;
  selectedOptionId: string | null;
  selectedOptionText: string | null;
  correctOptionId: string;
  correctOptionText: string;
  isCorrect: boolean;
  marks: number;
  marksAwarded: number;
  explanation: string;
}

// ---------- Dashboard ----------
export interface DashboardStats {
  totalExamsTaken: number;
  averageScore: number;
  bestScore: number;
  totalPracticeTime: number; // in minutes
  recentResults: ExamResult[];
  weakTopics: string[];
}

// ---------- API ----------
export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
