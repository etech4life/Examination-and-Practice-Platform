import apiClient from './api';
import type { Student, LoginCredentials, RegisterCredentials } from '@/types';

// Storage keys for active student session
const TOKEN_KEY = 'auth_token';
const PROFILE_KEY = 'student_profile';

export const authService = {
  // Call backend API to authenticate student credentials
  async login(credentials: LoginCredentials): Promise<{ token: string; student: Student }> {
    const response = await apiClient.post('/auth/login', {
      registrationNumber: credentials.registrationNumber.trim(),
      password: credentials.password,
    });
    const resData = response.data;
    const token = resData.token || resData.data?.token;
    const student = resData.student || resData.data?.student;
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
    return response.data;
  },

  // Store authentication token and profile in localStorage
  saveSession(token: string, student: Student): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(student));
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

  // Check if token exists in storage
  isAuthenticated(): boolean {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  },

  // Clear session on logout
  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PROFILE_KEY);
  },
};
