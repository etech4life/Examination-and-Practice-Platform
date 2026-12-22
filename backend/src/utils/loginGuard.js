import { ApiError } from './errors.js';

// After MAX_FAILURES consecutive wrong passwords the account is locked for
// LOCK_MINUTES. The counter resets on a successful sign-in.
export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;

export function assertNotLocked(account) {
  const until = account.lockedUntil ? new Date(account.lockedUntil).getTime() : 0;
  if (until > Date.now()) {
    const minutes = Math.max(1, Math.ceil((until - Date.now()) / 60000));
    throw new ApiError(
      423,
      `Too many incorrect attempts. This account is locked for ${minutes} more minute${minutes === 1 ? '' : 's'}.`,
      { code: 'ACCOUNT_LOCKED', retryAfterMinutes: minutes }
    );
  }
}

// Records a failed attempt atomically and returns how many attempts remain
// before the account locks (0 when this attempt locked it).
export async function recordFailedLogin(account) {
  const Model = account.constructor;
  const updated = await Model.findOneAndUpdate(
    { _id: account._id },
    { $inc: { failedLoginAttempts: 1 } },
    { new: true, projection: { failedLoginAttempts: 1 } }
  );
  const attempts = updated?.failedLoginAttempts || 0;
  if (attempts >= MAX_FAILURES) {
    await Model.updateOne(
      { _id: account._id },
      { $set: { failedLoginAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60000) } }
    );
    return 0;
  }
  return MAX_FAILURES - attempts;
}

export function clearFailedLogins(account) {
  account.failedLoginAttempts = 0;
  account.lockedUntil = null;
}
