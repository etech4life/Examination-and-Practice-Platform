import express from 'express';
import rateLimit from 'express-rate-limit';
import { Assessment } from '../models/Assessment.js';
import { Course } from '../models/Course.js';
import { ExamSession } from '../models/ExamSession.js';
import { PastPaper } from '../models/PastPaper.js';
import { currentSettings } from '../services/settingsService.js';
import { sameId } from '../utils/tenant.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError, asyncHandler, requireFields } from '../utils/errors.js';
import {
  buildPastPaperQuestions,
  buildQuestionInstances,
  finalizeSession,
  populateSession,
  prepareExistingSession,
  remainingSeconds,
  sanitizeSession,
  startOrResumeSession,
} from '../services/sessionService.js';

const router = express.Router();
router.use(authenticate);

const MAX_INTEGRITY_EVENTS = 200;
const STRIKE_DEBOUNCE_MS = 2000;
// Events the exam client may report. Only `tab_hidden` counts as a strike;
// the rest are logged for staff review. Server-generated reasons
// (server_time_expiry, integrity_auto_submit...) cannot be forged by clients.
const CLIENT_INTEGRITY_EVENTS = new Set([
  'tab_hidden',
  'window_blur',
  'fullscreen_exit',
  'copy_attempt',
  'paste_attempt',
  'context_menu',
  'screenshot_key',
  'devtools_key',
  'print_attempt',
  // Camera checks (log only, never strikes). Reported by the browser after
  // the condition has lasted a few seconds.
  'camera_no_face',
  'camera_multiple_faces',
  'camera_covered',
  'camera_off',
]);
const CAMERA_EVENT_DEBOUNCE_MS = 15000;

async function findOwnedSession(sessionId, studentId) {
  if (!/^[a-fA-F0-9]{24}$/.test(String(sessionId))) {
    throw new ApiError(404, 'Exam session not found.');
  }
  const session = await ExamSession.findOne({ _id: sessionId, student: studentId });
  if (!session) throw new ApiError(404, 'Exam session not found.');
  return session;
}

const NOT_YOUR_SCHOOL = 'Assessment not found.';
const NOT_YOUR_YEAR = 'This assessment is not part of your registered academic year.';

// Resolves an assessment the student may sit, plus how to build its questions.
// Past-paper assessments are unpublished (they are reached from the paper) and
// are scoped by the paper's programme/year rather than the course's.
async function loadAssessmentForStudent(assessmentId, student) {
  if (!/^[a-fA-F0-9]{24}$/.test(String(assessmentId))) {
    throw new ApiError(404, 'Assessment not found.');
  }
  const assessment = await Assessment.findById(assessmentId);
  if (!assessment || (!assessment.published && !assessment.pastPaper)) {
    throw new ApiError(404, 'Assessment not found.');
  }
  const course = await Course.findById(assessment.course);
  if (!course) throw new ApiError(404, 'Assessment course not found.');
  // Another school's assessment is reported as missing, not forbidden.
  if (!sameId(course.institution, student.institution)) throw new ApiError(404, NOT_YOUR_SCHOOL);

  if (assessment.pastPaper) {
    const paper = await PastPaper.findById(assessment.pastPaper).lean();
    if (!paper || !paper.verified || !sameId(paper.institution, student.institution)) {
      throw new ApiError(404, 'Past paper not found.');
    }
    if (paper.program !== student.program || paper.yearOfStudy !== student.yearOfStudy) {
      throw new ApiError(403, NOT_YOUR_YEAR);
    }
    return { assessment, course, buildQuestions: async () => buildPastPaperQuestions(paper) };
  }

  if (course.program !== student.program || course.yearOfStudy !== student.yearOfStudy) {
    throw new ApiError(403, NOT_YOUR_YEAR);
  }
  return {
    assessment,
    course,
    buildQuestions: () => buildQuestionInstances(course._id, assessment),
  };
}

// Too many wrong access codes in a row from one student slows them down,
// so a short code cannot be guessed by brute force.
const startLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.student?._id || req.ip),
  message: { message: 'Too many attempts to open this exam. Please wait a few minutes.' },
});

const fmtWhen = (date) =>
  new Date(date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Kigali' });

// Schedule, attempt limit and access code. Only checked when a NEW attempt
// would start: an attempt already in progress can always be resumed.
async function assertMayStartNewAttempt(assessment, student, accessCode) {
  const now = Date.now();
  if (assessment.opensAt && now < new Date(assessment.opensAt).getTime()) {
    throw new ApiError(403, `This assessment opens on ${fmtWhen(assessment.opensAt)}.`, {
      code: 'NOT_OPEN',
      opensAt: assessment.opensAt,
    });
  }
  if (assessment.closesAt && now >= new Date(assessment.closesAt).getTime()) {
    throw new ApiError(403, `This assessment closed on ${fmtWhen(assessment.closesAt)}.`, {
      code: 'CLOSED',
      closesAt: assessment.closesAt,
    });
  }
  if (assessment.maxAttempts > 0) {
    const used = await ExamSession.countDocuments({
      student: student._id,
      assessment: assessment._id,
      status: { $ne: 'in_progress' },
    });
    if (used >= assessment.maxAttempts) {
      throw new ApiError(
        403,
        `You have used all ${assessment.maxAttempts} attempt${assessment.maxAttempts === 1 ? '' : 's'} for this assessment.`,
        { code: 'NO_ATTEMPTS_LEFT' }
      );
    }
  }
  if (assessment.accessCode) {
    const given = String(accessCode ?? '').trim();
    if (!given) {
      throw new ApiError(403, 'Enter the access code your invigilator gives you.', { code: 'ACCESS_CODE_REQUIRED' });
    }
    if (given.toUpperCase() !== assessment.accessCode.toUpperCase()) {
      throw new ApiError(403, 'That access code is not correct.', { code: 'ACCESS_CODE_WRONG' });
    }
  }
}

router.post(
  '/start',
  startLimiter,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['assessmentId']);
    const { assessment, course, buildQuestions } = await loadAssessmentForStudent(
      req.body.assessmentId,
      req.student
    );

    const active = await ExamSession.findOne({
      student: req.student._id,
      status: 'in_progress',
      assessment: assessment._id,
    }).select('_id');
    if (!active && !assessment.pastPaper) {
      await assertMayStartNewAttempt(assessment, req.student, req.body.accessCode);
    }

    const { session, resumed } = await startOrResumeSession({
      student: req.student,
      assessment,
      course,
      buildQuestions,
    });

    res.status(resumed ? 200 : 201).json({
      resumed,
      message: resumed ? 'Resumed your active server-timed session.' : 'Secure server-timed session started.',
      session: sanitizeSession(session),
    });
  })
);

router.get(
  '/active',
  asyncHandler(async (req, res) => {
    const session = await ExamSession.findOne({
      student: req.student._id,
      status: 'in_progress',
    });
    if (!session) return res.json({ session: null });

    const prepared = await prepareExistingSession(session);
    res.json({
      session: sanitizeSession(prepared),
      expired: prepared.status !== 'in_progress',
    });
  })
);

router.post(
  '/:sessionId/begin',
  asyncHandler(async (req, res) => {
    const session = await findOwnedSession(req.params.sessionId, req.student._id);

    if (session.status !== 'in_progress') {
      await populateSession(session);
      return res.status(409).json({
        message: 'This session has already been submitted.',
        session: sanitizeSession(session),
      });
    }

    if (session.begun !== false) {
      await populateSession(session);
      return res.json({ session: sanitizeSession(session) });
    }

    const now = new Date();
    let endsAt = now.getTime() + session.durationSeconds * 1000;
    // A scheduled paper ends at its closing time (plus the candidate's extra
    // time), even for a student who starts late.
    const assessment = await Assessment.findById(session.assessment).select('closesAt requireCamera').lean();
    // The browser confirms the camera is on and a face was seen. This is a
    // gate for honest students and an audit record, not proof: a modified
    // client could send it without a camera.
    const cameraRequired = assessment?.requireCamera !== false;
    if (cameraRequired && req.body?.cameraReady !== true) {
      throw new ApiError(403, 'Turn on your camera to start this exam.', { code: 'CAMERA_REQUIRED' });
    }
    if (assessment?.closesAt) {
      const hardStop = new Date(assessment.closesAt).getTime() + (session.extraSeconds || 0) * 1000;
      if (hardStop <= now.getTime()) {
        throw new ApiError(403, 'This assessment has closed.', { code: 'CLOSED' });
      }
      endsAt = Math.min(endsAt, hardStop);
    }
    if (cameraRequired) {
      session.integrityEvents.push({ type: 'camera_ready', at: now, meta: { message: 'Camera on and face detected at start' } });
    }
    session.begun = true;
    session.begunAt = now;
    session.startedAt = now;
    session.endsAt = new Date(endsAt);
    // Keep remaining-time maths consistent with a shortened window.
    session.durationSeconds = Math.round((endsAt - now.getTime()) / 1000);
    await session.save();
    await populateSession(session);

    res.json({
      message: 'Clock started. Good luck.',
      session: sanitizeSession(session),
    });
  })
);

router.get(
  '/:sessionId/clock',
  asyncHandler(async (req, res) => {
    const session = await findOwnedSession(req.params.sessionId, req.student._id);

    if (session.status === 'in_progress' && remainingSeconds(session) <= 0) {
      await finalizeSession(session, {
        expired: true,
        autoSubmitted: true,
        reason: 'server_time_expiry',
      });
    }

    res.json({
      serverNow: new Date().toISOString(),
      endsAt: session.endsAt,
      remainingSeconds: remainingSeconds(session),
      status: session.status,
    });
  })
);

router.get(
  '/:sessionId',
  asyncHandler(async (req, res) => {
    const session = await findOwnedSession(req.params.sessionId, req.student._id);
    const prepared = await prepareExistingSession(session);
    res.json({ session: sanitizeSession(prepared) });
  })
);

router.patch(
  '/:sessionId/answer',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['instanceId']);
    const session = await findOwnedSession(req.params.sessionId, req.student._id);

    if (session.status !== 'in_progress') {
      await populateSession(session);
      return res.status(409).json({
        message: 'This session is already submitted.',
        session: sanitizeSession(session),
      });
    }

    if (session.begun === false) {
      throw new ApiError(409, 'Start the examination before saving answers.');
    }

    if (remainingSeconds(session) <= 0) {
      await finalizeSession(session, {
        expired: true,
        autoSubmitted: true,
        reason: 'server_time_expiry',
      });
      await populateSession(session);
      return res.json({
        expired: true,
        remainingSeconds: 0,
        session: sanitizeSession(session),
      });
    }

    const question = session.questions.find(
      (entry) => entry.instanceId === req.body.instanceId
    );
    if (!question) throw new ApiError(404, 'Question does not belong to this session.');

    const value = String(req.body.value ?? '').slice(0, 6000);
    const answer = session.answers.find((entry) => entry.instanceId === req.body.instanceId);
    if (answer) {
      answer.value = value;
      answer.updatedAt = new Date();
    } else {
      session.answers.push({
        instanceId: req.body.instanceId,
        value,
        updatedAt: new Date(),
      });
    }

    if (req.body.currentIndex !== undefined) {
      const index = Number(req.body.currentIndex);
      if (Number.isInteger(index) && index >= 0 && index < session.questions.length) {
        session.currentIndex = index;
      }
    }

    await session.save();

    res.json({
      savedAt: new Date().toISOString(),
      serverNow: new Date().toISOString(),
      remainingSeconds: remainingSeconds(session),
      answeredCount: session.answers.filter((entry) => String(entry.value).trim()).length,
      totalQuestions: session.questions.length,
    });
  })
);

router.post(
  '/:sessionId/submit',
  asyncHandler(async (req, res) => {
    const session = await findOwnedSession(req.params.sessionId, req.student._id);

    if (session.status === 'in_progress') {
      if (Array.isArray(req.body?.answers)) {
        const validIds = new Set(session.questions.map((question) => question.instanceId));
        for (const entry of req.body.answers.slice(0, 200)) {
          if (!entry?.instanceId || !validIds.has(entry.instanceId)) continue;
          const value = String(entry.value ?? '').slice(0, 6000);
          const existing = session.answers.find(
            (answer) => answer.instanceId === entry.instanceId
          );
          if (existing) {
            existing.value = value;
            existing.updatedAt = new Date();
          } else {
            session.answers.push({
              instanceId: entry.instanceId,
              value,
              updatedAt: new Date(),
            });
          }
        }
        await session.save();
      }

      await finalizeSession(session, {
        expired: remainingSeconds(session) <= 0,
        autoSubmitted: false,
        reason: 'student_submit',
      });
    }

    await populateSession(session);
    res.json({ session: sanitizeSession(session) });
  })
);

router.post(
  '/:sessionId/integrity',
  asyncHandler(async (req, res) => {
    const type = String(req.body?.type || 'tab_hidden').slice(0, 40);
    if (!CLIENT_INTEGRITY_EVENTS.has(type)) {
      throw new ApiError(400, 'Unknown integrity event type.');
    }
    const session = await findOwnedSession(req.params.sessionId, req.student._id);

    if (session.status !== 'in_progress') {
      await populateSession(session);
      return res.json({ action: 'already_submitted', session: sanitizeSession(session) });
    }
    if (session.begun === false) {
      return res.json({ action: 'ignored', tabSwitchCount: session.tabSwitchCount });
    }

    // One switch away can fire several browser events (visibilitychange plus
    // a retry after a network blip). Count at most one strike per window.
    const now = Date.now();
    const lastStrike = [...session.integrityEvents]
      .reverse()
      .find((event) => event.type === 'tab_hidden');
    const isDuplicateStrike =
      type === 'tab_hidden' && lastStrike && now - new Date(lastStrike.at).getTime() < STRIKE_DEBOUNCE_MS;
    // A flickering camera condition is one event, not dozens.
    const lastSame = type.startsWith('camera_')
      ? [...session.integrityEvents].reverse().find((event) => event.type === type)
      : null;
    const isDuplicateCamera = Boolean(lastSame && now - new Date(lastSame.at).getTime() < CAMERA_EVENT_DEBOUNCE_MS);

    // Cap message size and event count: this is client-supplied and would
    // otherwise let one session grow toward MongoDB's 16 MB document limit.
    if (!isDuplicateStrike && !isDuplicateCamera && session.integrityEvents.length < MAX_INTEGRITY_EVENTS) {
      session.integrityEvents.push({
        type,
        at: new Date(now),
        meta: { message: String(req.body.message || '').slice(0, 300) },
      });
    }

    if (type === 'tab_hidden' && !isDuplicateStrike) {
      session.tabSwitchCount += 1;
    }

    // Rules are admin-configurable (Rules & Security): the limit, and whether
    // reaching it auto-submits or only flags the session for review.
    const { maxTabSwitches, integrityAction } = currentSettings(session.institution || req.student.institution);
    if (integrityAction === 'auto_submit' && session.tabSwitchCount >= maxTabSwitches) {
      await finalizeSession(session, {
        autoSubmitted: true,
        reason: 'integrity_auto_submit',
      });
      await populateSession(session);
      return res.json({
        action: 'auto_submitted',
        message: 'The examination was auto-submitted after repeated tab switches.',
        tabSwitchCount: session.tabSwitchCount,
        session: sanitizeSession(session),
      });
    }

    await session.save();
    res.json({
      action: type === 'tab_hidden' ? 'flagged' : 'logged',
      tabSwitchCount: session.tabSwitchCount,
      remainingStrikes: Math.max(0, maxTabSwitches - session.tabSwitchCount),
      maxTabSwitches,
      integrityAction,
    });
  })
);

export default router;
