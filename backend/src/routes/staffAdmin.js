import express from 'express';
import mongoose from 'mongoose';
import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';
import { Assessment } from '../models/Assessment.js';
import { Question } from '../models/Question.js';
import { ExamSession } from '../models/ExamSession.js';
import { requireRole } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/errors.js';
import { currentSettings, updateSettings } from '../services/settingsService.js';
import { sameId } from '../utils/tenant.js';
import rateLimit from 'express-rate-limit';
import { convertPaper, textFromFile } from '../services/questionImport.js';
import { llmEnabled } from '../services/aiService.js';
import { applyReleaseRules, recomputeTotals } from '../services/sessionService.js';
import { sessionSecondsUsed } from '../utils/sessionTime.js';
import { Credential } from '../models/Credential.js';
import { Institution } from '../models/Institution.js';
import { setCredentialStatus } from '../services/credentialService.js';
import { invalidateInstitutions } from '../services/institutionService.js';
import { assertImageDataUrl } from '../utils/images.js';

// Staff management API: assessments, question bank, exam rules and account
// actions. Lecturers manage the modules of their own programme; admins manage
// everything and are the only ones who change platform rules or accounts.
// Mounted inside routes/staff.js (after `authenticate`); requireRole here
// still rejects any request that reaches it without a staff identity.
const router = express.Router();
router.use(requireRole('lecturer', 'admin'));

const isAdmin = (staff) => staff.role === 'admin';
const MODES = ['practice', 'mock', 'exam'];
const QUESTION_TYPES = ['mcq', 'truefalse', 'numeric', 'short', 'essay'];
const DIFFICULTIES = ['easy', 'medium', 'hard'];

function adminOnly(req, _res, next) {
  if (!isAdmin(req.student)) {
    return next(new ApiError(403, 'Only administrators can perform this action.', { code: 'ADMIN_ONLY' }));
  }
  next();
}

function assertObjectId(value, label = 'identifier') {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(400, `Invalid ${label}.`);
}

async function scopedCourse(staff, courseId) {
  assertObjectId(courseId, 'module id');
  const course = await Course.findById(courseId);
  // Another school's module is reported exactly like a missing one.
  if (!course || !sameId(course.institution, staff.institution) || (!isAdmin(staff) && course.program !== staff.program)) {
    throw new ApiError(404, 'Module not found in your scope.');
  }
  return course;
}

async function scopedAssessment(staff, id) {
  assertObjectId(id, 'assessment id');
  const assessment = await Assessment.findById(id);
  if (!assessment || assessment.pastPaper) throw new ApiError(404, 'Assessment not found.');
  await scopedCourse(staff, assessment.course);
  return assessment;
}

function courseScope(staff) {
  return isAdmin(staff)
    ? { institution: staff.institution }
    : { institution: staff.institution, program: staff.program };
}

const text = (value, max) => String(value ?? '').trim().slice(0, max);

// ---------------------------------------------------------------------------
// Modules in scope (for selectors)
// ---------------------------------------------------------------------------
router.get(
  '/modules',
  asyncHandler(async (req, res) => {
    const courses = await Course.find(courseScope(req.student)).sort({ program: 1, yearOfStudy: 1, code: 1 }).lean();
    const counts = await Question.aggregate([
      { $match: { course: { $in: courses.map((c) => c._id) } } },
      { $group: { _id: '$course', active: { $sum: { $cond: ['$active', 1, 0] } }, total: { $sum: 1 } } },
    ]);
    const byId = new Map(counts.map((row) => [String(row._id), row]));
    res.json({
      modules: courses.map((course) => ({
        id: course._id,
        code: course.code,
        title: course.title,
        program: course.program,
        yearOfStudy: course.yearOfStudy,
        topics: course.topics.map((topic) => ({ key: topic.key, title: topic.title })),
        activeQuestions: byId.get(String(course._id))?.active || 0,
        archivedQuestions: (byId.get(String(course._id))?.total || 0) - (byId.get(String(course._id))?.active || 0),
      })),
    });
  })
);

// ---------------------------------------------------------------------------
// Assessments
// ---------------------------------------------------------------------------
function readAssessmentBody(body, { partial }) {
  const out = {};
  const has = (key) => body[key] !== undefined;
  if (!partial || has('title')) {
    out.title = text(body.title, 120);
    if (out.title.length < 3) throw new ApiError(400, 'Title must be at least 3 characters.');
  }
  if (!partial || has('mode')) {
    if (!MODES.includes(body.mode)) throw new ApiError(400, 'Mode must be practice, mock or exam.');
    out.mode = body.mode;
  }
  if (has('description')) out.description = text(body.description, 600);
  const int = (key, min, max, label) => {
    if (!partial || has(key)) {
      const value = Number(body[key]);
      if (!Number.isInteger(value) || value < min || value > max) {
        throw new ApiError(400, `${label} must be a whole number from ${min} to ${max}.`);
      }
      out[key] = value;
    }
  };
  int('durationMinutes', 5, 300, 'Duration');
  int('questionCount', 1, 100, 'Number of questions');
  int('passMark', 1, 100, 'Pass mark');
  if (has('order')) out.order = Math.max(0, Math.min(99, Number(body.order) || 0));
  if (has('hintsAllowed')) out.hintsAllowed = Boolean(body.hintsAllowed);
  if (has('published')) out.published = Boolean(body.published);

  // Schedule and access
  const date = (key, label) => {
    if (!has(key)) return;
    if (body[key] === null || body[key] === '') {
      out[key] = null;
      return;
    }
    const value = new Date(body[key]);
    if (Number.isNaN(value.getTime())) throw new ApiError(400, `${label} is not a valid date and time.`);
    out[key] = value;
  };
  date('opensAt', 'Opening time');
  date('closesAt', 'Closing time');
  if (has('maxAttempts')) {
    const value = Number(body.maxAttempts);
    if (!Number.isInteger(value) || value < 0 || value > 50) throw new ApiError(400, 'Attempts must be 0 (unlimited) to 50.');
    out.maxAttempts = value;
  }
  if (has('accessCode')) {
    const code = text(body.accessCode, 20).toUpperCase();
    if (code && !/^[A-Z0-9-]{4,20}$/.test(code)) {
      throw new ApiError(400, 'Access code: 4 to 20 letters or digits.');
    }
    out.accessCode = code;
  }

  // Questions
  if (has('questionMode')) {
    if (!['random', 'fixed'].includes(body.questionMode)) throw new ApiError(400, 'Question mode must be random or fixed.');
    out.questionMode = body.questionMode;
  }
  if (has('shuffleQuestions')) out.shuffleQuestions = Boolean(body.shuffleQuestions);
  if (has('shuffleOptions')) out.shuffleOptions = Boolean(body.shuffleOptions);
  if (has('requireCamera')) out.requireCamera = Boolean(body.requireCamera);
  if (has('kind')) out.kind = ['quiz', 'cat', 'exam'].includes(body.kind) ? body.kind : '';
  if (has('fixedQuestions')) {
    if (!Array.isArray(body.fixedQuestions)) throw new ApiError(400, 'fixedQuestions must be a list.');
    const ids = [...new Set(body.fixedQuestions.map(String))];
    if (ids.length > 200) throw new ApiError(400, 'A fixed paper can have at most 200 questions.');
    if (ids.some((id) => !mongoose.isValidObjectId(id))) throw new ApiError(400, 'Invalid question in the paper.');
    out.fixedQuestions = ids;
  }
  if (has('blueprint')) {
    if (!Array.isArray(body.blueprint)) throw new ApiError(400, 'blueprint must be a list.');
    if (body.blueprint.length > 30) throw new ApiError(400, 'A blueprint can have at most 30 rows.');
    out.blueprint = body.blueprint.map((rule) => {
      const count = Number(rule?.count);
      if (!Number.isInteger(count) || count < 1 || count > 100) throw new ApiError(400, 'Each blueprint row needs 1 to 100 questions.');
      const difficulty = String(rule?.difficulty || '');
      if (difficulty && !DIFFICULTIES.includes(difficulty)) throw new ApiError(400, 'Blueprint difficulty must be easy, medium or hard.');
      return { topic: text(rule?.topic, 60), difficulty, count };
    });
  }

  // Results
  if (has('resultsRelease')) {
    if (!['immediate', 'after_marking', 'manual'].includes(body.resultsRelease)) {
      throw new ApiError(400, 'Results release must be immediate, after_marking or manual.');
    }
    out.resultsRelease = body.resultsRelease;
  }
  return out;
}

// Checks that need the module: fixed questions and blueprint topics belong to
// it, the window makes sense, and the paper can actually be built.
async function checkAssessmentAgainstModule(assessment, course) {
  if (assessment.opensAt && assessment.closesAt && new Date(assessment.closesAt) <= new Date(assessment.opensAt)) {
    throw new ApiError(400, 'The closing time must be after the opening time.');
  }
  if (assessment.fixedQuestions?.length) {
    const found = await Question.find({ _id: { $in: assessment.fixedQuestions }, course: course._id }).select('_id').lean();
    const ok = new Set(found.map((q) => String(q._id)));
    assessment.fixedQuestions = assessment.fixedQuestions.filter((id) => ok.has(String(id)));
  }
  const keys = new Set(course.topics.map((t) => t.key));
  for (const rule of assessment.blueprint || []) {
    if (rule.topic && !keys.has(rule.topic)) throw new ApiError(400, `Topic "${rule.topic}" is not in ${course.code}.`);
  }
  if (assessment.questionMode === 'fixed' && assessment.published && !assessment.fixedQuestions?.length) {
    throw new ApiError(422, 'Pick at least one question for this fixed paper before publishing.');
  }
}

// How many questions one attempt will have, and how many the bank can supply.
function paperSize(a) {
  if (a.questionMode === 'fixed') return (a.fixedQuestions || []).length;
  if (a.blueprint?.length) return a.blueprint.reduce((sum, rule) => sum + rule.count, 0);
  return a.questionCount;
}

async function presentAssessments(assessments) {
  const ids = assessments.map((a) => a._id);
  const courseIds = [...new Set(assessments.map((a) => String(a.course?._id || a.course)))].map(
    (id) => new mongoose.Types.ObjectId(id)
  );
  const [attempts, bank] = await Promise.all([
    ExamSession.aggregate([
      { $match: { assessment: { $in: ids } } },
      {
        $group: {
          _id: '$assessment',
          total: { $sum: 1 },
          live: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          average: { $avg: { $cond: [{ $eq: ['$status', 'in_progress'] }, null, '$percentage'] } },
          toMark: { $sum: { $cond: [{ $eq: ['$markingStatus', 'pending'] }, 1, 0] } },
          held: {
            $sum: {
              $cond: [{ $and: [{ $ne: ['$status', 'in_progress'] }, { $eq: ['$released', false] }] }, 1, 0],
            },
          },
        },
      },
    ]),
    Question.aggregate([
      { $match: { course: { $in: courseIds }, active: true } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
  ]);
  const attemptsById = new Map(attempts.map((row) => [String(row._id), row]));
  const bankByCourse = new Map(bank.map((row) => [String(row._id), row.count]));
  return assessments.map((a) => {
    const course = a.course && a.course.code ? a.course : null;
    const stats = attemptsById.get(String(a._id));
    return {
      id: a._id,
      title: a.title,
      mode: a.mode,
      description: a.description,
      durationMinutes: a.durationMinutes,
      questionCount: a.questionCount,
      passMark: a.passMark,
      hintsAllowed: a.hintsAllowed,
      published: a.published,
      order: a.order,
      course: course
        ? { id: course._id, code: course.code, title: course.title, program: course.program, yearOfStudy: course.yearOfStudy }
        : { id: a.course },
      bankSize: bankByCourse.get(String(course?._id || a.course)) || 0,
      attempts: stats?.total || 0,
      liveSessions: stats?.live || 0,
      averageScore: stats?.average != null ? Math.round(stats.average * 10) / 10 : null,
      toMark: stats?.toMark || 0,
      heldResults: stats?.held || 0,
      opensAt: a.opensAt || null,
      closesAt: a.closesAt || null,
      maxAttempts: a.maxAttempts || 0,
      accessCode: a.accessCode || '',
      questionMode: a.questionMode || 'random',
      fixedQuestions: (a.fixedQuestions || []).map(String),
      blueprint: (a.blueprint || []).map((rule) => ({ topic: rule.topic || '', difficulty: rule.difficulty || '', count: rule.count })),
      shuffleQuestions: a.shuffleQuestions !== false,
      shuffleOptions: Boolean(a.shuffleOptions),
      requireCamera: a.requireCamera !== false,
      kind: a.kind || '',
      resultsRelease: a.resultsRelease || 'immediate',
      resultsReleasedAt: a.resultsReleasedAt || null,
      paperSize: paperSize(a),
      updatedAt: a.updatedAt,
    };
  });
}

router.get(
  '/assessments',
  asyncHandler(async (req, res) => {
    const filter = { pastPaper: null };
    if (req.query.courseId) {
      const course = await scopedCourse(req.student, req.query.courseId);
      filter.course = course._id;
    } else {
      filter.course = { $in: await Course.find(courseScope(req.student)).distinct('_id') };
    }
    const assessments = await Assessment.find(filter)
      .populate('course', 'code title program yearOfStudy')
      .sort({ updatedAt: -1 })
      .lean();
    assessments.sort(
      (a, b) =>
        (a.course?.code || '').localeCompare(b.course?.code || '') ||
        MODES.indexOf(a.mode) - MODES.indexOf(b.mode) ||
        a.order - b.order
    );
    res.json({ assessments: await presentAssessments(assessments) });
  })
);

router.post(
  '/assessments',
  asyncHandler(async (req, res) => {
    const course = await scopedCourse(req.student, req.body?.courseId);
    const data = readAssessmentBody(req.body || {}, { partial: false });
    const assessment = new Assessment({
      course: course._id,
      hintsAllowed: data.mode === 'practice',
      published: false,
      ...data,
    });
    await checkAssessmentAgainstModule(assessment, course);
    if (assessment.published) {
      const bank = await Question.countDocuments({ course: course._id, active: true });
      if (!bank) throw new ApiError(422, 'Add at least one active question to this module before publishing.');
    }
    await assessment.save();
    await assessment.populate('course', 'code title program yearOfStudy');
    const [presented] = await presentAssessments([assessment.toObject()]);
    res.status(201).json({ assessment: presented, message: 'Assessment created.' });
  })
);

router.patch(
  '/assessments/:id',
  asyncHandler(async (req, res) => {
    const assessment = await scopedAssessment(req.student, req.params.id);
    const data = readAssessmentBody(req.body || {}, { partial: true });
    if (!Object.keys(data).length) throw new ApiError(400, 'Nothing to update.');
    if (data.published === true) {
      const bank = await Question.countDocuments({ course: assessment.course, active: true });
      if (!bank) throw new ApiError(422, 'Add at least one active question to this module before publishing.');
    }
    // Changing how results are released only affects attempts submitted later.
    Object.assign(assessment, data);
    await checkAssessmentAgainstModule(assessment, await Course.findById(assessment.course));
    await assessment.save();
    await assessment.populate('course', 'code title program yearOfStudy');
    const [presented] = await presentAssessments([assessment.toObject()]);
    res.json({ assessment: presented, message: 'Assessment updated.' });
  })
);

router.delete(
  '/assessments/:id',
  asyncHandler(async (req, res) => {
    const assessment = await scopedAssessment(req.student, req.params.id);
    const attempts = await ExamSession.countDocuments({ assessment: assessment._id });
    if (attempts) {
      throw new ApiError(
        409,
        `This assessment has ${attempts} attempt${attempts === 1 ? '' : 's'} on record and cannot be deleted. Unpublish it instead to hide it from students.`
      );
    }
    await assessment.deleteOne();
    res.json({ message: 'Assessment deleted.' });
  })
);

// Releases held results: every submitted attempt that is fully marked becomes
// visible to its student. Attempts still waiting for marking stay held and
// are released automatically once marked.
router.post(
  '/assessments/:id/release',
  asyncHandler(async (req, res) => {
    const assessment = await scopedAssessment(req.student, req.params.id);
    assessment.resultsReleasedAt = new Date();
    await assessment.save();
    const released = await ExamSession.updateMany(
      { assessment: assessment._id, status: { $ne: 'in_progress' }, released: false, markingStatus: { $ne: 'pending' } },
      { $set: { released: true } }
    );
    const waiting = await ExamSession.countDocuments({ assessment: assessment._id, markingStatus: 'pending' });
    res.json({
      released: released.modifiedCount,
      waiting,
      message: `Results released to ${released.modifiedCount} attempt${released.modifiedCount === 1 ? '' : 's'}.${
        waiting ? ` ${waiting} still need marking and will be released once marked.` : ''
      }`,
    });
  })
);

function attemptRow(s, passMark) {
  return {
    id: s._id,
    registrationNumber: s.student?.registrationNumber || '',
    fullName: s.student?.fullName || 'Unknown student',
    status: s.status,
    score: s.score,
    maxScore: s.maxScore,
    percentage: s.percentage,
    passed: s.percentage >= passMark,
    released: s.released !== false,
    markingStatus: s.markingStatus || 'none',
    tabSwitchCount: s.tabSwitchCount || 0,
    autoSubmitted: Boolean(s.autoSubmitted),
    extraMinutes: Math.round((s.extraSeconds || 0) / 60),
    timeUsedSeconds: s.submittedAt ? sessionSecondsUsed(s) : null,
    submittedAt: s.submittedAt || null,
  };
}

// Mark sheet: one row per student (best and latest attempt) plus every attempt.
router.get(
  '/assessments/:id/results',
  asyncHandler(async (req, res) => {
    const assessment = await scopedAssessment(req.student, req.params.id);
    const sessions = await ExamSession.find({ assessment: assessment._id, status: { $ne: 'in_progress' } })
      .select('student status score maxScore percentage released markingStatus tabSwitchCount autoSubmitted extraSeconds durationSeconds startedAt begunAt submittedAt')
      .populate('student', 'registrationNumber fullName')
      .sort({ submittedAt: 1 })
      .lean();
    const attempts = sessions.map((s) => attemptRow(s, assessment.passMark));
    const byStudent = new Map();
    for (const row of attempts) {
      const key = row.registrationNumber || String(row.id);
      const entry = byStudent.get(key) || { registrationNumber: row.registrationNumber, fullName: row.fullName, attempts: 0, best: 0, last: 0, lastSubmittedAt: null, toMark: 0 };
      entry.attempts += 1;
      entry.best = Math.max(entry.best, row.percentage || 0);
      entry.last = row.percentage || 0;
      entry.lastSubmittedAt = row.submittedAt;
      if (row.markingStatus === 'pending') entry.toMark += 1;
      byStudent.set(key, entry);
    }
    const students = [...byStudent.values()]
      .map((s) => ({ ...s, passed: s.best >= assessment.passMark }))
      .sort((a, b) => a.registrationNumber.localeCompare(b.registrationNumber));
    res.json({ passMark: assessment.passMark, students, attempts });
  })
);

const round2 = (n) => Math.round(n * 100) / 100;

// Question analysis (classical item analysis): facility (how many got it
// right), discrimination (upper 27% minus lower 27%) and, for multiple
// choice, how often each option was picked. Flags likely broken questions.
router.get(
  '/assessments/:id/analysis',
  asyncHandler(async (req, res) => {
    const assessment = await scopedAssessment(req.student, req.params.id);
    const sessions = await ExamSession.find({ assessment: assessment._id, status: { $ne: 'in_progress' } })
      .select('questions answers feedback percentage')
      .lean();
    const n = sessions.length;
    const ranked = [...sessions].sort((a, b) => (b.percentage || 0) - (a.percentage || 0));
    const groupSize = n >= 4 ? Math.max(1, Math.round(n * 0.27)) : 0;
    const upper = new Set(ranked.slice(0, groupSize).map((s) => String(s._id)));
    const lower = new Set(ranked.slice(n - groupSize).map((s) => String(s._id)));

    const items = new Map();
    for (const s of sessions) {
      const answers = new Map((s.answers || []).map((a) => [a.instanceId, String(a.value || '').trim()]));
      const feedback = new Map((s.feedback || []).map((f) => [f.instanceId, f]));
      for (const q of s.questions || []) {
        const key = q.questionId ? String(q.questionId) : `p:${q.prompt.slice(0, 120)}`;
        if (!items.has(key)) {
          items.set(key, {
            questionId: q.questionId || null,
            prompt: q.prompt.slice(0, 400),
            type: q.type,
            topic: q.topicTitle || q.topic,
            difficulty: q.difficulty,
            marks: q.marks,
            correctAnswer: q.type === 'mcq' || q.type === 'truefalse' ? q.correctAnswer : '',
            options: (q.options || []).map((o) => ({ key: o.key, text: o.text.slice(0, 160), picks: 0 })),
            seen: 0, answered: 0, score: 0, upper: [0, 0], lower: [0, 0],
          });
        }
        const item = items.get(key);
        const f = feedback.get(q.instanceId);
        const fraction = f && f.max ? (f.awarded || 0) / f.max : 0;
        const value = answers.get(q.instanceId) || '';
        item.seen += 1;
        item.score += fraction;
        if (value) item.answered += 1;
        if (q.type === 'mcq' || q.type === 'truefalse') {
          const pick = q.type === 'mcq' ? value.toUpperCase() : value.toLowerCase();
          const option = item.options.find((o) => o.key === pick);
          if (option) option.picks += 1;
          else if (q.type === 'truefalse' && pick) {
            item.options.push({ key: pick, text: pick === 'true' ? 'True' : 'False', picks: 1 });
          }
        }
        const id = String(s._id);
        if (upper.has(id)) { item.upper[0] += fraction; item.upper[1] += 1; }
        if (lower.has(id)) { item.lower[0] += fraction; item.lower[1] += 1; }
      }
    }

    const questions = [...items.values()].map((item) => {
      const facility = item.seen ? Math.round((item.score / item.seen) * 100) : 0;
      const discrimination =
        item.upper[1] && item.lower[1] ? round2(item.upper[0] / item.upper[1] - item.lower[0] / item.lower[1]) : null;
      const flags = [];
      if (item.seen >= 5) {
        if (facility <= 20) flags.push('Very few get this right. Check the answer key and the wording.');
        else if (facility >= 95) flags.push('Almost everyone gets this right. It may be too easy.');
      }
      if (discrimination !== null && item.seen >= 8) {
        if (discrimination < 0) flags.push('Weaker students do better than stronger ones. The key may be wrong or the question misleading.');
        else if (discrimination < 0.15) flags.push('Does not separate strong from weak students.');
      }
      if (item.type === 'mcq' && item.seen >= 10) {
        const unused = item.options.filter((o) => o.key !== item.correctAnswer && o.picks === 0).map((o) => o.key);
        if (unused.length) flags.push(`Option${unused.length > 1 ? 's' : ''} ${unused.join(', ')} never chosen: replace with a likelier wrong answer.`);
        const top = [...item.options].sort((a, b) => b.picks - a.picks)[0];
        if (top && top.key !== item.correctAnswer && top.picks > (item.options.find((o) => o.key === item.correctAnswer)?.picks || 0)) {
          flags.push(`More students chose ${top.key} than the correct ${item.correctAnswer}.`);
        }
      }
      if (item.seen >= 5 && item.answered / item.seen < 0.7) flags.push('Often left blank: students may run out of time or not understand it.');
      return {
        questionId: item.questionId,
        prompt: item.prompt,
        type: item.type,
        topic: item.topic,
        difficulty: item.difficulty,
        marks: item.marks,
        correctAnswer: item.correctAnswer,
        attempts: item.seen,
        answeredRate: item.seen ? Math.round((item.answered / item.seen) * 100) : 0,
        facility,
        discrimination,
        options: item.options,
        flags,
      };
    });
    questions.sort((a, b) => b.flags.length - a.flags.length || a.facility - b.facility);

    const scores = sessions.map((s) => s.percentage || 0).sort((a, b) => a - b);
    const distribution = Array.from({ length: 10 }, (_, i) => ({
      from: i * 10,
      to: i === 9 ? 100 : i * 10 + 9,
      count: scores.filter((p) => (i === 9 ? p >= 90 : p >= i * 10 && p < i * 10 + 10)).length,
    }));
    const mid = Math.floor(scores.length / 2);
    res.json({
      summary: {
        attempts: n,
        average: n ? round2(scores.reduce((a, b) => a + b, 0) / n) : 0,
        median: n ? (scores.length % 2 ? scores[mid] : round2((scores[mid - 1] + scores[mid]) / 2)) : 0,
        highest: n ? scores[n - 1] : 0,
        lowest: n ? scores[0] : 0,
        passRate: n ? Math.round((scores.filter((p) => p >= assessment.passMark).length / n) * 100) : 0,
        passMark: assessment.passMark,
        flagged: questions.filter((q) => q.flags.length).length,
      },
      distribution,
      questions,
    });
  })
);

// ---------------------------------------------------------------------------
// Marking queue: written answers waiting for a teacher
// ---------------------------------------------------------------------------
router.get(
  '/marking',
  asyncHandler(async (req, res) => {
    const courseIds = await Course.find(courseScope(req.student)).distinct('_id');
    const filter = { course: { $in: courseIds }, markingStatus: req.query.status === 'done' ? 'done' : 'pending' };
    if (req.query.assessmentId) {
      assertObjectId(req.query.assessmentId, 'assessment id');
      filter.assessment = req.query.assessmentId;
    }
    const sessions = await ExamSession.find(filter)
      .select('student course assessment submittedAt feedback percentage released')
      .populate('student', 'registrationNumber fullName')
      .populate('course', 'code title')
      .populate('assessment', 'title mode resultsRelease')
      .sort({ submittedAt: 1 })
      .limit(200)
      .lean();
    res.json({
      sessions: sessions.map((s) => ({
        id: s._id,
        student: { registrationNumber: s.student?.registrationNumber || '', fullName: s.student?.fullName || 'Unknown student' },
        course: { code: s.course?.code || '', title: s.course?.title || '' },
        assessment: { id: s.assessment?._id, title: s.assessment?.title || 'Assessment', mode: s.assessment?.mode, resultsRelease: s.assessment?.resultsRelease },
        submittedAt: s.submittedAt,
        toMark: (s.feedback || []).filter((f) => f.needsMarking).length,
        marked: (s.feedback || []).filter((f) => f.markedAt).length,
        percentage: s.percentage,
        released: s.released !== false,
      })),
    });
  })
);

async function scopedSession(staff, id) {
  assertObjectId(id, 'session id');
  const session = await ExamSession.findById(id);
  if (!session) throw new ApiError(404, 'Attempt not found.');
  await scopedCourse(staff, session.course);
  return session;
}

function markingView(session, assessment) {
  const answers = new Map((session.answers || []).map((a) => [a.instanceId, a.value]));
  const feedback = new Map((session.feedback || []).map((f) => [f.instanceId, f]));
  return {
    id: session._id,
    student: { registrationNumber: session.student?.registrationNumber || '', fullName: session.student?.fullName || '' },
    course: { code: session.course?.code || '', title: session.course?.title || '' },
    assessment: { id: assessment?._id, title: assessment?.title || '', passMark: assessment?.passMark ?? 50, resultsRelease: assessment?.resultsRelease || 'immediate' },
    submittedAt: session.submittedAt,
    score: session.score,
    maxScore: session.maxScore,
    percentage: session.percentage,
    released: session.released !== false,
    markingStatus: session.markingStatus,
    answers: (session.questions || [])
      .filter((q) => q.type === 'short' || q.type === 'essay')
      .map((q) => {
        const f = feedback.get(q.instanceId) || {};
        return {
          instanceId: q.instanceId,
          type: q.type,
          prompt: q.prompt,
          topic: q.topicTitle || q.topic,
          marks: q.marks,
          modelAnswer: q.rubric?.modelAnswer || q.correctAnswer || '',
          keywords: q.rubric?.keywords || [],
          answer: answers.get(q.instanceId) || '',
          suggested: f.autoAwarded ?? f.awarded ?? 0,
          aiFeedback: f.aiFeedback || '',
          awarded: f.awarded ?? 0,
          teacherComment: f.teacherComment || '',
          needsMarking: Boolean(f.needsMarking),
          markedAt: f.markedAt || null,
        };
      }),
    objectiveScore: (session.feedback || [])
      .filter((f) => {
        const q = session.questions.find((x) => x.instanceId === f.instanceId);
        return q && q.type !== 'short' && q.type !== 'essay';
      })
      .reduce((sum, f) => sum + (f.awarded || 0), 0),
  };
}

router.get(
  '/marking/:sessionId',
  asyncHandler(async (req, res) => {
    const session = await scopedSession(req.student, req.params.sessionId);
    if (session.status === 'in_progress') throw new ApiError(409, 'This attempt is still in progress.');
    await session.populate([
      { path: 'student', select: 'registrationNumber fullName' },
      { path: 'course', select: 'code title' },
    ]);
    const assessment = await Assessment.findById(session.assessment).lean();
    res.json({ attempt: markingView(session, assessment) });
  })
);

// Saves teacher marks (any written answer, also re-marking one already
// marked). Totals are recalculated, and results are released when the
// assessment's rule allows it.
router.post(
  '/marking/:sessionId',
  asyncHandler(async (req, res) => {
    const session = await scopedSession(req.student, req.params.sessionId);
    if (session.status === 'in_progress') throw new ApiError(409, 'This attempt is still in progress.');
    const marks = Array.isArray(req.body?.marks) ? req.body.marks.slice(0, 200) : null;
    if (!marks?.length) throw new ApiError(400, 'Send a non-empty "marks" list.');
    const assessment = await Assessment.findById(session.assessment).lean();

    for (const mark of marks) {
      const question = session.questions.find((q) => q.instanceId === mark?.instanceId);
      if (!question || (question.type !== 'short' && question.type !== 'essay')) {
        throw new ApiError(400, 'Only written answers in this attempt can be marked.');
      }
      const awarded = Number(mark.awarded);
      if (!Number.isFinite(awarded) || awarded < 0 || awarded > question.marks) {
        throw new ApiError(400, `Marks for a ${question.marks}-mark question must be 0 to ${question.marks}.`);
      }
      let entry = session.feedback.find((f) => f.instanceId === question.instanceId);
      if (!entry) {
        session.feedback.push({ instanceId: question.instanceId, topic: question.topic, topicTitle: question.topicTitle, max: question.marks, awarded: 0, autoAwarded: 0 });
        entry = session.feedback[session.feedback.length - 1];
      }
      if (entry.autoAwarded == null) entry.autoAwarded = entry.awarded;
      entry.awarded = Math.round(awarded * 2) / 2;
      entry.correct = entry.awarded >= question.marks / 2;
      entry.teacherComment = text(mark.comment, 1500);
      entry.needsMarking = false;
      entry.markedBy = req.student._id;
      entry.markedAt = new Date();
    }

    recomputeTotals(session, assessment);
    applyReleaseRules(session, assessment);
    await session.save();
    await session.populate([
      { path: 'student', select: 'registrationNumber fullName' },
      { path: 'course', select: 'code title' },
    ]);
    res.json({
      attempt: markingView(session, assessment),
      message:
        session.markingStatus === 'pending'
          ? 'Marks saved. Some answers still need marking.'
          : session.released
            ? `Marked: ${session.percentage}%. The student can now see the result.`
            : `Marked: ${session.percentage}%. The result is held until you release it on the assessment.`,
    });
  })
);

// ---------------------------------------------------------------------------
// Question bank
// ---------------------------------------------------------------------------
function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

// Validates one question; returns { value } or { error }. `topics` is the
// module's topic list, extended in place when a new topic is introduced.
function validateQuestion(raw, topics) {
  if (!raw || typeof raw !== 'object') return { error: 'Not a question object.' };
  const type = String(raw.type || '').toLowerCase().trim();
  if (!QUESTION_TYPES.includes(type)) return { error: `Type must be one of ${QUESTION_TYPES.join(', ')}.` };
  const prompt = text(raw.prompt, 3000);
  if (prompt.length < 5) return { error: 'Question text is missing or too short.' };
  const marks = Number(raw.marks ?? 1);
  if (!Number.isFinite(marks) || marks <= 0 || marks > 100) return { error: 'Marks must be between 0.5 and 100.' };
  const difficulty = String(raw.difficulty || 'medium').toLowerCase();
  if (!DIFFICULTIES.includes(difficulty)) return { error: 'Difficulty must be easy, medium or hard.' };

  const topicInput = text(raw.topic || raw.topicTitle, 80);
  if (!topicInput) return { error: 'Topic is required.' };
  let topic = topics.find(
    (t) => t.key.toLowerCase() === topicInput.toLowerCase() || t.title.toLowerCase() === topicInput.toLowerCase()
  );
  if (!topic) {
    const key = slugify(topicInput);
    if (!key) return { error: 'Topic is not valid.' };
    topic = { key, title: text(raw.topicTitle, 80) || topicInput, isNew: true };
    topics.push(topic);
  }

  const value = {
    type,
    prompt,
    marks: Math.round(marks * 2) / 2,
    difficulty,
    topic: topic.key,
    explanation: text(raw.explanation, 2000),
    options: [],
    correctAnswer: '',
    rubric: {},
  };
  const answer = text(raw.correctAnswer ?? raw.answer, 2000);

  if (type === 'mcq') {
    let options = raw.options;
    if (typeof options === 'string') options = options.split('|');
    if (!Array.isArray(options)) return { error: 'Multiple-choice questions need options.' };
    const normalised = options
      .map((option, index) => {
        const key = String.fromCharCode(65 + index);
        if (option && typeof option === 'object') return { key: text(option.key, 2).toUpperCase() || key, text: text(option.text, 500) };
        return { key, text: text(option, 500) };
      })
      .filter((option) => option.text);
    if (normalised.length < 2 || normalised.length > 8) return { error: 'Provide between 2 and 8 options.' };
    if (new Set(normalised.map((o) => o.key)).size !== normalised.length) return { error: 'Option letters must be unique.' };
    const correct = answer.toUpperCase();
    if (!normalised.some((o) => o.key === correct)) {
      return { error: `Correct answer must be one of the option letters (${normalised.map((o) => o.key).join(', ')}).` };
    }
    value.options = normalised;
    value.correctAnswer = correct;
  } else if (type === 'truefalse') {
    const normalised = answer.toLowerCase();
    if (!['true', 'false'].includes(normalised)) return { error: 'Correct answer must be "true" or "false".' };
    value.correctAnswer = normalised;
  } else if (type === 'numeric') {
    if (answer === '' || !Number.isFinite(Number(answer))) return { error: 'Correct answer must be a number.' };
    value.correctAnswer = String(Number(answer));
  } else {
    const modelAnswer = text(raw.modelAnswer ?? raw.rubric?.modelAnswer ?? answer, 4000);
    if (modelAnswer.length < 10) return { error: 'Written questions need a model answer (at least 10 characters).' };
    let keywords = raw.keywords ?? raw.rubric?.keywords ?? [];
    if (typeof keywords === 'string') keywords = keywords.split(/[|,;]/);
    value.correctAnswer = modelAnswer;
    value.rubric = {
      modelAnswer,
      keywords: (Array.isArray(keywords) ? keywords : []).map((k) => text(k, 60)).filter(Boolean).slice(0, 15),
      guidance: text(raw.guidance ?? raw.rubric?.guidance, 1000),
      minWords: type === 'essay' ? 80 : 20,
    };
  }
  return { value };
}

function presentQuestion(question, topics) {
  return {
    id: question._id,
    type: question.type,
    prompt: question.prompt,
    options: question.options || [],
    correctAnswer: question.correctAnswer,
    marks: question.marks,
    difficulty: question.difficulty,
    topic: question.topic,
    topicTitle: topics.find((t) => t.key === question.topic)?.title || question.topic,
    explanation: question.explanation,
    keywords: question.rubric?.keywords || [],
    modelAnswer: question.rubric?.modelAnswer || '',
    mutated: Boolean(question.answerFormula || question.scenarios?.length),
    active: question.active,
    updatedAt: question.updatedAt,
  };
}

router.get(
  '/modules/:courseId/questions',
  asyncHandler(async (req, res) => {
    const course = await scopedCourse(req.student, req.params.courseId);
    const status = String(req.query.status || 'active');
    const filter = { course: course._id };
    if (status === 'active') filter.active = true;
    else if (status === 'archived') filter.active = false;
    const questions = await Question.find(filter).sort({ topic: 1, createdAt: 1 }).lean();
    const topics = course.topics.map((t) => ({ key: t.key, title: t.title }));
    res.json({
      module: { id: course._id, code: course.code, title: course.title, topics },
      questions: questions.map((q) => presentQuestion(q, topics)),
    });
  })
);

// Bulk import (JSON upload, CSV parsed in the browser, or the single-question
// form). All-or-nothing: any invalid row rejects the whole batch with
// per-row reasons, so a half-imported paper never reaches students.
router.post(
  '/modules/:courseId/questions',
  asyncHandler(async (req, res) => {
    const course = await scopedCourse(req.student, req.params.courseId);
    const rows = Array.isArray(req.body?.questions) ? req.body.questions : null;
    if (!rows || !rows.length) throw new ApiError(400, 'Send a non-empty "questions" array.');
    if (rows.length > 200) throw new ApiError(400, 'Import at most 200 questions at a time.');

    const topics = course.topics.map((t) => ({ key: t.key, title: t.title }));
    const errors = [];
    const valid = [];
    rows.forEach((row, index) => {
      const { value, error } = validateQuestion(row, topics);
      if (error) errors.push({ row: index + 1, message: error });
      else valid.push({ ...value, course: course._id, active: true });
    });
    if (errors.length) {
      throw new ApiError(422, `${errors.length} of ${rows.length} question${rows.length === 1 ? '' : 's'} need fixing. Nothing was imported.`, {
        code: 'INVALID_QUESTIONS',
        errors: errors.slice(0, 50),
      });
    }

    const newTopics = topics.filter((t) => t.isNew);
    if (newTopics.length) {
      course.topics.push(...newTopics.map(({ key, title }) => ({ key, title })));
      await course.save();
    }
    const created = await Question.insertMany(valid);
    res.status(201).json({
      created: created.length,
      ids: created.map((q) => String(q._id)),
      newTopics: newTopics.map((t) => t.title),
      message: `${created.length} question${created.length === 1 ? '' : 's'} added to ${course.code}.`,
    });
  })
);

// ---------------------------------------------------------------------------
// Paper editor: read a Word/PDF/text file, and convert paper text (typed,
// pasted or uploaded) into draft questions, optionally with AI. Drafts are
// NOT saved: the teacher reviews them and saves through the import above.
// ---------------------------------------------------------------------------
const paperLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.student?._id || req.ip),
  message: { message: 'Too many conversions in a short time. Please wait a few minutes and try again.' },
});

router.post(
  '/papers/extract-text',
  paperLimiter,
  asyncHandler(async (req, res) => {
    const file = req.body?.file;
    if (!file || typeof file !== 'object') throw new ApiError(400, 'Send the file as { name, data } (base64).');
    const extracted = await textFromFile(file);
    res.json({ name: text(file.name, 200), text: extracted, characters: extracted.length });
  })
);

router.post(
  '/modules/:courseId/questions/convert',
  paperLimiter,
  asyncHandler(async (req, res) => {
    const course = await scopedCourse(req.student, req.params.courseId);
    const paper = String(req.body?.text ?? '');
    if (paper.length > 80000) throw new ApiError(413, 'The paper is too long. Convert it in parts of about 60,000 characters.');
    const topics = course.topics.map((t) => ({ key: t.key, title: t.title }));
    const { drafts, method, warnings } = await convertPaper(paper, {
      useAi: req.body?.useAi !== false,
      rewrite: Boolean(req.body?.rewrite),
      topics: topics.map((t) => t.title),
      moduleLabel: `${course.code} ${course.title}`,
    });
    // Same checks as the import, so the editor can flag problems before saving.
    const checked = drafts.map((draft) => {
      const { error } = validateQuestion(draft, topics.map((t) => ({ ...t })));
      return { ...draft, error: error || '' };
    });
    res.json({
      drafts: checked,
      method,
      warnings,
      aiAvailable: llmEnabled,
      message: `${checked.length} question${checked.length === 1 ? '' : 's'} found${method === 'ai' ? ' by AI' : ''}. Review them, then save.`,
    });
  })
);

router.patch(
  '/questions/:id',
  asyncHandler(async (req, res) => {
    assertObjectId(req.params.id, 'question id');
    const question = await Question.findById(req.params.id);
    if (!question) throw new ApiError(404, 'Question not found.');
    const course = await scopedCourse(req.student, question.course);
    const topics = course.topics.map((t) => ({ key: t.key, title: t.title }));

    const body = req.body || {};
    const contentKeys = ['type', 'prompt', 'options', 'correctAnswer', 'marks', 'difficulty', 'topic', 'explanation', 'modelAnswer', 'keywords'];
    if (contentKeys.some((key) => body[key] !== undefined)) {
      // Sessions keep their own copy of each question, so edits never change
      // past attempts or their grades.
      const merged = {
        ...presentQuestion(question.toObject(), topics),
        guidance: question.rubric?.guidance,
        ...body,
      };
      const { value, error } = validateQuestion(merged, topics);
      if (error) throw new ApiError(422, error);
      const newTopic = topics.find((t) => t.isNew);
      if (newTopic) {
        course.topics.push({ key: newTopic.key, title: newTopic.title });
        await course.save();
      }
      Object.assign(question, value);
    }
    if (body.active !== undefined) question.active = Boolean(body.active);
    await question.save();
    res.json({ question: presentQuestion(question.toObject(), course.topics), message: 'Question saved.' });
  })
);

// ---------------------------------------------------------------------------
// Exam rules
// ---------------------------------------------------------------------------
router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    res.json({ settings: currentSettings(req.student.institution), canEdit: isAdmin(req.student) });
  })
);

router.put(
  '/settings',
  adminOnly,
  asyncHandler(async (req, res) => {
    const settings = await updateSettings(req.student.institution, req.body || {}, req.student);
    res.json({ settings, canEdit: true, message: 'Exam rules updated. They apply to new integrity events immediately.' });
  })
);

// ---------------------------------------------------------------------------
// Account actions (admin)
// ---------------------------------------------------------------------------
async function findStudentAccount(staff, registrationNumber) {
  const student = await Student.findOne({
    institution: staff.institution,
    registrationNumber: String(registrationNumber).trim().toUpperCase(),
    role: 'student',
  });
  if (!student) throw new ApiError(404, 'Student not found.');
  return student;
}

router.post(
  '/students/:registrationNumber/unlock',
  adminOnly,
  asyncHandler(async (req, res) => {
    const student = await findStudentAccount(req.student, req.params.registrationNumber);
    student.failedLoginAttempts = 0;
    student.lockedUntil = null;
    await student.save();
    res.json({ message: `${student.fullName} can sign in again.` });
  })
);

// Exam access arrangements: extra time on every timed attempt from now on.
router.put(
  '/students/:registrationNumber/extra-time',
  adminOnly,
  asyncHandler(async (req, res) => {
    const student = await findStudentAccount(req.student, req.params.registrationNumber);
    const percent = Number(req.body?.extraTimePercent);
    if (!Number.isInteger(percent) || percent < 0 || percent > 200) {
      throw new ApiError(400, 'Extra time must be a whole percentage from 0 to 200.');
    }
    student.extraTimePercent = percent;
    await student.save();
    res.json({
      extraTimePercent: percent,
      message: percent
        ? `${student.fullName} now gets ${percent}% extra time on new attempts.`
        : `Extra time removed for ${student.fullName}.`,
    });
  })
);

// ---------------------------------------------------------------------------
// Self sign-up requests: the school admin accepts or declines new accounts.
// ---------------------------------------------------------------------------
router.get(
  '/signups',
  asyncHandler(async (req, res) => {
    const pending = await Student.find({ institution: req.student.institution, role: 'student', enrollmentStatus: 'pending' })
      .sort({ createdAt: 1 })
      .select('registrationNumber fullName email phone program yearOfStudy createdAt')
      .lean();
    res.json({
      signups: pending.map((s) => ({
        registrationNumber: s.registrationNumber,
        fullName: s.fullName,
        email: s.email || '',
        phone: s.phone || '',
        program: s.program,
        yearOfStudy: s.yearOfStudy,
        requestedAt: s.createdAt,
      })),
    });
  })
);

router.post(
  '/students/:registrationNumber/approve',
  adminOnly,
  asyncHandler(async (req, res) => {
    const student = await findStudentAccount(req.student, req.params.registrationNumber);
    if (student.enrollmentStatus !== 'pending') throw new ApiError(409, `${student.fullName} is not waiting for approval.`);
    student.enrollmentStatus = 'active';
    await student.save();
    res.json({ message: `${student.fullName} (${student.registrationNumber}) can now sign in and take exams.` });
  })
);

// Declining removes the request (it has no attempts or data yet), so the
// learner can apply again with corrected details.
router.post(
  '/students/:registrationNumber/reject',
  adminOnly,
  asyncHandler(async (req, res) => {
    const student = await findStudentAccount(req.student, req.params.registrationNumber);
    if (student.enrollmentStatus !== 'pending') throw new ApiError(409, `${student.fullName} is not waiting for approval.`);
    await Student.deleteOne({ _id: student._id });
    res.json({ message: `The request from ${student.fullName} was declined.` });
  })
);

// ---------------------------------------------------------------------------
// Certificates: register, revocation and signatory
// ---------------------------------------------------------------------------
router.get(
  '/credentials',
  asyncHandler(async (req, res) => {
    const filter = { institution: req.student.institution };
    if (['issued', 'revoked'].includes(req.query.status)) filter.status = req.query.status;
    const q = String(req.query.q || '').trim();
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ code: rx }, { 'recipient.fullName': rx }, { 'recipient.registrationNumber': rx }];
    }
    const docs = await Credential.find(filter)
      .sort({ issuedAt: -1 })
      .limit(500)
      .populate('student', 'fullName registrationNumber program')
      .populate('revokedBy', 'fullName')
      .lean();
    const [issued, revoked] = await Promise.all([
      Credential.countDocuments({ institution: req.student.institution, status: 'issued' }),
      Credential.countDocuments({ institution: req.student.institution, status: 'revoked' }),
    ]);
    res.json({
      canEdit: isAdmin(req.student),
      totals: { issued, revoked },
      credentials: docs.map((c) => ({
        code: c.code,
        title: c.title,
        academicYear: c.academicYear,
        status: c.status,
        issuedAt: c.issuedAt,
        expiresAt: c.expiresAt,
        revokedAt: c.revokedAt || null,
        revokedReason: c.revokedReason || '',
        revokedBy: c.revokedBy?.fullName || '',
        holder: c.recipient?.fullName || c.student?.fullName || '',
        registrationNumber: c.recipient?.registrationNumber || c.student?.registrationNumber || '',
        program: c.recipient?.program || c.student?.program || '',
      })),
    });
  })
);

router.post(
  '/credentials/:code/:action(revoke|reinstate)',
  adminOnly,
  asyncHandler(async (req, res) => {
    const credential = await setCredentialStatus(req.student, req.params.code, req.params.action, req.body?.reason);
    res.json({
      credential,
      message: req.params.action === 'revoke' ? `Certificate ${credential.code} revoked.` : `Certificate ${credential.code} reinstated.`,
    });
  })
);

router.get(
  '/certificate-settings',
  asyncHandler(async (req, res) => {
    const school = await Institution.findById(req.student.institution).select('certificate').lean();
    res.json({ settings: { signatoryName: '', signatoryTitle: '', signatureImage: '', ...(school?.certificate || {}) }, canEdit: isAdmin(req.student) });
  })
);

router.put(
  '/certificate-settings',
  adminOnly,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const name = String(body.signatoryName ?? '').trim().slice(0, 80);
    const title = String(body.signatoryTitle ?? '').trim().slice(0, 80);
    if (Boolean(name) !== Boolean(title)) {
      throw new ApiError(400, 'Give both the signatory\'s name and their title, or leave both empty.');
    }
    const image = body.signatureImage ? assertImageDataUrl(body.signatureImage, { label: 'signature image' }) : '';
    const school = await Institution.findByIdAndUpdate(
      req.student.institution,
      { $set: { 'certificate.signatoryName': name, 'certificate.signatoryTitle': title, 'certificate.signatureImage': image } },
      { new: true }
    )
      .select('certificate')
      .lean();
    invalidateInstitutions();
    res.json({
      settings: school.certificate,
      canEdit: true,
      message: 'Signatory saved. It is printed on certificates issued from now on; issued ones keep their signatory.',
    });
  })
);

router.post(
  '/students/:registrationNumber/revoke-sessions',
  adminOnly,
  asyncHandler(async (req, res) => {
    const student = await findStudentAccount(req.student, req.params.registrationNumber);
    student.tokenVersion += 1;
    await student.save();
    res.json({ message: `All active sessions for ${student.fullName} were signed out.` });
  })
);

export default router;
