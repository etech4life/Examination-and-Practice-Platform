import express from 'express';
import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';
import { ExamSession } from '../models/ExamSession.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/errors.js';
import { round1 } from '../utils/math.js';
import { getOverview } from '../services/analyticsService.js';
import staffAdminRoutes from './staffAdmin.js';

const router = express.Router();

// Staff-only area: lecturers and admins, enforced by role-based
// authorization on top of authentication.
router.use(authenticate, requireRole('lecturer', 'admin'));

const GRADED = { $in: ['submitted', 'expired'] };
const isAdmin = (staff) => staff.role === 'admin';

// Everything is limited to the staff member's own school. Within it, admins
// see everyone; lecturers see their own department or programme.
function studentScope(staff) {
  return isAdmin(staff)
    ? { institution: staff.institution }
    : { institution: staff.institution, $or: [{ department: staff.department }, { program: staff.program }] };
}

function courseScope(staff) {
  return isAdmin(staff)
    ? { institution: staff.institution }
    : { institution: staff.institution, program: staff.program };
}

function scopedCourseIds(staff) {
  return Course.find(courseScope(staff)).distinct('_id');
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const cohortFilter = studentScope(req.student);
    const courseIds = await scopedCourseIds(req.student);

    const [studentCount, activeStudents, sessions, courseCount] = await Promise.all([
      Student.countDocuments({ role: 'student', ...cohortFilter }),
      Student.countDocuments({ role: 'student', enrollmentStatus: 'active', ...cohortFilter }),
      ExamSession.aggregate([
        {
          $match: {
            status: GRADED,
            course: { $in: courseIds },
          },
        },
        {
          $group: {
            _id: null,
            attempts: { $sum: 1 },
            average: { $avg: '$percentage' },
            passed: { $sum: { $cond: ['$passed', 1, 0] } },
          },
        },
      ]),
      Course.countDocuments(courseScope(req.student)),
    ]);

    const sessionStats = sessions[0] || { attempts: 0, average: 0, passed: 0 };

    res.json({
      staff: req.student.toProfile(),
      cohort: {
        scope: isAdmin(req.student) ? 'institution-wide' : req.student.program,
        students: studentCount,
        activeStudents,
        courses: courseCount,
        gradedAttempts: sessionStats.attempts,
        averageScore: sessionStats.average ? round1(sessionStats.average) : 0,
        passRate: sessionStats.attempts
          ? round1((sessionStats.passed / sessionStats.attempts) * 100)
          : 0,
      },
    });
  })
);

// Roster with per-student performance. Optional filters:
//   ?q=<name or registration number>  ?year=<1-6>  ?status=<enrollmentStatus>
router.get(
  '/students',
  asyncHandler(async (req, res) => {
    const filter = { role: 'student', ...studentScope(req.student) };
    const { q, year, status } = req.query;
    if (q) {
      const pattern = new RegExp(escapeRegex(String(q).trim().slice(0, 60)), 'i');
      filter.$and = [{ $or: [{ fullName: pattern }, { registrationNumber: pattern }] }];
    }
    if (year !== undefined && year !== '') {
      const yearNumber = Number(year);
      if (!Number.isInteger(yearNumber) || yearNumber < 1 || yearNumber > 6) {
        throw new ApiError(400, '`year` must be an integer from 1 to 6.');
      }
      filter.yearOfStudy = yearNumber;
    }
    if (status) filter.enrollmentStatus = String(status);

    const students = await Student.find(filter)
      .sort({ program: 1, yearOfStudy: 1, fullName: 1 })
      .select('registrationNumber fullName email program department college yearOfStudy enrollmentStatus academicYear lastLoginAt lockedUntil failedLoginAttempts extraTimePercent')
      .lean();

    const stats = await ExamSession.aggregate([
      { $match: { student: { $in: students.map((s) => s._id) }, status: GRADED } },
      {
        $group: {
          _id: '$student',
          attempts: { $sum: 1 },
          average: { $avg: '$percentage' },
          best: { $max: '$percentage' },
          passed: { $sum: { $cond: ['$passed', 1, 0] } },
          integrityFlags: { $sum: '$tabSwitchCount' },
          lastAttemptAt: { $max: '$submittedAt' },
        },
      },
    ]);
    const statsById = new Map(stats.map((row) => [String(row._id), row]));

    res.json({
      students: students.map(({ _id, lockedUntil, failedLoginAttempts, ...student }) => {
        const row = statsById.get(String(_id));
        const locked = Boolean(lockedUntil && new Date(lockedUntil) > new Date());
        return {
          ...student,
          account: {
            locked,
            lockedUntil: locked ? lockedUntil : null,
            failedLoginAttempts: failedLoginAttempts || 0,
          },
          performance: {
            attempts: row?.attempts || 0,
            average: row ? round1(row.average || 0) : 0,
            best: row ? round1(row.best || 0) : 0,
            passRate: row?.attempts ? round1((row.passed / row.attempts) * 100) : 0,
            integrityFlags: row?.integrityFlags || 0,
            lastAttemptAt: row?.lastAttemptAt || null,
          },
        };
      }),
    });
  })
);

// One student's analytics (same data the student sees on their own Analytics
// page), restricted to the staff member's scope.
router.get(
  '/students/:registrationNumber',
  asyncHandler(async (req, res) => {
    const registrationNumber = String(req.params.registrationNumber).trim().toUpperCase();
    const student = await Student.findOne({
      registrationNumber,
      role: 'student',
      ...studentScope(req.student),
    });
    if (!student) throw new ApiError(404, 'Student not found in your cohort.');

    const analytics = await getOverview(student._id);
    res.json({ student: student.toProfile(), ...analytics });
  })
);

// Integrity review: recent sessions with tab switches, integrity
// auto-submission or other logged client events, newest first.
router.get(
  '/integrity',
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const scopedStudents = await Student.find({ role: 'student', ...studentScope(req.student) }).distinct('_id');

    // ?include=active also returns every in-progress session (live monitor).
    const includeActive = req.query.include === 'active';
    const sessions = await ExamSession.find({
      student: { $in: scopedStudents },
      $or: [
        { tabSwitchCount: { $gt: 0 } },
        { 'integrityEvents.type': { $in: ['integrity_auto_submit', 'window_blur', 'fullscreen_exit', 'screenshot_key', 'devtools_key', 'camera_no_face', 'camera_multiple_faces', 'camera_covered', 'camera_off'] } },
        ...(includeActive ? [{ status: 'in_progress' }] : []),
      ],
    })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .select(
        'student course assessment mode status begun endsAt durationSeconds tabSwitchCount integrityEvents percentage submittedAt startedAt autoSubmitted questions.instanceId answers.value'
      )
      .populate([
        { path: 'student', select: 'registrationNumber fullName program yearOfStudy' },
        { path: 'course', select: 'code title' },
        { path: 'assessment', select: 'title mode' },
      ])
      .lean();

    res.json({
      sessions: sessions.map((session) => {
        const counts = {};
        for (const event of session.integrityEvents || []) {
          counts[event.type] = (counts[event.type] || 0) + 1;
        }
        return {
          id: session._id,
          student: session.student
            ? {
                registrationNumber: session.student.registrationNumber,
                fullName: session.student.fullName,
                program: session.student.program,
                yearOfStudy: session.student.yearOfStudy,
              }
            : null,
          courseCode: session.course?.code || '',
          assessmentTitle: session.assessment?.title || '',
          mode: session.mode,
          status: session.status,
          tabSwitchCount: session.tabSwitchCount,
          autoSubmittedForIntegrity: Boolean(counts.integrity_auto_submit),
          eventCounts: counts,
          percentage: session.status === 'in_progress' ? null : session.percentage,
          answeredCount: (session.answers || []).filter((answer) => String(answer.value || '').trim()).length,
          totalQuestions: (session.questions || []).length,
          remainingSeconds:
            session.status !== 'in_progress'
              ? 0
              : session.begun === false
                ? session.durationSeconds
                : Math.max(0, Math.ceil((new Date(session.endsAt).getTime() - Date.now()) / 1000)),
          begun: session.begun !== false,
          startedAt: session.startedAt,
          submittedAt: session.submittedAt || null,
          recentEvents: (session.integrityEvents || [])
            .slice(-8)
            .map((event) => ({ type: event.type, at: event.at, message: event.meta?.message || '' })),
        };
      }),
    });
  })
);

// Per-course cohort performance with the weakest topics, to guide teaching.
router.get(
  '/courses',
  asyncHandler(async (req, res) => {
    const courses = await Course.find(courseScope(req.student)).sort({ yearOfStudy: 1, code: 1 }).lean();
    const courseIds = courses.map((course) => course._id);

    const [summary, topics] = await Promise.all([
      ExamSession.aggregate([
        { $match: { course: { $in: courseIds }, status: GRADED } },
        {
          $group: {
            _id: '$course',
            attempts: { $sum: 1 },
            students: { $addToSet: '$student' },
            average: { $avg: '$percentage' },
            passed: { $sum: { $cond: ['$passed', 1, 0] } },
          },
        },
      ]),
      ExamSession.aggregate([
        { $match: { course: { $in: courseIds }, status: GRADED } },
        { $unwind: '$feedback' },
        {
          $group: {
            _id: { course: '$course', topic: '$feedback.topic' },
            title: { $first: '$feedback.topicTitle' },
            awarded: { $sum: '$feedback.awarded' },
            max: { $sum: '$feedback.max' },
            questions: { $sum: 1 },
          },
        },
      ]),
    ]);

    const summaryById = new Map(summary.map((row) => [String(row._id), row]));
    const topicsByCourse = new Map();
    for (const row of topics) {
      const key = String(row._id.course);
      if (!topicsByCourse.has(key)) topicsByCourse.set(key, []);
      topicsByCourse.get(key).push({
        topic: row._id.topic,
        title: row.title || row._id.topic,
        questions: row.questions,
        percentage: row.max ? round1((row.awarded / row.max) * 100) : 0,
      });
    }

    res.json({
      courses: courses.map((course) => {
        const key = String(course._id);
        const row = summaryById.get(key);
        const courseTopics = (topicsByCourse.get(key) || []).sort((a, b) => a.percentage - b.percentage);
        return {
          id: course._id,
          code: course.code,
          title: course.title,
          program: course.program,
          yearOfStudy: course.yearOfStudy,
          attempts: row?.attempts || 0,
          students: row?.students?.length || 0,
          average: row ? round1(row.average || 0) : 0,
          passRate: row?.attempts ? round1((row.passed / row.attempts) * 100) : 0,
          weakestTopics: courseTopics.filter((topic) => topic.questions >= 2).slice(0, 3),
        };
      }),
    });
  })
);

// Management endpoints (assessments, question bank, rules, account actions).
router.use(staffAdminRoutes);

export default router;
