import apiClient from './api';
import type {
  PastPaper,
  QuestionWithAnswer,
  ExamSession,
  ExamResult,
  ApiResponse,
  PaginatedResponse,
} from '@/types';

export const examService = {
  async getPastPapers(params?: {
    department?: string;
    module?: string;
    year?: number;
    yearOfStudy?: number;
    page?: number;
  }): Promise<PaginatedResponse<PastPaper>> {
    const response = await apiClient.get('/papers', { params });
    return response.data;
  },

  async getPastPaper(id: string): Promise<ApiResponse<PastPaper>> {
    const response = await apiClient.get(`/papers/${id}`);
    return response.data;
  },

  async startExamSession(paperId: string): Promise<ExamSession> {
    const response = await apiClient.post('/exams/start', { paperId });
    return response.data?.session || response.data?.data || response.data;
  },

  async getExamQuestions(sessionId: string): Promise<QuestionWithAnswer[]> {
    const response = await apiClient.get(`/exams/${sessionId}/questions`);
    return Array.isArray(response.data)
      ? response.data
      : response.data?.questions || response.data?.data || [];
  },

  async submitAnswer(sessionId: string, questionId: string, optionId: string): Promise<void> {
    await apiClient.post(`/exams/${sessionId}/answer`, { questionId, optionId });
  },

  async reportIntegrityViolation(
    sessionId: string,
    eventType: string,
    details: string
  ): Promise<void> {
    await apiClient.post(`/exams/${sessionId}/integrity`, { eventType, details });
  },

  async submitExam(sessionId: string): Promise<ExamResult> {
    const response = await apiClient.post(`/exams/${sessionId}/submit`);
    return response.data?.result || response.data?.data || response.data;
  },

  async getResults(params?: { page?: number }): Promise<PaginatedResponse<ExamResult>> {
    const response = await apiClient.get('/results', { params });
    return response.data;
  },

  async getResult(id: string): Promise<ApiResponse<ExamResult>> {
    const response = await apiClient.get(`/results/${id}`);
    return response.data;
  },
};
