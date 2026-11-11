import apiClient from './api';

export interface CourseItem {
  _id?: string;
  id?: string;
  code: string;
  title: string;
  department?: string;
  yearOfStudy?: number;
  level?: string;
  assessmentsCount?: number;
  completedCount?: number;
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

export interface StudentFilterParams {
  yearOfStudy?: number;
  level?: string;
  department?: string;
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
}

export interface StudentAnalytics {
  totalCompleted: number;
  totalRemaining: number;
  averageScore: number;
  readinessLevel: string;
  weakTopics: string[];
}

export interface CertificateEligibility {
  isEligible: boolean;
  completionRate: number;
  averageScore: number;
  requiredScore: number;
  verificationCode?: string;
  issuedAt?: string;
}

export const studentService = {
  async getCourses(params?: StudentFilterParams): Promise<CourseItem[]> {
    const response = await apiClient.get('/courses', { params });
    return Array.isArray(response.data) ? response.data : response.data?.courses || response.data?.data || [];
  },

  async getPastPapers(params?: StudentFilterParams): Promise<PendingExamItem[]> {
    const response = await apiClient.get('/past-papers', { params });
    return Array.isArray(response.data) ? response.data : response.data?.pastPapers || response.data?.data || [];
  },

  async getAnalytics(): Promise<StudentAnalytics | null> {
    const response = await apiClient.get('/analytics');
    return response.data?.data || response.data || null;
  },

  async getCertificateEligibility(): Promise<CertificateEligibility | null> {
    const response = await apiClient.get('/credentials/eligibility');
    return response.data?.data || response.data || null;
  },

  async uploadProfilePicture(file: File): Promise<{ profilePicture: string }> {
    const formData = new FormData();
    formData.append('profilePicture', file);
    const response = await apiClient.post('/students/profile-picture', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const resData = response.data;
    const url =
      resData?.profilePicture ||
      resData?.data?.profilePicture ||
      resData?.url ||
      resData?.data?.url ||
      '';
    return { profilePicture: url };
  },
};
