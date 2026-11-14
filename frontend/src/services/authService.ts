import apiClient from './api';
import type { Student, LoginCredentials, RegisterCredentials } from '@/types';

// Storage keys for active student session
const TOKEN_KEY = 'auth_token';
const PROFILE_KEY = 'student_profile';

export const authService = {
  // Call backend API to authenticate student credentials
  async login(credentials: LoginCredentials): Promise<{ token: string; student: Student }> {
    const cleanReg = credentials.registrationNumber.trim();
    const payload = {
      registrationNumber: cleanReg,
      password: credentials.password,
    };

    // The backend uses /auth/verify for student authentication, with /auth/login as fallback
    let response;
    try {
      response = await apiClient.post('/auth/verify', payload);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        response = await apiClient.post('/auth/login', payload);
      } else {
        throw err;
      }
    }

    const resData = response.data;
    const token = resData.token || resData.data?.token;
    const rawStudent = resData.student || resData.data?.student;
    const student: Student = rawStudent
      ? {
          ...rawStudent,
          isActive:
            rawStudent.enrollmentStatus !== undefined
              ? rawStudent.enrollmentStatus === 'active'
              : rawStudent.isActive !== false,
        }
      : rawStudent;

    return { token, student };
  },

  // Call backend API to register a new student account (UR API verifies student profile)
  async register(credentials: RegisterCredentials): Promise<{ token: string; student: Student }> {
    const response = await apiClient.post('/auth/register', {
      registrationNumber: credentials.registrationNumber.trim(),
      email: credentials.email.trim(),
      password: credentials.password,
    });
    const resData = response.data;
    const token = resData.token || resData.data?.token;
    const student = resData.student || resData.data?.student;
    return { token, student };
  },

  // Retrieve current student profile from backend using the Bearer token
  async getProfile(): Promise<Student> {
    const response = await apiClient.get('/auth/me');
    const resData = response.data;
    return resData?.student || resData?.data || resData;
  },

  // Request a 6-character password reset OTP sent to the student's university email
  async requestPasswordResetOtp(email: string): Promise<{ message?: string }> {
    const response = await apiClient.post('/auth/forgot-password', {
      email: email.trim(),
    });
    return response.data;
  },

  // Verify the 6-character OTP before setting a new password
  async verifyPasswordResetOtp(
    email: string,
    otp: string
  ): Promise<{ resetToken?: string; message?: string }> {
    const response = await apiClient.post('/auth/verify-otp', {
      email: email.trim(),
      otp: otp.trim(),
    });
    const resData = response.data;
    return {
      resetToken: resData?.resetToken || resData?.data?.resetToken,
      message: resData?.message,
    };
  },

  // Reset account password using verified email, 6-character OTP, and new password
  async resetPasswordWithOtp(payload: {
    email: string;
    otp: string;
    newPassword: string;
    resetToken?: string;
  }): Promise<{ message?: string }> {
    const response = await apiClient.post('/auth/reset-password', {
      email: payload.email.trim(),
      otp: payload.otp.trim(),
      newPassword: payload.newPassword,
      ...(payload.resetToken ? { resetToken: payload.resetToken } : {}),
    });
    return response.data;
  },

  // Change password for an authenticated student inside Profile settings
  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message?: string }> {
    const response = await apiClient.post('/auth/change-password', {
      currentPassword: payload.currentPassword,
      newPassword: payload.newPassword,
    });
    return response.data;
  },

  // Update cached profile picture URL across header and dashboard
  updateProfilePicture(profilePictureUrl: string): void {
    const existing = this.getStoredStudent();
    if (!existing) return;
    const updated: Student = { ...existing, profilePicture: profilePictureUrl };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('auth-change'));
  },

  // Store authentication token and profile in localStorage
  saveSession(token: string, student: Student): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(student));
    window.dispatchEvent(new Event('auth-change'));
  },

  // Retrieve locally cached student profile
  getStoredStudent(): Student | null {
    const data = localStorage.getItem(PROFILE_KEY);
    if (!data) return null;
    try {
      return JSON.parse(data) as Student;
    } catch {
      return null;
    }
  },

  // Get formatted full name for display
  getStudentDisplayName(student: Student | null): string {
    if (!student) return 'Student';
    if (student.fullName && student.fullName.trim()) return student.fullName.trim();
    const parts = [student.firstName, student.lastName].filter(Boolean);
    if (parts.length > 0) return parts.join(' ');
    return student.registrationNumber || 'Student';
  },

  // Check if token exists in storage
  isAuthenticated(): boolean {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  },

  // Clear session on logout
  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PROFILE_KEY);
    window.dispatchEvent(new Event('auth-change'));
  },

  // Enter student workspace directly when backend authentication is unavailable
  enterWorkspace(registrationNumber?: string): void {
    const reg = registrationNumber?.trim() || '221000123';
    const studentProfile: Student = {
      id: 'ur-workspace-student',
      registrationNumber: reg,
      fullName: 'UR Student',
      firstName: 'UR',
      lastName: 'Student',
      email: `${reg.toLowerCase()}@ur.ac.rw`,
      college: 'College of Science and Technology (CST)',
      department: 'Computer Science',
      yearOfStudy: 2,
      academicYear: 2,
      isActive: true,
    };
    this.saveSession('local-workspace-session', studentProfile);
  },
};
