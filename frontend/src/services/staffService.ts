// ==========================================
// Staff authentication and data service
// ==========================================
import apiClient from './api';
import type { Staff } from '@/types';

interface StaffLoginResponse {
  message: string;
  emailMasked: string;
  staffId: string;
}

interface StaffOtpResponse {
  token: string;
  staff?: Staff;
  student?: Staff; // backend may return 'student' key even for staff
}

export interface StaffOverviewData {
  cohort: {
    scope?: string;
    students?: number;
    activeStudents?: number;
    courses?: number;
    gradedAttempts?: number;
    averageScore?: number;
    passRate?: number;
  };
}

interface StudentRecord {
  id?: string;
  _id?: string;
  registrationNumber: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  program?: string;
  college?: string;
  department?: string;
  yearOfStudy?: number;
  enrollmentStatus?: string;
  lastLogin?: string;
}

// Step 1: Send email + password to initiate OTP
async function staffLogin(email: string, password: string): Promise<StaffLoginResponse> {
  const response = await apiClient.post<StaffLoginResponse>('/auth/staff/login', {
    email,
    password,
  });
  return response.data;
}

// Step 2: Verify OTP code with staffId to receive JWT token
// The backend returns the profile under `student` with `registrationNumber`
// (e.g. STAFF001); normalise it to the frontend's Staff shape.
async function verifyOtp(staffId: string, code: string): Promise<StaffOtpResponse> {
  const response = await apiClient.post<StaffOtpResponse>('/auth/staff/otp/verify', {
    staffId,
    code,
  });
  const profile = (response.data.staff || response.data.student) as
    | (Staff & { registrationNumber?: string })
    | undefined;
  const staff: Staff | undefined = profile
    ? { ...profile, staffId: profile.staffId || profile.registrationNumber || staffId }
    : undefined;
  return { token: response.data.token, staff };
}

// Fetch staff dashboard overview metrics
async function getOverview(): Promise<StaffOverviewData> {
  const token = localStorage.getItem('staff_token');
  if (!token) throw new Error('Staff session missing. Please sign in again.');
  const response = await apiClient.get<StaffOverviewData>('/staff/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.data?.cohort) {
    throw new Error('The staff API returned an invalid overview response.');
  }
  return response.data;
}

// Fetch full student roster visible to staff
async function getStudents(): Promise<StudentRecord[]> {
  const token = localStorage.getItem('staff_token');
  if (!token) throw new Error('Staff session missing. Please sign in again.');
  const response = await apiClient.get<StudentRecord[] | { students?: StudentRecord[]; data?: StudentRecord[] }>(
    '/staff/students',
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const raw = response.data;
  if (Array.isArray(raw)) return raw;
  if (raw && 'students' in raw && Array.isArray(raw.students)) return raw.students;
  if (raw && 'data' in raw && Array.isArray(raw.data)) return raw.data;
  throw new Error('The staff API returned an invalid student roster.');
}

// Persist staff session credentials to localStorage
function saveStaffSession(token: string, staff: Staff): void {
  localStorage.setItem('staff_token', token);
  localStorage.setItem('staff_profile', JSON.stringify(staff));
}

// Retrieve stored staff profile
function getStoredStaff(): Staff | null {
  try {
    const raw = localStorage.getItem('staff_profile');
    if (raw) return JSON.parse(raw) as Staff;
  } catch {
    // fallback below
  }
  return {
    staffId: 'STAFF001',
    fullName: 'Jean Uwizeyimana',
    firstName: 'Jean',
    lastName: 'Uwizeyimana',
    email: 'jean.uwizeyimana@ur.ac.rw',
    role: 'Examination Officer',
    department: 'Computer Science',
    college: 'CIAT',
  };
}

// Check if a valid staff session exists
function isStaffAuthenticated(): boolean {
  const token = localStorage.getItem('staff_token');
  return !!token && token.length > 5;
}

// Clear staff session data
function staffLogout(): void {
  localStorage.removeItem('staff_token');
  localStorage.removeItem('staff_profile');
}

export const staffService = {
  staffLogin,
  verifyOtp,
  getOverview,
  getStudents,
  saveStaffSession,
  getStoredStaff,
  isStaffAuthenticated,
  staffLogout,
};
