import { DEFAULT_LABELS_BY_TYPE, SCHOOL_TYPE_PROFILES } from '@/services/platformAdminService';
import type { InstitutionLabels, SchoolType } from '@/services/platformService';

// Form state for a school, shared by "Register a school" and "Manage school".

export type Ownership = '' | 'public' | 'private' | 'government-aided';

export interface SchoolDraft {
  name: string;
  shortName: string;
  type: SchoolType;
  ownership: Ownership;
  accreditationRef: string;
  city: string;
  district: string;
  country: string;
  address: string;
  phone: string;
  website: string;
  contactEmail: string;
  emailDomain: string;
  primaryColor: string;
  studentIdHint: string;
  studentIdPattern: string;
  selfSignup: boolean;
  labels: Required<InstitutionLabels>;
  levels: string; // "1, 2, 3, 4"
  periodsPerYear: number;
}

export function draftForType(type: SchoolType, base?: Partial<SchoolDraft>): SchoolDraft {
  const profile = SCHOOL_TYPE_PROFILES[type];
  return {
    name: '',
    shortName: '',
    ownership: '',
    accreditationRef: '',
    city: '',
    district: '',
    country: 'Rwanda',
    address: '',
    phone: '',
    website: '',
    contactEmail: '',
    emailDomain: '',
    primaryColor: '#00618B',
    studentIdHint: '',
    studentIdPattern: '',
    selfSignup: false,
    ...base,
    type,
    labels: { ...profile.labels },
    levels: profile.levels.join(', '),
    periodsPerYear: profile.periodsPerYear,
  };
}

export const EMPTY_DRAFT: SchoolDraft = draftForType('university');

export type DraftErrors = Partial<Record<keyof SchoolDraft | 'code' | 'logo', string>>;

const PHONE = /^\+?[0-9 ()-]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** `creating` also requires what a new school must provide. */
export function validateDraft(draft: SchoolDraft, { creating = false } = {}): DraftErrors {
  const errors: DraftErrors = {};
  if (draft.name.trim().length < 3) errors.name = 'Enter the full name (3 characters or more).';
  if (!draft.shortName.trim()) errors.shortName = 'Enter a short name, e.g. "UR".';
  if (!draft.ownership) errors.ownership = 'Choose who owns the school.';
  if (!/^#[0-9A-Fa-f]{6}$/.test(draft.primaryColor)) errors.primaryColor = 'Use a hex colour like #00618B.';
  if (draft.website && !/^https?:\/\/\S+$/i.test(draft.website.trim())) errors.website = 'Start with https://';
  if (creating || draft.contactEmail) {
    if (!EMAIL.test(draft.contactEmail.trim())) errors.contactEmail = creating && !draft.contactEmail ? 'Enter the school’s office email.' : 'Not a valid email.';
  }
  if (creating || draft.phone) {
    if (!PHONE.test(draft.phone.trim())) errors.phone = 'Enter a phone number, e.g. +250 788 123 456.';
  }
  if (creating && !draft.district.trim()) errors.district = 'Enter the district.';
  if (creating && !draft.city.trim()) errors.city = 'Enter the city or town.';
  if (draft.emailDomain && !/^@?[a-z0-9.-]+\.[a-z]{2,}$/i.test(draft.emailDomain.trim())) errors.emailDomain = 'A domain like school.ac.rw';
  const levels = parseLevels(draft.levels);
  if (!levels) errors.levels = 'Choose at least one level.';
  if (!Number.isInteger(draft.periodsPerYear) || draft.periodsPerYear < 1 || draft.periodsPerYear > 4) errors.periodsPerYear = '1 to 4.';
  if (draft.studentIdPattern) {
    try {
      new RegExp(draft.studentIdPattern);
    } catch {
      errors.studentIdPattern = 'This is not a valid pattern.';
    }
  }
  for (const key of Object.keys(draft.labels) as Array<keyof InstitutionLabels>) {
    if (!String(draft.labels[key] || '').trim()) errors.labels = 'Wording labels cannot be empty.';
  }
  return errors;
}

export function parseLevels(value: string): number[] | null {
  const levels = [...new Set(value.split(',').map((part) => Number(part.trim())).filter((n) => !Number.isNaN(n) && String(n) !== '0'))];
  if (!levels.length || levels.some((n) => !Number.isInteger(n) || n < 1 || n > 6)) return null;
  return levels.sort((a, b) => a - b);
}

export function draftToInput(draft: SchoolDraft) {
  return {
    name: draft.name.trim(),
    shortName: draft.shortName.trim(),
    type: draft.type,
    ownership: draft.ownership,
    accreditationRef: draft.accreditationRef.trim(),
    city: draft.city.trim(),
    district: draft.district.trim(),
    country: draft.country.trim() || 'Rwanda',
    address: draft.address.trim(),
    phone: draft.phone.trim(),
    website: draft.website.trim(),
    contactEmail: draft.contactEmail.trim(),
    emailDomain: draft.emailDomain.trim().replace(/^@/, ''),
    primaryColor: draft.primaryColor,
    studentIdHint: draft.studentIdHint.trim(),
    studentIdPattern: draft.studentIdPattern.trim(),
    selfSignup: draft.selfSignup,
    labels: draft.labels,
    levels: parseLevels(draft.levels) || [],
    periodsPerYear: draft.periodsPerYear,
  };
}

/** Draft from a school record returned by the API. */
export function draftFromSchool(school: {
  name: string;
  shortName: string;
  type: SchoolType;
  ownership?: Ownership;
  accreditationRef?: string;
  city?: string;
  district?: string;
  country?: string;
  address?: string;
  phone?: string;
  website?: string;
  contactEmail?: string;
  emailDomain?: string;
  primaryColor: string;
  studentIdHint?: string;
  studentIdPattern?: string;
  selfSignup?: boolean;
  labels: InstitutionLabels;
  levels: number[];
  periodsPerYear?: number;
}): SchoolDraft {
  const type = SCHOOL_TYPE_PROFILES[school.type] ? school.type : 'university';
  return {
    name: school.name,
    shortName: school.shortName,
    type,
    ownership: school.ownership || '',
    accreditationRef: school.accreditationRef || '',
    city: school.city || '',
    district: school.district || '',
    country: school.country || 'Rwanda',
    address: school.address || '',
    phone: school.phone || '',
    website: school.website || '',
    contactEmail: school.contactEmail || '',
    emailDomain: school.emailDomain || '',
    primaryColor: school.primaryColor || '#00618B',
    studentIdHint: school.studentIdHint || '',
    studentIdPattern: school.studentIdPattern || '',
    selfSignup: Boolean(school.selfSignup),
    labels: { ...DEFAULT_LABELS_BY_TYPE[type], ...school.labels } as Required<InstitutionLabels>,
    levels: (school.levels || []).join(', '),
    periodsPerYear: school.periodsPerYear || SCHOOL_TYPE_PROFILES[type].periodsPerYear,
  };
}
