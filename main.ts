// Lantern Tide hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes the dossier
// the judge reads, using the kit's vendored buildDossier unchanged.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Preflight in plain words, so a local run says exactly what is wrong before
// the dossier builder refuses: the page must exist, and screenshots must be
// 3–4 images of at most 256 KiB each (the first by name is the cover).
function preflight(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const shotsDir = join(repoRoot, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push('screenshots/ holds ' + shots.length + ' files, expected 3 or 4');
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push('screenshots/' + name + ' is ' + bytes + ' bytes (max 262144)');
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push('screenshots/' + name + ' is not a PNG or JPEG name');
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  for (const problem of problems) console.error('Lantern Tide preflight: ' + problem);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Lantern Tide: game, screenshots and dossier.json written to ' + outputDir);
