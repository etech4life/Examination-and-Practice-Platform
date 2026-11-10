// ==========================================
// Core domain types for UR Exam Platform
// ==========================================

// ---------- Authentication ----------
export interface Student {
  id?: string;
  _id?: string;
  registrationNumber: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  college?: string;
  department?: string;
  program?: string;
  yearOfStudy?: number;
  academicYear?: number;
  isActive?: boolean;
  profilePicture?: string;
}

export interface AuthState {
  student: Student | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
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
  marks: number;
  section?: string;
  imageUrl?: string;
}

export interface QuestionWithAnswer extends Question {
  correctOptionId: string;
  explanation: string;
}

// ---------- Exam Session ----------
export type ExamType = 'past-paper' | 'mifotra-simulation';
export type ExamStatus = 'not-started' | 'in-progress' | 'submitted' | 'timed-out';
export type MifotraLanguage = 'en' | 'fr' | 'rw';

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

// ---------- MIFOTRA Simulator ----------
export interface MifotraSection {
  part: 1 | 2 | 3;
  name: string;
  description: string;
  questionRange: [number, number]; // e.g. [1, 30]
  marksPerQuestion: number;
  duration: number; // in minutes
  questionCount: number;
}

export interface MifotraExamConfig {
  language: MifotraLanguage;
  sections: MifotraSection[];
  totalQuestions: number;
  totalMarks: number;
  totalDuration: number; // in minutes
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
