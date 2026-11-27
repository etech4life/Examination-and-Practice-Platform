import apiClient from './api';
import type { PastPaperRecord } from './studentService';
import type { QuestionWithAnswer, ExamResult } from '@/types';

export interface BackendExamQuestion {
  instanceId: string;
  type: 'mcq' | 'truefalse' | 'numeric' | 'short' | 'essay';
  prompt: string;
  options?: string[];
  marks?: number;
  topic?: string;
  topicTitle?: string;
}

export interface BackendExamSession {
  id: string;
  durationSeconds?: number;
  remainingSeconds?: number;
  totalQuestions?: number;
  questions?: BackendExamQuestion[];
  answers?: Array<{ instanceId: string; value: string }>;
  currentIndex?: number;
  score?: number;
  maxScore?: number;
  percentage?: number;
  result?: {
    correctCount?: number;
  };
}

function unwrapSession(data: unknown): BackendExamSession {
  if (!data || typeof data !== 'object') {
    throw new Error('The exam API returned an invalid session.');
  }

  const response = data as { session?: BackendExamSession; data?: BackendExamSession };
  const session = response.session || response.data || (data as BackendExamSession);
  if (!session.id) {
    throw new Error('The exam API response is missing the session ID.');
  }
  return session;
}

export function mapBackendQuestions(questions: BackendExamQuestion[]): QuestionWithAnswer[] {
  return questions.map((question, index) => {
    if (!question.instanceId) {
      throw new Error(`The exam API question ${index + 1} is missing its instance ID.`);
    }

    const options = question.options || [];
    return {
      id: question.instanceId,
      number: index + 1,
      text: question.prompt,
      answerType:
        options.length > 0
          ? 'choice'
          : question.type === 'numeric'
            ? 'numeric'
            : 'text',
      options: options.map((text, optionIndex) => ({
        id: text,
        label: String.fromCharCode(65 + optionIndex),
        text,
      })),
      marks: question.marks || 0,
      section: question.topicTitle || question.topic,
    };
  });
}

export const examService = {
  async getPastPapers(): Promise<PastPaperRecord[]> {
    const response = await apiClient.get('/past-papers');
    const papers = Array.isArray(response.data)
      ? response.data
      : response.data?.pastPapers || response.data?.data;
    if (!Array.isArray(papers)) {
      throw new Error('The exam API returned an invalid past-paper list.');
    }
    return papers;
  },

  async getPastPaper(slug: string): Promise<PastPaperRecord> {
    const response = await apiClient.get(`/past-papers/${encodeURIComponent(slug)}`);
    const paper = response.data?.pastPaper || response.data?.data || response.data;
    if (!paper || typeof paper !== 'object') {
      throw new Error('The exam API returned an invalid past paper.');
    }
    return paper as PastPaperRecord;
  },

  async startExamSession(paperSlug: string): Promise<BackendExamSession> {
    const response = await apiClient.post(
      `/past-papers/${encodeURIComponent(paperSlug)}/start`
    );
    return unwrapSession(response.data);
  },

  async beginExamSession(sessionId: string): Promise<void> {
    await apiClient.post(`/exams/${encodeURIComponent(sessionId)}/begin`);
  },

  async getExamSession(sessionId: string): Promise<BackendExamSession> {
    const response = await apiClient.get(`/exams/${encodeURIComponent(sessionId)}`);
    return unwrapSession(response.data);
  },

  async submitAnswer(
    sessionId: string,
    instanceId: string,
    value: string,
    currentIndex: number
  ): Promise<void> {
    await apiClient.patch(`/exams/${encodeURIComponent(sessionId)}/answer`, {
      instanceId,
      value,
      currentIndex,
    });
  },

  async reportIntegrityViolation(
    sessionId: string,
    eventType: string,
    details: string
  ): Promise<void> {
    await apiClient.post(`/exams/${encodeURIComponent(sessionId)}/integrity`, {
      type: eventType,
      message: details,
    });
  },

  async submitExam(
    sessionId: string,
    paperTitle: string,
    answers: Array<{ instanceId: string; value: string }>
  ): Promise<ExamResult> {
    const response = await apiClient.post(
      `/exams/${encodeURIComponent(sessionId)}/submit`,
      { answers }
    );
    const session = unwrapSession(response.data);
    const result = session.result;
    const durationSeconds = session.durationSeconds || 0;
    const remainingSeconds = session.remainingSeconds || 0;

    return {
      id: session.id,
      sessionId: session.id,
      examType: 'past-paper',
      paperTitle,
      score: session.score || 0,
      totalMarks: session.maxScore || 0,
      percentage: session.percentage || 0,
      timeTaken: Math.max(0, durationSeconds - remainingSeconds),
      completedAt: new Date().toISOString(),
      answers: [],
      questionCount: session.totalQuestions || 0,
      correctCount: result?.correctCount,
    };
  },
};
