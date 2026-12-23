// End-to-end API smoke test (README "Verification & testing").
//
// It mutates data (logins, exam sessions, OTPs), so run it only against a
// freshly seeded throwaway database whose name contains "test":
//
//   MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test npm run seed
//   MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test PORT=5055 npm start
//   MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test API_URL=http://localhost:5055/api npm run smoke
import mongoose from 'mongoose';

// No default: falling back to the dev server's port would run these
// mutations against whatever database that server uses.
const BASE = process.env.API_URL || '';
if (!BASE) {
  console.error('[smoke] Refusing to run: set API_URL to the test server (e.g. http://localhost:5055/api).');
  process.exit(1);
}
const MONGO = process.env.MONGODB_URI || '';
const dbName = (MONGO.split('/').pop() || '').split('?')[0];
if (!/test/i.test(dbName)) {
  console.error(`[smoke] Refusing to run: MONGODB_URI must name a throwaway database containing "test" (got "${dbName || 'none'}").`);
  process.exit(1);
}
let pass = 0, fail = 0;
const results = [];
function check(name, ok, info = '') {
  ok ? pass++ : fail++;
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  -- ${info}` : ''}`);
}
async function api(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}
const hasKey = (obj, key) => JSON.stringify(obj).includes(`"${key}"`);

// ---------- public ----------
let r = await api('GET', '/health');
check('health ok + db connected', r.status === 200 && r.data.database === 'connected');
r = await api('GET', '/landing');
check('landing content', r.status === 200 && r.data.hero);
r = await api('GET', '/docs.json');
check('swagger spec served', r.status === 200 && r.data.openapi);
r = await api('GET', '/nope');
check('unknown API route -> 404', r.status === 404);

// ---------- auth ----------
r = await api('POST', '/auth/verify', { body: { registrationNumber: '223452022', password: 'wrong' } });
check('wrong password -> 401', r.status === 401);
r = await api('POST', '/auth/verify', { body: { registrationNumber: '990012020', password: 'DemoPass6' } });
check('inactive student -> 403', r.status === 403);
r = await api('POST', '/auth/verify', { body: { registrationNumber: '12', password: 'x' } });
check('malformed reg number -> 400', r.status === 400);
r = await api('POST', '/auth/verify', { body: { registrationNumber: '223452022', password: 'DemoPass1' } });
check('student login', r.status === 200 && r.data.token);
const token = r.data.token;

r = await api('GET', '/auth/me', { token });
check('GET /auth/me', r.status === 200 && r.data.student.registrationNumber === '223452022');
r = await api('GET', '/courses');
check('no token -> 401', r.status === 401);
r = await api('GET', '/staff/overview', { token });
check('student on /staff -> 403', r.status === 403);

// ---------- courses / analytics / ai ----------
r = await api('GET', '/courses', { token });
check('GET /courses', r.status === 200 && r.data.courses.length > 0, `${r.data?.courses?.length} courses`);
const course = r.data.courses[0];
r = await api('GET', `/courses/${course.id}`, { token });
check('GET /courses/:id', r.status === 200 && r.data.course.code === course.code);
r = await api('GET', '/courses/not-an-id', { token });
check('bad course id -> 400', r.status === 400);
r = await api('GET', '/analytics/overview', { token });
check('analytics overview', r.status === 200 && r.data.stats);
r = await api('GET', '/analytics/diagnostics', { token });
check('analytics diagnostics', r.status === 200 && Array.isArray(r.data.weakTopics));
r = await api('GET', '/ai/status', { token });
check('ai status', r.status === 200 && r.data.engine, r.data?.engine);

// ---------- exam lifecycle ----------
// Clear any seeded in-progress session first.
const active = await api('GET', '/exams/active', { token });
if (active.data?.session) await api('POST', `/exams/${active.data.session.id}/submit`, { token, body: {} });

const practice = course.assessments.find((a) => a.mode === 'practice') || course.assessments[0];
r = await api('POST', '/exams/start', { token, body: { assessmentId: practice.id } });
check('exam start', r.status === 201 || r.status === 200, `status ${r.status} ${r.data?.message || ''}`);
let session = r.data.session;
check('answers hidden before submit', session && !hasKey(session.questions, 'correctAnswer') && !hasKey(session.questions, 'explanation'));
r = await api('PATCH', `/exams/${session.id}/answer`, { token, body: { instanceId: session.questions[0].instanceId, value: 'A' } });
check('answer before begin -> 409', r.status === 409);
r = await api('POST', `/exams/${session.id}/begin`, { token });
check('begin clock', r.status === 200 && r.data.session.begun);
r = await api('GET', `/exams/${session.id}/clock`, { token });
check('clock', r.status === 200 && r.data.remainingSeconds > 0);

// Concurrent autosaves of different questions (what a fast client does).
const saves = await Promise.all(
  session.questions.slice(0, 6).map((q, i) =>
    api('PATCH', `/exams/${session.id}/answer`, { token, body: { instanceId: q.instanceId, value: q.options?.[0]?.key || 'test answer', currentIndex: i } })
  )
);
const saveStatuses = saves.map((s) => s.status);
check('6 concurrent answer saves all succeed', saveStatuses.every((s) => s === 200), saveStatuses.join(','));
// Concurrent edits of the SAME question
const same = await Promise.all(
  [1, 2, 3, 4].map((n) => api('PATCH', `/exams/${session.id}/answer`, { token, body: { instanceId: session.questions[0].instanceId, value: `v${n}` } }))
);
check('4 concurrent re-saves of one answer succeed', same.every((s) => s.status === 200), same.map((s) => s.status).join(','));

r = await api('POST', '/ai/hint', { token, body: { sessionId: session.id, instanceId: session.questions[0].instanceId } });
check('ai hint in practice', r.status === 200 && r.data.hint);

r = await api('POST', `/exams/${session.id}/integrity`, { token, body: { type: 'tab_hidden', message: 'x'.repeat(200000) } });
const sizeCheck = await (async () => {
  await mongoose.connect(MONGO);
  const doc = await mongoose.connection.db.collection('examsessions').findOne({ _id: new mongoose.Types.ObjectId(session.id) });
  const len = JSON.stringify(doc.integrityEvents).length;
  return len;
})();
check('integrity message is length-capped', sizeCheck < 5000, `stored integrityEvents = ${sizeCheck} chars`);
check('tab_hidden counts as a strike', r.data?.action === 'flagged' && r.data.tabSwitchCount === 1, JSON.stringify(r.data));
r = await api('POST', `/exams/${session.id}/integrity`, { token, body: { type: 'tab_hidden' } });
check('duplicate strike within 2 s is not double-counted', r.data?.tabSwitchCount === 1, `count=${r.data?.tabSwitchCount}`);
r = await api('POST', `/exams/${session.id}/integrity`, { token, body: { type: 'window_blur' } });
check('window_blur is logged, not a strike', r.data?.action === 'logged' && r.data.tabSwitchCount === 1, JSON.stringify(r.data));
r = await api('POST', `/exams/${session.id}/integrity`, { token, body: { type: 'integrity_auto_submit' } });
check('client cannot forge server integrity events -> 400', r.status === 400, `status ${r.status}`);

r = await api('POST', `/exams/${session.id}/submit`, { token, body: {} });
check('submit', r.status === 200 && r.data.session.review && r.data.session.result);
check('submitted score is a number', Number.isFinite(r.data.session.result?.score), `score=${r.data.session.result?.score}`);
check('feedback visible after submit', hasKey(r.data.session.questions, 'correctAnswer'));

// ---------- past papers ----------
r = await api('GET', '/past-papers', { token });
check('past papers list', r.status === 200 && r.data.pastPapers.length > 0, `${r.data?.pastPapers?.length} papers`);
const paper = r.data.pastPapers[0];
r = await api('GET', `/past-papers/${paper.slug}`, { token });
check('past paper detail withholds answers', r.status === 200 && !hasKey(r.data, 'correctAnswer') && !hasKey(r.data, 'explanation'));
r = await api('POST', `/past-papers/${paper.slug}/start`, { token });
check('past paper start', r.status === 201, `status ${r.status} ${r.data?.message || ''}`);
if (r.status === 201) {
  const ps = r.data.session;
  await api('POST', `/exams/${ps.id}/begin`, { token });
  for (const q of ps.questions) {
    const value = q.type === 'mcq' ? q.options[0].key : q.type === 'truefalse' ? 'true' : 'A reasonable written answer about the topic with several words in it.';
    await api('PATCH', `/exams/${ps.id}/answer`, { token, body: { instanceId: q.instanceId, value } });
  }
  r = await api('POST', `/exams/${ps.id}/submit`, { token, body: {} });
  const res = r.data?.session?.result;
  check('past paper submit returns finite score', r.status === 200 && Number.isFinite(res?.score), `status ${r.status} score=${res?.score} pct=${res?.percentage}`);
  const shortQs = (r.data?.session?.questions || []).filter((q) => q.type === 'short');
  check('past paper short answers have feedback', shortQs.length === 0 || shortQs.every((q) => q.feedback && Number.isFinite(q.feedback.awarded)), `${shortQs.length} short qs; awarded=${shortQs.map((q) => q.feedback?.awarded).join(',')}`);
  // Retake from the result page goes through /exams/start with the session's assessment id.
  const retake = await api('POST', '/exams/start', { token, body: { assessmentId: r.data.session.theme.assessment.id } });
  check('past paper retake rebuilds the same paper', retake.status === 201 && retake.data.session.totalQuestions === ps.totalQuestions, `status ${retake.status}, ${retake.data?.session?.totalQuestions} vs ${ps.totalQuestions} qs`);
  const again = await api('POST', `/past-papers/${paper.slug}/start`, { token });
  check('past paper start resumes its own active session', again.status === 200 && again.data.resumed && again.data.session.id === retake.data.session.id, `status ${again.status}`);
  const other = await api('POST', '/exams/start', { token, body: { assessmentId: practice.id } });
  check('different assessment while active -> 409 ACTIVE_SESSION', other.status === 409 && other.data.code === 'ACTIVE_SESSION');
  await api('POST', `/exams/${retake.data.session.id}/submit`, { token, body: {} });
  r = await api('GET', `/courses/${course.id}`, { token });
  check('past-paper assessments hidden from course list', !r.data.assessments.some((a) => /^Past paper/.test(a.title)));
}

// ---------- literacy ----------
r = await api('GET', '/literacy', { token });
check('literacy list', r.status === 200 && r.data.lessons.length > 0);
const lesson = r.data.lessons[0];
check('literacy list does not ship quiz answers', !hasKey(r.data.lessons, 'correctAnswer'));
r = await api('GET', `/literacy/${lesson.slug}`, { token });
check('literacy lesson does not ship quiz answers', r.status === 200 && !hasKey(r.data.lesson.quiz, 'correctAnswer'));
r = await api('POST', `/literacy/${lesson.slug}/progress`, { token, body: { completed: true, quizScore: 9999 } });
check('client-supplied quiz score is ignored', r.status === 200 && r.data.progress.quizScore <= r.data.progress.quizTotal, `stored quizScore=${r.data?.progress?.quizScore}/${r.data?.progress?.quizTotal}`);
const fullLesson = await mongoose.connection.db.collection('literacylessons').findOne({ slug: lesson.slug });
const rightAnswers = fullLesson.quiz.map((q) => q.correctAnswer);
r = await api('POST', `/literacy/${lesson.slug}/progress`, { token, body: { answers: rightAnswers.map(() => 'Z') } });
check('server grades wrong answers', r.status === 200 && r.data.quiz.score === 0 && r.data.quiz.review.every((e) => e.correctAnswer), `score=${r.data?.quiz?.score}`);
r = await api('POST', `/literacy/${lesson.slug}/progress`, { token, body: { answers: rightAnswers } });
check('server grades right answers; best score kept', r.data.quiz.score === rightAnswers.length && r.data.progress.quizScore === rightAnswers.length && r.data.progress.quizAttempts === 2, `score=${r.data?.quiz?.score} attempts=${r.data?.progress?.quizAttempts}`);
r = await api('POST', `/literacy/${lesson.slug}/progress`, { token, body: { answers: rightAnswers.map(() => 'Z'), completed: false } });
check('worse retake keeps best score; completion not undone', r.data.progress.quizScore === rightAnswers.length && r.data.progress.completed === true);
r = await api('POST', `/literacy/${lesson.slug}/progress`, { token, body: { answers: 'abc' } });
check('literacy bad answers payload -> 400', r.status === 400, `status ${r.status}`);

// ---------- credentials ----------
r = await api('GET', '/credentials/eligibility', { token });
check('credential eligibility', r.status === 200 && Array.isArray(r.data.checks), `eligible=${r.data?.eligible}`);
r = await api('POST', '/credentials/issue', { token, body: { academicYear: '2019/2020' } });
check('credential for a different academic year -> 400', r.status === 400, `status ${r.status}`);
r = await api('GET', '/credentials/eligibility?academicYear=hello', { token });
check('eligibility for a junk year -> 400', r.status === 400, `status ${r.status}`);
r = await api('GET', '/analytics/overview', { token });
check('time used = real time, not allotted time', r.status === 200 && r.data.recentAttempts[0].timeUsedSeconds < 300, `latest attempt ${r.data?.recentAttempts?.[0]?.timeUsedSeconds}s`);
r = await api('GET', '/credentials/verify/UR-EXAM-NOPE', {});
check('public verify unknown code', r.status === 200 && r.data.valid === false);

// ---------- CORS same-origin (production-style) ----------
r = await api('POST', '/auth/verify', { body: { registrationNumber: '223452022', password: 'DemoPass1' }, headers: { Origin: BASE.replace(/\/api$/, '') } });
check('same-origin POST (SPA served by API) allowed', r.status === 200, `status ${r.status} ${r.data?.message || ''}`);
const token2 = r.data?.token;
r = await api('POST', '/auth/verify', { body: { registrationNumber: '223452022', password: 'DemoPass1' }, headers: { Origin: 'https://evil.example' } });
check('foreign origin rejected', r.status === 403);

// ---------- single session / logout ----------
const fresh = await api('POST', '/auth/verify', { body: { registrationNumber: '223452022', password: 'DemoPass1' } });
r = await api('GET', '/auth/me', { token });
check('old token locked after new login', r.status === 401);
await api('POST', '/auth/logout', { token: fresh.data.token });
r = await api('GET', '/auth/me', { token: fresh.data.token });
check('logout invalidates token', r.status === 401);

// ---------- staff 2FA ----------
r = await api('POST', '/auth/verify', { body: { registrationNumber: 'STAFF001', password: 'StaffPass1' } });
check('staff cannot use student login', r.status === 400 || r.status === 403, `status ${r.status}`);
r = await api('POST', '/auth/staff/login', { body: { email: 'jean.uwizeyimana@ur.ac.rw', password: 'StaffPass1' } });
check('staff login -> OTP sent', r.status === 200 && r.data.staffId);
const staffId = r.data.staffId;
const otp = await mongoose.connection.db.collection('otps').findOne({ identifier: staffId, consumed: false }, { sort: { createdAt: -1 } });
r = await api('POST', '/auth/staff/otp/verify', { body: { staffId, code: '000000' } });
check('wrong OTP -> 401', r.status === 401);
r = await api('POST', '/auth/staff/otp/verify', { body: { staffId, code: otp.code } });
check('correct OTP -> staff token', r.status === 200 && r.data.token);
const staffToken = r.data.token;
r = await api('GET', '/staff/overview', { token: staffToken });
check('staff overview', r.status === 200 && r.data.cohort, JSON.stringify(r.data?.cohort));
r = await api('GET', '/staff/students', { token: staffToken });
check('staff roster with performance', r.status === 200 && r.data.students.length > 0 && r.data.students.every((s) => s.performance), `${r.data?.students?.length} students`);
r = await api('GET', '/staff/students?q=nayit&year=4', { token: staffToken });
check('staff roster search', r.status === 200 && r.data.students.length === 1 && r.data.students[0].registrationNumber === '223452022', `${r.data?.students?.length} matches`);
r = await api('GET', '/staff/students?q=(.*', { token: staffToken });
check('staff search escapes regex', r.status === 200, `status ${r.status}`);
r = await api('GET', '/staff/students?year=9', { token: staffToken });
check('staff bad year filter -> 400', r.status === 400);
r = await api('GET', '/staff/students/223452022', { token: staffToken });
check('staff student detail', r.status === 200 && r.data.student.registrationNumber === '223452022' && r.data.stats, `attempts=${r.data?.stats?.attempts}`);
r = await api('GET', '/staff/students/253492025', { token: staffToken });
check('staff student outside scope -> 404', r.status === 404, `status ${r.status}`);
r = await api('GET', '/staff/courses', { token: staffToken });
check('staff course analytics', r.status === 200 && r.data.courses.length > 0 && r.data.courses.some((c) => c.attempts > 0), `${r.data?.courses?.length} courses`);
r = await api('GET', '/staff/integrity', { token: staffToken });
check('staff integrity review lists flagged sessions', r.status === 200 && r.data.sessions.some((s) => s.tabSwitchCount > 0 && s.student?.registrationNumber), `${r.data?.sessions?.length} sessions`);
const plainStudent = await api('POST', '/auth/verify', { body: { registrationNumber: '253492025', password: 'DemoPass5' } });
r = await api('GET', '/staff/integrity', { token: plainStudent.data?.token });
check('students cannot read integrity review -> 403', r.status === 403, `status ${r.status}`);
r = await api('POST', '/auth/staff/otp/verify', { body: { staffId, code: otp.code } });
check('OTP is single-use', r.status === 401);

// ---------- staff management: assessments, question bank, rules ----------
r = await api('GET', '/staff/modules', { token: staffToken });
const staffModules = r.data?.modules || [];
check('lecturer modules scoped to programme', staffModules.length > 0 && staffModules.every((m) => m.program === 'BSc Software Engineering'));
const mgmtModule = staffModules.find((m) => m.code === 'SE3101') || staffModules[0];
r = await api('POST', '/staff/assessments', { token: staffToken, body: { courseId: mgmtModule.id, title: 'Smoke draft', mode: 'mock', durationMinutes: 20, questionCount: 3, passMark: 50 } });
const draftId = r.data?.assessment?.id;
check('create draft assessment', r.status === 201 && r.data.assessment.published === false);
r = await api('PATCH', `/staff/assessments/${draftId}`, { token: staffToken, body: { durationMinutes: 999 } });
check('assessment validation -> 400', r.status === 400);
r = await api('POST', `/staff/modules/${mgmtModule.id}/questions`, { token: staffToken, body: { questions: [{ type: 'mcq', prompt: 'Pick the even number', options: ['3', '4'], correctAnswer: 'C', topic: 'Smoke' }] } });
check('invalid question import rejected with row', r.status === 422 && r.data?.details?.errors?.[0]?.row === 1);
r = await api('POST', `/staff/modules/${mgmtModule.id}/questions`, { token: staffToken, body: { questions: [{ type: 'truefalse', prompt: 'The smoke test imports questions.', correctAnswer: 'true', topic: 'Smoke' }] } });
check('question import', r.status === 201 && r.data.created === 1);
r = await api('DELETE', `/staff/assessments/${draftId}`, { token: staffToken });
check('delete unused draft', r.status === 200);
r = await api('GET', '/staff/settings', { token: staffToken });
check('lecturer reads rules read-only', r.status === 200 && r.data.canEdit === false);
r = await api('PUT', '/staff/settings', { token: staffToken, body: { maxTabSwitches: 5 } });
check('lecturer cannot change rules -> 403', r.status === 403);
r = await api('POST', '/staff/students/253492025/unlock', { token: staffToken });
check('lecturer cannot unlock accounts -> 403', r.status === 403);
r = await api('GET', '/staff/modules', { token: plainStudent.data?.token });
check('students cannot manage modules -> 403', r.status === 403);

// ---------- profile photo (uses 233462023 only) ----------
r = await api('POST', '/auth/verify', { body: { registrationNumber: '233462023', password: 'DemoPass2' } });
const photoToken = r.data?.token;
const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
r = await api('GET', '/auth/me', { token: photoToken });
check('profile exposes registry fields + no photo yet', r.status === 200 && r.data.student.studentId && r.data.student.campus && r.data.student.profilePicture === null && r.data.student.hasProfilePicture === false);
r = await api('PUT', '/auth/me/photo', { token: photoToken, body: { image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' } });
check('photo: unsupported type -> 400', r.status === 400);
r = await api('PUT', '/auth/me/photo', { token: photoToken, body: { image: 'data:image/png;base64,' + Buffer.from('not really a png').toString('base64') } });
check('photo: bytes must match the declared type -> 400', r.status === 400);
r = await api('PUT', '/auth/me/photo', { token: photoToken, body: { image: 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(210 * 1024)]).toString('base64') } });
check('photo: over 200 KB -> 400', r.status === 400);
r = await api('PUT', '/auth/me/photo', { token: photoToken, body: { image: PNG_1PX } });
check('photo: valid PNG saved', r.status === 200 && r.data.profilePicture === PNG_1PX);
r = await api('GET', '/auth/me', { token: photoToken });
check('photo returned by /auth/me', r.data?.student?.profilePicture === PNG_1PX && r.data.student.hasProfilePicture === true);
r = await api('GET', '/past-papers', { token: photoToken });
check('photo not embedded in other profile payloads', r.status === 200 && !JSON.stringify(r.data).includes('iVBORw0KGgo'));
r = await api('DELETE', '/auth/me/photo', { token: photoToken });
const afterDelete = await api('GET', '/auth/me', { token: photoToken });
check('photo removed', r.status === 200 && afterDelete.data.student.profilePicture === null);
r = await api('PUT', '/auth/me/photo', { body: { image: PNG_1PX } });
check('photo upload requires sign-in', r.status === 401);

// ---------- password recovery + change (uses 243472024 only) ----------
const RS_REG = '243472024';
const RS_EMAIL = 'eric.habimana@student.ur.ac.rw';
r = await api('POST', '/auth/verify', { body: { registrationNumber: RS_REG, password: 'nope' } });
check('wrong password message is clear', r.status === 401 && /registration number or PIN/i.test(r.data?.message), r.data?.message);
r = await api('POST', '/auth/forgot-password', { body: { email: 'nobody.here@student.ur.ac.rw' } });
const genericMsg = r.data?.message;
check('forgot-password unknown email -> generic 200', r.status === 200 && Boolean(genericMsg));
r = await api('POST', '/auth/forgot-password', { body: { email: 'not-an-email' } });
check('forgot-password malformed email -> 400', r.status === 400);
r = await api('POST', '/auth/forgot-password', { body: { email: RS_EMAIL.toUpperCase() } });
check('forgot-password known email -> identical message', r.status === 200 && r.data.message === genericMsg);
const resetOtp = await mongoose.connection.db
  .collection('otps')
  .findOne({ identifier: String((await mongoose.connection.db.collection('students').findOne({ registrationNumber: RS_REG }))._id), type: 'password-reset', consumed: false }, { sort: { createdAt: -1 } });
check('reset code issued (6 digits)', /^\d{6}$/.test(resetOtp?.code || ''));
r = await api('POST', '/auth/verify-otp', { body: { email: RS_EMAIL, otp: resetOtp.code === '000000' ? '111111' : '000000' } });
check('wrong reset code -> 401', r.status === 401);
r = await api('POST', '/auth/verify-otp', { body: { email: RS_EMAIL, otp: resetOtp.code } });
check('reset code -> resetToken', r.status === 200 && Boolean(r.data.resetToken));
const resetToken = r.data.resetToken;
r = await api('GET', '/auth/me', { token: resetToken });
check('reset token is not a session token', r.status === 401);
const oldSession = await api('POST', '/auth/verify', { body: { registrationNumber: RS_REG, password: 'DemoPass3' } });
r = await api('POST', '/auth/reset-password', { body: { resetToken, newPassword: 'weakpass' } });
check('weak new password -> 400', r.status === 400, r.data?.message);
r = await api('POST', '/auth/reset-password', { body: { resetToken, newPassword: 'NewPass#2026' } });
check('reset-password -> 200', r.status === 200, r.data?.message);
r = await api('GET', '/auth/me', { token: oldSession.data.token });
check('reset signs out existing sessions', r.status === 401);
r = await api('POST', '/auth/reset-password', { body: { resetToken, newPassword: 'Other#Pass99' } });
check('reset token is single-use', r.status === 401);
r = await api('POST', '/auth/verify', { body: { registrationNumber: RS_REG, password: 'DemoPass3' } });
check('old password rejected after reset', r.status === 401);
r = await api('POST', '/auth/verify', { body: { registrationNumber: RS_REG, password: 'NewPass#2026' } });
check('new password signs in', r.status === 200);
const rsToken = r.data.token;
r = await api('POST', '/auth/change-password', { token: rsToken, body: { currentPassword: 'wrong', newPassword: 'Third#Pass77' } });
check('change-password wrong current -> 400 (not 401)', r.status === 400);
r = await api('POST', '/auth/change-password', { token: rsToken, body: { currentPassword: 'NewPass#2026', newPassword: 'short' } });
check('change-password weak -> 400', r.status === 400);
r = await api('POST', '/auth/change-password', { token: rsToken, body: { currentPassword: 'NewPass#2026', newPassword: 'Third#Pass77' } });
const stillIn = await api('GET', '/auth/me', { token: rsToken });
check('change-password -> 200, session kept', r.status === 200 && stillIn.status === 200);
r = await api('POST', '/auth/verify', { body: { registrationNumber: RS_REG, password: 'Third#Pass77' } });
check('changed password signs in', r.status === 200);

// ---------- per-account lockout (uses 253482025 only) ----------
// Every attempt comes from a different client IP (X-Forwarded-For; the API
// trusts one proxy hop), as a distributed attacker would do to slip past the
// per-IP rate limit. The per-account lock must still trigger.
const LOCK_REG = '253482025';
let ipSeq = 10;
const fromNewIp = () => ({ 'X-Forwarded-For': `198.51.100.${ipSeq++}` });
for (let i = 1; i <= 4; i += 1) {
  r = await api('POST', '/auth/verify', { body: { registrationNumber: LOCK_REG, password: `wrong-${i}` }, headers: fromNewIp() });
}
check('failed sign-ins warn about remaining attempts', r.status === 401 && /1 attempt left/.test(r.data?.message), r.data?.message);
r = await api('POST', '/auth/verify', { body: { registrationNumber: LOCK_REG, password: 'wrong-5' }, headers: fromNewIp() });
check('5th failure locks the account', r.status === 401 && /locked/i.test(r.data?.message), r.data?.message);
r = await api('POST', '/auth/verify', { body: { registrationNumber: LOCK_REG, password: 'DemoPass4' }, headers: fromNewIp() });
check('correct PIN refused while locked -> 423', r.status === 423 && r.data?.code === 'ACCOUNT_LOCKED', `status ${r.status}`);
await mongoose.connection.db.collection('students').updateOne({ registrationNumber: LOCK_REG }, { $set: { lockedUntil: new Date(Date.now() - 1000) } });
r = await api('POST', '/auth/verify', { body: { registrationNumber: LOCK_REG, password: 'DemoPass4' }, headers: fromNewIp() });
check('sign-in works after the lock expires', r.status === 200);
const lockDoc = await mongoose.connection.db.collection('students').findOne({ registrationNumber: LOCK_REG });
check('successful sign-in resets the failure counter', lockDoc.failedLoginAttempts === 0 && !lockDoc.lockedUntil);

await mongoose.disconnect();
console.log(results.join('\n'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
