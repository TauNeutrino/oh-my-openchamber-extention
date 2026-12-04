/**
 * omoc-manager local service.
 *
 * Design (v0.2): the agent files in `<project>/.opencode/agents/` are the
 * canonical, self-managed source of truth — the USER manages agent models and
 * prompt bodies exclusively through this extension. The pack's
 * generate-agents.mjs is bootstrap-only (it creates missing files, never
 * touches existing ones), and chains.json is reference documentation.
 *
 * Design (v0.3): the extension is the distribution vehicle for the pack. The
 * build vendors the pack payload into `service/pack/`; POST /activate installs
 * it into a project, POST /update-pack refreshes it (doctrine bodies only —
 * frontmatter, custom blocks and chains.json are preserved). /state reports
 * bundled vs installed pack version and per-agent staleness.
 *
 * Consequently there is no "drift": model differences between an agent file
 * and chains.json are the user's choice, not an error. /state only reports
 * info-level `reference` hints (missing expected agents, custom agents) and
 * per-agent flags. POST /set-agent-model and POST /set-agent-body are the
 * user's write paths into the agent files.
 *
 * Nothing here reads secrets: the host copies only PATH, HOME and locale into
 * this process.
 */

import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs';
import { execFile, spawn } from 'node:child_process';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.OPENCHAMBER_SERVICE_PORT ?? '0');
const TOKEN = process.env.OPENCHAMBER_SERVICE_TOKEN ?? '';
if (!PORT) throw new Error('OPENCHAMBER_SERVICE_PORT missing');
if (!TOKEN) throw new Error('OPENCHAMBER_SERVICE_TOKEN missing');

const VERSION = '0.10.0';
/** The generator writes agent files and reads persona doctrine; give it room, but not forever. */
const GENERATE_TIMEOUT_MS = 30_000;
/** POST bodies carry a whole agent prompt body (up to 100 000 chars); JSON escaping can inflate that. */
const REQUEST_BODY_LIMIT = 768 * 1024;
const MAX_BODY_LENGTH = 100_000;

/**
 * The build vendors the oh-my-openchamber pack here (next to this output file);
 * /activate and /update-pack copy from it into the target project. Not under
 * assets/: the panel never needs pack files, and the host only serves a small
 * MIME allowlist from the package root.
 */
const BUNDLED_PACK_DIR = fileURLToPath(new URL('./pack/', import.meta.url));

/**
 * Self-update: the running bundle watches itself. When the extension is
 * updated on disk (CI/git pull replaces service/main.js), a replacement child
 * is spawned with the same port + token; the parent releases the port, waits
 * until the child serves /health, then exits. A failed replacement leaves the
 * old code running.
 */
const SELF_BUNDLE_PATH = fileURLToPath(import.meta.url);
const SELF_RESTART_ENV = 'OMOC_SERVICE_SELF_RESTART';
const SELF_RESTART_NONCE_ENV = 'OMOC_SERVICE_RESTART_NONCE';
const SELF_RESTART_DEBOUNCE_MS = 750;
const SELF_RESTART_TIMEOUT_MS = 10_000;
const SELF_RESTART_MIN_INTERVAL_MS = 10_000;
const SELF_RESTART_IS_CHILD = process.env[SELF_RESTART_ENV] === '1';
/** Normal/host-respawn startup tolerates a lingering old listener briefly. */
const HOST_RESPAWN_BIND_RETRY_MS = 3000;
const BIND_RETRY_INTERVAL_MS = 200;

/**
 * Runtime release-pull: repo 1 cuts pack releases (tag `pack/vX.Y.Z`, GitHub
 * release with the `pack-manifest.json` asset). The bundled copy is the
 * offline fallback; a NEWER release can be pulled live. Public API only —
 * no credentials. api.github.com unreachable → release features degrade to
 * null/false, /state and the bundled path keep working.
 */
const RELEASE_REPO = 'TauNeutrino/oh-my-openchamber';
const RELEASE_API_URL = `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`;
const RELEASE_RAW_BASE = `https://raw.githubusercontent.com/${RELEASE_REPO}/`;
const RELEASE_CACHE_MS = 5 * 60_000;
const RELEASE_FETCH_TIMEOUT_MS = 30_000;

type ReleaseInfo = {
  tag: string;
  version: string;
  url: string;
  checkedAt: string;
};

/** Module-level cache (5 min); holds the manifest asset URL privately. */
let releaseCache: { at: number; info: ReleaseInfo | null; manifestAssetUrl: string | null } | null = null;

const fetchLatestRelease = async (): Promise<{ info: ReleaseInfo | null; manifestAssetUrl: string | null }> => {
  if (releaseCache && Date.now() - releaseCache.at < RELEASE_CACHE_MS) {
    return { info: releaseCache.info, manifestAssetUrl: releaseCache.manifestAssetUrl };
  }
  releaseCache = { at: Date.now(), info: null, manifestAssetUrl: null };
  try {
    const response = await fetch(RELEASE_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(RELEASE_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return { info: null, manifestAssetUrl: null };
    const payload = JSON.parse(await response.text()) as Record<string, unknown>;
    const tag = typeof payload.tag_name === 'string' ? payload.tag_name : null;
    const versionMatch = tag ? /^pack\/v(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)$/.exec(tag) : null;
    const assets = Array.isArray(payload.assets) ? payload.assets : [];
    const manifestAsset = assets.find((asset): asset is Record<string, unknown> =>
      !!asset && typeof asset === 'object' && (asset as Record<string, unknown>).name === 'pack-manifest.json');
    const assetUrl = manifestAsset && typeof manifestAsset.browser_download_url === 'string'
      ? manifestAsset.browser_download_url
      : null;
    if (!tag || !versionMatch || !assetUrl) return { info: null, manifestAssetUrl: null };
    const info: ReleaseInfo = {
      tag,
      version: versionMatch[1],
      url: typeof payload.html_url === 'string' ? payload.html_url : assetUrl,
      checkedAt: new Date().toISOString(),
    };
    releaseCache = { at: Date.now(), info, manifestAssetUrl: assetUrl };
    return { info, manifestAssetUrl: assetUrl };
  } catch {
    return { info: null, manifestAssetUrl: null };
  }
};

const STARTED_AT = new Date().toISOString();

type ChainEntry = {
  persona: string;
  default: string[] | null;
  tiers: Record<string, string[]> | null;
  overlays: Record<string, string[]> | null;
};

type AgentEntry = {
  id: string;
  file: string;
  model: string | null;
  /** Live-list availability of the agent's model (null when the list is unavailable). */
  modelAvailable: boolean | null;
  /** Info-level: the agent's model is documented among the rungs of its chains.json persona. */
  inReference: boolean;
  /** Characters of the prompt body (everything after the frontmatter closing `---`). */
  bodyLength: number;
  /** Approximation: the agent file was modified after chains.json was installed/updated. */
  customized: boolean;
  /** `pack-version:` frontmatter line of the agent file (null when absent). */
  agentPackVersion: string | null;
  /**
   * The agent's own doctrine changed (info: refresh via /update-pack). Since
   * pack/v1.3.0 the comparison is per agent: stamped `doctrine-sha256` vs the
   * bundled agents-digest.json entry; older installs/files fall back to the
   * whole-pack version comparison.
   */
  stale: boolean;
};

type ReferenceEntry = {
  kind: 'missing-agent' | 'custom-agent';
  agentId: string;
  detail: string;
};

/** A chains rung decorated with live-list availability (variant ignored). */
type ChainRungState = { ref: string; available: boolean | null };

type ChainEntryState = {
  persona: string;
  default: ChainRungState[] | null;
  tiers: Record<string, ChainRungState[]> | null;
  overlays: Record<string, ChainRungState[]> | null;
};

type ModelInfo = { providerID: string; modelID: string; name: string; variants: string[] };
type ChainsModelRef = { providerID: string; modelID: string };
type ModelCatalog = { source: 'opencode' | 'none'; fetchedAt: string; models: ModelInfo[] };
type ModelAvailability = {
  source: 'opencode' | 'none';
  fetchedAt: string | null;
  /** Distinct configured refs (agents + installed chain rungs) missing from the live list; null when unavailable. */
  unavailableConfiguredCount: number | null;
  /** The same refs, sorted, capped list is up to the panel; empty when the live list is unavailable. */
  unavailableConfiguredRefs: string[];
};

type StatePayload = {
  ok: true;
  projectDir: string;
  packInstalled: boolean;
  generator: string;
  chainsDoc: string | null;
  chains: ChainEntryState[];
  agents: AgentEntry[];
  reference: ReferenceEntry[];
  /** Live OpenCode model-list state for the panel's availability badges/picker. */
  modelAvailability: ModelAvailability;
  /** Version of the pack vendored into this extension (service/pack/pack.json). */
  bundledPackVersion: string | null;
  /** Version of the project's installed pack (.opencode/oh-my-openchamber/pack.json). */
  installedPackVersion: string | null;
  /** installedPackVersion is semver-older than bundledPackVersion. */
  packOutdated: boolean;
  /** Newest repo-1 release (5 min cache); null when unreachable/unparseable. */
  latestRelease: ReleaseInfo | null;
  /** installedPackVersion is semver-older than latestRelease.version. */
  releaseNewer: boolean;
  /** CodeGraph usability for this project: CLI on PATH and a `.codegraph/` index present. */
  codegraph: { cli: boolean; indexed: boolean };
};

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const send = (res: http.ServerResponse, status: number, body: unknown): void => {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(payload);
};

const fail = (res: http.ServerResponse, error: unknown): void => {
  const status = error instanceof HttpError ? error.status : 500;
  const message = error instanceof Error ? error.message : String(error);
  send(res, status, { ok: false, error: message });
};

/**
 * Absolute directory paths only — the panel passes project/pack locations as
 * plain paths, never relative shorthand. `realpath` doubles as the minimal
 * traversal guard: a path that does not resolve to an existing directory is
 * rejected instead of probed further.
 */
const absoluteDir = async (raw: unknown, field: string): Promise<string> => {
  if (typeof raw !== 'string' || !raw.trim()) throw new HttpError(400, `${field}: absolute path required`);
  const value = raw.trim();
  if (!value.startsWith('/') && !/^[A-Za-z]:[\\/]/.test(value)) {
    throw new HttpError(400, `${field}: not an absolute path`);
  }
  const resolved = path.resolve(value);
  try {
    return await fsp.realpath(resolved);
  } catch {
    throw new HttpError(400, `${field}: does not exist (${resolved})`);
  }
};

/**
 * A plain filename-safe id: letters/digits first, then word characters, dots
 * or dashes — no slashes, no `..`, so `<agentId>.md` can never escape the
 * agents directory.
 */
const AGENT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;

const agentIdOf = (raw: unknown, field = 'agentId'): string => {
  if (typeof raw !== 'string' || !AGENT_ID_RE.test(raw) || raw.includes('..')) {
    throw new HttpError(400, `${field}: must be a plain filename-safe id`);
  }
  return raw;
};

/** Provider/model with optional `#variant`, e.g. `opencode-go/glm-5.3-flash#high`. */
const MODEL_RE = /^[\w.-]+\/[\w.-]+(#\w+)?$/;

/** Semver-lite: numeric major.minor.patch prefix comparison; unparseable → not older. */
const semverParts = (value: string): number[] | null => {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(value.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
};

const isSemverOlder = (candidate: string, reference: string): boolean => {
  const left = semverParts(candidate);
  const right = semverParts(reference);
  if (!left || !right) return false;
  for (let i = 0; i < 3; i += 1) {
    if (left[i] !== right[i]) return left[i] < right[i];
  }
  return false;
};

/** Reads the vendored pack manifest; null version/ name when the payload is missing. */
const bundledPack = async (): Promise<{ name: string | null; version: string | null }> => {
  try {
    const parsed = JSON.parse(await fsp.readFile(path.join(BUNDLED_PACK_DIR, 'pack.json'), 'utf8')) as Record<string, unknown>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : null,
      version: typeof parsed.version === 'string' ? parsed.version : null,
    };
  } catch {
    return { name: null, version: null };
  }
};

/**
 * Reads the vendored per-agent doctrine digest (agents-digest.json, shipped
 * since pack/v1.3.0). Missing or unparseable — older bundled packs, runtime
 * pulls of older releases — degrades to null, which keeps the legacy
 * pack-version staleness comparison in place.
 */
const bundledAgentDigest = async (): Promise<Map<string, string> | null> => {
  try {
    const parsed = JSON.parse(await fsp.readFile(path.join(BUNDLED_PACK_DIR, 'agents-digest.json'), 'utf8')) as Record<string, unknown>;
    const agents = parsed.agents;
    if (typeof agents !== 'object' || agents === null) return null;
    const digest = new Map<string, string>();
    for (const [agentId, value] of Object.entries(agents as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim()) digest.set(agentId, value.trim());
    }
    return digest.size > 0 ? digest : null;
  } catch {
    return null;
  }
};

const readBody = (req: http.IncomingMessage): Promise<Record<string, unknown>> => new Promise((resolve, reject) => {
  let body = '';
  req.on('data', (chunk: Buffer) => {
    body += chunk.toString('utf8');
    if (body.length > REQUEST_BODY_LIMIT) reject(new HttpError(400, 'body-too-large'));
  });
  req.on('end', () => {
    try {
      const parsed = JSON.parse(body || '{}') as unknown;
      resolve(typeof parsed === 'object' && parsed !== null ? parsed as Record<string, unknown> : {});
    } catch {
      reject(new HttpError(400, 'invalid-json-body'));
    }
  });
  req.on('error', reject);
});

const isRungArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every((rung) => typeof rung === 'string');

/** Parses chains.json into the contract shape; any defect means "pack not installed". */
const parseChains = (raw: string): { doc: string | null; chains: ChainEntry[] } => {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const personasRaw = typeof parsed.personas === 'object' && parsed.personas !== null ? parsed.personas : {};
  const chains: ChainEntry[] = [];
  for (const [persona, specUnknown] of Object.entries(personasRaw)) {
    if (typeof specUnknown !== 'object' || specUnknown === null) continue;
    const spec = specUnknown as Record<string, unknown>;
    const tiersRaw = typeof spec.tiers === 'object' && spec.tiers !== null ? spec.tiers : null;
    const overlaysRaw = typeof spec.overlays === 'object' && spec.overlays !== null ? spec.overlays : null;
    const tiers = tiersRaw && Object.keys(tiersRaw).length > 0 ? tiersRaw as Record<string, string[]> : null;
    const overlays = overlaysRaw && Object.keys(overlaysRaw).length > 0 ? overlaysRaw as Record<string, string[]> : null;
    const fallback = isRungArray(spec.default) ? spec.default : null;
    if (!tiers && !overlays && !fallback) continue; // no chain — the generator skips this persona too
    chains.push({ persona, default: fallback, tiers, overlays });
  }
  return { doc: typeof parsed._doc === 'string' ? parsed._doc : null, chains };
};

type DerivedAgent = { agentId: string; model: string; persona: string };

/**
 * Same derivation as generate-agents.mjs: tiers beat overlays beat the bare
 * persona, and a persona without any chain produces no agent. The expected
 * model is the first rung of the resolved chain (variant chain if present,
 * else the persona default) — used only for the "not generated yet" hint and
 * the reference badge, never as an error.
 */
const deriveExpectedAgents = (chains: ChainEntry[]): DerivedAgent[] => {
  const expected: DerivedAgent[] = [];
  for (const chain of chains) {
    if (chain.tiers) {
      for (const [variant, rungs] of Object.entries(chain.tiers)) {
        if (isRungArray(rungs)) expected.push({ agentId: `${chain.persona}-${variant}`, model: rungs[0], persona: chain.persona });
      }
    } else if (chain.overlays) {
      for (const [variant, rungs] of Object.entries(chain.overlays)) {
        if (isRungArray(rungs)) expected.push({ agentId: `${chain.persona}-${variant}`, model: rungs[0], persona: chain.persona });
      }
    } else if (chain.default) {
      expected.push({ agentId: chain.persona, model: chain.default[0], persona: chain.persona });
    }
  }
  return expected;
};

/**
 * For every derivable agent: the union of all rungs of its chains.json persona
 * (default + tiers + overlays). `inReference` is true when the agent file's
 * current model appears in that set — the user may freely pick any documented
 * rung; models outside chains.json are allowed but flagged info-level.
 */
const buildReferenceIndex = (chains: ChainEntry[], expected: DerivedAgent[]): Map<string, Set<string>> => {
  const rungsByPersona = new Map<string, Set<string>>();
  for (const chain of chains) {
    const set = new Set<string>();
    for (const rung of chain.default ?? []) set.add(rung);
    for (const rungs of Object.values(chain.tiers ?? {})) for (const rung of rungs ?? []) set.add(rung);
    for (const rungs of Object.values(chain.overlays ?? {})) for (const rung of rungs ?? []) set.add(rung);
    rungsByPersona.set(chain.persona, set);
  }
  const index = new Map<string, Set<string>>();
  for (const agent of expected) {
    const rungs = rungsByPersona.get(agent.persona);
    if (rungs) index.set(agent.agentId, rungs);
  }
  return index;
};

/** Reads the `pack-version:` value from the frontmatter (null when absent). */
const parseAgentPackVersion = (parts: AgentFileParts): string | null => {
  for (const line of parts.head.slice(1)) {
    const match = /^pack-version:\s*(.+)$/.exec(line.trim());
    if (match) return match[1].trim() || null;
  }
  return null;
};

/** Reads the `doctrine-sha256:` value from the frontmatter (null when absent). */
const parseAgentDoctrineSha = (parts: AgentFileParts): string | null => {
  for (const line of parts.head.slice(1)) {
    const match = /^doctrine-sha256:\s*(.+)$/.exec(line.trim());
    if (match) return match[1].trim() || null;
  }
  return null;
};

type AgentFileParts = { head: string[]; modelIndex: number; body: string };
/**
 * Splits an agent file into frontmatter head lines and the prompt body while
 * preserving every original byte: lines keep their `\r` when the file uses
 * CRLF. `modelIndex` is the index of the `model:` line inside the frontmatter
 * (or -1). Files without a frontmatter split to `null`.
 */
const splitAgentFile = (markdown: string): AgentFileParts | null => {
  const lines = markdown.split('\n');
  if (lines[0]?.trim() !== '---') return null;
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (end === -1) return null;
  let modelIndex = -1;
  for (let i = 1; i < end; i += 1) {
    if (/^model:\s*(.+)$/.test(lines[i].trim())) {
      modelIndex = i;
      break;
    }
  }
  return { head: lines.slice(0, end + 1), modelIndex, body: lines.slice(end + 1).join('\n') };
};

/** Reads the `model:` value from the frontmatter; generated files quote it, hand-written ones may not. */
const parseAgentModel = (markdown: string): string | null => {
  const parts = splitAgentFile(markdown);
  if (!parts || parts.modelIndex === -1) return null;
  const match = /^model:\s*(.+)$/.exec(parts.head[parts.modelIndex].trim());
  if (!match) return null;
  let value = match[1].trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  return value || null;
};

type PackContext = {
  chains: ChainEntry[];
  chainsDoc: string | null;
  chainsMtimeMs: number;
  expected: Map<string, DerivedAgent>;
  referenceIndex: Map<string, Set<string>>;
};

/** Loads chains.json + derived reference data; null when the pack is not installed. */
const loadPackContext = async (projectDir: string): Promise<PackContext | null> => {
  const packDir = path.join(projectDir, '.opencode', 'oh-my-openchamber');
  let chains: ChainEntry[];
  let chainsDoc: string | null;
  try {
    const parsed = parseChains(await fsp.readFile(path.join(packDir, 'chains.json'), 'utf8'));
    chains = parsed.chains;
    chainsDoc = parsed.doc;
  } catch {
    return null; // missing or invalid chains.json → pack not installed
  }
  let chainsMtimeMs = 0;
  try {
    chainsMtimeMs = (await fsp.stat(path.join(packDir, 'chains.json'))).mtimeMs;
  } catch {
    // No mtime → the customized approximation reports false.
  }
  const expectedList = deriveExpectedAgents(chains);
  return {
    chains,
    chainsDoc,
    chainsMtimeMs,
    expected: new Map(expectedList.map((entry) => [entry.agentId, entry])),
    referenceIndex: buildReferenceIndex(chains, expectedList),
  };
};

const agentFileFor = (projectDir: string, agentId: string): string =>
  path.join(projectDir, '.opencode', 'agents', `${agentId}.md`);

const buildAgentEntry = async (
  projectDir: string,
  agentId: string,
  ctx: PackContext,
  bundledVersion: string | null,
  agentDigest: Map<string, string> | null,
): Promise<AgentEntry> => {
  const file = `${agentId}.md`;
  const entry: AgentEntry = {
    id: agentId,
    file,
    model: null,
    modelAvailable: null,
    inReference: false,
    bodyLength: 0,
    customized: false,
    agentPackVersion: null,
    stale: false,
  };
  let markdown: string | null = null;
  let mtimeMs = 0;
  try {
    const stat = await fsp.stat(agentFileFor(projectDir, agentId));
    mtimeMs = stat.mtimeMs;
    markdown = await fsp.readFile(agentFileFor(projectDir, agentId), 'utf8');
  } catch {
    return entry; // unreadable/missing file: neutral entry, surfaced as reference info elsewhere
  }
  const parts = splitAgentFile(markdown);
  entry.model = parts ? parseAgentModel(markdown) : null;
  let doctrineSha: string | null = null;
  if (parts) {
    entry.bodyLength = parts.body.replace(/^\n/, '').length;
    entry.agentPackVersion = parseAgentPackVersion(parts);
    doctrineSha = parseAgentDoctrineSha(parts);
  }
  entry.customized = mtimeMs > ctx.chainsMtimeMs;
  const rungs = ctx.referenceIndex.get(agentId);
  entry.inReference = rungs !== undefined && entry.model !== null && rungs.has(entry.model);
  const expectedDigest = agentDigest?.get(agentId) ?? null;
  // Per-agent contract (pack/v1.3.0): an agent is stale iff its own doctrine
  // changed. Without both sides — a pre-v1.3.0 file or an older bundled pack —
  // the whole-pack pack-version comparison applies exactly as before.
  if (bundledVersion === null) {
    entry.stale = false;
  } else if (doctrineSha !== null && expectedDigest !== null) {
    entry.stale = doctrineSha.toLowerCase() !== expectedDigest.toLowerCase();
  } else {
    entry.stale = entry.agentPackVersion !== null && entry.agentPackVersion !== bundledVersion;
  }
  return entry;
};

/** Project's pack manifest version; independent of chains.json validity. */
const installedPackVersionOf = async (projectDir: string): Promise<string | null> => {
  try {
    const parsed = JSON.parse(await fsp.readFile(path.join(projectDir, '.opencode', 'oh-my-openchamber', 'pack.json'), 'utf8')) as Record<string, unknown>;
    return typeof parsed.version === 'string' ? parsed.version : null;
  } catch {
    return null;
  }
};

const CODEGRAPH_PROBE_TIMEOUT_MS = 3000;

/**
 * `codegraph --version` probe. Spawn ENOENT (not installed) and non-zero exits
 * both mean "not usable"; on Windows the `.cmd` shim is tried once after ENOENT.
 * Never rejects — detection failures degrade to false.
 */
const probeCodegraphCli = (): Promise<boolean> =>
  new Promise((resolve) => {
    const attempt = (command: string, shell: boolean, retryShim: boolean): void => {
      try {
        execFile(command, ['--version'], { timeout: CODEGRAPH_PROBE_TIMEOUT_MS, windowsHide: true, shell }, (error) => {
          if (!error) {
            resolve(true);
            return;
          }
          if (retryShim && (error as NodeJS.ErrnoException).code === 'ENOENT') {
            attempt(`${command}.cmd`, process.platform === 'win32', false);
            return;
          }
          resolve(false);
        });
      } catch {
        resolve(false);
      }
    };
    attempt('codegraph', false, true);
  });

const isCodegraphIndexed = async (projectDir: string): Promise<boolean> => {
  try {
    return (await fsp.stat(path.join(projectDir, '.codegraph'))).isDirectory();
  } catch {
    return false;
  }
};

/** Fail-soft readiness pair for the panel hint; a detection error is "not available". */
const codegraphReadiness = async (projectDir: string): Promise<{ cli: boolean; indexed: boolean }> => {
  try {
    const [cli, indexed] = await Promise.all([probeCodegraphCli(), isCodegraphIndexed(projectDir)]);
    return { cli, indexed };
  } catch {
    return { cli: false, indexed: false };
  }
};

const OPENCODE_PROBE_TIMEOUT_MS = 3000;
const OPENCODE_API_TIMEOUT_MS = 15_000;
const MODEL_CACHE_MS = 60_000;

/**
 * `<command> --version` probe for the OpenCode CLI. ENOENT falls back to the
 * Windows `.cmd` shim once; any error means "not usable". Never rejects.
 */
const probeOpencodeBin = (command: string): Promise<boolean> =>
  new Promise((resolve) => {
    const attempt = (candidate: string, shell: boolean, retryShim: boolean): void => {
      try {
        execFile(candidate, ['--version'], { timeout: OPENCODE_PROBE_TIMEOUT_MS, windowsHide: true, shell }, (error) => {
          if (!error) {
            resolve(true);
            return;
          }
          if (retryShim && (error as NodeJS.ErrnoException).code === 'ENOENT') {
            attempt(`${candidate}.cmd`, process.platform === 'win32', false);
            return;
          }
          resolve(false);
        });
      } catch {
        resolve(false);
      }
    };
    attempt(command, false, true);
  });

/** OPENCODE_BIN (authoritative when set) → `opencode` on PATH → `~/.opencode/bin/opencode`; null when none responds. */
const resolveOpencodeBin = async (): Promise<string | null> => {
  const configured = process.env.OPENCODE_BIN?.trim();
  // An explicit override is authoritative: a broken path fails soft instead of
  // silently running a different binary than the user configured.
  const candidates = configured
    ? [configured]
    : ['opencode', path.join(os.homedir(), '.opencode', 'bin', 'opencode')];
  for (const candidate of candidates) {
    if (candidate && await probeOpencodeBin(candidate)) return candidate;
  }
  return null;
};

const readOpencodeModelApi = (bin: string): Promise<string> =>
  new Promise((resolve, reject) => {
    execFile(
      bin,
      ['api', 'get', '/api/model'],
      { timeout: OPENCODE_API_TIMEOUT_MS, windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout) => {
        if (error) reject(error);
        else resolve(String(stdout));
      },
    );
  });

/** `{ location, data: [...] }` → tool-capable chat models only, deduped, provider/model-sorted. */
const parseModelCatalog = (raw: string): ModelInfo[] => {
  const parsed = JSON.parse(raw) as unknown;
  const record = parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {};
  const data = Array.isArray(record.data) ? record.data : Array.isArray(parsed) ? parsed : [];
  const byKey = new Map<string, ModelInfo>();
  for (const entry of data) {
    if (!entry || typeof entry !== 'object') continue;
    const value = entry as Record<string, unknown>;
    // Persona subagents need tool support; a missing capabilities.tools is
    // treated as NOT available (false negatives beat wrong models).
    const capabilities = value.capabilities && typeof value.capabilities === 'object'
      ? value.capabilities as Record<string, unknown>
      : null;
    if (value.type !== 'chat' || capabilities?.tools !== true) continue;
    const providerID = typeof value.providerID === 'string' ? value.providerID.trim() : '';
    const modelID = typeof value.modelID === 'string' ? value.modelID.trim() : '';
    if (!providerID || !modelID) continue;
    const key = `${providerID}/${modelID}`;
    if (byKey.has(key)) continue;
    const variants = Array.isArray(value.variants)
      ? [...new Set(value.variants.flatMap((variant) => {
          if (!variant || typeof variant !== 'object') return [];
          const id = (variant as Record<string, unknown>).id;
          return typeof id === 'string' && id.trim() ? [id.trim()] : [];
        }))]
      : [];
    const name = typeof value.name === 'string' && value.name.trim() ? value.name.trim() : modelID;
    byKey.set(key, { providerID, modelID, name, variants });
  }
  return [...byKey.values()].sort((a, b) =>
    a.providerID.localeCompare(b.providerID) || a.modelID.localeCompare(b.modelID));
};

let modelCache: { at: number; value: ModelCatalog } | null = null;
let modelPending: Promise<ModelCatalog> | null = null;

/** CLI model list with a ~60 s cache; concurrent callers share one fetch. Never rejects. */
const fetchModelCatalog = async (): Promise<ModelCatalog> => {
  if (modelCache && Date.now() - modelCache.at < MODEL_CACHE_MS) return modelCache.value;
  if (modelPending) return modelPending;
  const pending = (async (): Promise<ModelCatalog> => {
    const fetchedAt = new Date().toISOString();
    try {
      const bin = await resolveOpencodeBin();
      if (!bin) return { source: 'none', fetchedAt, models: [] };
      const models = parseModelCatalog(await readOpencodeModelApi(bin));
      if (models.length === 0) return { source: 'none', fetchedAt, models: [] };
      return { source: 'opencode', fetchedAt, models };
    } catch {
      return { source: 'none', fetchedAt, models: [] };
    }
  })();
  modelPending = pending;
  try {
    const value = await pending;
    modelCache = { at: Date.now(), value };
    return value;
  } finally {
    if (modelPending === pending) modelPending = null;
  }
};

/** `provider/model#variant` → `provider/model`; availability ignores the variant. */
const availabilityKey = (ref: string): string => {
  const hash = ref.indexOf('#');
  return hash > 0 ? ref.slice(0, hash) : ref;
};

const availabilityIndex = (catalog: ModelCatalog): Set<string> | null =>
  catalog.source === 'opencode'
    ? new Set(catalog.models.map((model) => `${model.providerID}/${model.modelID}`))
    : null;

const rungAvailability = (index: Set<string> | null, ref: string): boolean | null =>
  index === null ? null : index.has(availabilityKey(ref));

const collectChainsModels = (chains: ChainEntry[]): ChainsModelRef[] => {
  const refs = new Map<string, ChainsModelRef>();
  const add = (ref: unknown): void => {
    if (typeof ref !== 'string') return;
    const base = availabilityKey(ref);
    const slash = base.indexOf('/');
    if (slash <= 0 || slash === base.length - 1) return;
    refs.set(base, { providerID: base.slice(0, slash), modelID: base.slice(slash + 1) });
  };
  for (const chain of chains) {
    for (const ref of chain.default ?? []) add(ref);
    for (const rungs of Object.values(chain.tiers ?? {})) for (const ref of rungs ?? []) add(ref);
    for (const rungs of Object.values(chain.overlays ?? {})) for (const ref of rungs ?? []) add(ref);
  }
  return [...refs.values()].sort((a, b) =>
    a.providerID.localeCompare(b.providerID) || a.modelID.localeCompare(b.modelID));
};

/** Configured refs from the installed chains.json (+ the bundled one) for the picker fallback. */
const chainsModelsFor = async (projectDir: string | null): Promise<ChainsModelRef[]> => {
  const chains: ChainEntry[] = [];
  if (projectDir) {
    try {
      const parsed = parseChains(await fsp.readFile(path.join(projectDir, '.opencode', 'oh-my-openchamber', 'chains.json'), 'utf8'));
      chains.push(...parsed.chains);
    } catch {
      // not installed
    }
  }
  try {
    chains.push(...parseChains(await fsp.readFile(path.join(BUNDLED_PACK_DIR, 'chains.json'), 'utf8')).chains);
  } catch {
    // bundled chains unreadable — the installed set still counts
  }
  return collectChainsModels(chains);
};

const decorateChains = (chains: ChainEntry[], available: Set<string> | null): ChainEntryState[] => {
  const decorate = (rungs: string[] | null | undefined): ChainRungState[] | null =>
    Array.isArray(rungs) ? rungs.map((ref) => ({ ref, available: rungAvailability(available, ref) })) : null;
  return chains.map((chain) => ({
    persona: chain.persona,
    default: decorate(chain.default),
    tiers: chain.tiers
      ? Object.fromEntries(Object.entries(chain.tiers).map(([key, rungs]) => [key, decorate(rungs) ?? []]))
      : null,
    overlays: chain.overlays
      ? Object.fromEntries(Object.entries(chain.overlays).map(([key, rungs]) => [key, decorate(rungs) ?? []]))
      : null,
  }));
};

/** Distinct configured refs (agent models + installed chain rungs) absent from the live list. */
const unavailableConfiguredRefs = (
  available: Set<string> | null,
  agents: AgentEntry[],
  chains: ChainEntry[],
): string[] | null => {
  if (available === null) return null;
  const refs = new Set<string>();
  for (const agent of agents) if (agent.model) refs.add(availabilityKey(agent.model));
  for (const ref of collectChainsModels(chains).map((model) => `${model.providerID}/${model.modelID}`)) refs.add(ref);
  return [...refs].filter((ref) => !available.has(ref)).sort();
};

const buildState = async (projectDir: string): Promise<StatePayload> => {
  const bundled = await bundledPack();
  const agentDigest = await bundledAgentDigest();
  const installedPackVersion = await installedPackVersionOf(projectDir);
  const { info: latestRelease } = await fetchLatestRelease();
  const ctx = await loadPackContext(projectDir);
  const codegraph = await codegraphReadiness(projectDir);
  const catalog = await fetchModelCatalog(); // cached; never spawns on every /state
  const available = availabilityIndex(catalog);
  const payload: StatePayload = {
    ok: true,
    projectDir,
    packInstalled: false,
    generator: path.join(projectDir, '.opencode', 'oh-my-openchamber', 'generate-agents.mjs'),
    chainsDoc: null,
    chains: [],
    agents: [],
    reference: [],
    modelAvailability: {
      source: catalog.source,
      fetchedAt: catalog.fetchedAt,
      unavailableConfiguredCount: available === null ? null : 0,
      unavailableConfiguredRefs: [],
    },
    bundledPackVersion: bundled.version,
    installedPackVersion,
    packOutdated: installedPackVersion !== null
      && bundled.version !== null
      && isSemverOlder(installedPackVersion, bundled.version),
    latestRelease,
    releaseNewer: installedPackVersion !== null
      && latestRelease !== null
      && isSemverOlder(installedPackVersion, latestRelease.version),
    codegraph,
  };
  if (!ctx) return payload;
  payload.packInstalled = true;
  payload.chains = decorateChains(ctx.chains, available);
  payload.chainsDoc = ctx.chainsDoc;

  const agentsDir = path.join(projectDir, '.opencode', 'agents');
  let files: string[] = [];
  try {
    files = (await fsp.readdir(agentsDir)).filter((name) => name.endsWith('.md')).sort();
  } catch {
    // No agents directory yet: every expected agent is simply "not generated yet".
  }

  const agents: AgentEntry[] = [];
  for (const file of files) {
    const id = file.slice(0, -3);
    agents.push(await buildAgentEntry(projectDir, id, ctx, bundled.version, agentDigest));
  }
  for (const agent of agents) {
    agent.modelAvailable = agent.model ? rungAvailability(available, agent.model) : null;
  }
  payload.agents = agents;
  const unavailableRefs = unavailableConfiguredRefs(available, agents, ctx.chains);
  payload.modelAvailability.unavailableConfiguredCount = unavailableRefs === null ? null : unavailableRefs.length;
  payload.modelAvailability.unavailableConfiguredRefs = unavailableRefs ?? [];

  // chains.json is documentation, not a constraint — only info-level hints here.
  const reference: ReferenceEntry[] = [];
  const presentIds = new Set(agents.map((agent) => agent.id));
  for (const agentId of ctx.expected.keys()) {
    if (!presentIds.has(agentId)) {
      reference.push({ kind: 'missing-agent', agentId, detail: 'erwarteter Persona-Agent noch nicht erzeugt' });
    }
  }
  for (const agent of agents) {
    if (agent.id === 'conductor') continue; // host-managed, never reported as custom
    if (!ctx.expected.has(agent.id)) {
      reference.push({ kind: 'custom-agent', agentId: agent.id, detail: 'nicht aus chains.json ableitbar (eigener Agent)' });
    }
  }
  payload.reference = reference;
  return payload;
};

/**
 * Rewrites ONLY the model value inside the frontmatter, byte-preserving
 * everything else (indentation, quoting of neighbours, CRLF, body). The new
 * value is written quoted, like the generator does. When the frontmatter has
 * no `model:` line, one is inserted right after the opening `---`; a file
 * without frontmatter is rejected.
 */
const applyAgentModel = (markdown: string, model: string): string => {
  const lines = markdown.split('\n');
  if (lines[0]?.trim() !== '---') throw new HttpError(400, 'agent file has no frontmatter');
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (end === -1) throw new HttpError(400, 'agent file frontmatter is not closed');
  const eol = lines[0].endsWith('\r') ? '\r\n' : '\n';
  for (let i = 1; i < end; i += 1) {
    const match = /^(\s*)model:/.exec(lines[i]);
    if (!match) continue;
    lines[i] = `${match[1]}model: "${model}"${lines[i].endsWith('\r') ? '\r' : ''}`;
    return lines.join('\n');
  }
  lines.splice(1, 0, `model: "${model}"`);
  return lines.join('\n');
};

/**
 * Replaces everything after the frontmatter closing `---` with the given body
 * (leading newlines trimmed, trailing newline ensured). The frontmatter —
 * description/mode/model/permissions — is NOT editable through this path.
 */
const applyAgentBody = (markdown: string, body: string): string => {
  const lines = markdown.split('\n');
  if (lines[0]?.trim() !== '---') throw new HttpError(400, 'agent file has no frontmatter');
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (end === -1) throw new HttpError(400, 'agent file frontmatter is not closed');
  const head = lines.slice(0, end + 1).join('\n');
  const clean = body.replace(/^\n/, '');
  return `${head}\n${clean}${clean.endsWith('\n') ? '' : '\n'}`;
};

const runGenerator = (generator: string, projectDir: string, refresh = false): Promise<{ stdout: string; stderr: string; code: number | null }> =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      refresh ? [generator, projectDir, '--refresh'] : [generator, projectDir],
      { timeout: GENERATE_TIMEOUT_MS, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const code = (error as (NodeJS.ErrnoException & { code?: number }) & { killed?: boolean })?.code ?? (error ? null : 0);
        resolve({ stdout: String(stdout), stderr: String(stderr), code: typeof code === 'number' ? code : null });
      },
    );
  });

/**
 * Copies the bundled pack resources into the project — the shared workhorse of
 * /activate (install) and /update-pack. chains.json is per-project
 * configuration and is only ever created when missing, never overwritten;
 * agent files are never touched here (self-managed, only refreshAgents).
 */
const copyPackResources = async (projectDir: string): Promise<string[]> => {
  const packDir = path.join(projectDir, '.opencode', 'oh-my-openchamber');
  await fsp.mkdir(packDir, { recursive: true });
  const steps: string[] = [];
  for (const dir of ['personas', 'protocols', 'templates']) {
    await fsp.cp(path.join(BUNDLED_PACK_DIR, dir), path.join(packDir, dir), { recursive: true, force: true });
    steps.push(`${dir}/ aktualisiert`);
  }
  await fsp.cp(
    path.join(BUNDLED_PACK_DIR, 'skills', 'model-chains'),
    path.join(projectDir, '.opencode', 'skills', 'model-chains'),
    { recursive: true, force: true },
  );
  steps.push('skills/model-chains/ aktualisiert');
  // Shipped since pack/v1.2.0; the bundled copy may be older — copy only if present.
  try {
    await fsp.cp(
      path.join(BUNDLED_PACK_DIR, 'skills', 'codegraph'),
      path.join(projectDir, '.opencode', 'skills', 'codegraph'),
      { recursive: true, force: true },
    );
    steps.push('skills/codegraph/ aktualisiert');
  } catch {
    // bundled pack predates pack/v1.2.0 — no codegraph skill shipped yet
  }
  for (const file of ['routes.md', 'generate-agents.mjs', 'pack.json', 'agents-digest.json']) {
    try {
      await fsp.copyFile(path.join(BUNDLED_PACK_DIR, file), path.join(packDir, file));
      steps.push(`${file} aktualisiert`);
    } catch (error) {
      // Shipped since pack/v1.3.0; an older bundled copy simply lacks it.
      if (file !== 'agents-digest.json') throw error;
    }
  }
  const chainsTarget = path.join(packDir, 'chains.json');
  try {
    await fsp.access(chainsTarget);
    steps.push('chains.json beibehalten (Projekt-Konfiguration)');
  } catch {
    await fsp.copyFile(path.join(BUNDLED_PACK_DIR, 'chains.json'), chainsTarget);
    steps.push('chains.json neu erstellt');
  }
  return steps;
};

/** Typed failure for unparseable chains input; the update path catches it and fails soft. */
class ChainsMergeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChainsMergeError';
  }
}

const parseChainsObject = (raw: string, label: string): Record<string, unknown> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ChainsMergeError(`${label} is not valid JSON`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ChainsMergeError(`${label} is not a JSON object`);
  }
  return parsed as Record<string, unknown>;
};

const personasObject = (obj: Record<string, unknown>): Record<string, unknown> => {
  const personas = obj.personas;
  if (personas === undefined || personas === null) return {};
  if (typeof personas !== 'object' || Array.isArray(personas)) {
    throw new ChainsMergeError('chains.json "personas" is not an object');
  }
  return personas as Record<string, unknown>;
};

const personaSpec = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;

/** A tiers/overlays group; null when absent or malformed (treated as no group). */
const chainGroup = (spec: Record<string, unknown>, field: 'tiers' | 'overlays'): Record<string, unknown> | null => {
  const value = spec[field];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
};

const tokenizeMergeChange = (added: string[], removed: string[]): string => {
  const tokens = [...added.map((name) => `+${name}`), ...removed.map((name) => `−${name}`)];
  const capped = tokens.length > 6 ? [...tokens.slice(0, 6), '…'] : tokens;
  return `chains.json: Struktur gemergt (${capped.join(', ')})`;
};

/**
 * Additive structural merge of chains.json: the pack owns the STRUCTURE
 * (personas, tiers, overlays), the project owns the MODEL VALUES.
 *
 * - `_doc` and every persona/group key come from the bundled pack; a persona
 *   or group key the pack no longer ships is dropped.
 * - For a key that survives, the installed rung array is kept verbatim (the
 *   user's model choice); only a key the installed file lacks gets the bundled
 *   default rung.
 * - `conductor` is the project's value when present, else the bundled one.
 * Returns null when the structure did not change (caller skips the write);
 * throws ChainsMergeError on unparseable input (caller fails soft).
 */
const mergeChainsStructure = (bundledRaw: string, installedRaw: string): { merged: string; added: string[]; removed: string[] } | null => {
  const bundledObj = parseChainsObject(bundledRaw, 'bundled chains.json');
  const installedObj = parseChainsObject(installedRaw, 'installed chains.json');
  const bundledPersonas = personasObject(bundledObj);
  const installedPersonas = personasObject(installedObj);

  const added: string[] = [];
  const removed: string[] = [];

  const mergedObj: Record<string, unknown> = {};
  if (bundledObj._doc !== undefined) mergedObj._doc = bundledObj._doc;
  if (isRungArray(installedObj.conductor)) mergedObj.conductor = installedObj.conductor;
  else if (isRungArray(bundledObj.conductor)) mergedObj.conductor = bundledObj.conductor;

  const mergedPersonas: Record<string, unknown> = {};
  for (const [persona, bundledSpecUnknown] of Object.entries(bundledPersonas)) {
    const bundledSpec = personaSpec(bundledSpecUnknown);
    if (!bundledSpec) continue;
    const installedSpec = personaSpec(installedPersonas[persona]) ?? {};
    const isNewPersona = !(persona in installedPersonas);

    const entry: Record<string, unknown> = {};

    // default: installed value, else bundled — but only when bundled has one.
    if (isRungArray(installedSpec.default)) entry.default = installedSpec.default;
    else if (isRungArray(bundledSpec.default)) entry.default = bundledSpec.default;

    for (const field of ['tiers', 'overlays'] as const) {
      const bundledGroup = chainGroup(bundledSpec, field);
      const installedGroup = chainGroup(installedSpec, field);
      if (bundledGroup) {
        const outGroup: Record<string, string[]> = {};
        for (const [key, bundledRungs] of Object.entries(bundledGroup)) {
          const installedRungs = installedGroup?.[key];
          const rungs = isRungArray(installedRungs) ? installedRungs : isRungArray(bundledRungs) ? bundledRungs : null;
          if (!rungs) continue;
          outGroup[key] = rungs;
          if (!installedGroup || !(key in installedGroup)) added.push(`${persona}.${key}`);
        }
        if (Object.keys(outGroup).length > 0) entry[field] = outGroup;
        // keys the pack dropped in this group
        if (installedGroup) {
          for (const key of Object.keys(installedGroup)) {
            if (!(key in bundledGroup)) removed.push(`${persona}-${key}`);
          }
        }
      } else if (installedGroup) {
        // group absent in the pack → omitted, its keys are dropped
        for (const key of Object.keys(installedGroup)) removed.push(`${persona}-${key}`);
      }
    }

    if (entry.default === undefined && entry.tiers === undefined && entry.overlays === undefined) continue;
    mergedPersonas[persona] = entry;
    if (isNewPersona) added.push(persona);
  }

  for (const persona of Object.keys(installedPersonas)) {
    if (!(persona in bundledPersonas)) removed.push(persona);
  }

  mergedObj.personas = mergedPersonas;
  if (added.length === 0 && removed.length === 0) return null;
  return { merged: `${JSON.stringify(mergedObj, null, 2)}\n`, added, removed };
};

/** Top-level agent file stems only — the cleanup never descends into subdirectories. */
const AGENT_FILE_STEM_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;

/**
 * Structural chains merge + obsolete-agent cleanup, the shared middle step of
 * /update-pack (bundled and release). Runs BEFORE the generator refresh:
 * agents introduced by the pack must already be expected when pruning, and the
 * refresh afterwards creates their files. Fails soft — a missing or invalid
 * chains.json skips merge/prune and never blocks the doctrine update.
 */
const mergeChainsAndPruneAgents = async (projectDir: string): Promise<string[]> => {
  const steps: string[] = [];
  const packDir = path.join(projectDir, '.opencode', 'oh-my-openchamber');
  const installedPath = path.join(packDir, 'chains.json');

  let installedRaw: string;
  try {
    installedRaw = await fsp.readFile(installedPath, 'utf8');
  } catch {
    return ['chains.json: Merge übersprungen (nicht installiert)'];
  }
  let bundledRaw: string;
  try {
    bundledRaw = await fsp.readFile(path.join(BUNDLED_PACK_DIR, 'chains.json'), 'utf8');
  } catch {
    return ['chains.json: Merge übersprungen (bundled chains.json fehlt)'];
  }

  let effectiveRaw = installedRaw;
  try {
    const result = mergeChainsStructure(bundledRaw, installedRaw);
    if (result) {
      await fsp.writeFile(installedPath, result.merged, 'utf8');
      steps.push(tokenizeMergeChange(result.added, result.removed));
      effectiveRaw = result.merged;
    } else {
      steps.push('chains.json: Struktur unverändert');
    }
  } catch (error) {
    // Fail soft: an unparseable installed/bundled chains.json must not abort
    // the doctrine update; skip both merge and prune (expected set unknown).
    const reason = error instanceof ChainsMergeError ? error.message : 'unlesbar';
    return [`chains.json: Merge übersprungen (${reason})`];
  }

  let expected: Set<string>;
  try {
    expected = new Set(deriveExpectedAgents(parseChains(effectiveRaw).chains).map((entry) => entry.agentId));
  } catch {
    return [...steps, 'Obsolete Agentendateien: Prüfung übersprungen (chains.json unlesbar)'];
  }

  const agentsDir = path.join(projectDir, '.opencode', 'agents');
  let entries: import('node:fs').Dirent[];
  try {
    entries = await fsp.readdir(agentsDir, { withFileTypes: true });
  } catch {
    return [...steps, 'keine obsoleten Agentendateien'];
  }
  const obsolete: string[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    const stem = entry.name.slice(0, -3);
    if (stem === 'conductor' || !AGENT_FILE_STEM_RE.test(stem)) continue;
    if (!expected.has(stem)) obsolete.push(entry.name);
  }
  obsolete.sort();
  for (const file of obsolete) {
    await fsp.rm(path.join(agentsDir, file), { force: true });
  }
  steps.push(obsolete.length > 0
    ? `Obsolete Agentendateien entfernt: ${obsolete.join(', ')}`
    : 'keine obsoleten Agentendateien');
  return steps;
};

/**
 * First-install conductor.md (mirrors the pack's install.mjs): copy only when
 * missing, add the pack-version line, pin the model to the project's fresh
 * chains.json top-level `conductor` rung.
 */
const installConductor = async (projectDir: string, packVersion: string | null): Promise<string[]> => {
  const agentsDir = path.join(projectDir, '.opencode', 'agents');
  const dst = path.join(agentsDir, 'conductor.md');
  try {
    await fsp.access(dst);
    return ['conductor.md beibehalten (selbst verwaltet)'];
  } catch {
    // create below
  }
  await fsp.mkdir(agentsDir, { recursive: true });
  let md = await fsp.readFile(path.join(BUNDLED_PACK_DIR, 'conductor.md'), 'utf8');
  if (packVersion) md = md.replace(/^---\n/, `---\npack-version: ${packVersion}\n`);
  let pinned: string | null = null;
  try {
    const chains = JSON.parse(await fsp.readFile(path.join(projectDir, '.opencode', 'oh-my-openchamber', 'chains.json'), 'utf8')) as Record<string, unknown>;
    const rung = Array.isArray(chains.conductor) ? chains.conductor[0] : null;
    if (typeof rung === 'string' && MODEL_RE.test(rung)) pinned = rung;
  } catch {
    // chains.json missing/unparsable in a partially installed project: leave unpinned
  }
  if (pinned) {
    const headEnd = md.indexOf('\n---', 4);
    const head = md.slice(0, headEnd < 0 ? undefined : headEnd);
    if (/^model:\s*\S/m.test(head)) md = md.replace(/^model:\s*\S.*$/m, `model: ${pinned}`);
    else md = md.replace(/^---\n/, `---\nmodel: ${pinned}\n`);
  }
  await fsp.writeFile(dst, md, 'utf8');
  return [pinned ? `conductor.md erstellt (Modell gepinnt: ${pinned})` : 'conductor.md erstellt (keine Rung — Modell offen)'];
};

/**
 * Update-merge for an existing conductor.md: the project frontmatter is kept
 * (only the pack-version line is added/updated), everything after the
 * frontmatter close is replaced with the bundled conductor body. Files without
 * frontmatter are skipped with a warning — never guessed at.
 */
const mergeConductor = async (projectDir: string, packVersion: string | null, sourceConductor: string): Promise<string[]> => {
  const dst = path.join(projectDir, '.opencode', 'agents', 'conductor.md');
  let markdown: string;
  try {
    markdown = await fsp.readFile(dst, 'utf8');
  } catch {
    return ['conductor.md nicht vorhanden — übersprungen'];
  }
  const lines = markdown.split('\n');
  if (lines[0]?.trim() !== '---') return ['conductor.md hat kein Frontmatter — übersprungen (nicht überschrieben)'];
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (end === -1) return ['conductor.md Frontmatter nicht geschlossen — übersprungen'];
  const frontmatter = lines.slice(1, end).filter((line) => !/^pack-version:\s*/.test(line.trim()));
  if (packVersion) frontmatter.push(`pack-version: ${packVersion}`);
  const sourceParts = splitAgentFile(sourceConductor);
  const body = (sourceParts ? sourceParts.body.replace(/^\n/, '') : sourceConductor);
  const next = ['---', ...frontmatter, '---', '', body.endsWith('\n') ? body : `${body}\n`].join('\n');
  await fsp.writeFile(dst, next, 'utf8');
  return [packVersion
    ? `conductor.md aktualisiert (Frontmatter beibehalten, pack-version → ${packVersion})`
    : 'conductor.md aktualisiert (Frontmatter beibehalten)'];
};

/** Bundled conductor content for the merge step. */
const bundledConductor = async (): Promise<string> => fsp.readFile(path.join(BUNDLED_PACK_DIR, 'conductor.md'), 'utf8');

const handleState = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  send(res, 200, await buildState(projectDir));
};

/** Live model catalog for the panel picker; chainsModels keeps configured refs visible offline. */
const handleModels = async (res: http.ServerResponse, projectDir: string | null): Promise<void> => {
  const catalog = await fetchModelCatalog();
  send(res, 200, {
    ok: true,
    source: catalog.source,
    fetchedAt: catalog.fetchedAt,
    models: catalog.models,
    chainsModels: await chainsModelsFor(projectDir),
  });
};

const handleRegenerate = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  const generator = path.join(projectDir, '.opencode', 'oh-my-openchamber', 'generate-agents.mjs');
  let output: { stdout: string; stderr: string; code: number | null };
  try {
    output = await runGenerator(generator, projectDir);
  } catch (error) {
    send(res, 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      output: { stdout: '', stderr: '', code: null },
    });
    return;
  }
  if (output.code !== 0) {
    send(res, 500, {
      ok: false,
      error: `generate-agents exited with code ${output.code}`,
      output,
    });
    return;
  }
  send(res, 200, { ...(await buildState(projectDir)), output });
};

/**
 * Runs the /activate install flow into `projectDir` and sends the response.
 * Shared by /activate and /fresh-install (the latter prepends its destructive
 * reset steps): pack resources (chains.json only when missing), the plain
 * generator run (creates missing agent files only), then first-install
 * conductor.md.
 */
const activateIntoProject = async (res: http.ServerResponse, projectDir: string, leadingSteps: string[] = []): Promise<void> => {
  const bundled = await bundledPack();
  if (!bundled.version) {
    throw new HttpError(500, `no bundled pack payload (${BUNDLED_PACK_DIR}pack.json missing)`);
  }
  const steps = [...leadingSteps, ...await copyPackResources(projectDir)];
  const generator = path.join(projectDir, '.opencode', 'oh-my-openchamber', 'generate-agents.mjs');
  let generated: { stdout: string; stderr: string; code: number | null };
  try {
    generated = await runGenerator(generator, projectDir);
  } catch (error) {
    send(res, 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      output: { steps, stdout: '', stderr: '', code: null },
    });
    return;
  }
  if (generated.code !== 0) {
    send(res, 500, {
      ok: false,
      error: `generate-agents exited with code ${generated.code}`,
      output: { steps, ...generated },
    });
    return;
  }
  const conductorSteps = await installConductor(projectDir, bundled.version);
  send(res, 200, {
    ...(await buildState(projectDir)),
    output: { steps: [...steps, ...conductorSteps], ...generated },
  });
};

/**
 * Installs the vendored pack into a project. Idempotent: a second run changes
 * nothing that /state reports.
 */
const handleActivate = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  await activateIntoProject(res, projectDir);
};

/**
 * Destructive removal shared by fresh-install (reset before reinstall) and
 * deactivate (no reinstall): the pack directory, the pack-owned skills and
 * every top-level agent file (conductor.md included) are deleted. Models and
 * `<!-- custom:begin -->` blocks are intentionally lost; user skills stay.
 */
type RemovePackOptions = {
  /** Appended to the agent-file step, e.g. " (inkl. conductor.md)". */
  agentSuffix?: string;
  /** Step shown instead of the pack-dir step when the pack was not installed. */
  uninstalledMessage?: string;
};

const removePackFromProject = async (
  projectDir: string,
  stepPrefix: string,
  options: RemovePackOptions = {},
): Promise<string[]> => {
  const steps: string[] = [];
  const packDir = path.join(projectDir, '.opencode', 'oh-my-openchamber');
  let packExisted = true;
  try {
    await fsp.access(packDir);
  } catch {
    packExisted = false;
  }
  await fsp.rm(packDir, { recursive: true, force: true });
  steps.push(packExisted || !options.uninstalledMessage
    ? `${stepPrefix}: Pack-Verzeichnis entfernt`
    : options.uninstalledMessage);
  for (const skill of ['model-chains', 'codegraph']) {
    await fsp.rm(path.join(projectDir, '.opencode', 'skills', skill), { recursive: true, force: true });
  }
  steps.push(`${stepPrefix}: pack-eigene Skills entfernt`);
  const agentsDir = path.join(projectDir, '.opencode', 'agents');
  let removed = 0;
  try {
    const entries = await fsp.readdir(agentsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
      const stem = entry.name.slice(0, -3);
      if (!AGENT_FILE_STEM_RE.test(stem)) continue;
      await fsp.rm(path.join(agentsDir, entry.name), { force: true });
      removed += 1;
    }
  } catch {
    // No agents directory yet — nothing to delete.
  }
  steps.push(`${stepPrefix}: ${removed} Agentendateien entfernt${options.agentSuffix ?? ''}`);
  return steps;
};

/** Full reset, then the exact /activate flow from the bundled pack. */
const handleFreshInstall = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  const resetSteps = await removePackFromProject(projectDir, 'Fresh-Install');
  await activateIntoProject(res, projectDir, resetSteps);
};

/**
 * Destructive removal without reinstall: reuses the fresh-install reset and
 * returns the post-removal state (buildState degrades to packInstalled:false).
 * Fail-soft when the pack was never installed.
 */
const handleDeactivate = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  const steps = await removePackFromProject(projectDir, 'Deaktiviert', {
    agentSuffix: ' (inkl. conductor.md)',
    uninstalledMessage: 'Pack war nicht aktiviert — Agentendateien aufgeräumt',
  });
  send(res, 200, { ...(await buildState(projectDir)), output: { steps } });
};

/**
 * Updates the installed pack: overwrite pack resources (never chains.json,
 * never agent files), refresh agent doctrine bodies via `generate-agents.mjs
 * --refresh` (frontmatter + custom blocks preserved), then merge the bundled
 * conductor body into the project's conductor.md. Explicit user action only.
 * source:"release" pulls the newest repo-1 release instead of the bundled
 * payload (manifest-verified fetch; offline-safe bundled path unchanged).
 */
type ReleaseManifest = { name: string; version: string; files: { path: string; sha256: string }[] };

/** Manifest asset of the releases/latest payload; parse defects → null. */
const fetchReleaseManifest = async (assetUrl: string): Promise<ReleaseManifest | null> => {
  try {
    const response = await fetch(assetUrl, { signal: AbortSignal.timeout(RELEASE_FETCH_TIMEOUT_MS) });
    if (!response.ok) return null;
    const parsed = JSON.parse(await response.text()) as Record<string, unknown>;
    const name = typeof parsed.name === 'string' ? parsed.name : null;
    const version = typeof parsed.version === 'string' && /^\d+\.\d+\.\d+/.test(parsed.version) ? parsed.version : null;
    const files = Array.isArray(parsed.files)
      ? (parsed.files as unknown[]).filter((entry): entry is { path: string; sha256: string } => {
          if (!entry || typeof entry !== 'object') return false;
          const candidate = entry as Record<string, unknown>;
          if (typeof candidate.path !== 'string' || typeof candidate.sha256 !== 'string') return false;
          return /^[a-fA-F0-9]{64}$/.test(candidate.sha256) && RELEASE_PATH_RE.test(candidate.path);
        })
      : [];
    if (!name || !version || files.length === 0) return null;
    return { name, version, files };
  } catch {
    return null;
  }
};

/** Manifest paths must stay inside the project's .opencode tree — no traversal. */
const RELEASE_PATH_RE = /^[A-Za-z0-9][\w./-]*$/;

const manifestPathSafe = (rel: string): boolean =>
  RELEASE_PATH_RE.test(rel) && !rel.includes('..') && !rel.startsWith('/') && rel !== 'agents/conductor.md';

/**
 * Fetches every manifest file from raw.githubusercontent.com at the release
 * tag and verifies each sha256 BEFORE anything is applied — everything is
 * staged in memory; a single mismatch aborts the whole update.
 */
const stageReleaseFiles = async (tag: string, files: { path: string; sha256: string }[]): Promise<Map<string, Buffer>> => {
  const staged = new Map<string, Buffer>();
  const mismatches: string[] = [];
  for (const file of files) {
    if (!manifestPathSafe(file.path)) {
      mismatches.push(file.path);
      continue;
    }
    const response = await fetch(`${RELEASE_RAW_BASE}${tag}/${file.path}`, {
      signal: AbortSignal.timeout(RELEASE_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new HttpError(502, `release fetch failed for ${file.path} (HTTP ${response.status})`);
    }
    const content = Buffer.from(await response.arrayBuffer());
    const actual = crypto.createHash('sha256').update(content).digest('hex');
    if (actual !== file.sha256.toLowerCase()) {
      mismatches.push(file.path);
      continue;
    }
    staged.set(file.path, content);
  }
  if (mismatches.length > 0) {
    throw new HttpError(502, `sha256 mismatch for ${mismatches.length} file(s) — update aborted: ${mismatches.slice(0, 5).join(', ')}`);
  }
  return staged;
};

/**
 * Applies verified release files with the SAME merge rules as the bundled
 * path: pack resources overwritten, chains.json only when missing, agent
 * files never (they are refreshed separately via generate-agents.mjs
 * --refresh, which must already have been written by this step).
 */
const applyStagedPack = async (projectDir: string, staged: Map<string, Buffer>): Promise<string[]> => {
  const packDir = path.join(projectDir, '.opencode', 'oh-my-openchamber');
  await fsp.mkdir(packDir, { recursive: true });
  const steps: string[] = [];
  for (const [rel, content] of staged) {
    const target = rel.startsWith('skills/')
      ? path.join(projectDir, '.opencode', rel)
      : path.join(packDir, rel);
    if (rel === 'chains.json') {
      try {
        await fsp.access(target);
        steps.push('chains.json beibehalten (Projekt-Konfiguration)');
        continue;
      } catch {
        // create below — first install case
      }
    }
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.writeFile(target, content);
    steps.push(`${rel} aktualisiert`);
  }
  return steps;
};

/** release-pull update: manifest-verified fetch of the newest repo-1 release. */
const handleReleaseUpdatePack = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  try {
    await fsp.access(path.join(projectDir, '.opencode', 'oh-my-openchamber', 'pack.json'));
  } catch {
    throw new HttpError(400, 'pack not installed in this project — use POST /activate first');
  }
  const installedPackVersion = await installedPackVersionOf(projectDir);
  const { info: release, manifestAssetUrl } = await fetchLatestRelease();
  if (!release || !manifestAssetUrl) {
    throw new HttpError(502, 'release check failed (api.github.com unreachable or no pack-manifest.json asset) — the bundled path is available offline');
  }
  const manifest = await fetchReleaseManifest(manifestAssetUrl);
  if (!manifest) {
    throw new HttpError(502, 'pack-manifest.json could not be fetched/parsed — the bundled path is available offline');
  }
  if (installedPackVersion !== null && !isSemverOlder(installedPackVersion, manifest.version)) {
    throw new HttpError(400, `release ${manifest.version} is not newer than the installed pack (${installedPackVersion})`);
  }
  const staged = await stageReleaseFiles(release.tag, manifest.files);
  const steps = await applyStagedPack(projectDir, staged);
  steps.push(...await mergeChainsAndPruneAgents(projectDir));
  const generator = path.join(projectDir, '.opencode', 'oh-my-openchamber', 'generate-agents.mjs');
  let generated: { stdout: string; stderr: string; code: number | null };
  try {
    generated = await runGenerator(generator, projectDir, true);
  } catch (error) {
    send(res, 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      output: { steps, stdout: '', stderr: '', code: null },
    });
    return;
  }
  if (generated.code !== 0) {
    send(res, 500, {
      ok: false,
      error: `generate-agents --refresh exited with code ${generated.code}`,
      output: { steps, ...generated },
    });
    return;
  }
  const conductorSteps = await mergeConductor(projectDir, manifest.version, staged.get('conductor.md')?.toString('utf8') ?? '');
  releaseCache = null; // force a fresh release check on the next /state
  send(res, 200, {
    ...(await buildState(projectDir)),
    output: {
      steps: [...steps, ...conductorSteps],
      source: 'release',
      fetchedFiles: staged.size,
      applied: true,
      ...generated,
    },
  });
};

const handleUpdatePack = async (res: http.ServerResponse, projectDir: string, source: 'bundled' | 'release'): Promise<void> => {
  if (source === 'release') {
    await handleReleaseUpdatePack(res, projectDir);
    return;
  }
  const bundled = await bundledPack();
  if (!bundled.version) {
    throw new HttpError(500, `no bundled pack payload (${BUNDLED_PACK_DIR}pack.json missing)`);
  }
  try {
    await fsp.access(path.join(projectDir, '.opencode', 'oh-my-openchamber', 'pack.json'));
  } catch {
    throw new HttpError(400, 'pack not installed in this project — use POST /activate first');
  }
  const steps = await copyPackResources(projectDir);
  steps.push(...await mergeChainsAndPruneAgents(projectDir));
  const generator = path.join(projectDir, '.opencode', 'oh-my-openchamber', 'generate-agents.mjs');
  let generated: { stdout: string; stderr: string; code: number | null };
  try {
    generated = await runGenerator(generator, projectDir, true);
  } catch (error) {
    send(res, 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      output: { steps, stdout: '', stderr: '', code: null },
    });
    return;
  }
  if (generated.code !== 0) {
    send(res, 500, {
      ok: false,
      error: `generate-agents --refresh exited with code ${generated.code}`,
      output: { steps, ...generated },
    });
    return;
  }
  const conductorSteps = await mergeConductor(projectDir, bundled.version, await bundledConductor());
  send(res, 200, {
    ...(await buildState(projectDir)),
    output: { steps: [...steps, ...conductorSteps], ...generated },
  });
};
const handleReport = async (res: http.ServerResponse, packDir: string): Promise<void> => {
  const reportPath = path.join(packDir, 'evals', 'results', 'report.json');
  let raw: string;
  try {
    raw = await fsp.readFile(reportPath, 'utf8');
  } catch {
    send(res, 200, { ok: true, found: false });
    return;
  }
  try {
    send(res, 200, { ok: true, found: true, report: JSON.parse(raw) as unknown, reportPath });
  } catch {
    send(res, 500, { ok: false, error: `report.json is not valid JSON (${reportPath})` });
  }
};

const handleAgentBody = async (res: http.ServerResponse, projectDir: string, agentId: string): Promise<void> => {
  const file = agentFileFor(projectDir, agentId);
  let markdown: string;
  try {
    markdown = await fsp.readFile(file, 'utf8');
  } catch {
    throw new HttpError(404, `agent file not found (${agentId}.md)`);
  }
  const parts = splitAgentFile(markdown);
  if (!parts) throw new HttpError(400, 'agent file has no frontmatter');
  const body = parts.body.replace(/^\n/, '');
  send(res, 200, { ok: true, agentId, body });
};

const handleSetAgentModel = async (res: http.ServerResponse, projectDir: string, agentId: string, model: unknown): Promise<void> => {
  if (typeof model !== 'string' || !MODEL_RE.test(model)) {
    throw new HttpError(400, 'model: must match provider/model with optional #variant (e.g. opencode-go/glm-5.3-flash#high)');
  }
  const file = agentFileFor(projectDir, agentId);
  let markdown: string;
  try {
    markdown = await fsp.readFile(file, 'utf8');
  } catch {
    throw new HttpError(404, `agent file not found (${agentId}.md)`);
  }
  await fsp.writeFile(file, applyAgentModel(markdown, model), 'utf8');
  const ctx = await loadPackContext(projectDir);
  if (!ctx) throw new HttpError(500, 'chains.json disappeared while saving');
  const entry = await buildAgentEntry(projectDir, agentId, ctx, (await bundledPack()).version, await bundledAgentDigest());
  entry.modelAvailable = entry.model ? rungAvailability(availabilityIndex(await fetchModelCatalog()), entry.model) : null;
  send(res, 200, { ok: true, agent: entry });
};

const handleSetAgentBody = async (res: http.ServerResponse, projectDir: string, agentId: string, body: unknown): Promise<void> => {
  if (typeof body !== 'string' || body.trim().length === 0) {
    throw new HttpError(400, 'body: non-empty string required');
  }
  if (body.length > MAX_BODY_LENGTH) {
    throw new HttpError(400, `body: too long (${body.length} > ${MAX_BODY_LENGTH} characters)`);
  }
  const file = agentFileFor(projectDir, agentId);
  let markdown: string;
  try {
    markdown = await fsp.readFile(file, 'utf8');
  } catch {
    throw new HttpError(404, `agent file not found (${agentId}.md)`);
  }
  await fsp.writeFile(file, applyAgentBody(markdown, body), 'utf8');
  const written = (await fsp.readFile(file, 'utf8')).split('\n');
  const end = written.findIndex((line, index) => index > 0 && line.trim() === '---');
  const newBody = end === -1 ? '' : written.slice(end + 1).join('\n').replace(/^\n/, '');
  send(res, 200, { ok: true, agentId, bodyLength: newBody.length });
};

// --------------------------------------------------------------- self-update

const hashFile = async (file: string): Promise<string> =>
  crypto.createHash('sha256').update(await fsp.readFile(file)).digest('hex');

let selfWatcher: fs.FSWatcher | null = null;
let selfDirWatcher: fs.FSWatcher | null = null;
let selfMtimeMs = 0;
let selfHash = '';
let selfFingerprintReady = false;
let selfDebounce: NodeJS.Timeout | null = null;
let selfRestartInFlight = false;
let selfLastRestartAt = 0;
let selfWatcherWarned = false;
let bindRetryAttempts = 0;
// Self-restart replacements get 10 s to take over from their parent; a normal
// startup (including a host respawn after a kill) retries ~3 s for a socket
// that is still closing, then fails with a clear error.
let bindRetryUntil = Date.now() + (SELF_RESTART_IS_CHILD ? SELF_RESTART_TIMEOUT_MS : HOST_RESPAWN_BIND_RETRY_MS);

const warnSelfWatch = (detail: string): void => {
  if (selfWatcherWarned) return;
  selfWatcherWarned = true;
  console.warn(`Service-Update: eigener Bundle-Watcher nicht verfügbar (${detail}) — kein Selbst-Neustart.`);
};

const closeSelfWatchers = (): void => {
  for (const watcher of [selfWatcher, selfDirWatcher]) {
    try {
      watcher?.close();
    } catch {
      // already closed
    }
  }
  selfWatcher = null;
  selfDirWatcher = null;
};

const onSelfBundleEvent = (): void => {
  if (selfRestartInFlight || !selfFingerprintReady) return;
  if (selfDebounce) clearTimeout(selfDebounce);
  selfDebounce = setTimeout(() => {
    selfDebounce = null;
    void handleSelfBundleChange();
  }, SELF_RESTART_DEBOUNCE_MS);
};

/** Watch the bundle file; the parent-directory watcher also covers atomic replace. */
const armSelfWatcher = (): void => {
  closeSelfWatchers();
  let armed = false;
  try {
    selfWatcher = fs.watch(SELF_BUNDLE_PATH, () => onSelfBundleEvent());
    selfWatcher.on('error', () => { /* directory watcher remains the fallback */ });
    armed = true;
  } catch {
    // fall back to the parent directory below
  }
  try {
    selfDirWatcher = fs.watch(path.dirname(SELF_BUNDLE_PATH), (_event, filename) => {
      if (!filename || filename.toString() === path.basename(SELF_BUNDLE_PATH)) onSelfBundleEvent();
    });
    selfDirWatcher.on('error', () => { /* fail soft */ });
    armed = true;
  } catch {
    // no watcher available at all
  }
  if (!armed) warnSelfWatch('fs.watch fehlgeschlagen');
};

/** Records the running bundle's own startup mtime+hash and arms the watcher. */
const initSelfFingerprint = async (): Promise<void> => {
  try {
    const stat = await fsp.stat(SELF_BUNDLE_PATH);
    selfMtimeMs = stat.mtimeMs;
    selfHash = await hashFile(SELF_BUNDLE_PATH);
    selfFingerprintReady = true;
    armSelfWatcher();
  } catch (error) {
    warnSelfWatch(error instanceof Error ? error.message : String(error));
  }
};

const startSelfWatch = (): void => {
  if (selfFingerprintReady) {
    armSelfWatcher();
    return;
  }
  void initSelfFingerprint();
};

/** A good self-restart exits the process; a failed one keeps the old code serving. */
const performSelfRestart = async (): Promise<boolean> => {
  const nonce = crypto.randomBytes(8).toString('hex');
  selfLastRestartAt = Date.now();
  let childExited = false;
  let childPid: number | null = null;
  try {
    const child = spawn(process.execPath, [SELF_BUNDLE_PATH], {
      env: { ...process.env, [SELF_RESTART_ENV]: '1', [SELF_RESTART_NONCE_ENV]: nonce },
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    childPid = typeof child.pid === 'number' ? child.pid : null;
    child.on('exit', () => {
      childExited = true;
    });
    child.on('error', () => {
      childExited = true;
    });
    child.unref();
  } catch (error) {
    console.warn(`Service-Update fehlgeschlagen — alter Code läuft weiter (${error instanceof Error ? error.message : String(error)})`);
    return false;
  }

  // Hand the port over: the child retries EADDRINUSE for up to 10 s.
  try {
    (server as http.Server & { closeAllConnections?: () => void }).closeAllConnections?.();
  } catch {
    // older Node: close() below still stops new connections
  }
  try {
    server.close();
  } catch {
    // not listening
  }

  const deadline = Date.now() + SELF_RESTART_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (childExited) break;
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/health`, {
        headers: { Authorization: `Bearer ${TOKEN}` },
        signal: AbortSignal.timeout(1500),
      });
      if (response.ok) {
        const body = await response.json() as Record<string, unknown>;
        if (body.restartNonce === nonce) {
          console.log(`Service-Update: Bundle geändert, Neustart (PID ${childPid ?? '?'})`);
          process.exit(0);
        }
      }
    } catch {
      // child has not bound the port yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  console.warn('Service-Update fehlgeschlagen — alter Code läuft weiter');
  if (childPid !== null) {
    try {
      process.kill(childPid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
  resumeAfterFailedRestart();
  return false;
};

/** Reclaims the port after a failed handover, then resumes serving the old code. */
const resumeAfterFailedRestart = (): void => {
  bindRetryUntil = Date.now() + SELF_RESTART_TIMEOUT_MS;
  listenServer();
};
/** Debounced change check: only a real content change (mtime AND hash) restarts. */
const handleSelfBundleChange = async (): Promise<void> => {
  if (selfRestartInFlight || !selfFingerprintReady) return;
  if (selfLastRestartAt > 0 && Date.now() - selfLastRestartAt < SELF_RESTART_MIN_INTERVAL_MS) return;
  let stat: Awaited<ReturnType<typeof fsp.stat>>;
  let hash: string;
  try {
    stat = await fsp.stat(SELF_BUNDLE_PATH);
    hash = await hashFile(SELF_BUNDLE_PATH);
  } catch {
    return; // mid-replace: the next watcher event retries
  }
  if (stat.mtimeMs === selfMtimeMs || hash === selfHash) return;
  selfRestartInFlight = true;
  try {
    const restarted = await performSelfRestart();
    if (!restarted) {
      // Adopt the current (bad) bundle as the baseline so only a NEW change retries.
      selfMtimeMs = stat.mtimeMs;
      selfHash = hash;
      selfLastRestartAt = 0;
      armSelfWatcher();
    }
  } finally {
    selfRestartInFlight = false;
  }
};

// --------------------------------------------------------------- self-update

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    send(res, 405, { ok: false, error: 'method-not-allowed' });
    return;
  }
  if (req.headers.authorization !== `Bearer ${TOKEN}`) {
    send(res, 401, { ok: false, error: 'unauthorized' });
    return;
  }
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  try {
    // The host polls GET /health to decide the service has become ready.
    if (url.pathname === '/health') {
      send(res, 200, {
        ok: true,
        startedAt: STARTED_AT,
        version: VERSION,
        pid: process.pid,
        restartNonce: process.env[SELF_RESTART_NONCE_ENV] ?? null,
      });
      return;
    }
    if (url.pathname === '/models' && req.method === 'GET') {
      const projectDirParam = url.searchParams.get('projectDir');
      const projectDir = projectDirParam ? await absoluteDir(projectDirParam, 'projectDir') : null;
      await handleModels(res, projectDir);
      return;
    }
    if (url.pathname === '/state' && req.method === 'GET') {
      await handleState(res, await absoluteDir(url.searchParams.get('projectDir'), 'projectDir'));
      return;
    }
    if (url.pathname === '/agent-body' && req.method === 'GET') {
      const projectDir = await absoluteDir(url.searchParams.get('projectDir'), 'projectDir');
      await handleAgentBody(res, projectDir, agentIdOf(url.searchParams.get('agentId')));
      return;
    }
    if (url.pathname === '/regenerate' && req.method === 'POST') {
      const body = await readBody(req);
      await handleRegenerate(res, await absoluteDir(body.projectDir, 'projectDir'));
      return;
    }
    if (url.pathname === '/activate' && req.method === 'POST') {
      const body = await readBody(req);
      await handleActivate(res, await absoluteDir(body.projectDir, 'projectDir'));
      return;
    }
    if (url.pathname === '/fresh-install' && req.method === 'POST') {
      const body = await readBody(req);
      await handleFreshInstall(res, await absoluteDir(body.projectDir, 'projectDir'));
      return;
    }
    if (url.pathname === '/deactivate' && req.method === 'POST') {
      const body = await readBody(req);
      await handleDeactivate(res, await absoluteDir(body.projectDir, 'projectDir'));
      return;
    }
    if (url.pathname === '/update-pack' && req.method === 'POST') {
      const body = await readBody(req);
      await handleUpdatePack(res, await absoluteDir(body.projectDir, 'projectDir'), body.source === 'release' ? 'release' : 'bundled');
      return;
    }
    if (url.pathname === '/set-agent-model' && req.method === 'POST') {
      const body = await readBody(req);
      const projectDir = await absoluteDir(body.projectDir, 'projectDir');
      await handleSetAgentModel(res, projectDir, agentIdOf(body.agentId), body.model);
      return;
    }
    if (url.pathname === '/set-agent-body' && req.method === 'POST') {
      const body = await readBody(req);
      const projectDir = await absoluteDir(body.projectDir, 'projectDir');
      await handleSetAgentBody(res, projectDir, agentIdOf(body.agentId), body.body);
      return;
    }
    if (url.pathname === '/report' && req.method === 'GET') {
      await absoluteDir(url.searchParams.get('projectDir'), 'projectDir'); // validated per contract; the report itself lives in packDir
      await handleReport(res, await absoluteDir(url.searchParams.get('packDir'), 'packDir'));
      return;
    }
    send(res, 404, { ok: false, error: 'not-found' });
  } catch (error) {
    fail(res, error);
  }
});

function listenServer(): void {
  server.listen(PORT, '127.0.0.1');
}

server.on('listening', () => {
  process.send?.({ readiness: 'listening' });
  startSelfWatch();
});

server.on('error', (error: NodeJS.ErrnoException) => {
  // Self-restart replacements wait up to 10 s for the parent's port; normal
  // startup (host respawn) retries ~3 s for a lingering socket, then fails.
  if (error.code === 'EADDRINUSE' && Date.now() < bindRetryUntil) {
    bindRetryAttempts += 1;
    const remainingMs = Math.max(0, bindRetryUntil - Date.now());
    console.warn(`Service: Port ${PORT} belegt (EADDRINUSE) — Retry ${bindRetryAttempts} in ${BIND_RETRY_INTERVAL_MS} ms (noch ~${Math.ceil(remainingMs / 1000)} s).`);
    setTimeout(() => listenServer(), BIND_RETRY_INTERVAL_MS);
    return;
  }
  console.error(`Service konnte Port ${PORT} nicht binden (${error.code ?? 'error'}): ${error.message}`);
  process.exit(1);
});

listenServer();

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 2000).unref();
  });
}
