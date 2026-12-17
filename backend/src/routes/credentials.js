import express from 'express';
import { Student } from '../models/Student.js';
import { Credential } from '../models/Credential.js';
import { computeEligibility, issueCredential, verifyCredential } from '../services/credentialService.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/errors.js';

const router = express.Router();

// Public endpoint so employers and other institutions can verify a credential.
router.get(
  '/verify/:code',
  asyncHandler(async (req, res) => {
    const result = await verifyCredential(req.params.code);
    res.json(result);
  })
);

router.use(authenticate);

// Credentials are annual and evidence is drawn from the student's whole
// attempt history, so they may only be requested for the current academic
// year; otherwise the same record could mint one credential per past year.
function resolveAcademicYear(requested, student) {
  if (requested === undefined || requested === null || requested === '') return student.academicYear;
  if (String(requested) !== student.academicYear) {
    throw new ApiError(
      400,
      `Credentials can only be requested for your current academic year (${student.academicYear}).`
    );
  }
  return student.academicYear;
}

router.get(
  '/eligibility',
  asyncHandler(async (req, res) => {
    const academicYear = resolveAcademicYear(req.query.academicYear, req.student);
    const eligibility = await computeEligibility(req.student, academicYear);
    res.json(eligibility);
  })
);

router.post(
  '/issue',
  asyncHandler(async (req, res) => {
    const academicYear = resolveAcademicYear(req.body?.academicYear, req.student);
    const credential = await issueCredential(req.student, academicYear);
    res.status(201).json({ credential, message: 'Annual exam-readiness credential issued.' });
  })
);

router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const credentials = await Credential.find({
      student: req.student._id,
      status: 'issued',
    })
      .sort({ issuedAt: -1 })
      .lean();
    res.json({
      credentials: credentials.map((credential) => ({
        id: credential._id,
        code: credential.code,
        title: credential.title,
        description: credential.description,
        criteria: credential.criteria,
        level: credential.level,
        academicYear: credential.academicYear,
        status: credential.status,
        issuedAt: credential.issuedAt,
        expiresAt: credential.expiresAt,
        issuer: credential.issuer,
        evidence: credential.evidence,
      })),
    });
  })
);

export default router;
