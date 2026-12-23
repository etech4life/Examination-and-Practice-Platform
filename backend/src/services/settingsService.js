import { PlatformSettings } from '../models/PlatformSettings.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

// Exam rules, set by each school's administrators. Every school has its own
// record (key = the institution id). Reads are synchronous from an in-memory
// copy, so the exam hot path never waits on the database; the copy is
// refreshed in the background every 30 s so several API instances converge.

export const DEFAULT_SETTINGS = Object.freeze({
  maxTabSwitches: Math.min(10, Math.max(1, env.maxTabSwitches || 3)),
  integrityAction: 'auto_submit',
  maxHintsPerSession: 12,
  integrityNotice:
    'This assessment is conducted under your institution\'s academic regulations. Leaving the exam window, ' +
    'opening other tabs or consulting unauthorised resources is recorded and reported to your examinations office.',
});

const REFRESH_MS = 30 * 1000;
let cache = new Map();
let loadedAt = 0;
let refreshing = null;

function keyFor(institutionId) {
  return institutionId ? String(institutionId) : 'platform';
}

function merge(doc) {
  const next = { ...DEFAULT_SETTINGS };
  if (doc) {
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (doc[key] !== undefined && doc[key] !== null) next[key] = doc[key];
    }
  }
  return {
    ...next,
    updatedAt: doc?.updatedAt || null,
    updatedBy: doc?.updatedBy?.fullName ? doc.updatedBy : null,
  };
}

export async function loadSettings() {
  const docs = await PlatformSettings.find({}).lean();
  cache = new Map(docs.map((doc) => [doc.key, merge(doc)]));
  loadedAt = Date.now();
  return cache;
}

/** The rules in force for a school (defaults when it never changed them). */
export function currentSettings(institutionId) {
  if (Date.now() - loadedAt > REFRESH_MS && !refreshing) {
    refreshing = loadSettings()
      .catch((error) => console.warn('[settings] refresh failed:', error.message))
      .finally(() => {
        refreshing = null;
      });
  }
  return cache.get(keyFor(institutionId)) || merge(null);
}

function integerInRange(value, min, max, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new ApiError(400, `${label} must be a whole number from ${min} to ${max}.`);
  }
  return number;
}

export async function updateSettings(institutionId, patch, staff) {
  if (!institutionId) throw new ApiError(400, 'Exam rules belong to a school.');
  const update = {};
  if (patch.maxTabSwitches !== undefined) {
    update.maxTabSwitches = integerInRange(patch.maxTabSwitches, 1, 10, 'Tab-switch limit');
  }
  if (patch.integrityAction !== undefined) {
    if (!['auto_submit', 'flag_only'].includes(patch.integrityAction)) {
      throw new ApiError(400, 'Integrity action must be "auto_submit" or "flag_only".');
    }
    update.integrityAction = patch.integrityAction;
  }
  if (patch.maxHintsPerSession !== undefined) {
    update.maxHintsPerSession = integerInRange(patch.maxHintsPerSession, 0, 30, 'Hint limit');
  }
  if (patch.integrityNotice !== undefined) {
    const notice = String(patch.integrityNotice).trim();
    if (notice.length < 20 || notice.length > 1200) {
      throw new ApiError(400, 'The integrity notice must be between 20 and 1200 characters.');
    }
    update.integrityNotice = notice;
  }
  if (!Object.keys(update).length) {
    throw new ApiError(400, 'No settings to update.');
  }

  const key = keyFor(institutionId);
  const doc = await PlatformSettings.findOneAndUpdate(
    { key },
    {
      $set: {
        ...update,
        updatedBy: { registrationNumber: staff.registrationNumber, fullName: staff.fullName },
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();
  const merged = merge(doc);
  cache.set(key, merged);
  return merged;
}
