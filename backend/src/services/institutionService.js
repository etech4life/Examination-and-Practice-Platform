import { Institution } from '../models/Institution.js';
import { ApiError } from '../utils/errors.js';

// Institutions change rarely but are read on every authenticated request, so
// they are cached in memory and refreshed every 30 s (or on any write).
const REFRESH_MS = 30 * 1000;
let byId = new Map();
let byCode = new Map();
let loadedAt = 0;
let loading = null;

async function refresh() {
  const docs = await Institution.find({}).lean();
  byId = new Map(docs.map((doc) => [String(doc._id), doc]));
  byCode = new Map(docs.map((doc) => [doc.code, doc]));
  loadedAt = Date.now();
}

async function ensureFresh() {
  if (Date.now() - loadedAt < REFRESH_MS) return;
  if (!loading) loading = refresh().finally(() => (loading = null));
  await loading;
}

export function invalidateInstitutions() {
  loadedAt = 0;
}

export async function getInstitution(id) {
  if (!id) return null;
  await ensureFresh();
  return byId.get(String(id)) || null;
}

export async function getInstitutionByCode(code) {
  await ensureFresh();
  return byCode.get(String(code || '').trim().toUpperCase()) || null;
}

export async function listInstitutions() {
  await ensureFresh();
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// What students, staff and the public may see about a school.
export function publicInstitution(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    code: doc.code,
    name: doc.name,
    shortName: doc.shortName,
    type: doc.type,
    country: doc.country,
    city: doc.city,
    logo: doc.logo || '',
    primaryColor: doc.primaryColor,
    website: doc.website || '',
    labels: {
      studentId: doc.labels?.studentId || 'Registration number',
      level: doc.labels?.level || 'Year',
      group: doc.labels?.group || 'Programme',
      division: doc.labels?.division || 'College',
      period: doc.labels?.period || (doc.type === 'secondary' ? 'Term' : 'Semester'),
    },
    levels: doc.levels?.length ? doc.levels : [1, 2, 3, 4],
    periodsPerYear: doc.periodsPerYear || (doc.type === 'secondary' ? 3 : 2),
    studentIdHint: doc.studentIdHint || '',
    // Public on purpose: lets the sign-in form check the format before sending.
    studentIdPattern: doc.studentIdPattern || '',
    selfSignup: Boolean(doc.selfSignup),
  };
}

/** Resolves the school a student is signing in to; must exist and be active. */
export async function resolveActiveInstitution(code) {
  const value = String(code || '').trim();
  if (!value) throw new ApiError(400, 'Choose your school or university.');
  const institution = await getInstitutionByCode(value);
  if (!institution) throw new ApiError(404, 'This school is not registered on the platform.');
  if (institution.status !== 'active') {
    throw new ApiError(403, `${institution.name} is not currently active on the platform. Contact your school.`, {
      code: 'INSTITUTION_SUSPENDED',
    });
  }
  return institution;
}
