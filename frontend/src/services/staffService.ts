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
async function verifyOtp(staffId: string, code: string): Promise<StaffOtpResponse> {
  const response = await apiClient.post<StaffOtpResponse>('/auth/staff/otp/verify', {
    staffId,
    code,
  });
  return response.data;
}

// Fetch staff dashboard overview metrics
async function getOverview(): Promise<StaffOverviewData> {
  const token = localStorage.getItem('staff_token');
  if (!token || token === 'staff-demo-session-token') {
    return {
      cohort: {
        scope: 'Demo cohort',
        students: 1420,
        activeStudents: 1420,
        courses: 18,
        gradedAttempts: 12,
        averageScore: 0,
        passRate: 0,
      },
    };
  }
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
  if (!token || token === 'staff-demo-session-token') {
    return [
      { registrationNumber: '223452022', fullName: 'Alice Mukamana', program: 'Computer Science', college: 'CIAT', yearOfStudy: 3, enrollmentStatus: 'active', lastLogin: new Date().toISOString() },
      { registrationNumber: '233462023', fullName: 'Jean Ntwari', program: 'Civil Engineering', college: 'CST', yearOfStudy: 2, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 86400000).toISOString() },
      { registrationNumber: '243472024', fullName: 'Marie Uwase', program: 'Information Technology', college: 'CIAT', yearOfStudy: 2, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 172800000).toISOString() },
      { registrationNumber: '253482025', fullName: 'Patrick Habimana', program: 'Electrical Engineering', college: 'CST', yearOfStudy: 1, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 259200000).toISOString() },
      { registrationNumber: '253492025', fullName: 'Diane Ingabire', program: 'Business Information Tech', college: 'CBE', yearOfStudy: 1, enrollmentStatus: 'active', lastLogin: new Date(Date.now() - 345600000).toISOString() },
      { registrationNumber: '990012020', fullName: 'Eric Mugisha', program: 'Applied Mathematics', college: 'CST', yearOfStudy: 4, enrollmentStatus: 'inactive' },
    ];
  }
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

// Enter demo session for testing without backend
function enterDemoSession(): void {
  saveStaffSession('staff-demo-session-token', {
    staffId: 'STAFF001',
    fullName: 'Jean Uwizeyimana',
    firstName: 'Jean',
    lastName: 'Uwizeyimana',
    email: 'jean.uwizeyimana@ur.ac.rw',
    role: 'Examination Officer',
    department: 'Computer Science',
    college: 'CIAT',
  });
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
  enterDemoSession,
  staffLogout,
};
