// Additive seed: creates (or resets) only the certified demo student and their
// attempt history. Unlike `npm run seed`, it never clears other data, so it is
// safe to run against a database that already holds real activity.
//   npm run seed:certified --prefix backend
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';
import { Assessment } from '../models/Assessment.js';
import { ExamSession } from '../models/ExamSession.js';
import { Credential } from '../models/Credential.js';
import { students } from '../data/students.js';
import { Institution } from '../models/Institution.js';
import { UR_INSTITUTION } from '../data/institutions.js';
import { seedAttempt } from './attempts.js';
import { CERTIFIED_STUDENT_REG, certifiedAttemptPlan } from './certifiedPlan.js';
import { computeEligibility } from '../services/credentialService.js';

async function run() {
  await connectDatabase();

  const data = students.find((entry) => entry.registrationNumber === CERTIFIED_STUDENT_REG);
  const institution = await Institution.findOne({ code: UR_INSTITUTION.code }).lean();
  if (!institution) {
    throw new Error('The University of Rwanda school record is missing. Run `npm run migrate:institutions` (existing data) or `npm run seed` (fresh demo) first.');
  }
  const courses = await Course.find({ institution: institution._id, program: data.program, yearOfStudy: data.yearOfStudy }).lean();
  if (!courses.length) {
    throw new Error('No modules found for this programme/year. Run `npm run seed` once first.');
  }

  let student = await Student.findOne({ institution: institution._id, registrationNumber: CERTIFIED_STUDENT_REG });
  if (student) {
    await Promise.all([
      ExamSession.deleteMany({ student: student._id }),
      Credential.deleteMany({ student: student._id }),
    ]);
    console.log(`[seed:certified] reset existing student ${CERTIFIED_STUDENT_REG}`);
  } else {
    const { password, ...profile } = data;
    student = await Student.create({ ...profile, institution: institution._id, passwordHash: password });
    console.log(`[seed:certified] created student ${CERTIFIED_STUDENT_REG}`);
  }

  const courseByCode = new Map(courses.map((course) => [course.code, course]));
  const assessments = await Assessment.find({
    course: { $in: courses.map((course) => course._id) },
    published: true,
  }).lean();
  const assessmentByKey = new Map(assessments.map((a) => [`${a.course}:${a.mode}`, a]));

  let created = 0;
  for (const plan of certifiedAttemptPlan(courses)) {
    const course = courseByCode.get(plan.course);
    const assessment = course && assessmentByKey.get(`${course._id}:${plan.mode}`);
    if (!assessment) continue;
    const { daysAgo, ratio, offset, minutesUsed } = plan;
    await seedAttempt({ student, course, assessment, daysAgo, ratio, offset, minutesUsed });
    created += 1;
  }

  const eligibility = await computeEligibility(student, student.academicYear);
  console.log(`[seed:certified] ${created} graded attempts generated`);
  for (const check of eligibility.checks) {
    console.log(`  ${check.met ? 'met ' : 'MISS'}  ${check.label}: ${check.value} / ${check.target}`);
  }
  console.log(
    eligibility.eligible
      ? `[seed:certified] eligible. Sign in with ${CERTIFIED_STUDENT_REG}, PIN ${data.password}, then open Certificates.`
      : '[seed:certified] WARNING: not every criterion is met.'
  );

  await disconnectDatabase();
}

run().catch(async (error) => {
  console.error('[seed:certified] failed:', error.message);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
