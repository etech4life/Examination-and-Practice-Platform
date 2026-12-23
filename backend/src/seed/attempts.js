import { ExamSession } from '../models/ExamSession.js';
import { buildQuestionInstances, gradeSession } from '../services/sessionService.js';

// Shared by seed.js (full reset) and seedCertified.js (additive) to generate
// realistic graded attempts with a controlled share of correct answers.

function pickWrongAnswer(question) {
  if (question.type === 'mcq') {
    return (question.options || []).find((option) => option.key !== question.correctAnswer)?.key || 'A';
  }
  if (question.type === 'truefalse') {
    return question.correctAnswer === 'true' ? 'false' : 'true';
  }
  if (question.type === 'numeric') {
    const value = Number(question.correctAnswer);
    return Number.isFinite(value) ? String(Math.round((value + 3) * 100) / 100) : '0';
  }
  return '';
}

function partialAnswer(question) {
  const keywords = (question.rubric?.keywords || []).slice(0, 3);
  return `This concept is important in ${question.topicTitle || question.topic}. It relates to ${
    keywords.join(', ') || 'the module content'
  }.`;
}

function buildAnswers(questionsForAttempt, ratio, offset) {
  return questionsForAttempt.map((question, index) => {
    const correct = ((index * 7 + offset) % 10) < Math.round(ratio * 10);
    let value;
    if (correct) {
      value =
        question.type === 'short' || question.type === 'essay'
          ? question.rubric?.modelAnswer || question.correctAnswer
          : question.correctAnswer;
    } else if (question.type === 'short' || question.type === 'essay') {
      value = partialAnswer(question);
    } else {
      value = pickWrongAnswer(question);
    }
    return {
      instanceId: question.instanceId,
      value,
      updatedAt: new Date(),
    };
  });
}

export async function seedAttempt({ student, course, assessment, daysAgo, ratio, offset, minutesUsed }) {
  const { questions: generated } = await buildQuestionInstances(course._id, assessment.questionCount);
  const durationMs = assessment.durationMinutes * 60 * 1000;
  const startedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  const endsAt = new Date(startedAt.getTime() + durationMs);
  // Submit inside the time limit when minutesUsed is given, otherwise just after it.
  const submittedAt = minutesUsed
    ? new Date(startedAt.getTime() + Math.min(minutesUsed * 60 * 1000, durationMs))
    : new Date(endsAt.getTime() + 60 * 1000);

  const session = new ExamSession({
    student: student._id,
    institution: student.institution,
    course: course._id,
    assessment: assessment._id,
    mode: assessment.mode,
    status: 'in_progress',
    begun: true,
    begunAt: startedAt,
    startedAt,
    endsAt,
    durationSeconds: assessment.durationMinutes * 60,
    questions: generated,
    answers: buildAnswers(generated, ratio, offset),
    currentIndex: generated.length - 1,
    tabSwitchCount: 0,
  });

  await gradeSession(session, assessment);
  session.status = 'submitted';
  session.submittedAt = submittedAt;
  session.gradedAt = submittedAt;
  session.autoSubmitted = false;
  await session.save();
  return session;
}
