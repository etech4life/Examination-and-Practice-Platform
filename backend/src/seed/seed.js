import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Institution } from '../models/Institution.js';
import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';
import { Assessment } from '../models/Assessment.js';
import { Question } from '../models/Question.js';
import { ExamSession } from '../models/ExamSession.js';
import { PastPaper } from '../models/PastPaper.js';
import { Credential } from '../models/Credential.js';
import { LiteracyLesson } from '../models/LiteracyLesson.js';
import { LandingContent } from '../models/LandingContent.js';
import { landingContent as landingData } from '../data/landing.js';
import { courses as urCourses, assessmentBlueprints } from '../data/courses.js';
import { questions as urQuestions } from '../data/questions.js';
import { students as urStudents } from '../data/students.js';
import { pastPapers } from '../data/pastPapers.js';
import { literacyLessons } from '../data/literacy.js';
import { DEMO_INSTITUTIONS, SUPERADMIN, UR_INSTITUTION, assetDataUrl } from '../data/institutions.js';
import { demoSchools } from '../data/demoSchools.js';
import { seedAttempt } from './attempts.js';
import { CERTIFIED_STUDENT_REG, certifiedAttemptPlan } from './certifiedPlan.js';

// Full reset of the demo database: every school, account, module and attempt
// is recreated. Never run this against a database holding real activity; use
// `npm run migrate:institutions` to upgrade an existing database instead.

const UR_ATTEMPTS = [
  { reg: '223452022', course: 'SE4101', mode: 'practice', daysAgo: 14, ratio: 0.5, offset: 0 },
  { reg: '223452022', course: 'SE4103', mode: 'mock', daysAgo: 10, ratio: 0.36, offset: 3 },
  { reg: '223452022', course: 'SE4101', mode: 'exam', daysAgo: 6, ratio: 0.72, offset: 5 },
  { reg: '223452022', course: 'SE4103', mode: 'practice', daysAgo: 3, ratio: 0.8, offset: 1 },
  { reg: '233462023', course: 'SE3101', mode: 'practice', daysAgo: 8, ratio: 0.68, offset: 2 },
  { reg: '233462023', course: 'SE3102', mode: 'mock', daysAgo: 4, ratio: 0.5, offset: 6 },
  { reg: '243472024', course: 'SE2102', mode: 'practice', daysAgo: 7, ratio: 0.6, offset: 4 },
  { reg: '243472024', course: 'SE2103', mode: 'mock', daysAgo: 3, ratio: 0.46, offset: 7 },
  { reg: '243472024', course: 'SE2101', mode: 'practice', daysAgo: 1, ratio: 0.82, offset: 9 },
  // Every practice, mock and final simulation in both Year 4 modules:
  // meets all certificate criteria (claimable on first sign-in).
  ...certifiedAttemptPlan(urCourses).map((plan) => ({ reg: CERTIFIED_STUDENT_REG, ...plan })),
];

async function createInstitution(definition) {
  const { logoAsset, ...fields } = definition;
  return Institution.create({ ...fields, logo: logoAsset ? assetDataUrl(logoAsset) : '', status: 'active' });
}

// Creates one school's accounts, modules, questions, assessments and attempts.
async function seedSchool(institution, { students, courses, questions, attempts }) {
  const people = [];
  for (const { password, ...profile } of students) {
    people.push(await Student.create({ ...profile, institution: institution._id, passwordHash: password }));
  }

  const createdCourses = await Course.insertMany(courses.map((course) => ({ ...course, institution: institution._id })));
  const courseByCode = new Map(createdCourses.map((course) => [course.code, course]));

  const questionDocs = questions.map((question) => {
    const course = courseByCode.get(question.course);
    if (!course) throw new Error(`[${institution.code}] unknown course code in question bank: ${question.course}`);
    return { ...question, course: course._id };
  });
  await Question.insertMany(questionDocs);

  const assessmentDocs = [];
  for (const course of createdCourses) {
    const bankSize = questionDocs.filter((question) => String(question.course) === String(course._id)).length;
    for (const blueprint of assessmentBlueprints) {
      assessmentDocs.push({
        course: course._id,
        title: blueprint.title,
        mode: blueprint.mode,
        description: blueprint.description,
        durationMinutes: blueprint.durationMinutes,
        questionCount: Math.min(blueprint.maxQuestions, bankSize),
        passMark: blueprint.passMark,
        hintsAllowed: blueprint.hintsAllowed,
        published: true,
        order: blueprint.order,
      });
    }
  }
  const createdAssessments = await Assessment.insertMany(assessmentDocs);
  const assessmentByKey = new Map(createdAssessments.map((a) => [`${a.course}:${a.mode}`, a]));
  const personByReg = new Map(people.map((person) => [person.registrationNumber, person]));

  let generated = 0;
  for (const plan of attempts) {
    const student = personByReg.get(plan.reg);
    const course = courseByCode.get(plan.course);
    const assessment = course && assessmentByKey.get(`${course._id}:${plan.mode}`);
    if (!student || !assessment) continue;
    const { daysAgo, ratio, offset, minutesUsed } = plan;
    await seedAttempt({ student, course, assessment, daysAgo, ratio, offset, minutesUsed });
    generated += 1;
  }

  console.log(
    `[seed] ${institution.code.padEnd(4)} ${people.length} accounts, ${createdCourses.length} modules, ` +
      `${questionDocs.length} questions, ${createdAssessments.length} assessments, ${generated} attempts`
  );
  return { people, courseByCode };
}

async function seed() {
  console.log('[seed] connecting to database...');
  await connectDatabase();

  console.log('[seed] clearing existing platform collections...');
  await Promise.all([
    ExamSession.deleteMany({}),
    Assessment.deleteMany({}),
    Question.deleteMany({}),
    PastPaper.deleteMany({}),
    Credential.deleteMany({}),
    LiteracyLesson.deleteMany({}),
    Course.deleteMany({}),
    Student.deleteMany({}),
    Institution.deleteMany({}),
  ]);
  // Older databases had globally unique registration numbers and course codes;
  // syncIndexes replaces them with the per-school unique indexes.
  await Promise.all([Student.syncIndexes(), Course.syncIndexes(), PastPaper.syncIndexes(), Institution.syncIndexes()]);

  const ur = await createInstitution(UR_INSTITUTION);
  const { people: urPeople } = await seedSchool(ur, {
    students: urStudents,
    courses: urCourses,
    questions: urQuestions,
    attempts: UR_ATTEMPTS,
  });
  const createdPapers = await PastPaper.insertMany(pastPapers.map((paper) => ({ ...paper, institution: ur._id })));
  console.log(`[seed] UR   ${createdPapers.length} past papers`);

  const demo = [];
  for (const definition of DEMO_INSTITUTIONS) {
    const institution = await createInstitution(definition);
    const content = demoSchools[definition.code];
    await seedSchool(institution, {
      students: [...content.students, ...content.staff],
      courses: content.courses,
      questions: content.questions,
      attempts: content.attempts,
    });
    demo.push({ institution, content });
  }

  const { password: superPassword, ...superProfile } = SUPERADMIN;
  await Student.create({ ...superProfile, passwordHash: superPassword });
  console.log('[seed] platform super-admin created');

  await LiteracyLesson.insertMany(literacyLessons);
  await LandingContent.deleteMany({});
  await new LandingContent({ ...landingData, isActive: true, version: 1 }).save();
  console.log(`[seed] ${literacyLessons.length} literacy lessons and landing content inserted`);

  console.log('\n[seed] complete. Demo sign-ins (school -> account):');
  for (const person of urPeople.filter((p) => p.role === 'student')) {
    console.log(`  UR    ${person.registrationNumber.padEnd(12)} ${person.fullName} [${person.program}, Year ${person.yearOfStudy}, ${person.enrollmentStatus}]`);
  }
  for (const { institution, content } of demo) {
    for (const student of content.students) {
      console.log(`  ${institution.code.padEnd(5)} ${student.registrationNumber.padEnd(12)} ${student.fullName}  PIN ${student.password}`);
    }
    for (const staff of content.staff) {
      console.log(`  ${institution.code.padEnd(5)} staff  ${staff.email}  ${staff.password}  (${staff.role})`);
    }
  }
  console.log(`  ---   platform  ${SUPERADMIN.email}  ${SUPERADMIN.password}  (super-admin, staff sign-in page)`);
  console.log(`\n[seed] Use ${CERTIFIED_STUDENT_REG} (PIN 2468, University of Rwanda) for a student who can claim the certificate.`);

  await disconnectDatabase();
}

seed().catch(async (error) => {
  console.error('[seed] failed:', error);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
