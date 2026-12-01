// Embervale II — Wake the Hearth (Node 22, standard library only): the game is
// this directory's game/ folder, plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library and no network
// request), and the program hands it in. It copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library. Embervale II is an original
// top-down 2D survival game across five biomes: gather wood, stone, iron,
// fiber, berries, mushrooms and herbs by day; build campfires, workbenches,
// furnaces, bedrolls, lanterns and snares; craft axes, a bow, stew and
// poultices; level up and pick boons; fight gloomwolves, sporebats, mire
// crawlers and ember imps each night — and on Night 6, the Hollow Alpha.
// Survive to the dawn of Day 7.
// Put your 3 or 4 PNG or JPEG screenshots in screenshots/ (the first by name is
// the cover) and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// Fail fast, before the dossier is built, when the hand-in is missing its
// playable game or its screenshots: a run that hands in an empty game/ or no
// cover image would only fail later, in the grader, with a vaguer refusal.
// These are Embervale II's own entry gates, not the kit's.
const entryGate = (label: string, ok: boolean): void => {
  if (!ok) {
    console.error(`main.ts: Embervale II hand-in refused: ${label}`);
    process.exitCode = 1;
    process.exit(1);
  }
};
entryGate('game/index.html is missing (the page a browser opens, at game/\'s root)', existsSync(join(here, 'game', 'index.html')));
entryGate('screenshots/ holds no image (the first by name is the cover)', existsSync(join(here, 'screenshots')) && readdirSync(join(here, 'screenshots')).some((name) => !name.startsWith('.')));

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files, in all, or a path under game/ over 1000 bytes: game/ counts
// beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every reason buildDossier could refuse this hand-in, checked by hand. */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const walk = (path: string, rel: string): void => {
    for (const name of readdirSync(path)) {
      const child = join(path, name);
      const childRel = rel ? `${rel}/${name}` : name;
      const stat = lstatSync(child);
      if (stat.isDirectory()) {
        if (Buffer.byteLength(childRel, 'utf8') > caps.game_path_max_bytes) {
          found.push(`dossier: game/${childRel} is over the path cap (${caps.game_path_max_bytes} bytes)`);
        }
        walk(child, childRel);
      } else if (stat.isFile()) {
        if (Buffer.byteLength(childRel, 'utf8') > caps.game_path_max_bytes) {
          found.push(`dossier: game/${childRel} is over the path cap (${caps.game_path_max_bytes} bytes)`);
        }
      }
    }
  };
  const gameDir = join(dir, root);
  if (!existsSync(gameDir)) {
    found.push(`dossier: ${root}/ is missing (the playable game lives there)`);
    return found;
  }
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml)) {
    found.push('dossier: game/index.html is missing (the page a browser opens)');
  } else if (lstatSync(indexHtml).size > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier: game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
  }
  walk(gameDir, '');
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing (3 or 4 images of the game, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    if (shots.length > DOSSIER_MAX_IMAGES) {
      found.push(`dossier: screenshots/ holds ${shots.length} images, at most ${DOSSIER_MAX_IMAGES}`);
    }
    if (shots.length === 0) {
      found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (lstatSync(path).size > caps.screenshots.max_bytes) {
        found.push(`dossier: screenshots/${name} is over ${caps.screenshots.max_bytes} bytes`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
  process.exit(1);
}

const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
if (dossierBytes > DOSSIER_MAX_BYTES) {
  console.error(`main.ts: dossier.json is ${dossierBytes} bytes, over the ${DOSSIER_MAX_BYTES} cap`);
  process.exitCode = 1;
  process.exit(1);
}
console.log(`Embervale II handed in: game/ + ${readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).length} screenshots + dossier.json (${dossierBytes} bytes)`);
