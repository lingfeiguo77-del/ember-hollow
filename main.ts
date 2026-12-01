// Ember Hollow — entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with the vendored buildDossier. It never removes the
// output directory itself: the grader's /output sits under a read-only parent,
// so deleting the directory fails with EACCES. It only clears the directory's
// contents, then copies over it. Two runs write byte-identical output.

import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

function clearContents(dir: string): void {
  // Remove the directory's children, never the directory itself.
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function chmodTree(dir: string): void {
  // Every output must be readable by every user: files 0644, folders 0755.
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      chmodSync(p, 0o755);
      chmodTree(p);
    } else {
      chmodSync(p, 0o644);
    }
  }
}

function main(): void {
  const gameDir = join(REPO, 'game');
  const shotsDir = join(REPO, 'screenshots');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    throw new Error('game/: no such directory');
  }
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    throw new Error('screenshots/: no such directory');
  }
  mkdirSync(OUT, { recursive: true });
  clearContents(OUT);
  cpSync(gameDir, join(OUT, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUT, 'screenshots'), { recursive: true });
  const dossier = buildDossier(OUT, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  chmodTree(OUT);
  chmodSync(join(OUT, 'dossier.json'), 0o644);
  console.log(`Ember Hollow: wrote ${OUT} (dossier.json ${dossier.length} bytes)`);
}

main();
