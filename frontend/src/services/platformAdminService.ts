// ==========================================
// Platform console (super-admin only)
// ==========================================
// Backed by /api/platform-admin. Uses the staff session (the super-admin signs
// in on the staff page with email + one-time code).
import { staffRequest } from './staffService';
import type { Institution, InstitutionLabels, SchoolType } from './platformService';

export interface SchoolCounts {
  students: number;
  lecturers: number;
  admins: number;
  modules: number;
  gradedAttempts: number;
  certificates: number;
  lastActivityAt: string | null;
}

export interface ManagedSchool extends Institution {
  status: 'active' | 'suspended';
  typeName?: string;
  ownership: '' | 'public' | 'private' | 'government-aided';
  accreditationRef: string;
  district: string;
  address: string;
  phone: string;
  contactEmail: string;
  emailDomain: string;
  studentIdPattern: string;
  selfSignup?: boolean;
  hasRegistryApi: boolean;
  createdAt: string;
  updatedAt: string;
  counts: SchoolCounts;
}

export interface PlatformTotals {
  schools: number;
  active: number;
  suspended: number;
  universities: number;
  tvet: number;
  secondary: number;
  students: number;
  staff: number;
  gradedAttempts: number;
  certificates: number;
}

export interface SchoolStaff {
  id: string;
  staffNumber: string;
  fullName: string;
  email: string;
  role: 'admin' | 'lecturer';
  department: string;
  enrollmentStatus: string;
  lastLoginAt: string | null;
}

export interface SchoolInput {
  name: string;
  shortName: string;
  type: SchoolType;
  ownership?: '' | 'public' | 'private' | 'government-aided';
  accreditationRef?: string;
  district?: string;
  address?: string;
  phone?: string;
  periodsPerYear?: number;
  city?: string;
  country?: string;
  website?: string;
  contactEmail?: string;
  emailDomain?: string;
  primaryColor?: string;
  labels?: Partial<InstitutionLabels>;
  levels?: number[];
  studentIdPattern?: string;
  studentIdHint?: string;
  selfSignup?: boolean;
  status?: 'active' | 'suspended';
}

export interface AdminInput {
  fullName: string;
  email: string;
  password: string;
  staffNumber?: string;
  department?: string;
}

export const platformAdminService = {
  async overview(): Promise<PlatformTotals> {
    const data = await staffRequest<{ totals: PlatformTotals }>({ method: 'GET', url: '/platform-admin/overview' });
    return data.totals;
  },

  async listSchools(): Promise<ManagedSchool[]> {
    const data = await staffRequest<{ institutions: ManagedSchool[] }>({ method: 'GET', url: '/platform-admin/institutions' });
    return data.institutions || [];
  },

  createSchool(input: SchoolInput & { code: string; logo?: string; admin: AdminInput }) {
    return staffRequest<{ institution: ManagedSchool; admin: SchoolStaff; message: string }>({
      method: 'POST',
      url: '/platform-admin/institutions',
      data: input,
    });
  },

  updateSchool(id: string, patch: Partial<SchoolInput>) {
    return staffRequest<{ institution: ManagedSchool; message: string }>({
      method: 'PATCH',
      url: `/platform-admin/institutions/${id}`,
      data: patch,
    });
  },

  uploadLogo(id: string, image: string) {
    return staffRequest<{ logo: string; message: string }>({ method: 'PUT', url: `/platform-admin/institutions/${id}/logo`, data: { image } });
  },

  removeLogo(id: string) {
    return staffRequest<{ logo: string; message: string }>({ method: 'DELETE', url: `/platform-admin/institutions/${id}/logo` });
  },

  async listStaff(id: string): Promise<SchoolStaff[]> {
    const data = await staffRequest<{ staff: SchoolStaff[] }>({ method: 'GET', url: `/platform-admin/institutions/${id}/staff` });
    return data.staff || [];
  },

  addAdmin(id: string, input: AdminInput) {
    return staffRequest<{ admin: SchoolStaff; message: string }>({ method: 'POST', url: `/platform-admin/institutions/${id}/admins`, data: input });
  },
};

/**
 * Each kind of school has its own structure: wording, levels, how the year is
 * divided and which official reference identifies it. Mirrors the server.
 */
export interface SchoolTypeProfile {
  type: SchoolType;
  name: string;
  description: string;
  examples: string;
  labels: Required<InstitutionLabels>;
  levels: number[];
  periodsPerYear: number;
  /** Quick level presets, e.g. O-level / A-level. */
  levelPresets: Array<{ label: string; levels: number[] }>;
  accreditation: { label: string; placeholder: string; hint: string };
  studentIdPlaceholder: string;
  groupExamples: string;
  divisionExamples: string;
}

export const SCHOOL_TYPE_PROFILES: Record<SchoolType, SchoolTypeProfile> = {
  university: {
    type: 'university',
    name: 'University',
    description: 'Degree programmes by year of study and semester.',
    examples: 'UR, ULK, AUCA, INES',
    labels: { studentId: 'Registration number', level: 'Year', group: 'Programme', division: 'College', period: 'Semester' },
    levels: [1, 2, 3, 4],
    periodsPerYear: 2,
    levelPresets: [
      { label: '3-year degree', levels: [1, 2, 3] },
      { label: '4-year degree', levels: [1, 2, 3, 4] },
      { label: '5–6 years (medicine)', levels: [1, 2, 3, 4, 5, 6] },
    ],
    accreditation: { label: 'HEC accreditation reference', placeholder: 'e.g. HEC/ACC/2019/014', hint: 'From the Higher Education Council.' },
    studentIdPlaceholder: 'e.g. 9 digits, e.g. 223452022',
    groupExamples: 'BSc Software Engineering, BBA Finance',
    divisionExamples: 'College, Faculty or School',
  },
  tvet: {
    type: 'tvet',
    name: 'TVET / Polytechnic',
    description: 'Technical colleges and polytechnics: trades and diplomas by year.',
    examples: 'RP-IPRC Kigali, TSS schools',
    labels: { studentId: 'Registration number', level: 'Year', group: 'Trade', division: 'Department', period: 'Semester' },
    levels: [1, 2, 3],
    periodsPerYear: 2,
    levelPresets: [
      { label: 'Diploma (3 years)', levels: [1, 2, 3] },
      { label: 'Certificate (1–2 years)', levels: [1, 2] },
    ],
    accreditation: { label: 'RTB accreditation reference', placeholder: 'e.g. RTB/ACC/2021/102', hint: 'From the Rwanda TVET Board.' },
    studentIdPlaceholder: 'e.g. 21RP04512',
    groupExamples: 'Electrical Technology, Software Development',
    divisionExamples: 'Department or Sector',
  },
  secondary: {
    type: 'secondary',
    name: 'Secondary school',
    description: 'Senior 1–6 by term, with A-level combinations.',
    examples: 'Lycée, GS, ES schools',
    labels: { studentId: 'Student code', level: 'Senior', group: 'Combination', division: 'Section', period: 'Term' },
    levels: [1, 2, 3, 4, 5, 6],
    periodsPerYear: 3,
    levelPresets: [
      { label: 'O-level (S1–S3)', levels: [1, 2, 3] },
      { label: 'A-level (S4–S6)', levels: [4, 5, 6] },
      { label: 'Both (S1–S6)', levels: [1, 2, 3, 4, 5, 6] },
    ],
    accreditation: { label: 'MINEDUC school code', placeholder: 'e.g. 110204', hint: 'The school’s code in the national school registry.' },
    studentIdPlaceholder: 'e.g. SDMS code, e.g. 1102040012',
    groupExamples: 'PCM, MEG, HEG',
    divisionExamples: 'Section or Stream',
  },
};

export const OWNERSHIP_OPTIONS: Array<{ value: 'public' | 'private' | 'government-aided'; label: string }> = [
  { value: 'public', label: 'Public' },
  { value: 'government-aided', label: 'Government-aided' },
  { value: 'private', label: 'Private' },
];

export const DEFAULT_LABELS_BY_TYPE: Record<SchoolType, Required<InstitutionLabels>> = {
  university: SCHOOL_TYPE_PROFILES.university.labels,
  tvet: SCHOOL_TYPE_PROFILES.tvet.labels,
  secondary: SCHOOL_TYPE_PROFILES.secondary.labels,
};

export const DEFAULT_LEVELS_BY_TYPE: Record<SchoolType, number[]> = {
  university: SCHOOL_TYPE_PROFILES.university.levels,
  tvet: SCHOOL_TYPE_PROFILES.tvet.levels,
  secondary: SCHOOL_TYPE_PROFILES.secondary.levels,
};

const LOGO_MAX_BYTES = 200 * 1024;

/**
 * Reads an image file as a data URL the API accepts (JPG/PNG/WebP, 200 KB max).
 * Large images are scaled down to 512 px on a canvas first.
 */
export async function logoFromFile(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPG or WebP image.');
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
  if (file.size <= LOGO_MAX_BYTES) return original;

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('That file is not a valid image.'));
    img.src = original;
  });
  // Keep as many pixels as the size limit allows: the logo is printed on
  // certificates, where 1024 px gives well over 300 dpi.
  for (const edge of [1024, 768, 512]) {
    const scale = Math.min(1, edge / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const [type, quality] of [['image/png', undefined], ['image/webp', 0.92], ['image/webp', 0.8]] as const) {
      const url = canvas.toDataURL(type, quality);
      if (url.startsWith(`data:${type}`) && Math.ceil((url.length - url.indexOf(',') - 1) * 0.75) <= LOGO_MAX_BYTES) return url;
    }
  }
  throw new Error('The logo is too large even after resizing. Use an image under 200 KB.');
}
