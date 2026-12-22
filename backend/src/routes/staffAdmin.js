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
  if (!course || (!isAdmin(staff) && course.program !== staff.program)) {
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

const text = (value, max) => String(value ?? '').trim().slice(0, max);

// ---------------------------------------------------------------------------
// Modules in scope (for selectors)
// ---------------------------------------------------------------------------
router.get(
  '/modules',
  asyncHandler(async (req, res) => {
    const filter = isAdmin(req.student) ? {} : { program: req.student.program };
    const courses = await Course.find(filter).sort({ program: 1, yearOfStudy: 1, code: 1 }).lean();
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
  return out;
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
    } else if (!isAdmin(req.student)) {
      filter.course = { $in: await Course.find({ program: req.student.program }).distinct('_id') };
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
    const assessment = await Assessment.create({
      course: course._id,
      hintsAllowed: data.mode === 'practice',
      published: false,
      ...data,
    });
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
    Object.assign(assessment, data);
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
      newTopics: newTopics.map((t) => t.title),
      message: `${created.length} question${created.length === 1 ? '' : 's'} added to ${course.code}.`,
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
    res.json({ settings: currentSettings(), canEdit: isAdmin(req.student) });
  })
);

router.put(
  '/settings',
  adminOnly,
  asyncHandler(async (req, res) => {
    const settings = await updateSettings(req.body || {}, req.student);
    res.json({ settings, canEdit: true, message: 'Exam rules updated. They apply to new integrity events immediately.' });
  })
);

// ---------------------------------------------------------------------------
// Account actions (admin)
// ---------------------------------------------------------------------------
async function findStudentAccount(registrationNumber) {
  const student = await Student.findOne({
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
    const student = await findStudentAccount(req.params.registrationNumber);
    student.failedLoginAttempts = 0;
    student.lockedUntil = null;
    await student.save();
    res.json({ message: `${student.fullName} can sign in again.` });
  })
);

router.post(
  '/students/:registrationNumber/revoke-sessions',
  adminOnly,
  asyncHandler(async (req, res) => {
    const student = await findStudentAccount(req.params.registrationNumber);
    student.tokenVersion += 1;
    await student.save();
    res.json({ message: `All active sessions for ${student.fullName} were signed out.` });
  })
);

export default router;
