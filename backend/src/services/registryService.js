import { Student } from '../models/Student.js';
import { Institution } from '../models/Institution.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { hashPassword } from '../utils/password.js';

// Student identity comes from each school's registry. A school can connect a
// live registry API; otherwise the platform's local mirror of its roster
// (seeded or imported by the school) is used.

export function normalizeRegistrationNumber(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function assertFormat(institution, registrationNumber) {
  const label = institution.labels?.studentId || 'Registration number';
  if (!registrationNumber) throw new ApiError(400, `${label} is required.`);
  if (institution.studentIdPattern) {
    let pattern;
    try {
      pattern = new RegExp(institution.studentIdPattern);
    } catch {
      pattern = null;
    }
    if (pattern && !pattern.test(registrationNumber)) {
      throw new ApiError(400, `${label} is not in the expected format${institution.studentIdHint ? ` (${institution.studentIdHint})` : ''}.`);
    }
  } else if (!/^[A-Z0-9/-]{3,24}$/.test(registrationNumber)) {
    throw new ApiError(400, `${label} must be 3 to 24 letters, digits, "/" or "-".`);
  }
}

async function registryConfig(institution) {
  const doc = await Institution.findById(institution._id).select('+registry.apiKey').lean();
  if (doc?.registry?.apiUrl) return { url: doc.registry.apiUrl, key: doc.registry.apiKey || '' };
  // Backwards compatibility: the original single-school deployment configured
  // its registry through environment variables.
  if (institution.code === env.defaultInstitution && env.urRegistryApi) {
    return { url: env.urRegistryApi, key: env.urRegistryKey };
  }
  return null;
}

async function verifyWithRegistryApi(institution, config, registrationNumber) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(config.url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(config.key ? { 'x-api-key': config.key } : {}) },
      body: JSON.stringify({ registrationNumber }),
    });
    if (response.status === 404) throw new ApiError(404, `This number was not found in the ${institution.shortName} registry.`);
    if (response.status === 403) throw new ApiError(403, `This student is not actively enrolled at ${institution.name}.`);
    if (!response.ok) throw new ApiError(502, `The ${institution.shortName} registry service is temporarily unavailable.`);
    const payload = await response.json();
    const record = payload?.student || payload?.data || payload;
    if (!record || record.enrollmentStatus !== 'active') {
      throw new ApiError(403, `This student is not actively enrolled at ${institution.name}.`);
    }
    const profile = {
      institution: institution._id,
      registrationNumber,
      studentId: String(record.studentId || registrationNumber),
      fullName: String(record.fullName || record.name || 'Student'),
      email: record.email || '',
      program: String(record.program || record.combination || ''),
      department: record.department || '',
      college: record.college || record.faculty || institution.name,
      campus: record.campus || institution.city || '',
      yearOfStudy: Number(record.yearOfStudy || record.level || 1),
      academicYear: String(record.academicYear || '2025/2026'),
      enrollmentStatus: 'active',
    };
    if (!profile.program) throw new ApiError(502, `The ${institution.shortName} registry returned an incomplete student profile.`);
    return Student.findOneAndUpdate(
      { institution: institution._id, registrationNumber },
      {
        $set: profile,
        // First-time accounts receive the registration number as their initial
        // PIN; the school should rotate it after provisioning.
        $setOnInsert: { passwordHash: hashPassword(registrationNumber) },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyRegistrationNumber(institution, rawRegistrationNumber) {
  const registrationNumber = normalizeRegistrationNumber(rawRegistrationNumber);
  assertFormat(institution, registrationNumber);
  const config = await registryConfig(institution);
  const student = config
    ? await verifyWithRegistryApi(institution, config, registrationNumber)
    : await Student.findOne({ institution: institution._id, registrationNumber });
  if (!student) {
    throw new ApiError(404, `This number is not recognised in the ${institution.shortName} student registry. Contact your school if you think this is wrong.`);
  }
  if (student.enrollmentStatus === 'pending') {
    throw new ApiError(403, `Your account is waiting for approval by ${institution.shortName}. You can sign in once an administrator accepts it.`, {
      code: 'PENDING_APPROVAL',
    });
  }
  if (student.enrollmentStatus !== 'active') {
    throw new ApiError(403, 'Your enrollment is not active. Access to the examination platform has been blocked.');
  }
  return { student, mode: config ? 'institutional-api' : 'local-registry-mirror' };
}
