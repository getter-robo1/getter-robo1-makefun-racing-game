// Lantern Bay Grand Prix — the entry program for make.fun's best racing game
// bounty. The game is plain static files under game/ (game/index.html and its
// ES modules, no library, no network request), and this program hands it in:
// it copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library (vendor/makefun-game.ts, the kit's copy, unchanged).
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pre-flight: refuse early, with a plain message, when the entry is missing
// the pieces the scorer needs — the game page, or any screenshot at all.
function preflight() {
  const problems = [];
  const index = join(here, 'game', 'index.html');
  if (!existsSync(index) || !statSync(index).isFile()) problems.push('game/index.html is missing');
  const shots = join(here, 'screenshots');
  if (!existsSync(shots)) problems.push('screenshots/ is missing');
  else {
    const images = readdirSync(shots).filter((n) => !n.startsWith('.'));
    if (images.length < 3 || images.length > 4) problems.push(`screenshots/ holds ${images.length} images (needs 3 or 4)`);
    for (const name of images) {
      const bytes = statSync(join(shots, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  console.error(['main.ts: entry is not ready:', ...problems.map((p) => `  ${p}`)].join('\n'));
  process.exitCode = 1;
} else {
  handIn();
}

// Copy the game and the screenshots, then write the dossier the judge reads.
function handIn() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or a
// path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`main.ts: wrote ${out}/dossier.json`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; the grader keeps a run's output
    // from you, so a local run (above) is where you read this before submitting.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
