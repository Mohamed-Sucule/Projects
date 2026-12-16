/* assets/skyline/build.mjs — writes the skyline and the pictures its windows open.

   node assets/skyline/build.mjs

   skyline.svg is drawn by skyline.mjs. Each lit window opens a small preview of
   its project, so each project gets a 480 by 300 picture (shown at 240 by 150)
   cut from a still the site already has. The page's links are laid over the
   drawing at the places skyline.mjs gives; tests/skyline.test.mjs checks the
   page against it, and that this file has been run since the drawing changed. */

import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawSkyline } from './skyline.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');

export const PEEKS = {
  flurdle: 'assets/media/flurdle.webp',
  'your-place': 'assets/shots/your-place-960.webp',
  covers: 'assets/media/covers.webp',
  ember: 'assets/media/ember.webp',
  tally: 'assets/media/tally.webp',
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(here, 'skyline.svg'), drawSkyline());
  mkdirSync(join(here, 'peek'), { recursive: true });
  for (const [id, from] of Object.entries(PEEKS)) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(root, from), '-vf', 'scale=480:300:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', join(here, 'peek', `${id}.webp`)]);
  }
  console.log('wrote assets/skyline/skyline.svg and five previews');
}
