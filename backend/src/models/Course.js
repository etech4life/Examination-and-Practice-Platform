import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    institution: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    // Unique per institution.
    code: { type: String, required: true, trim: true, uppercase: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    program: { type: String, required: true, index: true },
    college: { type: String, default: '' },
    yearOfStudy: { type: Number, required: true, index: true },
    credits: { type: Number, default: 10 },
    semester: { type: String, enum: ['I', 'II', 'Annual'], default: 'I' },
    topics: [
      {
        key: { type: String, required: true },
        title: { type: String, required: true },
      },
    ],
    accent: { type: String, default: '#2563eb' },
  },
  { timestamps: true }
);

courseSchema.index({ institution: 1, code: 1 }, { unique: true, name: 'institution_code_unique' });
courseSchema.index({ institution: 1, program: 1, yearOfStudy: 1 });

export const Course = mongoose.model('Course', courseSchema);
