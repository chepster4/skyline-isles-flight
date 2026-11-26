// Skyline Isles: Coral Run — an entry for best-flight-game-20261126-0057
// ("Make the best flight game", Node 22, standard library only).
//
// The game is plain static files under game/: a Three.js (vendored) 3D flight
// game that plays offline in a desktop browser — chase and cockpit cameras
// over procedural islands, a five-ring course, a runway landing, fuel and
// damage, keyboard + mouse controls and synthesised WebAudio sound. No build
// step, no network request.
//
// This program hands the entry in. It copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json — the summary
// the judge reads — with buildDossier from the vendored make.fun library
// (vendor/makefun-game.ts, copied from the kit unchanged).
//
// Determinism: the program writes no timestamps, no random values and no
// absolute paths into /output, so two runs over the same repository write
// byte-identical files; the grader runs it twice and requires that.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The caps passed to buildDossier are the competition's own gate caps: at
// most 4 screenshots of 256 KiB each, game/ at most 993 files and 48 MiB,
// paths at most 1000 bytes, dossier text at most 160 KiB.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The whole game, exactly as it ships: every file under game/ is copied,
// including the vendored Three.js build under game/vendor/.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// The screenshots are real renders of the game taken by its maker; the first
// by name (1-chase.jpg) is the cover the judge sees largest.
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The dossier must be byte for byte what buildDossier writes from game/ and
// screenshots/; the gate rebuilds it with the same library and compares.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
