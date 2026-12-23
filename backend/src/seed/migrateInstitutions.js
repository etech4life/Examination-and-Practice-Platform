// One-time, idempotent upgrade of an existing single-school (UR-only)
// database to the multi-school model. It never deletes accounts, modules or
// results: it creates the University of Rwanda school record if missing,
// links every existing record to it, moves the exam rules to that school and
// replaces the old globally unique indexes with per-school ones.
//
//   npm run migrate:institutions --prefix backend
//
// Optional: create the platform super-admin in the same run (password must
// meet the password policy; no demo password is ever used here):
//   SUPERADMIN_EMAIL=ops@example.org SUPERADMIN_PASSWORD='Str0ng!Pass' npm run migrate:institutions
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Institution } from '../models/Institution.js';
import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';
import { PastPaper } from '../models/PastPaper.js';
import { Credential } from '../models/Credential.js';
import { ExamSession } from '../models/ExamSession.js';
import { PlatformSettings } from '../models/PlatformSettings.js';
import { LandingContent } from '../models/LandingContent.js';
import { landingContent } from '../data/landing.js';
import { UR_INSTITUTION, assetDataUrl } from '../data/institutions.js';
import { passwordPolicyError } from '../utils/passwordPolicy.js';

const MISSING = { $in: [null] }; // matches a missing field and an explicit null

async function run() {
  await connectDatabase();
  console.log(`[migrate] database: ${mongoose.connection.name}`);

  // 1. The original school.
  let ur = await Institution.findOne({ code: UR_INSTITUTION.code });
  if (ur) {
    console.log(`[migrate] school ${ur.code} already exists (${ur.name}); branding left unchanged`);
  } else {
    const { logoAsset, ...fields } = UR_INSTITUTION;
    ur = await Institution.create({ ...fields, logo: assetDataUrl(logoAsset), status: 'active' });
    console.log(`[migrate] created school ${ur.code} (${ur.name})`);
  }

  // 2. Drop the old global unique indexes first, so per-school indexes can be
  //    built (syncIndexes also creates every index the models now declare).
  for (const model of [Institution, Student, Course, PastPaper, Credential, ExamSession]) {
    const dropped = await model.syncIndexes();
    if (dropped.length) console.log(`[migrate] ${model.modelName}: dropped old indexes ${dropped.join(', ')}`);
  }

  // 3. Link every existing record to the original school.
  const filter = { institution: MISSING };
  const results = await Promise.all([
    Student.updateMany({ ...filter, role: { $ne: 'superadmin' } }, { $set: { institution: ur._id } }),
    Course.updateMany(filter, { $set: { institution: ur._id } }),
    PastPaper.updateMany(filter, { $set: { institution: ur._id } }),
    Credential.updateMany(filter, { $set: { institution: ur._id } }),
    ExamSession.updateMany(filter, { $set: { institution: ur._id } }),
  ]);
  ['accounts', 'modules', 'past papers', 'certificates', 'exam sessions'].forEach((label, index) => {
    console.log(`[migrate] linked ${results[index].modifiedCount} ${label} to ${ur.code}`);
  });

  // 4. Exam rules were one platform-wide record; they now belong to a school.
  const legacy = await PlatformSettings.findOne({ key: 'platform' }).lean();
  if (legacy && !(await PlatformSettings.exists({ key: String(ur._id) }))) {
    const { _id, __v, createdAt, updatedAt, ...rules } = legacy;
    await PlatformSettings.create({ ...rules, key: String(ur._id) });
    console.log(`[migrate] exam rules moved to ${ur.code}`);
  }

  // 4b. Landing page: replace the old UR-only copy, but only if nobody edited
  //     it since it was seeded.
  const landing = await LandingContent.findOne({ isActive: true });
  if (landing && landing.hero?.eyebrow === 'University of Rwanda \u00b7 ExamLab') {
    Object.assign(landing, {
      hero: landingContent.hero,
      steps: landingContent.steps,
      features: landingContent.features,
      demoAccounts: landingContent.demoAccounts,
      sections: landingContent.sections,
      footer: landingContent.footer,
    });
    await landing.save();
    console.log('[migrate] landing page copy updated to the multi-school wording');
  }

  // 5. Staff sign in by email alone, so staff emails must be unique.
  const duplicates = await Student.aggregate([
    { $match: { role: { $in: ['lecturer', 'admin', 'superadmin'] }, email: { $nin: [null, ''] } } },
    { $group: { _id: { $toLower: '$email' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  for (const row of duplicates) {
    console.warn(`[migrate] WARNING: ${row.count} staff accounts share the email ${row._id}; only one can sign in.`);
  }

  // 6. Optional platform super-admin.
  const existingSuper = await Student.findOne({ role: 'superadmin' }).lean();
  const email = String(process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.SUPERADMIN_PASSWORD || '');
  if (existingSuper) {
    console.log(`[migrate] super-admin already exists (${existingSuper.email})`);
  } else if (email && password) {
    const policyError = passwordPolicyError(password);
    if (policyError) throw new Error(`SUPERADMIN_PASSWORD: ${policyError}`);
    if (await Student.exists({ email, role: { $in: ['lecturer', 'admin'] } })) {
      throw new Error(`SUPERADMIN_EMAIL ${email} already belongs to a school staff account.`);
    }
    const year = new Date().getFullYear();
    await Student.create({
      registrationNumber: 'PLATFORM01',
      studentId: 'PLATFORM01',
      fullName: process.env.SUPERADMIN_NAME || 'Platform Administrator',
      email,
      program: 'Platform operations',
      department: 'Platform operations',
      yearOfStudy: 1,
      academicYear: `${year}/${year + 1}`,
      role: 'superadmin',
      passwordHash: password,
    });
    console.log(`[migrate] super-admin created: ${email} (signs in on the staff page with an email code)`);
  } else {
    console.log('[migrate] no super-admin yet. Re-run with SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD to create one.');
  }

  console.log('[migrate] done. Restart the API so it reloads schools and exam rules.');
  await disconnectDatabase();
}

run().catch(async (error) => {
  console.error('[migrate] failed:', error.message);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
