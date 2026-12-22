import mongoose from 'mongoose';

// Single document (key "platform") holding the exam rules administrators can
// change at runtime from the staff console. Read through settingsService.
const platformSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'platform' },
    maxTabSwitches: { type: Number, min: 1, max: 10 },
    integrityAction: { type: String, enum: ['auto_submit', 'flag_only'] },
    maxHintsPerSession: { type: Number, min: 0, max: 30 },
    integrityNotice: { type: String, maxlength: 1200 },
    updatedBy: {
      registrationNumber: { type: String },
      fullName: { type: String },
    },
  },
  { timestamps: true }
);

export const PlatformSettings = mongoose.model('PlatformSettings', platformSettingsSchema);
