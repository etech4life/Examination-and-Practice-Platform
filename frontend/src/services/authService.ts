import apiClient from './api';
import type { Student, LoginCredentials, RegisterCredentials } from '@/types';
import { platformService, type Institution } from './platformService';

// Storage keys for active student session
const TOKEN_KEY = 'auth_token';
const PROFILE_KEY = 'student_profile';

function normalizeStudent(student: Student): Student {
  return {
    ...student,
    isActive:
      student.enrollmentStatus !== undefined
        ? student.enrollmentStatus === 'active'
        : student.isActive !== false,
  };
}

export const authService = {
  // Call backend API to authenticate student credentials
  async login(credentials: LoginCredentials): Promise<{ token: string; student: Student; institution: Institution | null }> {
    const cleanReg = credentials.registrationNumber.trim();
    const payload = {
      institutionCode: credentials.institutionCode,
      registrationNumber: cleanReg,
      password: credentials.password,
    };

    const response = await apiClient.post('/auth/verify', payload);

    const resData = response.data;
    const token = resData.token || resData.data?.token;
    const rawStudent = resData.student || resData.data?.student;
    if (typeof token !== 'string' || !rawStudent) {
      throw new Error('The authentication API returned an invalid login response.');
    }

    return { token, student: normalizeStudent(rawStudent), institution: (resData.institution as Institution) || null };
  },

  /** Self sign-up: creates a pending account that a school admin approves. */
  async signup(input: {
    institutionCode: string;
    fullName: string;
    email: string;
    phone?: string;
    program: string;
    yearOfStudy: number;
    password: string;
    registrationNumber?: string;
  }): Promise<{ registrationNumber: string; message: string }> {
    const response = await apiClient.post('/auth/signup', input);
    return response.data;
  },

  // Call backend API to register a new student account (the school registry verifies the profile)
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
    const rawStudent = resData?.student || resData?.data?.student || resData?.data || resData;
    if (!rawStudent || typeof rawStudent !== 'object') {
      throw new Error('The authentication API returned an invalid profile response.');
    }
    const student = normalizeStudent({
      ...rawStudent,
      profilePicture: rawStudent.profilePicture || undefined,
    });
    // Keep the cached copy (navbar, header avatar) in step with the server.
    if (localStorage.getItem(TOKEN_KEY)) {
      if (resData?.institution) platformService.setActiveInstitution(resData.institution as Institution);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(student));
      window.dispatchEvent(new Event('auth-change'));
    }
    return student;
  },

  // POST /auth/logout bumps the account's token version on the server, which
  // ends this session and any other one for the same registration number.
  async signOutEverywhere(): Promise<void> {
    const token = localStorage.getItem(TOKEN_KEY);
    try {
      if (token) {
        await apiClient.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } });
      }
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(PROFILE_KEY);
      platformService.setActiveInstitution(null);
      window.dispatchEvent(new Event('auth-change'));
    }
  },

  // Request a 6-digit password reset code sent to the student's school email
  async requestPasswordResetOtp(email: string): Promise<{ message?: string }> {
    const response = await apiClient.post('/auth/forgot-password', {
      email: email.trim(),
    });
    return response.data;
  },

  // Verify the 6-digit code before setting a new password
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

  // Reset account password using verified email, 6-digit code, and new password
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
  saveSession(token: string, student: Student, institution?: Institution | null): void {
    if (institution !== undefined) platformService.setActiveInstitution(institution);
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
    const token = localStorage.getItem(TOKEN_KEY);
    // 'local-workspace-session' was an offline preview token from an older build.
    return Boolean(token) && token !== 'local-workspace-session';
  },

  // Clear session on logout
  logout(): void {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      // Best effort: tell the server so the token cannot be reused.
      apiClient
        .post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } })
        .catch(() => undefined);
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PROFILE_KEY);
    platformService.setActiveInstitution(null);
    window.dispatchEvent(new Event('auth-change'));
  },
};
