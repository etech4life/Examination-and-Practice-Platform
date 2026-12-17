import express from 'express';
import { LandingContent } from '../models/LandingContent.js';
import { landingContent } from '../data/landing.js';
import { asyncHandler } from '../utils/errors.js';

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const content = await LandingContent.findOne({ isActive: true }).lean();
    res.json(content || landingContent);
  })
);

export default router;
