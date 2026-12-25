import apiClient from './api';

// ---- Shapes returned by backend/src/services/sessionService.js#sanitizeSession ----

export type QuestionType = 'mcq' | 'truefalse' | 'numeric' | 'short' | 'essay';

export interface ExamOption {
  key: string;
  text: string;
}

export interface ExamQuestionFeedback {
  correct: boolean;
  awarded: number;
  max: number;
  aiFeedback?: string;
  aiScore?: number;
  teacherComment?: string;
  teacherMarked?: boolean;
}

export interface ExamQuestion {
  instanceId: string;
  type: QuestionType;
  prompt: string;
  options: ExamOption[];
  marks: number;
  topic?: string;
  topicTitle?: string;
  difficulty?: string;
  mutated?: boolean;
  answer: string;
  answered: boolean;
  // Review mode only (after submission).
  correctAnswer?: string;
  explanation?: string;
  feedback?: ExamQuestionFeedback | null;
}

export interface TopicBreakdownRow {
  topic: string;
  title: string;
  awarded: number;
  max: number;
  questions: number;
  percentage: number;
}

export interface ExamSessionData {
  id: string;
  status: 'in_progress' | 'submitted' | 'expired';
  mode: 'practice' | 'mock' | 'exam';
  begun: boolean;
  startedAt: string;
  endsAt: string;
  serverNow: string;
  durationSeconds: number;
  remainingSeconds: number;
  currentIndex: number;
  hintsUsed: number;
  tabSwitchCount: number;
  maxTabSwitches: number;
  /** Set by administrators: submit at the limit, or only flag the session. */
  integrityAction?: 'auto_submit' | 'flag_only';
  integrityNotice?: string;
  maxHints?: number;
  answeredCount: number;
  totalQuestions: number;
  questions: ExamQuestion[];
  theme: {
    course: { id?: string; code?: string; title?: string; program?: string; yearOfStudy?: number };
    assessment: {
      id?: string;
      title?: string;
      mode?: string;
      durationMinutes?: number;
      passMark?: number;
      hintsAllowed?: boolean;
      requireCamera?: boolean;
    };
  };
  review: boolean;
  /** Extra time (access arrangements) included in durationSeconds. */
  extraSeconds?: number;
  /** Submitted, but the teacher has not released results yet. */
  withheld?: boolean;
  markingStatus?: 'none' | 'pending' | 'done';
  result: {
    withheld?: boolean;
    markingStatus?: 'none' | 'pending' | 'done';
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
    submittedAt: string;
    autoSubmitted: boolean;
    topicBreakdown: Record<string, TopicBreakdownRow>;
  } | null;
}

export interface IntegrityResponse {
  action: 'flagged' | 'logged' | 'auto_submitted' | 'already_submitted' | 'ignored';
  message?: string;
  tabSwitchCount?: number;
  remainingStrikes?: number;
  maxTabSwitches?: number;
  session?: ExamSessionData;
}

export interface SaveAnswerResponse {
  savedAt?: string;
  remainingSeconds: number;
  expired?: boolean;
  session?: ExamSessionData;
}

export interface HintResponse {
  hint: string;
  source: string;
  hintLevel: number;
  hintsUsed: number;
  hintsRemaining: number;
}

/** Error raised when the student already has a different exam in progress. */
export class ActiveSessionError extends Error {
  activeSessionId: string;
  constructor(message: string, activeSessionId: string) {
    super(message);
    this.activeSessionId = activeSessionId;
  }
}

/** The assessment needs the invigilator's access code before it opens. */
export class AccessCodeError extends Error {
  wrong: boolean;
  constructor(message: string, wrong: boolean) {
    super(message);
    this.wrong = wrong;
  }
}

function unwrapSession(data: unknown): ExamSessionData {
  const session = (data as { session?: ExamSessionData })?.session;
  if (!session?.id) throw new Error('The exam server returned an invalid session.');
  return session;
}

function rethrowActiveSession(error: unknown): never {
  const data = (error as { response?: { status?: number; data?: { code?: string; message?: string; details?: { activeSessionId?: string } } } })
    ?.response;
  if (data?.status === 409 && data.data?.code === 'ACTIVE_SESSION' && data.data.details?.activeSessionId) {
    throw new ActiveSessionError(data.data.message || 'You already have an exam in progress.', data.data.details.activeSessionId);
  }
  throw error;
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  return (
    (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
    (error instanceof Error ? error.message : fallback)
  );
}

const enc = encodeURIComponent;

export const examService = {
  async startPastPaper(slug: string): Promise<ExamSessionData> {
    try {
      const response = await apiClient.post(`/past-papers/${enc(slug)}/start`);
      return unwrapSession(response.data);
    } catch (error) {
      return rethrowActiveSession(error);
    }
  },

  async startAssessment(assessmentId: string, accessCode?: string): Promise<ExamSessionData> {
    try {
      const response = await apiClient.post('/exams/start', { assessmentId, ...(accessCode ? { accessCode } : {}) });
      return unwrapSession(response.data);
    } catch (error) {
      const data = (error as { response?: { status?: number; data?: { code?: string; message?: string } } })?.response;
      if (data?.status === 403 && (data.data?.code === 'ACCESS_CODE_REQUIRED' || data.data?.code === 'ACCESS_CODE_WRONG')) {
        throw new AccessCodeError(data.data.message || 'Enter the access code.', data.data.code === 'ACCESS_CODE_WRONG');
      }
      return rethrowActiveSession(error);
    }
  },

  async getActive(): Promise<ExamSessionData | null> {
    const response = await apiClient.get('/exams/active');
    const session = response.data?.session as ExamSessionData | null;
    return session && session.status === 'in_progress' ? session : null;
  },

  async getSession(sessionId: string): Promise<ExamSessionData> {
    const response = await apiClient.get(`/exams/${enc(sessionId)}`);
    return unwrapSession(response.data);
  },

  /** Starts the server clock once the candidate has read the instructions. */
  async begin(sessionId: string, options: { cameraReady?: boolean } = {}): Promise<ExamSessionData> {
    const response = await apiClient.post(`/exams/${enc(sessionId)}/begin`, options);
    return unwrapSession(response.data);
  },

  async clock(sessionId: string): Promise<{ serverNow: string; remainingSeconds: number; status: string }> {
    const response = await apiClient.get(`/exams/${enc(sessionId)}/clock`);
    return response.data;
  },

  async saveAnswer(sessionId: string, instanceId: string, value: string, currentIndex: number): Promise<SaveAnswerResponse> {
    const response = await apiClient.patch(`/exams/${enc(sessionId)}/answer`, { instanceId, value, currentIndex });
    return response.data;
  },

  async reportIntegrity(sessionId: string, type: string, message: string): Promise<IntegrityResponse> {
    const response = await apiClient.post(`/exams/${enc(sessionId)}/integrity`, { type, message });
    return response.data;
  },

  async submit(sessionId: string, answers: Array<{ instanceId: string; value: string }>): Promise<ExamSessionData> {
    const response = await apiClient.post(`/exams/${enc(sessionId)}/submit`, { answers });
    return unwrapSession(response.data);
  },

  async requestHint(sessionId: string, instanceId: string, hintLevel: number): Promise<HintResponse> {
    const response = await apiClient.post('/ai/hint', { sessionId, instanceId, hintLevel });
    return response.data;
  },
};
