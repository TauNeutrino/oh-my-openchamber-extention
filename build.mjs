import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
console.log(`building omoc-manager v${pkg.version}`);

// ---------------------------------------------------------------------------
// Bundle the oh-my-openchamber pack payload into service/pack/ so the bundled
// service can read it from its own directory at runtime (import.meta.url).
// Decision: NOT assets/ — the OpenChamber host only serves html/js/css/svg/
// json/png from the package root, and the panel never needs pack files (all
// pack data flows through the service). The service needs the real files.
// ---------------------------------------------------------------------------
const PACK_REPO = process.env.PACK_REPO ?? path.resolve('..', 'openchamber-orchestration');
const PACK_OUT = 'service/pack';

const PACK_DIRS = ['personas', 'protocols', 'templates', path.join('skills', 'model-chains'), path.join('skills', 'codegraph')];
const PACK_FILES = ['pack.json', 'generate-agents.mjs', 'conductor.md', 'chains.json', 'routes.md', 'agents-digest.json'];

const missing = [
  ...PACK_DIRS.map((dir) => (statSyncSafe(path.join(PACK_REPO, dir)) ? null : dir)),
  ...PACK_FILES.map((file) => (existsSync(path.join(PACK_REPO, file)) ? null : file)),
].filter((entry) => entry !== null);

if (missing.length > 0) {
  console.error(
    `omoc build: pack payload incomplete in ${PACK_REPO} — missing: ${missing.join(', ')}\n`
    + 'This build vendors the oh-my-openchamber pack into the extension. Point PACK_REPO '
    + 'at a checkout of the openchamber-orchestration pack repository and retry, e.g.:\n'
    + '  PACK_REPO=/path/to/openchamber-orchestration npm run build',
  );
  process.exit(1);
}

rmSync(PACK_OUT, { recursive: true, force: true });
mkdirSync(PACK_OUT, { recursive: true });
for (const dir of PACK_DIRS) {
  cpSync(path.join(PACK_REPO, dir), path.join(PACK_OUT, dir), { recursive: true });
}
for (const file of PACK_FILES) {
  cpSync(path.join(PACK_REPO, file), path.join(PACK_OUT, file));
}

let packVersion = 'unknown';
try {
  packVersion = JSON.parse(readFileSync(path.join(PACK_OUT, 'pack.json'), 'utf8')).version;
} catch {
  console.error('omoc build: bundled pack.json is not readable JSON');
  process.exit(1);
}
console.log(`bundled pack: oh-my-openchamber v${packVersion} → ${PACK_OUT}/`);

// The OpenChamber host serves `panel/main.js` as a classic script inside a
// sandboxed iframe: no ESM, no runtime compilation. An IIFE bundle is the only
// accepted shape. (Pattern mirrors the omo-slim preset selector extension.)
await build({
  entryPoints: ['src/panel.ts'],
  outfile: 'panel/main.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome110', 'firefox110', 'safari16'],
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'info',
});

// The service runs under the host's Node (process.execPath + ELECTRON_RUN_AS_NODE):
// bundled ESM, node platform, no external module resolution at runtime. It reads
// the vendored pack from `service/pack/` next to this output file.
await build({
  entryPoints: ['src/service.ts'],
  outfile: 'service/main.js',
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: ['node22'],
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'info',
});

console.log('done: panel/main.js, service/main.js, service/pack/');

function statSyncSafe(candidate) {
  try {
    return statSync(candidate).isDirectory();
  } catch {
    return false;
  }
}
