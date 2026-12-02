# omoc-manager — panel/service contract (MVP)

Extension for OpenChamber that manages installed oh-my-openchamber packs.
Pattern follows the omo-slim preset selector extension: the panel is an IIFE
bundle served in a sandboxed iframe; the service is a bundled ESM HTTP server
running under the host's Node, reachable via
`OPENCHAMBER_SERVICE_PORT` + `OPENCHAMBER_SERVICE_TOKEN` (Bearer auth header).

## Endpoints

All JSON. Errors: `{ok: false, error: string}` with status 400 (bad input) /
500 (internal). Auth: `Authorization: Bearer ${TOKEN}` on every request.

### GET /health

```json
{ "ok": true, "startedAt": "iso", "version": "0.1.0" }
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
    { "id": "artist", "file": "artist.md", "model": "opencode-go/glm-5.3-flash#high" }
  ],
  "drift": [
    { "kind": "model-drift", "agentId": "worker-quick", "detail": "agent model 'a/b' ≠ first chain rung 'c/d'" },
    { "kind": "missing-agent", "agentId": "worker-low", "detail": "expected agent file not found" },
    { "kind": "orphan-agent", "agentId": "old-thing", "detail": "agent file is neither conductor.md nor an expected persona agent" }
  ]
}
```

- Expected agent set derives exactly like `generate-agents.mjs` does: persona with
  only `default` → bare `<persona>.md`; `tiers` → one agent per tier (`worker-quick`);
  `overlays` → one per overlay (`seeker-codebase`). The panel must NOT hardcode the
  twelve ids — always derive from `chains`.
- `agents[].model` comes from the agent file frontmatter `model:` line (null if absent).
- `drift` is computed, never stored.

### POST /regenerate  body { "projectDir": "<absolute>" }

Executes `node <generator> <projectDir>` (execFile, 30s timeout), then returns
`GET /state`'s shape again plus `output: { stdout, stderr, code }`.
On exec failure: `{ok: false, error, output}`.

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

## Panel tabs (MVP + harness report)

1. **Chains & Agents** — per persona a card: name, chain rungs (first = bold), its
   agents with model, drift badges (drift / missing / orphan with tone), input fields
   for projectDir/packDir in the header, one primary **Regenerate agents** button per
   project, disabled while a request runs, result banner.
2. **Harness report** — if `found: false`: hint that the harness has not run in
   `packDir` (command hint). Else: summary stats (passRate, consistencyPassCubed,
   per-category passed/n), weighted composite, case table (id, category, pass badge,
   failed check types, judge verdicts), refresh button.

No settings persistence on the host side in MVP; no update/pull button yet.
