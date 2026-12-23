import express from 'express';
import { PastPaper } from '../models/PastPaper.js';
import { Course } from '../models/Course.js';
import { Assessment } from '../models/Assessment.js';
import { authenticate } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/errors.js';
import {
  buildPastPaperQuestions,
  sanitizeSession,
  startOrResumeSession,
} from '../services/sessionService.js';
import { sameId } from '../utils/tenant.js';

const router = express.Router();
router.use(authenticate);

const countQuestions = (paper) =>
  (paper.sections || []).reduce((sum, section) => sum + (section.questions?.length || 0), 0);

// Loads a verified paper the student may access (their programme and year).
async function loadAccessiblePaper(slug, student) {
  const paper = await PastPaper.findOne({ slug, institution: student.institution, verified: true }).lean();
  if (!paper) throw new ApiError(404, 'Past paper not found.');
  if (!sameId(paper.institution, student.institution) || paper.program !== student.program || paper.yearOfStudy !== student.yearOfStudy) {
    throw new ApiError(403, 'This past paper is not part of your registered academic year.');
  }
  return paper;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { program, yearOfStudy } = req.student;
    const papers = await PastPaper.find({
      institution: req.student.institution,
      program,
      yearOfStudy: Number(yearOfStudy),
      verified: true,
    })
      .sort({ academicYear: -1, moduleCode: 1 })
      .lean();

    const payload = papers.map((paper) => ({
      id: paper._id,
      slug: paper.slug,
      college: paper.college,
      department: paper.department,
      program: paper.program,
      yearOfStudy: paper.yearOfStudy,
      moduleCode: paper.moduleCode,
      moduleTitle: paper.moduleTitle,
      academicYear: paper.academicYear,
      examSession: paper.examSession,
      semester: paper.semester,
      durationMinutes: paper.durationMinutes,
      totalMarks: paper.totalMarks,
      description: paper.description,
      topics: paper.topics,
      verified: paper.verified,
      downloads: paper.downloads,
      questionCount: countQuestions(paper),
    }));

    res.json({ pastPapers: payload, student: req.student.toProfile() });
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const paper = await loadAccessiblePaper(req.params.slug, req.student);

    res.json({
      pastPaper: {
        id: paper._id,
        slug: paper.slug,
        college: paper.college,
        department: paper.department,
        program: paper.program,
        yearOfStudy: paper.yearOfStudy,
        moduleCode: paper.moduleCode,
        moduleTitle: paper.moduleTitle,
        academicYear: paper.academicYear,
        examSession: paper.examSession,
        semester: paper.semester,
        durationMinutes: paper.durationMinutes,
        totalMarks: paper.totalMarks,
        description: paper.description,
        topics: paper.topics,
        verified: paper.verified,
        sections: (paper.sections || []).map((section) => ({
          key: section.key,
          title: section.title,
          instructions: section.instructions,
          marks: section.marks,
          // Answers and explanations are intentionally withheld until the
          // paper is attempted as a graded practice session.
          questions: (section.questions || []).map((q) => ({
            number: q.number,
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            marks: q.marks,
            topic: q.topic,
          })),
          questionCount: section.questions?.length || 0,
        })),
        questionCount: countQuestions(paper),
      },
    });
  })
);

// Each paper gets one (unpublished) practice assessment linked back to it, so
// retakes from the result page rebuild the session from the same paper.
async function ensurePaperAssessment(paper) {
  // Course codes are unique within a school.
  const courseKey = { institution: paper.institution, code: paper.moduleCode };
  let course = await Course.findOne(courseKey).lean();
  if (!course) {
    try {
      course = (
        await Course.create({
          institution: paper.institution,
          code: paper.moduleCode,
          title: paper.moduleTitle,
          program: paper.program,
          college: paper.college,
          yearOfStudy: paper.yearOfStudy,
          semester: paper.semester || 'I',
          topics: (paper.topics || []).map((title, index) => ({ key: `topic-${index}`, title })),
          accent: '#2563eb',
        })
      ).toObject();
    } catch (error) {
      if (error?.code !== 11000) throw error;
      course = await Course.findOne(courseKey).lean();
    }
  }

  const fields = {
    course: course._id,
    title: `Past paper: ${paper.moduleCode} ${paper.academicYear} ${paper.examSession || ''}`.trim(),
    description: paper.description || `End-of-semester past paper for ${paper.moduleTitle}.`,
    mode: 'practice',
    durationMinutes: paper.durationMinutes,
    questionCount: Math.max(1, countQuestions(paper)),
    passMark: 50,
    hintsAllowed: true,
    published: false,
    order: 1,
  };
  // Upsert keyed on the paper keeps duration/question count in sync if the
  // paper is edited, and is safe under concurrent first starts.
  const assessment = await Assessment.findOneAndUpdate(
    { pastPaper: paper._id },
    { $set: fields, $setOnInsert: { pastPaper: paper._id } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return { course, assessment };
}

router.post(
  '/:slug/start',
  asyncHandler(async (req, res) => {
    const paper = await loadAccessiblePaper(req.params.slug, req.student);
    if (!countQuestions(paper)) {
      throw new ApiError(422, 'This past paper has no practice questions yet.');
    }

    const { course, assessment } = await ensurePaperAssessment(paper);
    const { session, resumed } = await startOrResumeSession({
      student: req.student,
      assessment,
      course,
      buildQuestions: async () => buildPastPaperQuestions(paper),
    });

    if (!resumed) {
      await PastPaper.updateOne({ _id: paper._id }, { $inc: { downloads: 1 } });
    }

    res.status(resumed ? 200 : 201).json({
      resumed,
      message: resumed ? 'Resumed your active past-paper session.' : 'Past-paper practice session started.',
      session: sanitizeSession(session),
    });
  })
);

export default router;
