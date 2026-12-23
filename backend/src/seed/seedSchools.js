import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Institution } from '../models/Institution.js';
import { DEMO_INSTITUTIONS, UR_INSTITUTION, assetDataUrl } from '../data/institutions.js';

// Adds partner schools for testing the sign-in school finder. Safe to run on a
// database with real data: it only inserts schools whose code is missing and
// never deletes or changes anything (no students, modules or papers are made;
// use `npm run seed` for a full demo dataset).

const UNIVERSITY = { studentId: 'Student number', level: 'Year', group: 'Programme', division: 'Faculty' };
const SECONDARY = { studentId: 'Student code', level: 'Senior', group: 'Combination', division: 'Section' };

// Fictional test schools, spread over types and cities.
const TEST_SCHOOLS = [
  { code: 'KTU', name: 'Kigali Test University', shortName: 'KTU', type: 'university', city: 'Kigali', primaryColor: '#2563EB', labels: UNIVERSITY, levels: [1, 2, 3, 4] },
  { code: 'LVIT', name: 'Lake View Institute of Technology', shortName: 'LVIT', type: 'university', city: 'Rubavu', primaryColor: '#0E7490', labels: UNIVERSITY, levels: [1, 2, 3] },
  { code: 'EPC', name: 'Eastern Polytechnic College', shortName: 'EPC', type: 'university', city: 'Rwamagana', primaryColor: '#B45309', labels: UNIVERSITY, levels: [1, 2, 3] },
  { code: 'HHS', name: 'Hillside High School', shortName: 'HHS', type: 'secondary', city: 'Muhanga', primaryColor: '#BE185D', labels: SECONDARY, levels: [1, 2, 3, 4, 5, 6] },
  { code: 'GSA', name: 'Green Valley Science Academy', shortName: 'GVSA', type: 'secondary', city: 'Nyagatare', primaryColor: '#15803D', labels: SECONDARY, levels: [4, 5, 6] },
  { code: 'STA', name: 'Sunrise Technical Academy', shortName: 'STA', type: 'secondary', city: 'Rusizi', primaryColor: '#6D28D9', labels: SECONDARY, levels: [4, 5, 6] },
  { code: 'NCS', name: 'Northern Crest School', shortName: 'NCS', type: 'secondary', city: 'Musanze', primaryColor: '#C2410C', labels: SECONDARY, levels: [1, 2, 3, 4, 5, 6] },
].map((school) => ({ country: 'Rwanda', website: '', emailDomain: `${school.code.toLowerCase()}.example`, ...school }));

async function main() {
  await mongoose.connect(env.mongoUri);
  const definitions = [UR_INSTITUTION, ...DEMO_INSTITUTIONS, ...TEST_SCHOOLS];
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
