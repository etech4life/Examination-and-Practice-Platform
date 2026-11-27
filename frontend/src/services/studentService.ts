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
}

export interface StudentAnalytics {
  totalCompleted?: number;
  totalRemaining?: number;
  averageScore?: number;
  readinessLevel?: string;
  weakTopics?: unknown[];
  stats?: {
    totalCompleted?: number;
    totalRemaining?: number;
    averageScore?: number;
    readinessLevel?: string;
  };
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
  async getCourses(): Promise<CourseItem[]> {
    const response = await apiClient.get('/courses');
    return Array.isArray(response.data) ? response.data : response.data?.courses || response.data?.data || [];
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
        courseCode: paper.moduleCode || 'UR MODULE',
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

  async getAnalytics(): Promise<StudentAnalytics | null> {
    const response = await apiClient.get('/analytics/overview');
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
