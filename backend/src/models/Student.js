import mongoose from 'mongoose';
import { hashPassword, verifyPasswordHash } from '../utils/password.js';

const studentSchema = new mongoose.Schema(
  {
    // Owning school. Required for everyone except the platform super-admin.
    institution: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      required() {
        return this.role !== 'superadmin';
      },
      index: true,
    },
    // Unique per institution (two schools may issue the same number).
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    studentId: { type: String, required: true },
    fullName: { type: String, required: true },
    email: { type: String },
    phone: { type: String, default: '' },
    program: { type: String, required: true },
    department: { type: String },
    college: { type: String, default: '' },
    campus: { type: String, default: '' },
    yearOfStudy: { type: Number, required: true, min: 1, max: 6 },
    academicYear: { type: String, required: true },
    enrollmentStatus: {
      type: String,
      // pending: created through self sign-up, waiting for a school admin.
      enum: ['active', 'pending', 'inactive', 'suspended', 'graduated'],
      default: 'active',
    },
    role: {
      type: String,
      // admin = school administrator; superadmin = platform operator.
      enum: ['student', 'lecturer', 'admin', 'superadmin'],
      default: 'student',
      index: true,
    },
    tokenVersion: { type: Number, default: 0 },
    // Exam access arrangement: extra time on every timed attempt, in percent
    // of the paper's duration (e.g. 25 = 60 min becomes 75 min).
    extraTimePercent: { type: Number, default: 0, min: 0, max: 200 },
    lastLoginAt: { type: Date },
    // Per-account brute-force protection (independent of per-IP rate limits,
    // which a distributed attacker can sidestep).
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    passwordHash: { type: String, required: true },
    // Small data URL (<= 200 KB). Not selected by default so roster and list
    // queries stay light; GET /auth/me loads it explicitly.
    profilePicture: { type: String, select: false },
    profilePictureUpdatedAt: { type: Date },
  },
  { timestamps: true }
);

studentSchema.index({ institution: 1, registrationNumber: 1 }, { unique: true, name: 'institution_registration_unique' });

studentSchema.pre('save', function (next) {
  if (!this.isModified('passwordHash')) return next();
  const candidate = String(this.passwordHash || '').trim();
  if (candidate.startsWith('scrypt:') || candidate.startsWith('$2b$') || candidate.startsWith('$2a$')) return next();
  this.passwordHash = hashPassword(candidate);
  next();
});

studentSchema.methods.verifyPassword = function verifyPassword(candidate) {
  const stored = this.passwordHash;
  if (stored && (stored.startsWith('$2b$') || stored.startsWith('$2a$'))) {
    return false;
  }
  return verifyPasswordHash(candidate, stored);
};

studentSchema.methods.toProfile = function toProfile() {
  return {
    institutionId: this.institution ? String(this.institution) : null,
    registrationNumber: this.registrationNumber,
    studentId: this.studentId,
    fullName: this.fullName,
    email: this.email,
    program: this.program,
    department: this.department,
    college: this.college,
    campus: this.campus,
    yearOfStudy: this.yearOfStudy,
    academicYear: this.academicYear,
    enrollmentStatus: this.enrollmentStatus,
    role: this.role,
    hasProfilePicture: Boolean(this.profilePictureUpdatedAt),
  };
};

export const Student = mongoose.model('Student', studentSchema);