# omoc-manager — panel/service contract (v0.4)

Extension for OpenChamber that manages installed oh-my-openchamber packs.

**Design since v0.2:** the agent files in `<project>/.opencode/agents/` are the
canonical, self-managed source of truth. The USER manages agent models and
prompt bodies exclusively through this extension's panel. The pack's
`generate-agents.mjs` is bootstrap-only: it creates *missing* agent files and
never touches existing ones. `chains.json` is reference documentation only —
a model that differs from a chain rung is the user's choice, not drift.

**Design since v0.3:** the extension is the DISTRIBUTION VEHICLE for the pack.
The user installs the extension and needs nothing else: the build vendors the
pack payload, POST /activate installs it into a project, POST /update-pack
refreshes it. Agents are never installed globally — everything is per-project.

Pattern follows the omo-slim preset selector extension: the panel is an IIFE
bundle served in a sandboxed iframe; the service is a bundled ESM HTTP server
running under the host's Node, reachable via
`OPENCHAMBER_SERVICE_PORT` + `OPENCHAMBER_SERVICE_TOKEN` (Bearer auth header).

## Pack bundling (build-time decision)

`build.mjs` copies the pack payload from the pack repository
(`PACK_REPO`, default `../openchamber-orchestration`) into **`service/pack/`**:
`personas/`, `protocols/`, `templates/`, `skills/model-chains/`, `routes.md`,
`chains.json`, `generate-agents.mjs`, `conductor.md`, `pack.json`. The build
fails with a clear message when the payload is incomplete and prints the
bundled pack version.

**Why `service/pack/` and not `assets/pack/`:** the OpenChamber host serves
extension files from the package root with a fixed MIME allowlist
(html/js/css/svg/json/png) — markdown payloads would not be served, and the
panel never needs pack files (all pack data flows through the service HTTP
API). The service is the consumer, and it resolves the payload relative to its
own bundle via `import.meta.url` (`service/main.js` → `service/pack/`),
independent of the host's working directory.

## Endpoints

All JSON. Errors: `{ok: false, error: string}` with status 400 (bad input) /
404 (agent file not found) / 500 (internal). Auth:
`Authorization: Bearer ${TOKEN}` on every request. POST bodies are capped at
768 KiB of JSON (an agent prompt body may be up to 100 000 characters).

### GET /health

```json
{ "ok": true, "startedAt": "iso", "version": "0.4.0" }
```

### GET /state?projectDir=<absolute>

```json
{
  "ok": true,
  "projectDir": "/home/dev/coding/omoc-testing",
  "packInstalled": true,
  "generator": "/home/dev/coding/omoc-testing/.opencode/oh-my-openchamber/generate-agents.mjs",
  "chainsDoc": "…chains.json _doc text…",
  "chains": [
    { "persona": "artist", "default": ["opencode-go/glm-5.3-flash#high", "…"], "tiers": null, "overlays": null },
    { "persona": "worker", "default": null, "tiers": { "quick": ["…"], "low": ["…"] }, "overlays": null },
    { "persona": "seeker", "default": ["…"], "tiers": null, "overlays": { "codebase": ["…"], "docs": ["…"] } }
  ],
  "agents": [
    { "id": "artist", "file": "artist.md", "model": "opencode-go/glm-5.3-flash#high",
      "inReference": true, "bodyLength": 1234, "customized": false,
      "agentPackVersion": "1.0.0", "stale": false }
  ],
  "reference": [
    { "kind": "missing-agent", "agentId": "worker-low", "detail": "erwarteter Persona-Agent noch nicht erzeugt" },
    { "kind": "custom-agent", "agentId": "old-thing", "detail": "nicht aus chains.json ableitbar (eigener Agent)" }
  ],
  "bundledPackVersion": "1.1.0",
  "installedPackVersion": "1.0.0",
  "packOutdated": true,
  "latestRelease": { "tag": "pack/v1.1.0", "version": "1.1.0", "url": "https://github.com/TauNeutrino/oh-my-openchamber/releases/tag/pack/v1.1.0", "checkedAt": "iso" },
  "releaseNewer": true
}
```

- Expected agent set derives exactly like `generate-agents.mjs` does: persona with
  only `default` → bare `<persona>.md`; `tiers` → one agent per tier (`worker-quick`);
  `overlays` → one per overlay (`seeker-codebase`). The panel must NOT hardcode the
  twelve ids — always derive from `chains`.
- `agents[].model` comes from the agent file frontmatter `model:` line (null if absent).
- `agents[].inReference` — info-level, true when the agent's current `model` value
  appears among the rungs (default + tiers + overlays) of its chains.json persona.
  Agents not derivable from chains, and agents without a model, are `false`.
  A `false` value carries NO error: the user may set any model.
- `agents[].bodyLength` — characters of the prompt body, i.e. everything after the
  frontmatter closing `---` minus one leading newline (matching GET /agent-body).
- `agents[].customized` — **approximation, documented as such**: true when the agent
  file's mtime is newer than `<project>/.opencode/oh-my-openchamber/chains.json`'s
  mtime. It does not inspect content; any touch after the last pack (re)install
  counts. When chains.json cannot be stat'ed, the value is `false`.
- `agents[].agentPackVersion` — the agent file frontmatter `pack-version:` line
  (null when absent; agents generated before pack.json existed have none).
- `agents[].stale` — `agentPackVersion` is non-null and differs from
  `bundledPackVersion` (deliberately simple: any difference, info-level only).
  False when either version is unknown.
- `bundledPackVersion` — version of the pack vendored into the extension
  (`service/pack/pack.json`); null when the payload is missing.
- `installedPackVersion` — version of the project's
  `.opencode/oh-my-openchamber/pack.json`; null when absent (pack not installed).
  Read independently of chains.json validity, so a partially-installed project
  still reports a version.
- `packOutdated` — `installedPackVersion` is semver-older (numeric
  major.minor.patch prefix comparison) than `bundledPackVersion`. Unparseable
  versions never count as outdated.
- `latestRelease` — newest release of repo 1, fetched from
  `https://api.github.com/repos/TauNeutrino/oh-my-openchamber/releases/latest`
  (public API, `Accept: application/vnd.github+json`), parsed from the
  `pack/vX.Y.Z` tag shape; requires a `pack-manifest.json` asset. Cached at
  module level for **5 minutes**; network/parse errors yield `null` and never
  fail /state (offline → `null`, the bundled path keeps working).
- `releaseNewer` — `installedPackVersion` is semver-older than
  `latestRelease.version`, regardless of the bundled version (the panel
  wording distinguishes bundled-vs-release).
- `reference` replaces the old `drift`. There is no model-drift and no error tone
  anywhere; both entries are informational only:
  - `missing-agent`: a chains-derivable agent with no file on disk ("not generated yet").
  - `custom-agent`: an existing agent file that is not derivable from chains and not
    `conductor.md` (e.g. a user-created agent). `conductor.md` is host-managed and
    never reported.
- `reference` is computed, never stored. If chains.json is missing or invalid the
  payload returns early with `packInstalled: false` and empty chains/agents/reference
  (bundled/installed versions and `packOutdated` are still reported).

### GET /agent-body?projectDir=<absolute>&agentId=<id>

Returns the current prompt body for prefilling the panel editor:

```json
{ "ok": true, "agentId": "artist", "body": "# Artist\n\n…" }
```

Body = everything after the frontmatter closing `---`, with the leading newline
stripped. 404 when the agent file does not exist, 400 when the file has no
closed frontmatter.

### POST /set-agent-model  body {projectDir, agentId, model}

USER-initiated (panel pencil button); no conductor endpoint. Writes ONLY the
`model:` line inside `.opencode/agents/<agentId>.md`:

- `agentId` must be a plain filename-safe id (`/^[A-Za-z0-9][A-Za-z0-9_.-]*$/`,
  no `..`, no slashes) — traversal impossible; the file is
  `<projectDir>/.opencode/agents/<agentId>.md`.
- `model` must match `/^[\w.-]+\/[\w.-]+(#\w+)?$/`
  (e.g. `opencode-go/glm-5.3-flash#high`).
- The value is written quoted (`model: "…"`); every other byte of the file —
  indentation, sibling frontmatter keys, comments, line endings, body — is
  preserved. If the frontmatter has no `model:` line yet, one is inserted right
  after the opening `---`. A file without frontmatter is rejected (400).
- The frontmatter keys `description`/`mode`/`permissions` are NOT editable via
  this endpoint.

Response:

```json
{ "ok": true, "agent": { "id": "artist", "file": "artist.md", "model": "…",
  "inReference": true, "bodyLength": 1234, "customized": true } }
```

Errors: 400 invalid agentId/model or no frontmatter, 404 agent file missing.

### POST /set-agent-body  body {projectDir, agentId, body}

USER-initiated (panel "Prompt bearbeiten" editor). Replaces everything AFTER
the frontmatter closing `---` with `body` (a single leading newline is trimmed,
a trailing newline is ensured). The frontmatter — description/mode/model/
permissions — is NOT editable via this endpoint. `agentId` validated as above;
`body` must be a non-empty string of at most 100 000 characters.

Response (no diff preview — kept simple):

```json
{ "ok": true, "agentId": "artist", "bodyLength": 1300 }
```

Errors: 400 invalid agentId/empty/too-long body or no frontmatter, 404 agent
file missing. The panel keeps the editor open with the typed text on error.

### POST /activate  body { "projectDir": "<absolute>" }

Installs the vendored pack into the project — the extension's "Pack aktivieren"
button. Idempotent: calling it twice changes nothing that /state reports.

1. Copy pack resources into `<project>/.opencode/oh-my-openchamber/`:
   `personas/`, `protocols/`, `templates/`, `routes.md`, `generate-agents.mjs`,
   `pack.json` (overwritten — these are pack resources), **`chains.json` only
   when missing** (per-project configuration, never clobbered).
2. Copy the skill to `<project>/.opencode/skills/model-chains/`.
3. Run `node <project>/.opencode/oh-my-openchamber/generate-agents.mjs
   <projectDir>` (plain mode, 30 s timeout) — creates missing persona agent
   files only, never touches existing ones.
4. First-install `conductor.md` (mirrors the pack's install.mjs): copied ONLY
   when missing, gets a `pack-version:` frontmatter line and its model pinned
   to the project's fresh chains.json top-level `conductor` rung. An existing
   conductor.md is never touched.

Response: the full `GET /state` shape plus
`output: { steps: string[], stdout, stderr, code }`. Generator failure →
500 `{ok: false, error, output}`. Requires the bundled payload
(`service/pack/pack.json`); otherwise 500.

### POST /update-pack  body { "projectDir": "<absolute>", "source": "bundled" | "release" }

Updates an installed pack. **Explicit user action only** ("Pack aktualisieren" /
"Aus GitHub aktualisieren" / "Agents aktualisieren"). Requires an installed pack
(pack.json present, else 400 — use /activate). `source` defaults to
`"bundled"` (existing behavior); `"release"` pulls the newest repo-1 release.

#### source:"bundled" (default, offline-safe)

Update semantics — what is overwritten, what is preserved:

| Target | On update |
|---|---|
| `personas/`, `protocols/`, `templates/`, `routes.md`, `generate-agents.mjs`, `pack.json` | overwritten from the bundled payload |
| `skills/model-chains/` | overwritten from the bundled payload |
| `chains.json` | NEVER touched (project configuration) |
| agent files | NEVER copied/overwritten; refreshed only via `generate-agents.mjs --refresh` (see below) |
| `conductor.md` | merged (see below), never wholesale-copied |

1. Overwrite the resources above (same copy step as /activate minus the
   first-install chains.json rule — an existing chains.json is always kept).
2. Run `node <project>/.opencode/oh-my-openchamber/generate-agents.mjs
   <projectDir> --refresh`: creates missing agents, refreshes the doctrine
   bodies of existing ones while preserving their ENTIRE frontmatter (model/
   description/mode/permissions) and any `<!-- custom:begin -->…<!-- custom:end -->`
   block verbatim, and adds/updates the `pack-version:` line.
3. conductor.md merge: the project file's frontmatter is preserved except the
   `pack-version:` line (added/updated to the bundled version); everything
   after the frontmatter close is replaced with the bundled conductor body.
   Skipped with a warning in `output.steps` when the project conductor.md has
   no (closed) frontmatter.

Response: the full `GET /state` shape plus
`output: { steps: string[], stdout, stderr, code }`; generator failure → 500.

#### source:"release" (runtime release-pull, needs GitHub API)

Fetches the newest repo-1 release and applies it after full verification —
nothing is applied when any check fails:

1. `releases/latest` (5 min cache) → tag `pack/vX.Y.Z` + `pack-manifest.json`
   asset (`browser_download_url`). Unreachable/unparseable →
   502 `{ok:false, error}` with a hint that the bundled path is available
   offline.
2. Fetch + parse the manifest (`{name, version, files:[{path, sha256}]}`);
   manifest paths are validated (plain relative paths only — no traversal,
   no `agents/conductor.md`).
3. Verify `manifest.version > installedPackVersion` (numeric semver),
   else 400.
4. **Stage in memory:** for every manifest file, GET
   `https://raw.githubusercontent.com/TauNeutrino/oh-my-openchamber/<tag>/<path>`
   and verify `sha256` (crypto.createHash). Any mismatch/missing file → hard
   error (502, `sha256 mismatch for N file(s) — update aborted`), nothing applied.
5. Apply the staged files with the SAME merge rules as the bundled path:
   pack resources overwritten (`personas/`, `protocols/`, `templates/`,
   `skills/model-chains/`, `routes.md`, `generate-agents.mjs`, `pack.json`) —
   never `chains.json` (kept, only created when missing), never agent files.
   The project's `generate-agents.mjs` is refreshed BEFORE the refresh run so
   the refreshed generator is used.
6. Run `generate-agents.mjs <projectDir> --refresh` (frontmatter + custom
   blocks preserved, pack-version updated to the release version).
7. conductor.md merge as in the bundled path, but with the release's
   conductor.md body (from the staged files).

Timeout 30 s per fetch. The release cache is invalidated after a successful
pull so the next /state re-checks. Response: `GET /state` shape plus
`output: { steps, source: "release", fetchedFiles, applied: true, stdout, stderr, code }`.

**GitHub-API dependency:** only the release check (`/state.latestRelease`,
`releaseNewer`) and `source:"release"` need network access; everything else —
/activate, bundled /update-pack, agent editing, harness report — works fully
offline from the vendored `service/pack/`.

### POST /regenerate  body { "projectDir": "<absolute>" }

Executes `node <generator> <projectDir>` (execFile, 30s timeout), then returns
`GET /state`'s shape again plus `output: { stdout, stderr, code }`.
On exec failure: `{ok: false, error, output}`.

Since the generator is bootstrap-only this button is labeled
**"Fehlende Agents erzeugen"** in the panel; existing agent files are never
modified by it.

### GET /report?projectDir=<absolute>&packDir=<absolute>

Reads `<packDir>/evals/results/report.json` (the routing harness output). If missing:
`{ok: true, found: false}`. If present: `{ok: true, found: true, report: <parsed json>, reportPath}`.
Report shape (produced by evals/run.mjs, SPEC.md §Scoring):

```json
{
  "started": "iso", "durationMs": 0,
  "cases": [ { "id": "route-artist-styling", "category": "single_route", "pass": true,
               "checks": [ { "type": "routeLine", "pass": true, "detail": "…" } ],
               "judge": { "routingAccuracy": 3, "briefingAdequacy": "pass", "failureClass": "…", "notes": "…" } } ],
  "summary": { "byCategory": { "single_route": { "n": 7, "passed": 5 } },
               "passRate": 0.83, "consistencyPassCubed": 0.67,
               "weighted": { "route": 0.5, "abstention": 0.1, "contract": 0.4 } }
}
```

## Panel defaults (iframe localStorage)

- `omoc.projectDir` → default `/home/dev/coding/omoc-testing`
- `omoc.packDir` → default `/home/dev/coding/openchamber-orchestration`

Both editable as inputs in the panel header; every fetch passes them as query/body params.

## Panel tabs

**Header-level pack banner** (above the tabs, agents tab), in priority order:
pack not installed → info banner "Pack nicht installiert" + primary
"Pack aktivieren" (busy guard; success → switches to the fresh state view).
Newer repo-1 release (`releaseNewer`) → info banner
"Neues Pack-Release X.Y.Z verfügbar" + primary "Aus GitHub aktualisieren"
(POST /update-pack source:"release", manifest/sha256-verified) + secondary
muted action "Alternativ: gebündelt aktualisieren" (offline path).
Installed + outdated but no newer release (bundled newer than installed, e.g.
offline sync) → warning banner "Pack veraltet (installiert X → verfügbar Y)"
+ primary "Pack aktualisieren" (bundled) + hint that agent files keep
model/custom content. Current + fresh → subtle "oh-my-openchamber vX ✓" line.

1. **Agents & Modelle** — one card per agent (derived agents in generator order,
   then conductor, then custom files): agent id + file, badges, the model shown
   prominently and editable inline (pencil → input + save → POST /set-agent-model,
   optimistic busy state, revert on error), an expandable "Prompt bearbeiten"
   editor (textarea prefilled via GET /agent-body; save → POST /set-agent-body,
   "Verwerfen" restores the loaded body), info badge "nicht dokumentiert" when
   `inReference` is false, info badges "noch nicht erzeugt" (missing) and
   "custom", neutral "angepasst" badge for the mtime approximation, warning
   badge "veraltet" when `stale`, toolbar buttons **Fehlende Agents erzeugen**
   (confirm note: existing files are never touched), **Agents aktualisieren**
   (POST /update-pack; confirm note: models and `<!-- custom:begin -->` blocks
   are preserved) and a collapsed chains.json reference section (rungs + `_doc`,
   documentation only).
2. **Harness report** — if `found: false`: hint that the harness has not run in
   `packDir` (command hint). Else: summary stats (passRate, consistencyPassCubed,
   per-category passed/n), weighted composite, case table (id, category, pass badge,
   failed check types, judge verdicts), refresh button.

The tone system: reference-info badges, the "veraltet" staleness badge and the
pack banners (not installed / outdated). Action feedback (saved/failed banners)
may still use success/error tones. Drift error/warning tones are gone.

No settings persistence on the host side; no update/pull button yet.
