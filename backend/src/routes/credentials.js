import express from 'express';
import rateLimit from 'express-rate-limit';
import { Credential } from '../models/Credential.js';
import { computeEligibility, issueCredential, summarizeCredential, verifyCredential } from '../services/credentialService.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/errors.js';

const router = express.Router();

// Codes carry 64 random bits, but a public lookup is still rate limited per
// address so nobody can sweep the code space.
const verifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many verification requests. Please wait a few minutes and try again.' },
});

// Public endpoint so employers and other institutions can verify a credential.
router.get(
  '/verify/:code',
  verifyLimiter,
  asyncHandler(async (req, res) => {
    const code = String(req.params.code || '').trim();
    if (!/^[A-Za-z0-9-]{6,80}$/.test(code)) {
      return res.json({ valid: false, status: 'not_found', reason: 'That is not a valid certificate code.' });
    }
    const result = await verifyCredential(code);
    res.set('Cache-Control', 'no-store');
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

// Every certificate the student holds, revoked ones included so the status
// they see matches what the public verification page says.
router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const credentials = await Credential.find({ student: req.student._id }).sort({ issuedAt: -1 }).lean();
    res.json({ credentials: credentials.map(summarizeCredential) });
  })
);

export default router;
