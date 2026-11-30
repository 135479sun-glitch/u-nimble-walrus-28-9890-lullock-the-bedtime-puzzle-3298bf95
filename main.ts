import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// Files beside this script are the entry's payload; the dossier is built
// from the copy we stage in the output directory.
const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stage(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

  const shotsDir = join(out, 'screenshots');
  mkdirSync(shotsDir, { recursive: true });
  const shotsSrc = join(here, 'screenshots');
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDir, { recursive: true });
  }
}

function handIn(): void {
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(err.message);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

stage();
handIn();
