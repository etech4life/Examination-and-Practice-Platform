import mongoose from 'mongoose';

const credentialSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    institution: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', index: true },
    code: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    criteria: { type: String, default: '' },
    level: { type: String, default: 'Annual recognition' },
    academicYear: { type: String, required: true, index: true },
    status: { type: String, enum: ['issued', 'revoked'], default: 'issued' },
    issuedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date },
    // Revocation is an administrator decision and is kept on the record, so
    // the public verification page can say when and why.
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, default: '', maxlength: 300 },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    // Frozen at issue: later edits to the student or the school's signatory
    // never change what an issued certificate says.
    recipient: {
      fullName: { type: String, default: '' },
      registrationNumber: { type: String, default: '' },
      program: { type: String, default: '' },
      yearOfStudy: { type: Number, default: null },
      college: { type: String, default: '' },
    },
    signatory: {
      name: { type: String, default: '' },
      title: { type: String, default: '' },
      signatureImage: { type: String, default: '' },
    },
    issuer: {
      name: { type: String, default: '' },
      url: { type: String, default: '' },
      platform: { type: String, default: '' },
    },
    evidence: {
      gradedAttempts: { type: Number, default: 0 },
      averagePercentage: { type: Number, default: 0 },
      bestPercentage: { type: Number, default: 0 },
      passRate: { type: Number, default: 0 },
      studyMinutes: { type: Number, default: 0 },
    },
    badge: { type: mongoose.Schema.Types.Mixed, default: {} },
    signature: { type: String, default: '' },
  },
  { timestamps: true }
);

credentialSchema.index({ student: 1, academicYear: 1 }, { unique: true });

export const Credential = mongoose.model('Credential', credentialSchema);
