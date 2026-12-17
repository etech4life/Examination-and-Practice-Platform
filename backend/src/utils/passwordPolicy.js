import { ApiError } from './errors.js';

// Mirrors frontend/src/utils/passwordValidation.ts so the server enforces the
// same rules the UI shows in its checklist.
export const PASSWORD_MIN_LENGTH = 8;
const MAX_LENGTH = 128;

export function passwordPolicyError(password) {
  const value = String(password ?? '');
  if (value.length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  if (value.length > MAX_LENGTH) return `Password must be at most ${MAX_LENGTH} characters long.`;
  if (!/[A-Z]/.test(value)) return 'Password must contain at least one uppercase letter (A-Z).';
  if (!/[a-z]/.test(value)) return 'Password must contain at least one lowercase letter (a-z).';
  if (!/[0-9]/.test(value)) return 'Password must contain at least one number (0-9).';
  if (!/[^A-Za-z0-9]/.test(value)) return 'Password must contain at least one special character (e.g. @, #, $, !).';
  return null;
}

export function assertPasswordPolicy(password) {
  const error = passwordPolicyError(password);
  if (error) throw new ApiError(400, error, { code: 'WEAK_PASSWORD' });
}
