import express from 'express';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/errors.js';
import { getInstitutionByCode, listInstitutions, publicInstitution } from '../services/institutionService.js';
import { ApiError } from '../utils/errors.js';
import { Course } from '../models/Course.js';

// Public, unauthenticated information: the platform brand and the schools a
// learner can choose on the sign-in page. Only public fields are returned.
const router = express.Router();

router.get('/platform', (_req, res) => {
  res.json({
    name: env.brand.name,
    tagline: env.brand.tagline,
    url: env.brand.url,
    supportEmail: env.brand.supportEmail,
    defaultInstitution: env.defaultInstitution,
  });
});

router.get(
  '/institutions',
  asyncHandler(async (_req, res) => {
    const institutions = (await listInstitutions()).filter((doc) => doc.status === 'active');
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ institutions: institutions.map(publicInstitution) });
  })
);

router.get(
  '/institutions/:code',
  asyncHandler(async (req, res) => {
    const institution = await getInstitutionByCode(req.params.code);
    if (!institution || institution.status !== 'active') {
      throw new ApiError(404, 'This school is not registered on the platform.');
    }
    res.json({ institution: publicInstitution(institution) });
  })
);

// Programmes and levels a learner can pick when creating an account (only for
// schools that allow self sign-up).
router.get(
  '/institutions/:code/programs',
  asyncHandler(async (req, res) => {
    const institution = await getInstitutionByCode(req.params.code);
    if (!institution || institution.status !== 'active' || !institution.selfSignup) {
      throw new ApiError(404, 'This school does not accept new accounts online.');
    }
    const rows = await Course.aggregate([
      { $match: { institution: institution._id } },
      { $group: { _id: '$program', levels: { $addToSet: '$yearOfStudy' } } },
      { $sort: { _id: 1 } },
    ]);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ programs: rows.map((r) => ({ name: r._id, levels: r.levels.sort((a, b) => a - b) })) });
  })
);

export default router;
