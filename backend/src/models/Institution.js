import mongoose from 'mongoose';

// A partner school (university or secondary school). Every student, staff
// member, module, past paper, session and certificate belongs to exactly one
// institution; the platform super-admin is the only account without one.
const institutionSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9]{2,12}$/ },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    shortName: { type: String, required: true, trim: true, maxlength: 30 },
    // university: degrees by year and semester; tvet: polytechnics and TVET
    // colleges (trades, levels); secondary: Senior 1-6 by term.
    type: { type: String, enum: ['university', 'tvet', 'secondary'], required: true },
    ownership: { type: String, enum: ['', 'public', 'private', 'government-aided'], default: '' },
    // HEC accreditation (universities), RTB accreditation (TVET) or the
    // MINEDUC school code (secondary). Kept for the operator, never public.
    accreditationRef: { type: String, default: '', maxlength: 60 },
    country: { type: String, default: 'Rwanda', maxlength: 60 },
    district: { type: String, default: '', maxlength: 60 },
    city: { type: String, default: '', maxlength: 60 },
    address: { type: String, default: '', maxlength: 160 },
    phone: { type: String, default: '', maxlength: 30 },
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
      period: { type: String, default: 'Semester' }, // "Semester" or "Term"
    },
    levels: { type: [Number], default: [1, 2, 3, 4] },
    periodsPerYear: { type: Number, default: 2, min: 1, max: 4 },
    // Who signs certificates. Set by the school's own administrator; nothing
    // is printed for a signatory the school has not named.
    certificate: {
      signatoryName: { type: String, default: '', maxlength: 80 },
      signatoryTitle: { type: String, default: '', maxlength: 80 },
      signatureImage: { type: String, default: '' }, // small data URL, transparent PNG ideally
    },
    // Optional format check for student IDs (a regular expression source).
    studentIdPattern: { type: String, default: '', maxlength: 120 },
    studentIdHint: { type: String, default: '', maxlength: 80 },
    // Learners may create their own account; it stays pending until a school
    // admin approves it. Off for schools that provision students from a roster.
    selfSignup: { type: Boolean, default: false },
    // Optional live registry integration; without it the local mirror is used.
    registry: {
      apiUrl: { type: String, default: '' },
      apiKey: { type: String, default: '', select: false },
    },
  },
  { timestamps: true }
);

export const Institution = mongoose.model('Institution', institutionSchema);
