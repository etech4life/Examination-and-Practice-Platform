// School-isolation test: proves each school's data is separate, suspended
// schools are locked out and the platform console is super-admin only.
// It mutates data (logins, a test school), so run it only against a freshly
// seeded throwaway database:
//   MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test npm run seed --prefix backend
//   API_URL=http://localhost:5055/api MONGODB_URI=... node backend/scripts/tenant-test.mjs
import mongoose from 'mongoose';

const API = process.env.API_URL;
const MONGO = process.env.MONGODB_URI;
if (!API || !MONGO) {
  console.error('Set API_URL and MONGODB_URI (a throwaway, freshly seeded database).');
  process.exit(2);
}

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  -- ${detail}` : ''}`);
}

async function api(method, path, { token, body } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

await mongoose.connect(MONGO);
const db = mongoose.connection.db;

async function staffLogin(email, password) {
  const first = await api('POST', '/auth/staff/login', { body: { email, password } });
  if (first.status !== 200) return { status: first.status, data: first.data };
  const otp = await db.collection('otps').findOne({ identifier: first.data.staffId, consumed: false }, { sort: { createdAt: -1 } });
  return api('POST', '/auth/staff/otp/verify', { body: { staffId: first.data.staffId, code: otp.code } });
}

const studentLogin = (institutionCode, registrationNumber, password) =>
  api('POST', '/auth/verify', { body: { institutionCode, registrationNumber, password } });

// Re-runnable: remove the schools this test creates.
for (const code of ['TST', 'TVT']) {
  const old = await db.collection('institutions').findOne({ code });
  if (old) {
    await db.collection('students').deleteMany({ institution: old._id });
    await db.collection('institutions').deleteOne({ _id: old._id });
  }
}
// ---------- public school list ----------
let r = await api('GET', '/platform');
check('GET /platform returns the brand', r.status === 200 && Boolean(r.data.name), r.data?.name);
r = await api('GET', '/institutions');
const codes = (r.data?.institutions || []).map((s) => s.code).sort();
check('GET /institutions lists the seeded schools', r.status === 200 && ['DPU', 'DSS', 'UR'].every((c) => codes.includes(c)), codes.join(','));
const raw = JSON.stringify(r.data);
check('public list hides registry and contact fields', !raw.includes('apiKey') && !raw.includes('registry') && !raw.includes('contactEmail'));
const dss = r.data.institutions.find((s) => s.code === 'DSS');
check('secondary school has its own wording', dss?.type === 'secondary' && dss.labels.level === 'Senior' && dss.levels.length === 6);

// ---------- student sign-in per school ----------
r = await studentLogin('DPU', 'DPU240101', 'DemoPass7');
check('DPU student signs in to DPU', r.status === 200 && r.data.institution?.code === 'DPU');
const dpuStudent = r.data?.token;
r = await studentLogin('UR', 'DPU240101', 'DemoPass7');
check('DPU number at UR -> 400 (UR format)', r.status === 400, r.data?.message);
r = await studentLogin('DPU', '223452022', 'DemoPass1');
check('UR number at DPU -> 400 (DPU format)', r.status === 400, r.data?.message);
r = await studentLogin('NOPE', '223452022', 'DemoPass1');
check('unknown school -> 404', r.status === 404);
r = await studentLogin('DSS', 'S5-0142', 'wrong');
check('wrong PIN message uses the school\'s ID label', r.status === 401 && /student code/i.test(r.data?.message), r.data?.message);
r = await studentLogin('DSS', 'S5-0142', 'DemoPass8');
check('DSS student signs in', r.status === 200);
const dssStudent = r.data?.token;
r = await api('POST', '/auth/verify', { body: { registrationNumber: '223452022', password: 'DemoPass1' } });
check('no school sent -> default school (UR) still works', r.status === 200 && r.data.institution?.code === 'UR');
const urStudent = r.data?.token;

// ---------- student data isolation ----------
r = await api('GET', '/courses', { token: dpuStudent });
const dpuCourses = (r.data?.courses || []).map((c) => c.code);
check('DPU student sees only DPU modules', r.status === 200 && dpuCourses.length === 2 && dpuCourses.every((c) => c.startsWith('BIT')), dpuCourses.join(','));
r = await api('GET', '/past-papers', { token: dpuStudent });
check('DPU student sees no UR past papers', r.status === 200 && r.data.pastPapers.length === 0);
const urPaper = await db.collection('pastpapers').findOne({});
r = await api('GET', `/past-papers/${urPaper.slug}`, { token: dpuStudent });
check('DPU student cannot open a UR past paper', r.status === 404);
const urCourse = await db.collection('courses').findOne({ code: 'SE4101' });
const urAssessment = await db.collection('assessments').findOne({ course: urCourse._id, mode: 'practice' });
r = await api('POST', '/exams/start', { token: dpuStudent, body: { assessmentId: String(urAssessment._id) } });
check('DPU student cannot start a UR assessment -> 404', r.status === 404, `status ${r.status}`);
r = await api('GET', `/courses/${urCourse._id}`, { token: dssStudent });
check('DSS student cannot open a UR module', r.status === 403 || r.status === 404, `status ${r.status}`);
r = await api('GET', '/auth/me', { token: dssStudent });
check('/auth/me returns the student\'s school', r.status === 200 && r.data.institution?.code === 'DSS');

// ---------- school staff isolation ----------
r = await staffLogin('admin@dpu.example', 'AdminPass2');
check('DPU admin signs in (email + OTP)', r.status === 200 && r.data.institution?.code === 'DPU');
const dpuAdmin = r.data?.token;
r = await api('GET', '/staff/students', { token: dpuAdmin });
const roster = (r.data?.students || []).map((s) => s.registrationNumber);
check('DPU admin roster has only DPU students', r.status === 200 && roster.length === 2 && roster.every((n) => n.startsWith('DPU')), roster.join(','));
r = await api('GET', '/staff/students/223452022', { token: dpuAdmin });
check('DPU admin cannot open a UR student -> 404', r.status === 404);
r = await api('GET', '/staff/modules', { token: dpuAdmin });
check('DPU admin sees only DPU modules', r.status === 200 && r.data.modules.every((m) => m.code.startsWith('BIT')));
r = await api('PATCH', `/staff/assessments/${urAssessment._id}`, { token: dpuAdmin, body: { title: 'Hijacked' } });
check('DPU admin cannot edit a UR assessment -> 404', r.status === 404);
r = await api('GET', `/staff/modules/${urCourse._id}/questions`, { token: dpuAdmin });
check('DPU admin cannot read the UR question bank -> 404', r.status === 404);
r = await api('POST', '/staff/students/223452022/revoke-sessions', { token: dpuAdmin });
check('DPU admin cannot sign out a UR student -> 404', r.status === 404);
r = await api('GET', '/staff/integrity?include=active', { token: dpuAdmin });
check('DPU integrity review has no other school\'s sessions', r.status === 200 && r.data.sessions.every((s) => !s.student || s.student.registrationNumber.startsWith('DPU')));
r = await api('GET', '/staff/courses', { token: dpuAdmin });
check('DPU course analytics only DPU', r.status === 200 && r.data.courses.every((c) => c.code.startsWith('BIT')));

// Exam rules are per school.
r = await api('PUT', '/staff/settings', { token: dpuAdmin, body: { maxTabSwitches: 7 } });
check('DPU admin changes DPU exam rules', r.status === 200 && r.data.settings.maxTabSwitches === 7);
r = await api('GET', '/staff/settings', { token: dpuAdmin });
check('DPU rules read back', r.data?.settings?.maxTabSwitches === 7);
const urAdminLogin = await staffLogin('aline.kayitesi@ur.ac.rw', 'AdminPass1');
r = await api('GET', '/staff/settings', { token: urAdminLogin.data?.token });
check('UR rules unaffected by DPU change', r.status === 200 && r.data.settings.maxTabSwitches !== 7, `UR=${r.data?.settings?.maxTabSwitches}`);
r = await api('POST', '/exams/start', { token: dpuStudent, body: { assessmentId: String((await db.collection('assessments').findOne({ course: (await db.collection('courses').findOne({ code: 'BIT2101' }))._id, mode: 'practice' }))._id) } });
check('DPU session carries DPU rules', (r.status === 200 || r.status === 201) && r.data.session.maxTabSwitches === 7, `max=${r.data?.session?.maxTabSwitches}`);

// ---------- platform console access ----------
r = await api('GET', '/platform-admin/institutions', { token: dpuAdmin });
check('school admin -> /platform-admin 403', r.status === 403);
r = await api('GET', '/platform-admin/institutions', { token: urStudent });
check('student -> /platform-admin 403', r.status === 403);
r = await api('GET', '/platform-admin/institutions');
check('anonymous -> /platform-admin 401', r.status === 401);

r = await staffLogin('platform.admin@example.org', 'PlatformPass1');
check('super-admin signs in (email + OTP)', r.status === 200 && r.data.student.role === 'superadmin' && r.data.institution === null);
const superToken = r.data?.token;
r = await api('GET', '/staff/students', { token: superToken });
check('super-admin cannot read school rosters via /staff', r.status === 403);
r = await api('GET', '/platform-admin/overview', { token: superToken });
check('platform overview totals', r.status === 200 && r.data.totals.schools >= 3 && r.data.totals.students > 0, JSON.stringify(r.data?.totals));
r = await api('GET', '/platform-admin/institutions', { token: superToken });
const urRow = r.data?.institutions?.find((s) => s.code === 'UR');
check('school list with counts', r.status === 200 && urRow?.counts.students > 0 && urRow.counts.modules > 0);
check('school list never returns registry keys', !JSON.stringify(r.data).includes('apiKey'));

const newSchool = {
  code: 'TST',
  name: 'Test Academy',
  shortName: 'TA',
  type: 'secondary',
  city: 'Rubavu',
  district: 'Rubavu',
  ownership: 'private',
  phone: '+250 788 000 111',
  contactEmail: 'office@tst.example',
  primaryColor: '#123456',
  admin: { fullName: 'Test Administrator', email: 'admin@tst.example', password: 'weak' },
};
r = await api('POST', '/platform-admin/institutions', { token: superToken, body: newSchool });
check('weak first-admin password -> 400', r.status === 400, r.data?.message);
r = await api('POST', '/platform-admin/institutions', { token: superToken, body: { ...newSchool, code: 'x!', admin: { ...newSchool.admin, password: 'Str0ng!Pass' } } });
check('invalid school code -> 400', r.status === 400);
r = await api('POST', '/platform-admin/institutions', { token: superToken, body: { ...newSchool, admin: { ...newSchool.admin, email: 'admin@dpu.example', password: 'Str0ng!Pass' } } });
check('staff email already used -> 409', r.status === 409);
check('failed create leaves no orphan school', !(await db.collection('institutions').findOne({ code: 'TST' })));
r = await api('POST', '/platform-admin/institutions', { token: superToken, body: { ...newSchool, admin: { ...newSchool.admin, password: 'Str0ng!Pass' } } });
check('register school + first admin', r.status === 201 && r.data.institution.code === 'TST' && r.data.institution.labels.level === 'Senior' && r.data.admin.role === 'admin', r.data?.message);
const tstId = r.data?.institution?.id;
r = await api('POST', '/platform-admin/institutions', { token: superToken, body: { ...newSchool, admin: { ...newSchool.admin, email: 'other@tst.example', password: 'Str0ng!Pass' } } });
check('duplicate school code -> 409', r.status === 409);
r = await api('PUT', `/platform-admin/institutions/${tstId}/logo`, { token: superToken, body: { image: 'data:image/png;base64,PHN2Zz48L3N2Zz4=' } });
check('logo with fake PNG bytes -> 400', r.status === 400);
r = await api('PATCH', `/platform-admin/institutions/${tstId}`, { token: superToken, body: { labels: { studentId: 'Index number' }, studentIdPattern: '(' } });
check('invalid ID pattern -> 400', r.status === 400);
r = await api('PATCH', `/platform-admin/institutions/${tstId}`, { token: superToken, body: { labels: { studentId: 'Index number' }, website: 'https://tst.example' } });
check('update wording and website', r.status === 200 && r.data.institution.labels.studentId === 'Index number' && r.data.institution.labels.level === 'Senior');

r = await staffLogin('admin@tst.example', 'Str0ng!Pass');
check('new school admin can sign in', r.status === 200 && r.data.institution?.code === 'TST');
const tstAdmin = r.data?.token;
r = await api('GET', '/staff/students', { token: tstAdmin });
check('new school starts empty', r.status === 200 && r.data.students.length === 0);

r = await api('PATCH', `/platform-admin/institutions/${tstId}`, { token: superToken, body: { status: 'suspended' } });
check('suspend school', r.status === 200 && r.data.institution.status === 'suspended');
r = await api('GET', '/staff/students', { token: tstAdmin });
check('suspended school: existing staff token -> 403', r.status === 403 && r.data?.code === 'INSTITUTION_SUSPENDED', `status ${r.status}`);
r = await api('POST', '/auth/staff/login', { body: { email: 'admin@tst.example', password: 'Str0ng!Pass' } });
check('suspended school: staff sign-in -> 403', r.status === 403);
r = await api('GET', '/institutions');
check('suspended school hidden from the sign-in picker', !r.data.institutions.some((s) => s.code === 'TST'));
r = await studentLogin('TST', 'S1-0001', 'x');
check('suspended school: student sign-in -> 403', r.status === 403);
r = await api('PATCH', `/platform-admin/institutions/${tstId}`, { token: superToken, body: { status: 'active' } });
r = await api('GET', '/staff/students', { token: tstAdmin });
check('reactivated school works again', r.status === 200);

r = await api('GET', `/platform-admin/institutions/${tstId}/staff`, { token: superToken });
check('school staff list', r.status === 200 && r.data.staff.length === 1);
r = await api('POST', `/platform-admin/institutions/${tstId}/admins`, { token: superToken, body: { fullName: 'Second Admin', email: 'second@tst.example', password: 'Str0ng!Pass' } });
check('add a second administrator', r.status === 201 && r.data.admin.staffNumber === 'TST-ADMIN02', r.data?.admin?.staffNumber);

// ---------- each type of school has its own structure ----------
const tvetSchool = {
  code: 'TVT',
  name: 'Test Polytechnic',
  shortName: 'TP',
  type: 'tvet',
  ownership: 'public',
  district: 'Musanze',
  city: 'Musanze',
  phone: '+250 788 000 222',
  contactEmail: 'office@tvt.example',
  accreditationRef: 'RTB/ACC/2021/102',
  admin: { fullName: 'Polytechnic Administrator', email: 'admin@tvt.example', password: 'Str0ng!Pass' },
};
for (const missing of ['ownership', 'district', 'phone', 'contactEmail']) {
  r = await api('POST', '/platform-admin/institutions', { token: superToken, body: { ...tvetSchool, [missing]: '' } });
  check(`new school without ${missing} -> 400`, r.status === 400, r.data?.message);
}
r = await api('POST', '/platform-admin/institutions', { token: superToken, body: { ...tvetSchool, type: 'college' } });
check('unknown school type -> 400', r.status === 400);
r = await api('POST', '/platform-admin/institutions', { token: superToken, body: tvetSchool });
const tvt = r.data?.institution;
check(
  'TVET school gets its own wording, levels and calendar',
  r.status === 201 && tvt.type === 'tvet' && tvt.labels.group === 'Trade' && tvt.labels.period === 'Semester' && tvt.levels.join() === '1,2,3' && tvt.periodsPerYear === 2,
  JSON.stringify({ labels: tvt?.labels, levels: tvt?.levels, periods: tvt?.periodsPerYear })
);
check('operator sees the school profile', tvt?.ownership === 'public' && tvt?.district === 'Musanze' && tvt?.accreditationRef === 'RTB/ACC/2021/102');
r = await api('GET', '/institutions');
const tvtPublic = r.data?.institutions?.find((s) => s.code === 'TVT');
check('public list keeps contact and accreditation private', tvtPublic && !('phone' in tvtPublic) && !('accreditationRef' in tvtPublic) && tvtPublic.labels.period === 'Semester');
r = await api('GET', '/platform-admin/overview', { token: superToken });
check('overview counts TVET schools', r.status === 200 && r.data.totals.tvet >= 1, JSON.stringify(r.data?.totals));
r = await api('PATCH', `/platform-admin/institutions/${tvt?.id}`, { token: superToken, body: { periodsPerYear: 9 } });
check('periods per year out of range -> 400', r.status === 400);
r = await api('PATCH', `/platform-admin/institutions/${tvt?.id}`, { token: superToken, body: { phone: 'call me' } });
check('invalid phone on update -> 400', r.status === 400);
r = await api('GET', '/platform-admin/institutions', { token: superToken });
const dssRow = r.data?.institutions?.find((s) => s.type === 'secondary');
check('secondary school reads as terms', dssRow?.labels.period === 'Term' && dssRow?.periodsPerYear === 3, JSON.stringify({ p: dssRow?.labels?.period, n: dssRow?.periodsPerYear }));
console.log(`\n${passed} passed, ${failed} failed`);
await mongoose.disconnect();
process.exit(failed ? 1 : 0);
