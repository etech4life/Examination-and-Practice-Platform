import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Institution } from '../models/Institution.js';
import { Course } from '../models/Course.js';
import { Question } from '../models/Question.js';
import { Assessment } from '../models/Assessment.js';
import { dtsQuestions } from '../data/dtsQuestions.js';

// Adds the DTS starter question bank (8 questions per programme) and one
// published practice quiz per module. A module that already has questions,
// or already has the practice quiz, is skipped. Safe to re-run.
//
// Usage: node src/seed/setupDtsQuestions.js

const PRACTICE_TITLE = 'Practice quiz';

async function main() {
  await mongoose.connect(env.mongoUri);
  console.log(`[dts-questions] database: ${mongoose.connection.db.databaseName}`);
  const dts = await Institution.findOne({ code: 'DTS' }).lean();
  if (!dts) throw new Error('DTS school not found.');

  for (const [code, questions] of Object.entries(dtsQuestions)) {
    const course = await Course.findOne({ institution: dts._id, code }).lean();
    if (!course) {
      console.log(`[dts-questions] ${code}: module missing, run setupDts.js first`);
      continue;
    }
    const known = new Set(course.topics.map((t) => t.key));
    const unknown = questions.filter((q) => !known.has(q.topic)).map((q) => q.topic);
    if (unknown.length) throw new Error(`${code}: unknown topics ${[...new Set(unknown)].join(', ')}`);

    const existing = await Question.countDocuments({ course: course._id });
    if (existing) {
      console.log(`[dts-questions] ${code}: ${existing} questions already, bank skipped`);
    } else {
      await Question.insertMany(questions.map((q) => ({ ...q, course: course._id, active: true })));
      console.log(`[dts-questions] ${code}: ${questions.length} questions added`);
    }

    const hasPractice = await Assessment.exists({ course: course._id, title: PRACTICE_TITLE });
    if (hasPractice) {
      console.log(`[dts-questions] ${code}: practice quiz exists`);
      continue;
    }
    await Assessment.create({
      course: course._id,
      title: PRACTICE_TITLE,
      kind: 'quiz',
      mode: 'practice',
      description: `Practise ${course.title} as often as you like. Each attempt picks questions from the module's bank.`,
      durationMinutes: 15,
      questionCount: Math.min(8, questions.length),
      passMark: 50,
      hintsAllowed: true,
      published: true,
      order: 1,
      maxAttempts: 0,
      requireCamera: false,
      resultsRelease: 'immediate',
    });
    console.log(`[dts-questions] ${code}: practice quiz published`);
  }
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[dts-questions] failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
