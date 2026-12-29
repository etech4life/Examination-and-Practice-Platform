import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Institution } from '../models/Institution.js';
import { PARTNER_INSTITUTIONS, assetDataUrl } from '../data/institutions.js';

// Makes the partner list exactly PARTNER_INSTITUTIONS (UR and DTS):
// - adds a partner school that is missing, and keeps its logo and website current;
// - suspends every other school. Suspended schools disappear from sign-in and the
//   landing page, but their students, papers and results are kept, and the
//   platform console can make them active again.
//
// Preview:  npm run schools:partners
// Apply:    npm run schools:partners -- --apply

const apply = process.argv.includes('--apply');

async function main() {
  await mongoose.connect(env.mongoUri);
  console.log(`[partners] database: ${mongoose.connection.db.databaseName}${apply ? '' : ' (preview, nothing is changed)'}`);

  const keep = PARTNER_INSTITUTIONS.map((school) => school.code);

  for (const { logoAsset, ...fields } of PARTNER_INSTITUTIONS) {
    const logo = logoAsset ? assetDataUrl(logoAsset) : '';
    const existing = await Institution.findOne({ code: fields.code }).lean();
    if (!existing) {
      console.log(`[partners] add       ${fields.code.padEnd(5)} ${fields.name}${logo ? ' (with logo)' : ''}`);
      if (apply) await Institution.create({ ...fields, logo, status: 'active' });
      continue;
    }
    // Existing partner: make sure it is active; fill the logo/website only when empty
    // so edits made in the platform console are not overwritten.
    const update = {};
    if (existing.status !== 'active') update.status = 'active';
    if (!existing.logo && logo) update.logo = logo;
    if (!existing.website && fields.website) update.website = fields.website;
    const changes = Object.keys(update);
    console.log(`[partners] keep      ${fields.code.padEnd(5)} ${existing.name}${changes.length ? ` (set ${changes.join(', ')})` : ''}`);
    if (apply && changes.length) await Institution.updateOne({ _id: existing._id }, { $set: update });
  }

  const others = await Institution.find({ code: { $nin: keep }, status: 'active' }, { code: 1, name: 1 }).lean();
  for (const school of others) console.log(`[partners] suspend   ${school.code.padEnd(5)} ${school.name}`);
  if (apply && others.length) {
    await Institution.updateMany({ _id: { $in: others.map((s) => s._id) } }, { $set: { status: 'suspended' } });
  }

  console.log(
    apply
      ? '[partners] done. Restart the backend (or wait a minute) for the school list to refresh.'
      : '[partners] preview only. Run again with -- --apply to make these changes.'
  );
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[partners] failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
