import mongoose from 'mongoose';

const assessmentSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    title: { type: String, required: true },
    mode: {
      type: String,
      enum: ['practice', 'mock', 'exam'],
      required: true,
      index: true,
    },
    description: { type: String, default: '' },
    durationMinutes: { type: Number, required: true, min: 1 },
    questionCount: { type: Number, required: true, min: 1 },
    passMark: { type: Number, default: 50, min: 0, max: 100 },
    hintsAllowed: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    // Set for assessments generated from a past paper: sessions are built from
    // the paper's questions instead of the course question bank.
    pastPaper: { type: mongoose.Schema.Types.ObjectId, ref: 'PastPaper', default: null },

    // --- Scheduling and access (all optional: empty means "always open") ---
    opensAt: { type: Date, default: null },
    closesAt: { type: Date, default: null },
    // 0 = unlimited attempts.
    maxAttempts: { type: Number, default: 0, min: 0, max: 50 },
    // Read out by the invigilator; students type it before the paper opens.
    accessCode: { type: String, default: '' },
    // Students must turn their camera on before the clock starts. Checks run
    // in the browser (face present, one face, camera not covered); only the
    // resulting events reach the server. No images or video are stored.
    requireCamera: { type: Boolean, default: true },
    // What staff call it (set by the form builder); '' shows the mode name.
    kind: { type: String, enum: ['', 'quiz', 'cat', 'exam'], default: '' },

    // --- Which questions each attempt gets ---
    // random: questionCount from the whole bank (or by blueprint when set).
    // fixed: exactly the listed questions.
    questionMode: { type: String, enum: ['random', 'fixed'], default: 'random' },
    blueprint: {
      type: [
        new mongoose.Schema(
          {
            topic: { type: String, default: '' }, // '' = any topic
            difficulty: { type: String, default: '' }, // '' = any difficulty
            count: { type: Number, required: true, min: 1, max: 100 },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    fixedQuestions: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }], default: [] },
    shuffleQuestions: { type: Boolean, default: true },
    shuffleOptions: { type: Boolean, default: false },

    // --- Results ---
    // immediate: as soon as the student submits (AI marks written answers).
    // after_marking: written answers wait for a teacher, then results show.
    // manual: held until a teacher presses "Release results".
    resultsRelease: { type: String, enum: ['immediate', 'after_marking', 'manual'], default: 'immediate' },
    resultsReleasedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

assessmentSchema.index({ course: 1, mode: 1, order: 1 });

export const Assessment = mongoose.model('Assessment', assessmentSchema);
