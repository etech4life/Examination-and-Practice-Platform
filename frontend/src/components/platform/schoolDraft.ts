import { DEFAULT_LABELS_BY_TYPE } from '@/services/platformAdminService';
import type { InstitutionLabels } from '@/services/platformService';

// Form state for a school, shared by "Register a school" and "Manage school".

export interface SchoolDraft {
  name: string;
  shortName: string;
  type: 'university' | 'secondary';
  city: string;
  country: string;
  website: string;
  contactEmail: string;
  primaryColor: string;
  studentIdHint: string;
  studentIdPattern: string;
  labels: InstitutionLabels;
  levels: string; // "1, 2, 3, 4"
}

export const EMPTY_DRAFT: SchoolDraft = {
  name: '',
  shortName: '',
  type: 'university',
  city: '',
  country: 'Rwanda',
  website: '',
  contactEmail: '',
  primaryColor: '#00618B',
  studentIdHint: '',
  studentIdPattern: '',
  labels: { ...DEFAULT_LABELS_BY_TYPE.university },
  levels: '1, 2, 3, 4',
};

export type DraftErrors = Partial<Record<keyof SchoolDraft | 'code' | 'logo', string>>;

export function validateDraft(draft: SchoolDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (draft.name.trim().length < 3) errors.name = 'Enter the full name (3 characters or more).';
  if (!draft.shortName.trim()) errors.shortName = 'Enter a short name, e.g. "UR".';
  if (!/^#[0-9A-Fa-f]{6}$/.test(draft.primaryColor)) errors.primaryColor = 'Use a hex colour like #00618B.';
  if (draft.website && !/^https?:\/\/\S+$/i.test(draft.website.trim())) errors.website = 'Start with https://';
  if (draft.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.contactEmail.trim())) errors.contactEmail = 'Not a valid email.';
  const levels = parseLevels(draft.levels);
  if (!levels) errors.levels = 'Whole numbers from 1 to 6, separated by commas.';
  if (draft.studentIdPattern) {
    try {
      new RegExp(draft.studentIdPattern);
    } catch {
      errors.studentIdPattern = 'This is not a valid pattern.';
    }
  }
  for (const key of Object.keys(draft.labels) as Array<keyof InstitutionLabels>) {
    if (!draft.labels[key].trim()) errors.labels = 'Wording labels cannot be empty.';
  }
  return errors;
}

export function parseLevels(value: string): number[] | null {
  const levels = [...new Set(value.split(',').map((part) => Number(part.trim())).filter((n) => !Number.isNaN(n)))];
  if (!levels.length || levels.some((n) => !Number.isInteger(n) || n < 1 || n > 6)) return null;
  return levels.sort((a, b) => a - b);
}

export function draftToInput(draft: SchoolDraft) {
  return {
    name: draft.name.trim(),
    shortName: draft.shortName.trim(),
    type: draft.type,
    city: draft.city.trim(),
    country: draft.country.trim() || 'Rwanda',
    website: draft.website.trim(),
    contactEmail: draft.contactEmail.trim(),
    primaryColor: draft.primaryColor,
    studentIdHint: draft.studentIdHint.trim(),
    studentIdPattern: draft.studentIdPattern.trim(),
    labels: draft.labels,
    levels: parseLevels(draft.levels) || [],
  };
}

/** Draft from a school record returned by the API. */
export function draftFromSchool(school: {
  name: string;
  shortName: string;
  type: 'university' | 'secondary';
  city?: string;
  country?: string;
  website?: string;
  contactEmail?: string;
  primaryColor: string;
  studentIdHint?: string;
  studentIdPattern?: string;
  labels: InstitutionLabels;
  levels: number[];
}): SchoolDraft {
  return {
    name: school.name,
    shortName: school.shortName,
    type: school.type,
    city: school.city || '',
    country: school.country || 'Rwanda',
    website: school.website || '',
    contactEmail: school.contactEmail || '',
    primaryColor: school.primaryColor || '#00618B',
    studentIdHint: school.studentIdHint || '',
    studentIdPattern: school.studentIdPattern || '',
    labels: { ...DEFAULT_LABELS_BY_TYPE[school.type], ...school.labels },
    levels: (school.levels || []).join(', '),
  };
}
