import { ApiError } from './errors.js';

// Small images (profile photos, school logos) are stored as data URLs, so no
// file storage is needed. The declared type must match the file's real bytes.
const SIGNATURES = {
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  webp: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
};

export const IMAGE_MAX_BYTES = 200 * 1024;

/** Returns the validated data URL, or throws a 400 the UI can show. */
export function assertImageDataUrl(value, { maxBytes = IMAGE_MAX_BYTES, label = 'image' } = {}) {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(value || ''));
  if (!match) throw new ApiError(400, `Upload a JPG, PNG or WebP ${label}.`);
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > maxBytes) {
    throw new ApiError(400, `The ${label} must be ${Math.round(maxBytes / 1024)} KB or smaller.`);
  }
  if (!SIGNATURES[match[1]](bytes)) throw new ApiError(400, `That file is not a valid ${label}.`);
  return String(value);
}
