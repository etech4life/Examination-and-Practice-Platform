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

interface OverviewData {
  totalExams: number;
  activeStudents: number;
  scheduledSessions: number;
  integrityAlerts: number;
  recentActivity?: ActivityItem[];
}

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  actor?: string;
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
async function getOverview(): Promise<OverviewData> {
  const token = localStorage.getItem('staff_token');
  const response = await apiClient.get<OverviewData>('/staff/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
}

// Fetch full student roster visible to staff
async function getStudents(): Promise<StudentRecord[]> {
  const token = localStorage.getItem('staff_token');
  const response = await apiClient.get<StudentRecord[] | { students?: StudentRecord[]; data?: StudentRecord[] }>(
    '/staff/students',
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const raw = response.data;
  if (Array.isArray(raw)) return raw;
  if (raw && 'students' in raw && Array.isArray(raw.students)) return raw.students;
  if (raw && 'data' in raw && Array.isArray(raw.data)) return raw.data;
  return [];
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
    return raw ? (JSON.parse(raw) as Staff) : null;
  } catch {
    return null;
  }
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
