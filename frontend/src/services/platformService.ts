// ==========================================
// Platform brand and partner schools
// ==========================================
// The platform serves many schools (universities and secondary schools).
// Its own name is a single setting (APP_NAME on the server, VITE_APP_NAME as
// the build-time default) so it can be renamed without touching the UI.
import apiClient from './api';

export interface InstitutionLabels {
  studentId: string; // "Registration number", "Student code"...
  level: string; // "Year", "Senior"
  group: string; // "Programme", "Combination"
  division: string; // "College", "Faculty", "Section"
  period?: string; // "Semester" or "Term"
}

export type SchoolType = 'university' | 'tvet' | 'secondary';

export interface Institution {
  id: string;
  code: string;
  name: string;
  shortName: string;
  type: SchoolType;
  country?: string;
  city?: string;
  logo: string;
  primaryColor: string;
  website?: string;
  labels: InstitutionLabels;
  levels: number[];
  periodsPerYear?: number;
  studentIdHint: string;
  studentIdPattern?: string;
  /** Learners can create an account; a school admin approves it. */
  selfSignup?: boolean;
}

export interface SignupProgram {
  name: string;
  levels: number[];
}

export interface PlatformBrand {
  name: string;
  tagline: string;
  url: string;
  supportEmail: string;
  defaultInstitution: string;
}

export const DEFAULT_BRAND: PlatformBrand = {
  name: import.meta.env.VITE_APP_NAME || 'Isuzuma',
  tagline: 'Digital exam preparation for universities and secondary schools',
  url: '',
  supportEmail: '',
  defaultInstitution: 'UR',
};

export const DEFAULT_LABELS: InstitutionLabels = {
  studentId: 'Registration number',
  level: 'Year',
  group: 'Programme',
  division: 'College',
  period: 'Semester',
};

const ACTIVE_KEY = 'active_institution'; // the signed-in student's school
const PREFERRED_KEY = 'preferred_school'; // last school picked on this device
const BRAND_KEY = 'platform_brand';
export const INSTITUTION_EVENT = 'institution-change';

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable (private mode): the app still works for this visit.
  }
}

let brandRequest: Promise<PlatformBrand> | null = null;
let schoolsRequest: Promise<Institution[]> | null = null;

export const platformService = {
  /** Last known brand, instantly (no request). */
  cachedBrand(): PlatformBrand {
    return { ...DEFAULT_BRAND, ...(readJson<PlatformBrand>(BRAND_KEY) || {}) };
  },

  /** Brand from the server, fetched once per page load. */
  getBrand(): Promise<PlatformBrand> {
    if (!brandRequest) {
      brandRequest = apiClient
        .get('/platform')
        .then((response) => {
          const brand = { ...DEFAULT_BRAND, ...response.data } as PlatformBrand;
          writeJson(BRAND_KEY, brand);
          return brand;
        })
        .catch(() => {
          brandRequest = null;
          return platformService.cachedBrand();
        });
    }
    return brandRequest;
  },

  /** Active schools for the sign-in picker. */
  listInstitutions(refresh = false): Promise<Institution[]> {
    if (!schoolsRequest || refresh) {
      schoolsRequest = apiClient
        .get('/institutions')
        .then((response) => (response.data?.institutions || []) as Institution[])
        .catch((error) => {
          schoolsRequest = null;
          throw error;
        });
    }
    return schoolsRequest;
  },

  /** Programmes and levels offered, for the sign-up form. */
  async listSignupPrograms(code: string): Promise<SignupProgram[]> {
    const response = await apiClient.get(`/institutions/${encodeURIComponent(code)}/programs`);
    return (response.data?.programs || []) as SignupProgram[];
  },

  getActiveInstitution(): Institution | null {
    return readJson<Institution>(ACTIVE_KEY);
  },

  setActiveInstitution(institution: Institution | null) {
    writeJson(ACTIVE_KEY, institution);
    window.dispatchEvent(new Event(INSTITUTION_EVENT));
  },

  getPreferredSchoolCode(): string {
    return readJson<string>(PREFERRED_KEY) || '';
  },

  setPreferredSchoolCode(code: string | null) {
    writeJson(PREFERRED_KEY, code);
  },
};

// ---------- wording helpers ----------

export function labelsOf(institution?: Institution | null): InstitutionLabels {
  return { ...DEFAULT_LABELS, ...(institution?.labels || {}) };
}

/** "Year 4" at a university, "Senior 5" at a secondary school. */
export function levelName(institution: Institution | null | undefined, level?: number | string | null): string {
  const label = labelsOf(institution).level;
  return level === undefined || level === null || level === '' ? label : `${label} ${level}`;
}

/** Client-side format check mirroring the server (registryService.assertFormat). */
export function studentIdFormatOk(institution: Institution | null | undefined, value: string): boolean {
  if (!value) return false;
  if (institution?.studentIdPattern) {
    try {
      return new RegExp(institution.studentIdPattern).test(value);
    } catch {
      return true;
    }
  }
  return /^[A-Z0-9/-]{3,24}$/.test(value);
}

export function normalizeStudentId(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

export function schoolTypeName(type?: string): string {
  return type === 'secondary' ? 'Secondary school' : type === 'tvet' ? 'TVET / Polytechnic' : 'University';
}

/** "Semester I" at a university, "Term 2" at a secondary school. */
export function periodName(institution: Institution | null | undefined, period?: string | number | null): string {
  const label = institution?.labels?.period || (institution?.type === 'secondary' ? 'Term' : 'Semester');
  return period === undefined || period === null || period === '' ? label : `${label} ${period}`;
}

// ---------- colour helpers ----------

const FALLBACK_ACCENT = '#0E7FB5';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The school's brand colour, darkened just enough that white text on it meets
 * WCAG AA (4.5:1). Falls back to the platform blue for missing/invalid values.
 */
export function accentColor(institution?: Pick<Institution, 'primaryColor'> | null): string {
  const raw = institution?.primaryColor || '';
  if (!/^#[0-9a-f]{6}$/i.test(raw)) return FALLBACK_ACCENT;
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(raw.slice(i, i + 2), 16));
  let hex = raw;
  for (let step = 0; step < 20 && 1.05 / (luminance(hex) + 0.05) < 4.5; step += 1) {
    [r, g, b] = [r, g, b].map((c) => Math.round(c * 0.9));
    hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  }
  return hex;
}

export function initialsOf(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const meaningful = words.filter((word) => !/^(of|the|and|de|du|la)$/i.test(word));
  return (meaningful.length ? meaningful : words)
    .slice(0, 3)
    .map((word) => word[0].toUpperCase())
    .join('');
}
