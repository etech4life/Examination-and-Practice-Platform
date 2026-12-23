import mongoose from 'mongoose';

// A partner school (university or secondary school). Every student, staff
// member, module, past paper, session and certificate belongs to exactly one
// institution; the platform super-admin is the only account without one.
const institutionSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9]{2,12}$/ },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    shortName: { type: String, required: true, trim: true, maxlength: 30 },
    type: { type: String, enum: ['university', 'secondary'], required: true },
    country: { type: String, default: 'Rwanda', maxlength: 60 },
    city: { type: String, default: '', maxlength: 60 },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    // Branding shown in the student portal, staff console and certificates.
    logo: { type: String, default: '' }, // small data URL (<= 200 KB)
    primaryColor: { type: String, default: '#00618B', match: /^#[0-9A-Fa-f]{6}$/ },
    website: { type: String, default: '', maxlength: 200 },
    contactEmail: { type: String, default: '', maxlength: 254 },
    emailDomain: { type: String, default: '', maxlength: 100 },
    // Wording differs between universities and secondary schools.
    labels: {
      studentId: { type: String, default: 'Registration number' },
      level: { type: String, default: 'Year' }, // "Year 3" or "Senior 5"
      group: { type: String, default: 'Programme' }, // programme or combination
      division: { type: String, default: 'College' }, // college / faculty / department
    },
    levels: { type: [Number], default: [1, 2, 3, 4] },
    // Optional format check for student IDs (a regular expression source).
    studentIdPattern: { type: String, default: '', maxlength: 120 },
    studentIdHint: { type: String, default: '', maxlength: 80 },
    // Optional live registry integration; without it the local mirror is used.
    registry: {
      apiUrl: { type: String, default: '' },
      apiKey: { type: String, default: '', select: false },
    },
  },
  { timestamps: true }
);

export const Institution = mongoose.model('Institution', institutionSchema);
