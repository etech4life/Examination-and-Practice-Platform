// Copies the MediaPipe vision engine (WebAssembly) from node_modules into
// public/mediapipe, so camera checks load it from this site instead of a
// third-party CDN. Runs before `npm run dev` and `npm run build`; the copied
// files are git-ignored (the small face model in that folder is committed).
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const to = path.join(root, 'public', 'mediapipe');
const files = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'];

if (!existsSync(from)) {
  console.warn('[copy-mediapipe] @mediapipe/tasks-vision is not installed; camera checks will not load.');
  process.exit(0);
}
mkdirSync(to, { recursive: true });
for (const file of files) {
  const source = path.join(from, file);
  const target = path.join(to, file);
  if (existsSync(target) && statSync(target).size === statSync(source).size) continue;
  copyFileSync(source, target);
  console.log(`[copy-mediapipe] ${file}`);
}
