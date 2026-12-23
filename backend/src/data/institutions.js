import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Partner schools created by `npm run seed`. UR is the original school; the
// other two are fictional demo schools showing a private university and a
// secondary school on the same platform.

const here = path.dirname(fileURLToPath(import.meta.url));

/** Reads an image from the frontend assets as a data URL ('' if missing). */
export function assetDataUrl(relativePath) {
  const file = path.resolve(here, '../../../frontend', relativePath);
  if (!existsSync(file)) return '';
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  return `data:image/${mime};base64,${readFileSync(file).toString('base64')}`;
}

export const UR_INSTITUTION = {
  code: 'UR',
  name: 'University of Rwanda',
  shortName: 'UR',
  type: 'university',
  country: 'Rwanda',
  city: 'Kigali',
  primaryColor: '#00618B',
  website: 'https://ur.ac.rw',
  emailDomain: 'ur.ac.rw',
  labels: { studentId: 'Registration number', level: 'Year', group: 'Programme', division: 'College' },
  levels: [1, 2, 3, 4],
  studentIdPattern: '^\\d{9}$',
  studentIdHint: '9 digits, e.g. 223452022',
  logoAsset: 'src/assets/university-of-rwanda-logo.png',
};

export const DEMO_INSTITUTIONS = [
  {
    code: 'DPU',
    name: 'Demo Private University',
    shortName: 'DPU',
    type: 'university',
    country: 'Rwanda',
    city: 'Musanze',
    primaryColor: '#7C3AED',
    website: '',
    emailDomain: 'dpu.example',
    labels: { studentId: 'Student number', level: 'Year', group: 'Programme', division: 'Faculty' },
    levels: [1, 2, 3, 4],
    studentIdPattern: '^DPU\\d{6}$',
    studentIdHint: 'DPU followed by 6 digits, e.g. DPU240101',
  },
  {
    code: 'DSS',
    name: 'Demo Secondary School',
    shortName: 'DSS',
    type: 'secondary',
    country: 'Rwanda',
    city: 'Huye',
    primaryColor: '#059669',
    website: '',
    emailDomain: 'dss.example',
    labels: { studentId: 'Student code', level: 'Senior', group: 'Combination', division: 'Section' },
    levels: [1, 2, 3, 4, 5, 6],
    studentIdPattern: '^S\\d-\\d{4}$',
    studentIdHint: 'e.g. S5-0142',
  },
];

// Platform operator. Has no school; signs in through the staff page.
export const SUPERADMIN = {
  registrationNumber: 'PLATFORM01',
  studentId: 'PLATFORM01',
  fullName: 'Platform Administrator',
  email: 'platform.admin@example.org',
  program: 'Platform operations',
  department: 'Platform operations',
  college: '',
  campus: '',
  yearOfStudy: 1,
  academicYear: '2025/2026',
  role: 'superadmin',
  password: 'PlatformPass1',
};
