import crypto from 'node:crypto';
import { ExamSession } from '../models/ExamSession.js';
import { Question } from '../models/Question.js';
import { Assessment } from '../models/Assessment.js';
import { Course } from '../models/Course.js';
import { ApiError } from '../utils/errors.js';
import { renderQuestion } from '../utils/mutation.js';
import { clamp, round1 } from '../utils/math.js';
import { gradeNumeric, gradeObjective, gradeShort } from './grading.js';
import { gradeEssay } from './aiService.js';
import { currentSettings } from './settingsService.js';

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Picks the bank questions for one attempt:
//  - fixed: exactly the teacher's list (in order unless shuffleQuestions);
//  - blueprint: N per (topic, difficulty) rule, so every student gets the
//    same mix; any shortfall is reported rather than silently filled;
//  - otherwise: questionCount at random from the whole bank.
export function selectQuestions(bank, assessment = {}) {
  if (assessment.questionMode === 'fixed') {
    const byId = new Map(bank.map((q) => [String(q._id), q]));
    const list = (assessment.fixedQuestions || []).map((id) => byId.get(String(id))).filter(Boolean);
    return assessment.shuffleQuestions === false ? list : shuffle(list);
  }
  const rules = (assessment.blueprint || []).filter((rule) => rule && rule.count > 0);
  if (rules.length) {
    const used = new Set();
    const picked = [];
    for (const rule of rules) {
      const pool = shuffle(
        bank.filter(
          (q) =>
            !used.has(String(q._id)) &&
            (!rule.topic || q.topic === rule.topic) &&
            (!rule.difficulty || q.difficulty === rule.difficulty)
        )
      ).slice(0, rule.count);
      for (const q of pool) used.add(String(q._id));
      picked.push(...pool);
    }
    return shuffle(picked);
  }
  const count = Number(assessment.questionCount) || bank.length;
  return shuffle(bank).slice(0, Math.min(count, bank.length));
}

export async function buildQuestionInstances(courseId, countOrAssessment) {
  const assessment =
    typeof countOrAssessment === 'object' && countOrAssessment
      ? countOrAssessment
      : { questionCount: countOrAssessment };
  const [course, bank] = await Promise.all([
    Course.findById(courseId).lean(),
    Question.find({ course: courseId, active: true }).lean(),
  ]);

  if (!course || !bank.length) {
    return { questions: [], maxScore: 0 };
  }

  const topicTitles = new Map((course.topics || []).map((topic) => [topic.key, topic.title]));
  const selected = selectQuestions(bank, assessment);

  const questions = selected.map((question) => {
    const rendered = renderQuestion(question);
    // Option letters keep their meaning (grading uses keys); only the order
    // on screen changes, so neighbours see different layouts.
    const options = assessment.shuffleOptions && question.type === 'mcq'
      ? shuffle(question.options || [])
      : question.options || [];
    return {
      instanceId: crypto.randomUUID(),
      questionId: question._id,
      type: question.type,
      prompt: rendered.prompt,
      options,
      marks: question.marks,
      topic: question.topic,
      topicTitle: topicTitles.get(question.topic) || question.topic,
      difficulty: question.difficulty,
      correctAnswer: rendered.correctAnswer,
      explanation: question.explanation || '',
      rubric: question.rubric || {},
      mutated: rendered.mutated,
    };
  });

  return {
    questions,
    maxScore: questions.reduce((sum, question) => sum + question.marks, 0),
  };
}

// Past papers are attempted exactly as written (no shuffling or mutation).
// The stored answer doubles as the model answer for short/essay grading.
export function buildPastPaperQuestions(paper) {
  const questions = (paper.sections || []).flatMap((section) =>
    (section.questions || []).map((q) => {
      const correctAnswer = String(q.correctAnswer || '');
      const type = q.type || 'mcq';
      return {
        instanceId: crypto.randomUUID(),
        questionId: null,
        type,
        prompt: String(q.prompt || ''),
        options: q.options || [],
        marks: Number(q.marks) || 1,
        topic: String(q.topic || 'General'),
        topicTitle: String(q.topic || 'General'),
        difficulty: 'medium',
        correctAnswer,
        explanation: String(q.explanation || ''),
        rubric:
          type === 'short' || type === 'essay'
            ? { modelAnswer: correctAnswer, keywords: [], minWords: type === 'essay' ? 80 : 15 }
            : {},
        mutated: false,
      };
    })
  );
  return {
    questions,
    maxScore: questions.reduce((sum, question) => sum + question.marks, 0),
  };
}

const SESSION_POPULATE = [
  { path: 'course', select: 'code title accent program yearOfStudy' },
  { path: 'assessment', select: 'title mode durationMinutes passMark hintsAllowed requireCamera pastPaper resultsRelease closesAt' },
];

export async function populateSession(session) {
  await session.populate(SESSION_POPULATE);
  return session;
}

// Auto-submits a session whose server clock has run out, then populates it.
export async function prepareExistingSession(session) {
  if (
    session.status === 'in_progress' &&
    session.begun !== false &&
    remainingSeconds(session) <= 0
  ) {
    await finalizeSession(session, {
      expired: true,
      autoSubmitted: true,
      reason: 'server_time_expiry',
    });
  }
  return populateSession(session);
}

function activeSessionError(sessionId) {
  return new ApiError(
    409,
    'You already have an active examination session. Finish or submit it before starting another.',
    { code: 'ACTIVE_SESSION', activeSessionId: sessionId }
  );
}

// Starts a session for an assessment, or resumes the student's in-progress
// session for the same assessment. A different in-progress session -> 409.
// `buildQuestions` is only called when a new session is actually created.
export async function startOrResumeSession({ student, assessment, course, buildQuestions }) {
  const existing = await ExamSession.findOne({ student: student._id, status: 'in_progress' });
  if (existing) {
    const prepared = await prepareExistingSession(existing);
    if (prepared.status === 'in_progress') {
      if (String(prepared.assessment?._id || prepared.assessment) !== String(assessment._id)) {
        throw activeSessionError(prepared._id);
      }
      return { session: prepared, resumed: true };
    }
  }

  const { questions, maxScore } = await buildQuestions();
  if (!questions.length) {
    throw new ApiError(422, 'This assessment has no published questions yet.');
  }

  const startedAt = new Date();
  const baseSeconds = assessment.durationMinutes * 60;
  // Access arrangements: a per-student percentage of extra time.
  const extraSeconds = Math.round((baseSeconds * Math.max(0, Number(student.extraTimePercent) || 0)) / 100);
  const durationSeconds = baseSeconds + extraSeconds;
  try {
    const session = await ExamSession.create({
      student: student._id,
      institution: student.institution,
      course: course._id,
      assessment: assessment._id,
      mode: assessment.mode,
      status: 'in_progress',
      begun: false,
      startedAt,
      endsAt: new Date(startedAt.getTime() + durationSeconds * 1000),
      durationSeconds,
      extraSeconds,
      questions,
      maxScore,
      currentIndex: 0,
    });
    return { session: await populateSession(session), resumed: false };
  } catch (error) {
    // Two concurrent starts: the partial unique index lets only one through.
    if (error?.code !== 11000) throw error;
    const active = await ExamSession.findOne({ student: student._id, status: 'in_progress' });
    if (!active) throw error;
    if (String(active.assessment) !== String(assessment._id)) throw activeSessionError(active._id);
    return { session: await prepareExistingSession(active), resumed: true };
  }
}

export function remainingSeconds(session, now = Date.now()) {
  if (session.status !== 'in_progress') return 0;
  // Sessions created before the student acknowledges the instructions have not
  // started their clock yet.
  if (session.begun === false) return session.durationSeconds;
  const end = new Date(session.endsAt).getTime();
  return Math.max(0, Math.ceil((end - now) / 1000));
}

export function sanitizeSession(session) {
  const review = session.status !== 'in_progress';
  // Submitted, but the teacher has not released results yet: the student sees
  // their own answers only, never marks or the answer key.
  const withheld = review && session.released === false;
  const showCorrections = review && !withheld;
  const answers = new Map(
    (session.answers || []).map((answer) => [answer.instanceId, answer])
  );
  const feedback = new Map(
    (session.feedback || []).map((entry) => [entry.instanceId, entry])
  );

  const questions = (session.questions || []).map((question) => {
    const answer = answers.get(question.instanceId);
    const entry = feedback.get(question.instanceId);
    const base = {
      instanceId: question.instanceId,
      type: question.type,
      prompt: question.prompt,
      options: question.options || [],
      marks: question.marks,
      topic: question.topic,
      topicTitle: question.topicTitle,
      difficulty: question.difficulty,
      mutated: question.mutated,
      answer: answer?.value || '',
      answered: Boolean(answer?.value && String(answer.value).trim()),
    };

    if (showCorrections) {
      base.correctAnswer = question.correctAnswer;
      base.explanation = question.explanation;
      base.rubric = question.rubric;
      base.feedback = entry
        ? {
            correct: entry.correct,
            awarded: entry.awarded,
            max: entry.max,
            aiFeedback: entry.aiFeedback,
            aiScore: entry.aiScore,
            teacherComment: entry.teacherComment || '',
            teacherMarked: Boolean(entry.markedAt),
          }
        : null;
    }

    return base;
  });

  const topicBreakdown = {};
  if (showCorrections) {
    for (const entry of session.feedback || []) {
      const key = entry.topic || 'general';
      if (!topicBreakdown[key]) {
        topicBreakdown[key] = {
          topic: entry.topic,
          title: entry.topicTitle || entry.topic,
          awarded: 0,
          max: 0,
          questions: 0,
        };
      }
      topicBreakdown[key].awarded += entry.awarded;
      topicBreakdown[key].max += entry.max;
      topicBreakdown[key].questions += 1;
    }
    for (const value of Object.values(topicBreakdown)) {
      value.percentage = value.max ? round1((value.awarded / value.max) * 100) : 0;
    }
  }

  const course =
    session.course && typeof session.course === 'object' && session.course.code
      ? {
          id: session.course._id,
          code: session.course.code,
          title: session.course.title,
          accent: session.course.accent,
          program: session.course.program,
          yearOfStudy: session.course.yearOfStudy,
        }
      : { id: session.course };

  const assessment =
    session.assessment && typeof session.assessment === 'object' && session.assessment.title
      ? {
          id: session.assessment._id,
          title: session.assessment.title,
          mode: session.assessment.mode,
          durationMinutes: session.assessment.durationMinutes,
          passMark: session.assessment.passMark,
          hintsAllowed: session.assessment.hintsAllowed,
          requireCamera: session.assessment.requireCamera !== false,
        }
      : { id: session.assessment };

  const rules = currentSettings(session.institution);
  return {
    id: session._id,
    status: session.status,
    mode: session.mode,
    begun: session.begun !== false,
    begunAt: session.begunAt || null,
    startedAt: session.startedAt,
    endsAt: session.endsAt,
    serverNow: new Date().toISOString(),
    durationSeconds: session.durationSeconds,
    remainingSeconds: remainingSeconds(session),
    currentIndex: session.currentIndex,
    hintsUsed: session.hintsUsed,
    tabSwitchCount: session.tabSwitchCount,
    maxTabSwitches: rules.maxTabSwitches,
    integrityAction: rules.integrityAction,
    integrityNotice: rules.integrityNotice,
    maxHints: rules.maxHintsPerSession,
    answeredCount: questions.filter((question) => question.answered).length,
    totalQuestions: questions.length,
    questions,
    answers: (session.answers || []).map((answer) => ({
      instanceId: answer.instanceId,
      value: answer.value,
      updatedAt: answer.updatedAt,
    })),
    theme: {
      course,
      assessment,
    },
    review,
    extraSeconds: session.extraSeconds || 0,
    withheld,
    markingStatus: session.markingStatus || 'none',
    result: withheld
      ? {
          withheld: true,
          markingStatus: session.markingStatus || 'none',
          submittedAt: session.submittedAt,
          autoSubmitted: session.autoSubmitted,
        }
      : review
      ? {
          score: session.score,
          maxScore: session.maxScore,
          percentage: session.percentage,
          passed: session.passed,
          submittedAt: session.submittedAt,
          autoSubmitted: session.autoSubmitted,
          topicBreakdown,
        }
      : null,
  };
}

export async function gradeSession(session, assessment) {
  const answers = new Map(
    (session.answers || []).map((answer) => [answer.instanceId, answer.value])
  );
  const feedback = [];
  let score = 0;
  let maxScore = 0;

  for (const question of session.questions) {
    const value = String(answers.get(question.instanceId) ?? '').trim();
    maxScore += question.marks;
    let result;

    if (!value) {
      result = { correct: false, awarded: 0, feedback: 'No answer submitted.' };
    } else if (question.type === 'numeric') {
      result = gradeNumeric(question, value);
    } else if (question.type === 'short') {
      result = gradeShort(question, value);
    } else if (question.type === 'essay') {
      const graded = await gradeEssay({
        prompt: question.prompt,
        rubric: question.rubric || {},
        text: value,
        marks: question.marks,
      });
      const awarded = round1(graded.score * question.marks);
      result = {
        correct: graded.score >= 0.5,
        awarded,
        feedback: graded.feedback,
        aiScore: round1(graded.score * 100),
      };
    } else {
      result = gradeObjective(question, value);
    }

    score += result.awarded;
    feedback.push({
      instanceId: question.instanceId,
      topic: question.topic,
      topicTitle: question.topicTitle || question.topic,
      correct: result.correct,
      awarded: result.awarded,
      max: question.marks,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      aiScore: result.aiScore,
      aiFeedback: result.feedback,
      autoAwarded: result.awarded,
      // Written answers wait for a teacher unless results are instant.
      needsMarking: Boolean(
        value && (question.type === 'short' || question.type === 'essay') && needsTeacher(assessment)
      ),
    });
  }

  session.maxScore = maxScore;
  session.feedback = feedback;
  recomputeTotals(session, assessment);
  return session;
}

function needsTeacher(assessment) {
  return Boolean(assessment?.resultsRelease && assessment.resultsRelease !== 'immediate');
}

// Score, percentage and pass from the feedback rows (after grading or after a
// teacher changes a mark).
export function recomputeTotals(session, assessment) {
  const score = (session.feedback || []).reduce((sum, entry) => sum + (Number(entry.awarded) || 0), 0);
  const maxScore = session.maxScore || (session.questions || []).reduce((sum, q) => sum + q.marks, 0);
  const percentage = maxScore ? round1(clamp(score / maxScore, 0, 1) * 100) : 0;
  session.score = round1(score);
  session.maxScore = maxScore;
  session.percentage = percentage;
  session.passed = percentage >= (assessment?.passMark ?? 50);
  return session;
}

// Marking status and whether the student may see the result yet.
export function applyReleaseRules(session, assessment) {
  const feedback = session.feedback || [];
  const pending = feedback.some((entry) => entry.needsMarking);
  const marked = feedback.some((entry) => entry.markedAt);
  session.markingStatus = pending ? 'pending' : marked ? 'done' : 'none';
  const rule = assessment?.resultsRelease || 'immediate';
  if (rule === 'immediate') session.released = true;
  else if (rule === 'after_marking') session.released = !pending;
  else session.released = Boolean(assessment?.resultsReleasedAt) && !pending;
  return session;
}

export async function finalizeSession(session, options = {}) {
  if (session.status !== 'in_progress') return session;

  const assessmentId = session.assessment?._id || session.assessment;
  const assessment = await Assessment.findById(assessmentId).lean();

  try {
    await gradeSession(session, assessment);
  } catch (error) {
    // Never leave the student stuck in an un-submittable session, but make the
    // failure visible: the session is flagged so it can be re-graded.
    console.error(`[exam] grading failed for session ${session._id}:`, error);
    session.integrityEvents.push({
      type: 'grading_error',
      at: new Date(),
      meta: { message: String(error?.message || error).slice(0, 300) },
    });
  }

  applyReleaseRules(session, assessment);
  session.status = options.expired ? 'expired' : 'submitted';
  session.submittedAt = session.submittedAt || new Date();
  session.gradedAt = new Date();
  session.autoSubmitted = Boolean(options.autoSubmitted);

  if (options.reason) {
    session.integrityEvents.push({
      type: options.reason,
      at: new Date(),
    });
  }

  await session.save();
  return session;
}

let sweeping = false;

export async function sweepExpiredSessions() {
  // Grading can call an external LLM (up to 20 s per essay), so a sweep may
  // outlast the 15 s interval. Skip overlapping runs instead of double-grading.
  if (sweeping) return 0;
  sweeping = true;
  try {
    return await sweepOnce();
  } catch (error) {
    console.error('[exam] expiry sweep failed:', error.message);
    return 0;
  } finally {
    sweeping = false;
  }
}

async function sweepOnce() {
  const now = new Date();
  const due = await ExamSession.find({
    status: 'in_progress',
    begun: { $ne: false },
    endsAt: { $lt: now },
  }).limit(25);

  for (const session of due) {
    try {
      await finalizeSession(session, {
        expired: true,
        autoSubmitted: true,
        reason: 'server_time_expiry',
      });
      console.log(`[exam] auto-submitted expired session ${session._id}`);
    } catch (error) {
      console.error(`[exam] expiry sweep failed for ${session._id}:`, error.message);
    }
  }
  return due.length;
}
