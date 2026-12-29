import express from 'express';
import mongoose from 'mongoose';
import { Institution } from '../models/Institution.js';
import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';
import { ExamSession } from '../models/ExamSession.js';
import { Credential } from '../models/Credential.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ApiError, asyncHandler, requireFields } from '../utils/errors.js';
import { assertPasswordPolicy } from '../utils/passwordPolicy.js';
import { assertImageDataUrl } from '../utils/images.js';
import { invalidateInstitutions, publicInstitution } from '../services/institutionService.js';

// Platform operator console: registers partner schools, sets their branding
// and wording, suspends or reactivates them, and creates each school's
// administrators. Only the platform super-admin may call it; it never exposes
// students' answers or results, only counts.
const router = express.Router();
router.use(authenticate, requireRole('superadmin'));

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;
const OWNERSHIP = ['public', 'private', 'government-aided'];
// Each kind of school has its own structure: what a student ID, a level and a
// study group are called, which levels exist and how the year is divided.
const TYPES = ['university', 'tvet', 'secondary'];
const TYPE_NAMES = { university: 'University', tvet: 'TVET / Polytechnic', secondary: 'Secondary school' };
const LABEL_KEYS = ['studentId', 'level', 'group', 'division', 'period'];
const DEFAULT_LABELS = {
  university: { studentId: 'Registration number', level: 'Year', group: 'Programme', division: 'College', period: 'Semester' },
  tvet: { studentId: 'Registration number', level: 'Year', group: 'Trade', division: 'Department', period: 'Semester' },
  secondary: { studentId: 'Student code', level: 'Senior', group: 'Combination', division: 'Section', period: 'Term' },
};
const DEFAULT_LEVELS = { university: [1, 2, 3, 4], tvet: [1, 2, 3], secondary: [1, 2, 3, 4, 5, 6] };
const DEFAULT_PERIODS = { university: 2, tvet: 2, secondary: 3 };

const text = (value, max) => String(value ?? '').trim().slice(0, max);

function assertObjectId(value) {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, 'Invalid school id.');
}

function normalizeEmail(raw, label = 'Email') {
  const email = String(raw || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) throw new ApiError(400, `${label} is not a valid email address.`);
  return email;
}

function readUrl(raw) {
  const value = text(raw, 200);
  if (!value) return '';
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(400, 'Website must be a full address starting with https://');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new ApiError(400, 'Website must start with http:// or https://');
  return url.toString().replace(/\/$/, '');
}

function readPattern(raw) {
  const value = text(raw, 120);
  if (!value) return '';
  try {
    new RegExp(value);
  } catch {
    throw new ApiError(400, 'The student ID format is not a valid pattern.');
  }
  return value;
}

function readLevels(raw) {
  const list = Array.isArray(raw) ? raw : String(raw || '').split(',');
  const levels = [...new Set(list.map((value) => Number(String(value).trim())))].sort((a, b) => a - b);
  if (!levels.length || levels.some((level) => !Number.isInteger(level) || level < 1 || level > 6)) {
    throw new ApiError(400, 'Levels must be whole numbers from 1 to 6.');
  }
  return levels;
}

// Validates the editable fields. `partial` allows a PATCH with only some.
function readInstitutionBody(body, { partial }) {
  const out = {};
  const has = (key) => body[key] !== undefined;

  if (!partial || has('name')) {
    out.name = text(body.name, 120);
    if (out.name.length < 3) throw new ApiError(400, 'School name must be at least 3 characters.');
  }
  if (!partial || has('shortName')) {
    out.shortName = text(body.shortName, 30);
    if (!out.shortName) throw new ApiError(400, 'Short name is required (for example "UR").');
  }
  if (!partial || has('type')) {
    if (!TYPES.includes(body.type)) throw new ApiError(400, 'Type must be "university", "tvet" or "secondary".');
    out.type = body.type;
  }
  if (!partial || has('ownership')) {
    const value = String(body.ownership ?? '');
    if (!OWNERSHIP.includes(value)) throw new ApiError(400, 'Choose whether the school is public, private or government-aided.');
    out.ownership = value;
  }
  if (has('accreditationRef')) out.accreditationRef = text(body.accreditationRef, 60);
  if (has('country')) out.country = text(body.country, 60) || 'Rwanda';
  if (!partial || has('district')) {
    out.district = text(body.district, 60);
    if (!partial && !out.district) throw new ApiError(400, 'Enter the district the school is in.');
  }
  if (!partial || has('city')) {
    out.city = text(body.city, 60);
    if (!partial && !out.city) throw new ApiError(400, 'Enter the city or town the school is in.');
  }
  if (has('address')) out.address = text(body.address, 160);
  if (!partial || has('phone')) {
    out.phone = text(body.phone, 30);
    if ((!partial || out.phone) && !PHONE_PATTERN.test(out.phone)) {
      throw new ApiError(400, 'Enter the school’s phone number, e.g. +250 788 123 456.');
    }
  }
  if (has('website')) out.website = readUrl(body.website);
  if (!partial) {
    out.contactEmail = normalizeEmail(body.contactEmail, 'School contact email');
  } else if (has('contactEmail')) {
    out.contactEmail = body.contactEmail ? normalizeEmail(body.contactEmail, 'Contact email') : '';
  }
  if (has('periodsPerYear')) {
    const value = Number(body.periodsPerYear);
    if (!Number.isInteger(value) || value < 1 || value > 4) throw new ApiError(400, 'A year has 1 to 4 semesters or terms.');
    out.periodsPerYear = value;
  }
  if (has('emailDomain')) out.emailDomain = text(body.emailDomain, 100).toLowerCase().replace(/^@/, '');
  if (has('primaryColor')) {
    if (!HEX_COLOR.test(String(body.primaryColor))) throw new ApiError(400, 'Brand colour must be a hex value like #00618B.');
    out.primaryColor = String(body.primaryColor);
  }
  if (has('labels') && body.labels && typeof body.labels === 'object') {
    for (const key of LABEL_KEYS) {
      if (body.labels[key] !== undefined) {
        const value = text(body.labels[key], 40);
        if (!value) throw new ApiError(400, 'Wording labels cannot be empty.');
        out[`labels.${key}`] = value;
      }
    }
  }
  if (has('levels')) out.levels = readLevels(body.levels);
  if (has('studentIdPattern')) out.studentIdPattern = readPattern(body.studentIdPattern);
  if (has('studentIdHint')) out.studentIdHint = text(body.studentIdHint, 80);
  if (has('selfSignup')) out.selfSignup = Boolean(body.selfSignup);
  if (has('status')) {
    if (!['active', 'suspended'].includes(body.status)) throw new ApiError(400, 'Status must be "active" or "suspended".');
    out.status = body.status;
  }
  return out;
}

async function loadInstitution(id) {
  assertObjectId(id);
  const institution = await Institution.findById(id);
  if (!institution) throw new ApiError(404, 'School not found.');
  return institution;
}

async function countsByInstitution() {
  const [people, courses, sessions, credentials] = await Promise.all([
    Student.aggregate([
      { $match: { role: { $in: ['student', 'lecturer', 'admin'] } } },
      { $group: { _id: { institution: '$institution', role: '$role' }, count: { $sum: 1 } } },
    ]),
    Course.aggregate([{ $group: { _id: '$institution', count: { $sum: 1 } } }]),
    ExamSession.aggregate([
      { $match: { status: { $in: ['submitted', 'expired'] } } },
      { $group: { _id: '$institution', count: { $sum: 1 }, lastAt: { $max: '$submittedAt' } } },
    ]),
    Credential.aggregate([{ $match: { status: 'issued' } }, { $group: { _id: '$institution', count: { $sum: 1 } } }]),
  ]);
  const map = new Map();
  const row = (id) => {
    const key = String(id);
    if (!map.has(key)) map.set(key, { students: 0, lecturers: 0, admins: 0, modules: 0, gradedAttempts: 0, certificates: 0, lastActivityAt: null });
    return map.get(key);
  };
  for (const entry of people) {
    const target = row(entry._id.institution);
    if (entry._id.role === 'student') target.students = entry.count;
    if (entry._id.role === 'lecturer') target.lecturers = entry.count;
    if (entry._id.role === 'admin') target.admins = entry.count;
  }
  for (const entry of courses) row(entry._id).modules = entry.count;
  for (const entry of sessions) Object.assign(row(entry._id), { gradedAttempts: entry.count, lastActivityAt: entry.lastAt });
  for (const entry of credentials) row(entry._id).certificates = entry.count;
  return map;
}

function presentInstitution(doc, counts) {
  return {
    ...publicInstitution(doc),
    status: doc.status,
    typeName: TYPE_NAMES[doc.type] || 'University',
    ownership: doc.ownership || '',
    accreditationRef: doc.accreditationRef || '',
    district: doc.district || '',
    address: doc.address || '',
    phone: doc.phone || '',
    contactEmail: doc.contactEmail || '',
    emailDomain: doc.emailDomain || '',
    studentIdPattern: doc.studentIdPattern || '',
    selfSignup: Boolean(doc.selfSignup),
    hasRegistryApi: Boolean(doc.registry?.apiUrl),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    counts: counts || { students: 0, lecturers: 0, admins: 0, modules: 0, gradedAttempts: 0, certificates: 0, lastActivityAt: null },
  };
}

function presentStaff(staff) {
  return {
    id: String(staff._id),
    staffNumber: staff.registrationNumber,
    fullName: staff.fullName,
    email: staff.email,
    role: staff.role,
    department: staff.department || '',
    enrollmentStatus: staff.enrollmentStatus,
    lastLoginAt: staff.lastLoginAt || null,
  };
}

// Staff sign in by email alone, so a staff email must be unique platform-wide.
async function assertStaffEmailFree(email) {
  const taken = await Student.exists({ email, role: { $in: ['lecturer', 'admin', 'superadmin'] } });
  if (taken) throw new ApiError(409, 'A staff account with this email already exists on the platform.');
}

function readAdminBody(body) {
  requireFields(body, ['fullName', 'email', 'password']);
  const fullName = text(body.fullName, 120);
  if (fullName.length < 3) throw new ApiError(400, 'Administrator name must be at least 3 characters.');
  const email = normalizeEmail(body.email, 'Administrator email');
  const password = String(body.password);
  assertPasswordPolicy(password);
  const staffNumber = text(body.staffNumber, 24).toUpperCase().replace(/\s+/g, '');
  if (staffNumber && !/^[A-Z0-9/-]{3,24}$/.test(staffNumber)) {
    throw new ApiError(400, 'Staff number must be 3 to 24 letters, digits, "/" or "-".');
  }
  return { fullName, email, password, staffNumber, department: text(body.department, 80) || 'Administration' };
}

async function createAdmin(institution, data) {
  await assertStaffEmailFree(data.email);
  let staffNumber = data.staffNumber;
  if (!staffNumber) {
    const existing = await Student.countDocuments({ institution: institution._id, role: 'admin' });
    staffNumber = `${institution.code}-ADMIN${String(existing + 1).padStart(2, '0')}`;
  }
  const year = new Date().getFullYear();
  return Student.create({
    institution: institution._id,
    registrationNumber: staffNumber,
    studentId: staffNumber,
    fullName: data.fullName,
    email: data.email,
    program: 'Administration',
    department: data.department,
    college: institution.name,
    campus: institution.city || '',
    yearOfStudy: 1,
    academicYear: `${year}/${year + 1}`,
    role: 'admin',
    passwordHash: data.password, // hashed by the model's pre-save hook
  });
}

// ---------------------------------------------------------------------------
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [institutions, counts] = await Promise.all([Institution.find({}).lean(), countsByInstitution()]);
    const totals = { schools: institutions.length, active: 0, suspended: 0, universities: 0, tvet: 0, secondary: 0, students: 0, staff: 0, gradedAttempts: 0, certificates: 0 };
    for (const doc of institutions) {
      totals[doc.status === 'active' ? 'active' : 'suspended'] += 1;
      totals[doc.type === 'secondary' ? 'secondary' : doc.type === 'tvet' ? 'tvet' : 'universities'] += 1;
      const row = counts.get(String(doc._id));
      if (row) {
        totals.students += row.students;
        totals.staff += row.lecturers + row.admins;
        totals.gradedAttempts += row.gradedAttempts;
        totals.certificates += row.certificates;
      }
    }
    res.json({ totals });
  })
);

router.get(
  '/institutions',
  asyncHandler(async (_req, res) => {
    const [institutions, counts] = await Promise.all([
      Institution.find({}).sort({ name: 1 }).lean(),
      countsByInstitution(),
    ]);
    res.json({ institutions: institutions.map((doc) => presentInstitution(doc, counts.get(String(doc._id)))) });
  })
);

router.post(
  '/institutions',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const code = text(body.code, 12).toUpperCase();
    if (!/^[A-Z0-9]{2,12}$/.test(code)) {
      throw new ApiError(400, 'School code must be 2 to 12 capital letters or digits (for example "KIU").');
    }
    if (await Institution.exists({ code })) throw new ApiError(409, `The code ${code} is already used by another school.`);

    const fields = readInstitutionBody(body, { partial: false });
    const adminData = readAdminBody(body.admin || {});
    await assertStaffEmailFree(adminData.email);
    const logo = body.logo ? assertImageDataUrl(body.logo, { label: 'logo' }) : '';

    const labels = { ...DEFAULT_LABELS[fields.type] };
    for (const key of LABEL_KEYS) {
      if (fields[`labels.${key}`]) labels[key] = fields[`labels.${key}`];
      delete fields[`labels.${key}`];
    }

    const institution = await Institution.create({
      ...fields,
      code,
      labels,
      levels: fields.levels || DEFAULT_LEVELS[fields.type],
      periodsPerYear: fields.periodsPerYear || DEFAULT_PERIODS[fields.type],
      logo,
      status: 'active',
    });

    let admin;
    try {
      admin = await createAdmin(institution, adminData);
    } catch (error) {
      // No multi-document transactions on a standalone server: undo by hand so
      // a failed administrator never leaves an orphan school behind.
      await Institution.deleteOne({ _id: institution._id });
      throw error;
    }
    invalidateInstitutions();

    res.status(201).json({
      institution: presentInstitution(institution.toObject()),
      admin: presentStaff(admin),
      message: `${institution.name} is registered. ${admin.fullName} can now sign in to the staff console with ${admin.email}.`,
    });
  })
);

router.patch(
  '/institutions/:id',
  asyncHandler(async (req, res) => {
    const institution = await loadInstitution(req.params.id);
    const update = readInstitutionBody(req.body || {}, { partial: true });
    if (!Object.keys(update).length) throw new ApiError(400, 'Nothing to update.');
    const saved = await Institution.findByIdAndUpdate(institution._id, { $set: update }, { new: true, runValidators: true }).lean();
    invalidateInstitutions();
    const counts = (await countsByInstitution()).get(String(saved._id));
    res.json({
      institution: presentInstitution(saved, counts),
      message:
        update.status === 'suspended'
          ? `${saved.name} is suspended. Its students and staff are signed out and cannot sign in.`
          : update.status === 'active'
            ? `${saved.name} is active again.`
            : `${saved.name} was updated.`,
    });
  })
);

router.put(
  '/institutions/:id/logo',
  asyncHandler(async (req, res) => {
    const institution = await loadInstitution(req.params.id);
    requireFields(req.body || {}, ['image']);
    institution.logo = assertImageDataUrl(req.body.image, { label: 'logo' });
    await institution.save();
    invalidateInstitutions();
    res.json({ logo: institution.logo, message: 'Logo updated.' });
  })
);

router.delete(
  '/institutions/:id/logo',
  asyncHandler(async (req, res) => {
    const institution = await loadInstitution(req.params.id);
    institution.logo = '';
    await institution.save();
    invalidateInstitutions();
    res.json({ logo: '', message: 'Logo removed.' });
  })
);

router.get(
  '/institutions/:id/staff',
  asyncHandler(async (req, res) => {
    const institution = await loadInstitution(req.params.id);
    const staff = await Student.find({ institution: institution._id, role: { $in: ['admin', 'lecturer'] } })
      .sort({ role: 1, fullName: 1 })
      .lean();
    res.json({ staff: staff.map(presentStaff) });
  })
);

router.post(
  '/institutions/:id/admins',
  asyncHandler(async (req, res) => {
    const institution = await loadInstitution(req.params.id);
    const admin = await createAdmin(institution, readAdminBody(req.body || {}));
    res.status(201).json({ admin: presentStaff(admin), message: `${admin.fullName} is now an administrator of ${institution.name}.` });
  })
);

export default router;
