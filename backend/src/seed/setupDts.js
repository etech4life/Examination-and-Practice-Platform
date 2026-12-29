import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Institution } from '../models/Institution.js';
import { Student } from '../models/Student.js';
import { Course } from '../models/Course.js';

// Sets up Digital Technology Skills (DTS): its six programmes as modules, an
// admin account and one test student. Safe to re-run: anything that already
// exists is left as it is. New passwords are random and printed once.
//
// Usage: node src/seed/setupDts.js

const PROGRAM = 'Digital Skills Training';
const YEAR = '2026';

// Level 1 = Basic Skills, Level 2 = Advanced Skills (from dts-rw.com).
const MODULES = [
  {
    code: 'DTS101', title: 'Google Services', yearOfStudy: 1, accent: '#1A7BC0',
    description: 'Gmail, Google Drive, Docs, Sheets, Forms and Meet for study and work.',
    topics: [['gmail', 'Gmail and Contacts'], ['drive', 'Google Drive and Sharing'], ['docs', 'Docs, Sheets and Forms']],
  },
  {
    code: 'DTS102', title: 'Microsoft Office', yearOfStudy: 1, accent: '#2563EB',
    description: 'Word, Excel and PowerPoint for documents, data and presentations.',
    topics: [['word', 'Microsoft Word'], ['excel', 'Microsoft Excel'], ['powerpoint', 'Microsoft PowerPoint']],
  },
  {
    code: 'DTS103', title: 'Online Job Applications', yearOfStudy: 1, accent: '#0E9F6E',
    description: 'CVs, cover letters, job portals and applying for jobs online safely.',
    topics: [['cv', 'CV and Cover Letter'], ['portals', 'Job Portals and Applications'], ['safety', 'Online Safety and Scams']],
  },
  {
    code: 'DTS201', title: 'Photo & Video Editing', yearOfStudy: 2, accent: '#9333EA',
    description: 'Editing photos and videos: cutting, colour, audio and exporting.',
    topics: [['photo', 'Photo Editing'], ['video', 'Video Editing'], ['export', 'Formats and Exporting']],
  },
  {
    code: 'DTS202', title: 'Computer Maintenance', yearOfStudy: 2, accent: '#C2410C',
    description: 'Hardware, operating systems, troubleshooting and keeping computers healthy.',
    topics: [['hardware', 'Computer Hardware'], ['os', 'Operating System Setup'], ['troubleshooting', 'Troubleshooting and Care']],
  },
  {
    code: 'DTS203', title: 'Computer Graphics', yearOfStudy: 2, accent: '#DB2777',
    description: 'Design principles and making posters, logos and social media graphics.',
    topics: [['principles', 'Design Principles'], ['layout', 'Layout and Typography'], ['branding', 'Logos and Branding']],
  },
];

const password = () => `Dts-${crypto.randomBytes(4).toString('hex')}`;

const PEOPLE = [
  {
    registrationNumber: 'DTS-ADMIN01',
    fullName: 'DTS Administrator',
    email: 'digitaltechnologyskills1yahoo@gmail.com',
    program: 'Administration',
    department: 'Administration',
    yearOfStudy: 1,
    role: 'admin',
  },
  {
    registrationNumber: 'DTS0001',
    fullName: 'DTS Test Student',
    email: '',
    program: PROGRAM,
    department: 'Basic Skills',
    yearOfStudy: 1,
    role: 'student',
  },
];

async function main() {
  await mongoose.connect(env.mongoUri);
  console.log(`[dts] database: ${mongoose.connection.db.databaseName}`);
  const dts = await Institution.findOne({ code: 'DTS' });
  if (!dts) throw new Error('DTS school not found. Run npm run schools:partners -- --apply first.');

  for (const { topics, ...module } of MODULES) {
    const exists = await Course.exists({ institution: dts._id, code: module.code });
    if (exists) {
      console.log(`[dts] module  exists  ${module.code} ${module.title}`);
      continue;
    }
    await Course.create({
      ...module,
      institution: dts._id,
      program: PROGRAM,
      college: module.yearOfStudy === 1 ? 'Basic Skills' : 'Advanced Skills',
      semester: 'Annual',
      topics: topics.map(([key, title]) => ({ key, title })),
    });
    console.log(`[dts] module  added   ${module.code} ${module.title} (Level ${module.yearOfStudy})`);
  }

  for (const person of PEOPLE) {
    const exists = await Student.exists({ institution: dts._id, registrationNumber: person.registrationNumber });
    if (exists) {
      console.log(`[dts] account exists  ${person.registrationNumber}`);
      continue;
    }
    const pass = password();
    await Student.create({
      ...person,
      studentId: person.registrationNumber,
      college: dts.name,
      campus: 'UR-Huye Campus',
      academicYear: YEAR,
      enrollmentStatus: 'active',
      institution: dts._id,
      passwordHash: pass,
    });
    console.log(`[dts] account added   ${person.role.padEnd(7)} ${person.registrationNumber}${person.email ? ` <${person.email}>` : ''} password: ${pass}`);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[dts] failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
