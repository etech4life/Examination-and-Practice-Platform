import crypto from 'node:crypto';
import { ExamSession } from '../models/ExamSession.js';
import { Credential } from '../models/Credential.js';
import { env } from '../config/env.js';
import { getInstitution, publicInstitution } from './institutionService.js';
import { ApiError } from '../utils/errors.js';
import { round1 } from '../utils/math.js';
import { sessionSecondsUsed } from '../utils/sessionTime.js';

export const CREDENTIAL_CRITERIA = {
  gradedAttempts: 5,
  averagePercentage: 70,
  passRate: 80,
  bestPercentage: 80,
  studyMinutes: 45,
};

function canonicalize(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function signPayload(payload) {
  return crypto.createHmac('sha256', env.credentialSecret).update(canonicalize(payload)).digest('hex');
}

export async function computeEligibility(student, academicYear) {
  const [sessions, existing] = await Promise.all([
    ExamSession.find({
      student: student._id,
      status: { $in: ['submitted', 'expired'] },
      released: { $ne: false },
    })
      .select('score maxScore percentage passed durationSeconds startedAt begunAt submittedAt mode')
      .lean(),
    Credential.findOne({
      student: student._id,
      academicYear,
      status: 'issued',
    }).lean(),
  ]);

  const attempts = sessions.length;
  const percentages = sessions.map((session) => session.percentage || 0);
  const averagePercentage = percentages.length
    ? round1(percentages.reduce((sum, value) => sum + value, 0) / percentages.length)
    : 0;
  const bestPercentage = percentages.length ? round1(Math.max(...percentages)) : 0;
  const passed = sessions.filter((session) => session.passed).length;
  const passRate = attempts ? round1((passed / attempts) * 100) : 0;
  const studyMinutes = Math.round(
    sessions.reduce((sum, session) => sum + sessionSecondsUsed(session) / 60, 0)
  );
  const hasSimulation = sessions.some((session) => ['mock', 'exam'].includes(session.mode));

  const checks = [
    {
      key: 'gradedAttempts',
      label: 'Graded attempts',
      value: attempts,
      target: CREDENTIAL_CRITERIA.gradedAttempts,
      met: attempts >= CREDENTIAL_CRITERIA.gradedAttempts,
    },
    {
      key: 'averagePercentage',
      label: 'Average score',
      value: averagePercentage,
      target: CREDENTIAL_CRITERIA.averagePercentage,
      met: averagePercentage >= CREDENTIAL_CRITERIA.averagePercentage,
    },
    {
      key: 'passRate',
      label: 'Pass rate',
      value: passRate,
      target: CREDENTIAL_CRITERIA.passRate,
      met: passRate >= CREDENTIAL_CRITERIA.passRate,
    },
    {
      key: 'bestPercentage',
      label: 'Best result',
      value: bestPercentage,
      target: CREDENTIAL_CRITERIA.bestPercentage,
      met: bestPercentage >= CREDENTIAL_CRITERIA.bestPercentage,
    },
    {
      key: 'studyMinutes',
      label: 'Time under exam conditions',
      value: studyMinutes,
      target: CREDENTIAL_CRITERIA.studyMinutes,
      met: studyMinutes >= CREDENTIAL_CRITERIA.studyMinutes,
    },
    {
      key: 'simulation',
      label: 'At least one mock or final simulation',
      value: hasSimulation ? 'Yes' : 'No',
      target: 'Required',
      met: hasSimulation,
    },
  ];

  return {
    academicYear,
    eligible: checks.every((check) => check.met),
    alreadyIssued: Boolean(existing),
    credential: existing ? summarizeCredential(existing) : null,
    checks,
    metrics: {
      gradedAttempts: attempts,
      averagePercentage,
      bestPercentage,
      passRate,
      studyMinutes,
    },
  };
}

function summarizeCredential(credential) {
  return {
    id: credential._id,
    code: credential.code,
    title: credential.title,
    description: credential.description,
    criteria: credential.criteria,
    level: credential.level,
    academicYear: credential.academicYear,
    status: credential.status,
    issuedAt: credential.issuedAt,
    expiresAt: credential.expiresAt,
    issuer: credential.issuer,
    evidence: credential.evidence,
    signature: credential.signature,
  };
}

// Legacy credentials (issued before multi-school support) were signed against
// this achievement id; newer ones carry their own id inside the badge.
const LEGACY_ACHIEVEMENT_ID = 'https://examlab.ur.ac.rw/achievements/annual-exam-readiness';

function platformUrl() {
  return String(env.brand.url || '').replace(/\/+$/, '');
}

function achievementIdFor(institution) {
  return `${platformUrl()}/institutions/${institution.code.toLowerCase()}/achievements/annual-exam-readiness`;
}

export function buildBadge({ student, institution, code, title, description, criteria, academicYear, evidence }) {
  const issuedAt = new Date().toISOString();
  const urn = `urn:${String(env.brand.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return {
    '@context': [
      'https://www.w3.org/ns/credentials/v2',
      'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json',
    ],
    id: `${urn}:credential:${code}`,
    type: ['VerifiableCredential', 'OpenBadgeCredential'],
    name: title,
    description,
    issuer: {
      id: `${platformUrl()}/institutions/${institution.code.toLowerCase()}`,
      type: 'Profile',
      name: institution.name,
      url: institution.website || platformUrl(),
    },
    validFrom: issuedAt,
    credentialSubject: {
      id: `${urn}:student:${institution.code}:${student.registrationNumber}`,
      type: 'AchievementSubject',
      name: student.fullName,
      achievement: {
        id: achievementIdFor(institution),
        type: 'Achievement',
        name: title,
        description,
        criteria: { narrative: criteria },
      },
      evidence: [
        {
          id: `${urn}:evidence:${code}`,
          type: 'Evidence',
          name: `${academicYear} performance record`,
          narrative: `Verified platform record: ${evidence.gradedAttempts} graded attempts, ${evidence.averagePercentage}% average, ${evidence.passRate}% pass rate.`,
        },
      ],
    },
    proof: {
      type: 'HmacSha256',
      created: issuedAt,
      verificationMethod: `${urn}:key:annual-credential`,
    },
  };
}

export async function issueCredential(student, academicYear) {
  const institution = await getInstitution(student.institution);
  if (!institution) throw new ApiError(400, 'This account is not linked to a school.');

  const eligibility = await computeEligibility(student, academicYear);
  if (eligibility.alreadyIssued) {
    throw new ApiError(409, 'A credential has already been issued for this academic year.');
  }
  if (!eligibility.eligible) {
    throw new ApiError(
      422,
      'The student has not yet met every annual credential criterion.',
      { checks: eligibility.checks }
    );
  }

  const code = `${institution.code}-EXAM-${academicYear.replace('/', '-')}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const title = `Annual Exam-Readiness Credential ${academicYear}`;
  const description =
    `Awarded by ${institution.name} to a learner who sustained strong, verified performance across timed computer-based practice and simulation sessions on ${env.brand.name}.`;
  const criteria =
    'At least 5 graded sessions, an average of 70% or more, a pass rate of at least 80%, a best result of at least 80%, at least 45 minutes under exam conditions, and at least one mock or final simulation.';
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + 3 * 365 * 24 * 60 * 60 * 1000);

  const badge = buildBadge({
    student,
    institution,
    code,
    title,
    description,
    criteria,
    academicYear,
    evidence: eligibility.metrics,
  });
  const signature = signPayload({
    code,
    subject: student.registrationNumber,
    issuedAt: issuedAt.toISOString(),
    evidence: eligibility.metrics,
    achievement: badge.credentialSubject.achievement.id,
  });

  const credential = await Credential.create({
    student: student._id,
    institution: institution._id,
    code,
    title,
    description,
    criteria,
    level: 'Annual recognition',
    academicYear,
    status: 'issued',
    issuedAt,
    expiresAt,
    issuer: {
      name: institution.name,
      url: institution.website || platformUrl(),
      platform: env.brand.name,
    },
    evidence: eligibility.metrics,
    badge: { ...badge, proof: { ...badge.proof, proofValue: signature } },
    signature,
  });

  return summarizeCredential(credential);
}

export async function verifyCredential(code) {
  const credential = await Credential.findOne({ code: String(code || '').trim().toUpperCase() })
    .populate('student', 'fullName registrationNumber program yearOfStudy college institution')
    .lean();
  if (!credential) {
    return { valid: false, reason: 'Credential not found.' };
  }

  const expected = signPayload({
    code: credential.code,
    subject: credential.student?.registrationNumber,
    issuedAt: new Date(credential.issuedAt).toISOString(),
    evidence: credential.evidence,
    achievement: credential.badge?.credentialSubject?.achievement?.id || LEGACY_ACHIEVEMENT_ID,
  });

  const stored = Buffer.from(String(credential.signature || ''), 'utf8');
  const computed = Buffer.from(expected, 'utf8');
  const signatureValid = stored.length === computed.length && crypto.timingSafeEqual(stored, computed);
  const notRevoked = credential.status === 'issued';
  const notExpired = !credential.expiresAt || new Date(credential.expiresAt) > new Date();
  const institution = await getInstitution(credential.institution || credential.student?.institution);
  const school = publicInstitution(institution);

  return {
    valid: signatureValid && notRevoked && notExpired,
    signatureValid,
    notRevoked,
    notExpired,
    reason: !signatureValid
      ? 'Signature does not match the issued record.'
      : !notRevoked
        ? 'Credential has been revoked.'
        : !notExpired
          ? 'Credential has expired.'
          : 'Credential is authentic and current.',
    credential: {
      code: credential.code,
      title: credential.title,
      description: credential.description,
      criteria: credential.criteria,
      level: credential.level,
      academicYear: credential.academicYear,
      status: credential.status,
      issuedAt: credential.issuedAt,
      expiresAt: credential.expiresAt,
      issuer: credential.issuer,
      platform: credential.issuer?.platform || env.brand.name,
      institution: school
        ? { code: school.code, name: school.name, shortName: school.shortName, type: school.type, logo: school.logo, primaryColor: school.primaryColor, city: school.city, country: school.country, labels: school.labels }
        : null,
      evidence: credential.evidence,
      student: credential.student
        ? {
            fullName: credential.student.fullName,
            registrationNumber: credential.student.registrationNumber,
            program: credential.student.program,
            yearOfStudy: credential.student.yearOfStudy,
            college: credential.student.college,
          }
        : null,
      badge: credential.badge,
    },
  };
}
