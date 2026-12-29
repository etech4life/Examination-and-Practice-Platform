import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Institution } from '../models/Institution.js';
import { PARTNER_INSTITUTIONS, assetDataUrl } from '../data/institutions.js';

// Adds the partner schools (UR and DTS) when missing. Safe to run on a
// database with real data: it only inserts schools whose code is missing and
// never deletes or changes anything (no students, modules or papers are made;
// use `npm run seed` for a full demo dataset).

async function main() {
  await mongoose.connect(env.mongoUri);
  const definitions = PARTNER_INSTITUTIONS;
  let added = 0;
  for (const { logoAsset, ...fields } of definitions) {
    const result = await Institution.updateOne(
      { code: fields.code },
      { $setOnInsert: { ...fields, logo: logoAsset ? assetDataUrl(logoAsset) : '', status: 'active' } },
      { upsert: true }
    );
    if (result.upsertedCount) {
      added += 1;
      console.log(`[seed:schools] added   ${fields.code.padEnd(5)} ${fields.name}`);
    } else {
      console.log(`[seed:schools] exists  ${fields.code.padEnd(5)} ${fields.name}`);
    }
  }
  console.log(`[seed:schools] done: ${added} added, ${definitions.length - added} already present`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('[seed:schools] failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
