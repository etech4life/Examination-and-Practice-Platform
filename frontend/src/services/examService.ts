// ==========================================
// Exam / practice service
// ==========================================
import apiClient from './api';
import type {
  PastPaper,
  Question,
  ExamSession,
  ExamResult,
  ApiResponse,
  PaginatedResponse,
} from '@/types';

export const examService = {
  // --- Past Papers ---
  async getPastPapers(params?: {
    department?: string;
    module?: string;
    year?: number;
    page?: number;
  }): Promise<PaginatedResponse<PastPaper>> {
    const response = await apiClient.get('/papers', { params });
    return response.data;
  },

  async getPastPaper(id: string): Promise<ApiResponse<PastPaper>> {
    const response = await apiClient.get(`/papers/${id}`);
    return response.data;
  },

  // --- Exam Sessions ---
  async startExamSession(paperId: string): Promise<ApiResponse<ExamSession>> {
    const response = await apiClient.post('/exams/start', { paperId });
    return response.data;
  },

  async startMifotraSession(language: string): Promise<ApiResponse<ExamSession>> {
    const response = await apiClient.post('/exams/mifotra/start', { language });
    return response.data;
  },

  async getExamQuestions(sessionId: string): Promise<ApiResponse<Question[]>> {
    const response = await apiClient.get(`/exams/${sessionId}/questions`);
    return response.data;
  },

  async submitAnswer(sessionId: string, questionId: string, optionId: string): Promise<void> {
    await apiClient.post(`/exams/${sessionId}/answer`, { questionId, optionId });
  },

  async submitExam(sessionId: string): Promise<ApiResponse<ExamResult>> {
    const response = await apiClient.post(`/exams/${sessionId}/submit`);
    return response.data;
  },

  // --- Results ---
  async getResults(params?: { page?: number }): Promise<PaginatedResponse<ExamResult>> {
    const response = await apiClient.get('/results', { params });
    return response.data;
  },

  async getResult(id: string): Promise<ApiResponse<ExamResult>> {
    const response = await apiClient.get(`/results/${id}`);
    return response.data;
  },
};
