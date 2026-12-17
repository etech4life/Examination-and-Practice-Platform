import express from 'express';
import { LiteracyLesson } from '../models/LiteracyLesson.js';
import { LiteracyProgress } from '../models/LiteracyProgress.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/errors.js';

const router = express.Router();
router.use(authenticate);

// Quiz answers and explanations stay on the server; they are returned only
// as part of the graded review after the student submits answers.
function publicQuiz(quiz = []) {
  return quiz.map(({ prompt, options }) => ({ prompt, options }));
}

function publicLesson(lesson) {
  return { ...lesson, quiz: publicQuiz(lesson.quiz) };
}

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const lessons = await LiteracyLesson.find({ published: true })
      .sort({ track: 1, order: 1 })
      .lean();
    res.json({ lessons: lessons.map(publicLesson) });
  })
);

router.get(
  '/progress',
  asyncHandler(async (req, res) => {
    const entries = await LiteracyProgress.find({ student: req.student._id }).lean();
    const progress = Object.fromEntries(
      entries.map((entry) => [String(entry.lesson), entry])
    );
    res.json({ progress });
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const lesson = await LiteracyLesson.findOne({ slug: req.params.slug, published: true }).lean();
    if (!lesson) throw new ApiError(404, 'Literacy lesson not found.');
    res.json({ lesson: publicLesson(lesson) });
  })
);

// Body: { completed?: boolean, answers?: string[] }
// `answers[i]` is the option key chosen for quiz question i. The score is
// computed here; a client-supplied score is ignored.
router.post(
  '/:slug/progress',
  asyncHandler(async (req, res) => {
    const lesson = await LiteracyLesson.findOne({ slug: req.params.slug, published: true }).lean();
    if (!lesson) throw new ApiError(404, 'Literacy lesson not found.');

    const { completed, answers } = req.body || {};
    if (completed !== undefined && typeof completed !== 'boolean') {
      throw new ApiError(400, '`completed` must be a boolean.');
    }
    if (answers !== undefined && !Array.isArray(answers)) {
      throw new ApiError(400, '`answers` must be an array of option keys.');
    }

    const quiz = lesson.quiz || [];
    const update = { $set: { quizTotal: quiz.length, lastViewedAt: new Date() } };
    let review = null;
    let quizScore = null;

    if (answers) {
      review = quiz.map((question, index) => {
        const given = String(answers[index] ?? '').trim();
        const expected = String(question.correctAnswer ?? '').trim();
        return {
          index,
          given,
          correctAnswer: expected,
          correct: given !== '' && given === expected,
          explanation: question.explanation || '',
        };
      });
      quizScore = review.filter((entry) => entry.correct).length;
      update.$inc = { quizAttempts: 1 };
      // Keep the best score across retakes.
      update.$max = { quizScore };
    }

    // Completion is one-way: a later request never marks a lesson incomplete.
    if (completed === true) {
      update.$set.completed = true;
    }

    let progress = await LiteracyProgress.findOneAndUpdate(
      { student: req.student._id, lesson: lesson._id },
      update,
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    if (completed === true && !progress.completedAt) {
      progress.completedAt = new Date();
      progress = await progress.save();
    }

    res.json({
      progress,
      ...(review ? { quiz: { score: quizScore, total: quiz.length, review } } : {}),
    });
  })
);

export default router;
