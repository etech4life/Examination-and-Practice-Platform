import express from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { verifyRegistrationNumber } from '../services/registryService.js';
import { getInstitution, publicInstitution, resolveActiveInstitution } from '../services/institutionService.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError, asyncHandler, requireFields } from '../utils/errors.js';
import { Student } from '../models/Student.js';
import { requestOTP, verifyOTP } from '../services/otpService.js';
import crypto from 'node:crypto';
import { hashPassword } from '../utils/password.js';
import { assertImageDataUrl } from '../utils/images.js';
import { assertPasswordPolicy } from '../utils/passwordPolicy.js';
import { assertNotLocked, clearFailedLogins, recordFailedLogin, LOCK_MINUTES } from '../utils/loginGuard.js';

const router = express.Router();

const RESET_TOKEN_TTL = '15m';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many password reset requests. Try again in 15 minutes.' },
});

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many password reset attempts. Try again in 15 minutes.' },
});

const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many password change attempts. Try again in 15 minutes.' },
});

const STAFF_ROLES = ['lecturer', 'admin', 'superadmin'];

// A suspended school's staff cannot sign in. Platform super-admins have no
// school. Returns the institution (or null for a super-admin).
async function assertStaffInstitutionActive(staff) {
  if (staff.role === 'superadmin') return null;
  const institution = staff.institution ? await getInstitution(staff.institution) : null;
  if (!institution) throw new ApiError(403, 'This account is not linked to a school. Contact the platform team.');
  if (institution.status !== 'active') {
    throw new ApiError(403, `${institution.name} is currently suspended on this platform.`, {
      code: 'INSTITUTION_SUSPENDED',
    });
  }
  return institution;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new ApiError(400, 'Enter a valid email address.');
  }
  return email;
}

// Self-service recovery is for student accounts; staff reset through IT.
function findActiveStudentByEmail(email) {
  return Student.findOne({
    email: new RegExp(`^${escapeRegex(email)}$`, 'i'),
    role: 'student',
    enrollmentStatus: 'active',
  });
}

// Binds a reset token to the password it replaces, so it stops working the
// moment the password changes (single use) without storing extra state.
function passwordFingerprint(student) {
  return crypto.createHash('sha256').update(String(student.passwordHash)).digest('hex').slice(0, 24);
}

const handshakeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many verification attempts. Try again in 15 minutes.' },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many verification attempts. Try again in 15 minutes.' },
});

const staffLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Try again in 15 minutes.' },
});

router.post(
  '/verify',
  handshakeLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['registrationNumber', 'password']);
    // Students pick their school on the sign-in page; older clients that send
    // no school fall back to the default institution.
    const institution = await resolveActiveInstitution(req.body.institutionCode || env.defaultInstitution);
    const { student, mode } = await verifyRegistrationNumber(institution, req.body.registrationNumber);
    const idLabel = (institution.labels?.studentId || 'registration number').toLowerCase();

    // Staff accounts must sign in through the email + OTP two-factor flow.
    if (student.role && student.role !== 'student') {
      throw new ApiError(403, 'Staff accounts must sign in with their email and a one-time code.');
    }

    assertNotLocked(student);
    const password = String(req.body.password);
    if (!student.verifyPassword || !student.verifyPassword(password)) {
      const remaining = await recordFailedLogin(student);
      throw new ApiError(
        401,
        remaining > 0
          ? `Incorrect ${idLabel} or PIN. ${remaining} attempt${remaining === 1 ? '' : 's'} left before the account is locked.`
          : `Incorrect ${idLabel} or PIN. The account is now locked for ${LOCK_MINUTES} minutes.`
      );
    }

    clearFailedLogins(student);
    student.tokenVersion += 1;
    student.lastLoginAt = new Date();
    await student.save();

    const token = jwt.sign(
      {
        sub: String(student._id),
        reg: student.registrationNumber,
        v: student.tokenVersion,
        role: 'student',
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    res.json({
      token,
      student: student.toProfile(),
      institution: publicInstitution(institution),
      access: {
        mode,
        singleSession: true,
        notice:
          'A registration number can only hold one active session. Signing in here locked any previous session.',
      },
    });
  })
);

router.post(
  '/staff/login',
  staffLoginLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['email', 'password']);
    const email = String(req.body.email).trim().toLowerCase();
    const password = String(req.body.password);

    // Staff emails are unique across the platform (enforced when accounts are
    // created), so the email alone identifies the account and its school.
    const staff = await Student.findOne({ email, role: { $in: STAFF_ROLES } });
    if (!staff) {
      throw new ApiError(401, 'Invalid email or password.');
    }
    assertNotLocked(staff);
    if (!staff.verifyPassword || !staff.verifyPassword(password)) {
      await recordFailedLogin(staff);
      throw new ApiError(401, 'Invalid email or password.');
    }
    if (staff.enrollmentStatus !== 'active') {
      throw new ApiError(403, 'Staff account is not active.');
    }
    await assertStaffInstitutionActive(staff);
    if (staff.failedLoginAttempts) {
      clearFailedLogins(staff);
      await staff.save();
    }

    // The OTP is keyed on the account id: staff numbers repeat across schools.
    await requestOTP(String(staff._id), staff.email, staff.fullName, 'staff-login');

    res.json({
      message: 'OTP sent to your registered email.',
      emailMasked: maskEmail(staff.email),
      staffId: String(staff._id),
    });
  })
);

router.post(
  '/staff/otp/verify',
  otpVerifyLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['staffId', 'code']);
    const staffId = String(req.body.staffId).trim();
    const code = String(req.body.code).trim();
    if (!/^[a-f0-9]{24}$/i.test(staffId)) {
      throw new ApiError(400, 'Your sign-in request has expired. Start again with your email and password.');
    }

    const result = await verifyOTP(staffId, code, 'staff-login');
    if (!result.valid) {
      const messages = {
        expired: 'OTP has expired. Request a new one.',
        max_attempts: 'Too many failed attempts. Request a new OTP.',
        invalid: `Invalid code. ${result.attemptsRemaining ?? 0} attempts remaining.`,
      };
      throw new ApiError(401, messages[result.reason] || 'Verification failed.');
    }

    const staff = await Student.findOne({ _id: staffId, role: { $in: STAFF_ROLES } });
    if (!staff) {
      throw new ApiError(404, 'Staff member not found.');
    }
    const institution = await assertStaffInstitutionActive(staff);

    staff.tokenVersion += 1;
    staff.lastLoginAt = new Date();
    await staff.save();

    const token = jwt.sign(
      {
        sub: String(staff._id),
        reg: staff.registrationNumber,
        v: staff.tokenVersion,
        role: staff.role,
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    res.json({
      token,
      student: staff.toProfile(),
      institution: institution ? publicInstitution(institution) : null,
      access: {
        mode: staff.role === 'superadmin' ? 'platform' : 'staff',
        singleSession: true,
        notice: 'Staff session created. Previous sessions for this staff ID are now locked.',
      },
    });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const photo = await Student.findById(req.student._id).select('+profilePicture').lean();
    res.json({
      student: { ...req.student.toProfile(), profilePicture: photo?.profilePicture || null },
      institution: req.institution ? publicInstitution(req.institution) : null,
    });
  })
);

// ---------- Profile photo ----------
// The registry owns every other profile field; the photo is the only thing a
// student can change. Stored as a small data URL so no file storage is needed.
const photoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many photo uploads. Try again in 15 minutes.' },
});

router.put(
  '/me/photo',
  authenticate,
  photoLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['image']);
    assertImageDataUrl(req.body.image, { label: 'photo' });

    const updatedAt = new Date();
    await Student.updateOne(
      { _id: req.student._id },
      { $set: { profilePicture: String(req.body.image), profilePictureUpdatedAt: updatedAt } }
    );
    res.json({ profilePicture: String(req.body.image), updatedAt, message: 'Profile photo updated.' });
  })
);

router.delete(
  '/me/photo',
  authenticate,
  asyncHandler(async (req, res) => {
    await Student.updateOne(
      { _id: req.student._id },
      { $unset: { profilePicture: 1, profilePictureUpdatedAt: 1 } }
    );
    res.json({ profilePicture: null, message: 'Profile photo removed.' });
  })
);

// ---------- Password recovery (students) ----------
// Step 1: request a 6-digit code. The response is identical whether or not the
// email matches an account, so it cannot be used to discover accounts.
router.post(
  '/forgot-password',
  recoveryLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['email']);
    const email = normalizeEmail(req.body.email);
    const student = await findActiveStudentByEmail(email);
    if (student) {
      await requestOTP(String(student._id), student.email, student.fullName, 'password-reset');
    }
    res.json({
      message:
        'If this email belongs to an active student account, a 6-digit code has been sent to it. The code expires in 10 minutes.',
      expiresInSeconds: 600,
    });
  })
);

// Step 2: exchange the code for a short-lived, single-use reset token.
router.post(
  '/verify-otp',
  otpVerifyLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['email', 'otp']);
    const email = normalizeEmail(req.body.email);
    const code = String(req.body.otp).trim();
    if (!/^\d{6}$/.test(code)) throw new ApiError(400, 'Enter the 6-digit code from your email.');

    const student = await findActiveStudentByEmail(email);
    if (!student) throw new ApiError(401, 'Invalid or expired code. Request a new one.');

    const result = await verifyOTP(String(student._id), code, 'password-reset');
    if (!result.valid) {
      const messages = {
        expired: 'This code has expired. Request a new one.',
        max_attempts: 'Too many failed attempts. Request a new code.',
        invalid: `Incorrect code. ${result.attemptsRemaining ?? 0} attempt(s) remaining.`,
      };
      throw new ApiError(401, messages[result.reason] || 'Verification failed.');
    }

    const resetToken = jwt.sign(
      { sub: String(student._id), purpose: 'password-reset', ph: passwordFingerprint(student) },
      env.jwtSecret,
      { expiresIn: RESET_TOKEN_TTL }
    );
    res.json({ resetToken, expiresInSeconds: 900, message: 'Code verified. Choose a new password.' });
  })
);

// Step 3: set the new password. Signs out every existing session.
router.post(
  '/reset-password',
  resetLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['resetToken', 'newPassword']);
    let payload;
    try {
      payload = jwt.verify(String(req.body.resetToken), env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw new ApiError(401, 'This reset link has expired. Start the password reset again.');
    }
    if (payload.purpose !== 'password-reset') {
      throw new ApiError(401, 'Invalid reset token. Start the password reset again.');
    }

    const student = await Student.findById(payload.sub);
    if (!student || student.role !== 'student' || student.enrollmentStatus !== 'active') {
      throw new ApiError(401, 'Invalid reset token. Start the password reset again.');
    }
    if (payload.ph !== passwordFingerprint(student)) {
      throw new ApiError(401, 'This reset token was already used. Start the password reset again.');
    }
    if (req.body.email && String(req.body.email).trim().toLowerCase() !== String(student.email).toLowerCase()) {
      throw new ApiError(401, 'Invalid reset token. Start the password reset again.');
    }

    const newPassword = String(req.body.newPassword);
    assertPasswordPolicy(newPassword);
    if (student.verifyPassword(newPassword)) {
      throw new ApiError(400, 'Choose a password you have not used for this account.');
    }

    student.passwordHash = hashPassword(newPassword);
    student.tokenVersion += 1;
    clearFailedLogins(student);
    await student.save();
    res.json({ message: 'Password updated. Sign in with your registration number and new password.' });
  })
);

// Signed-in password change. Wrong current password is a 400 (not 401) so the
// client does not treat it as an expired session.
router.post(
  '/change-password',
  authenticate,
  passwordChangeLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['currentPassword', 'newPassword']);
    const currentPassword = String(req.body.currentPassword);
    const newPassword = String(req.body.newPassword);

    if (!req.student.verifyPassword(currentPassword)) {
      throw new ApiError(400, 'Your current password is incorrect.', { code: 'WRONG_PASSWORD' });
    }
    if (currentPassword === newPassword) {
      throw new ApiError(400, 'New password must be different from your current password.');
    }
    assertPasswordPolicy(newPassword);

    req.student.passwordHash = hashPassword(newPassword);
    await req.student.save();
    res.json({ message: 'Your password has been updated.' });
  })
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    req.student.tokenVersion += 1;
    await req.student.save();
    res.json({ message: 'Signed out. All active sessions for this registration number are now locked.' });
  })
);

function maskEmail(email) {
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local[0]}${'•'.repeat(local.length - 2)}${local[local.length - 1]}@${domain}`;
}

export default router;