import { students } from '../data/students.js';
import { assessmentBlueprints } from '../data/courses.js';

// Demo student who has completed every practice, mock and final simulation in
// all of their registered modules with strong scores, so every annual
// certificate criterion is met. The certificate itself is left unclaimed so
// the claim -> issue -> print -> verify flow can be demonstrated.
export const CERTIFIED_STUDENT_REG = '223512022';

const SCORE_BY_MODE = { practice: 1, mock: 0.9, exam: 0.9 };

export function certifiedAttemptPlan(courses) {
  const student = students.find((entry) => entry.registrationNumber === CERTIFIED_STUDENT_REG);
  if (!student) return [];
  const modules = courses.filter(
    (course) => course.program === student.program && course.yearOfStudy === student.yearOfStudy
  );
  const ordered = [...assessmentBlueprints].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const plan = [];
  let daysAgo = 28;
  modules.forEach((course, courseIndex) => {
    ordered.forEach((blueprint, blueprintIndex) => {
      plan.push({
        course: course.code,
        mode: blueprint.mode,
        daysAgo,
        ratio: SCORE_BY_MODE[blueprint.mode] ?? 0.9,
        offset: courseIndex * 3 + blueprintIndex,
        // Realistic time on task: most of the allotted time, never over it.
        minutesUsed: Math.round(blueprint.durationMinutes * 0.8),
      });
      daysAgo -= 3;
    });
  });
  return plan;
}
