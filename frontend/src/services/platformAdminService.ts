// ==========================================
// Platform console (super-admin only)
// ==========================================
// Backed by /api/platform-admin. Uses the staff session (the super-admin signs
// in on the staff page with email + one-time code).
import { staffRequest } from './staffService';
import type { Institution, InstitutionLabels } from './platformService';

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
  contactEmail: string;
  emailDomain: string;
  studentIdPattern: string;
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
  type: 'university' | 'secondary';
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

export const DEFAULT_LABELS_BY_TYPE: Record<'university' | 'secondary', InstitutionLabels> = {
  university: { studentId: 'Registration number', level: 'Year', group: 'Programme', division: 'College' },
  secondary: { studentId: 'Student code', level: 'Senior', group: 'Combination', division: 'Section' },
};

export const DEFAULT_LEVELS_BY_TYPE: Record<'university' | 'secondary', number[]> = {
  university: [1, 2, 3, 4],
  secondary: [1, 2, 3, 4, 5, 6],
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
  const scale = Math.min(1, 512 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const [type, quality] of [['image/png', undefined], ['image/webp', 0.9], ['image/webp', 0.75]] as const) {
    const url = canvas.toDataURL(type, quality);
    if (url.startsWith(`data:${type}`) && Math.ceil((url.length - url.indexOf(',') - 1) * 0.75) <= LOGO_MAX_BYTES) return url;
  }
  throw new Error('The logo is too large even after resizing. Use an image under 200 KB.');
}
