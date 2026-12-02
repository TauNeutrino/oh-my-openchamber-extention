/**
 * omoc-manager local service: serves the pack state (chains ↔ agents with
 * drift), regenerates persona agents by running the pack's own
 * generate-agents.mjs inside the target project, and reads the routing
 * harness report from the pack source directory. Nothing here reads secrets:
 * the host copies only PATH, HOME and locale into this process.
 */

import http from 'node:http';
import { execFile } from 'node:child_process';
import { promises as fsp } from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.OPENCHAMBER_SERVICE_PORT ?? '0');
const TOKEN = process.env.OPENCHAMBER_SERVICE_TOKEN ?? '';
if (!PORT) throw new Error('OPENCHAMBER_SERVICE_PORT missing');
if (!TOKEN) throw new Error('OPENCHAMBER_SERVICE_TOKEN missing');

const VERSION = '0.1.0';
/** The generator writes agent files and reads persona doctrine; give it room, but not forever. */
const GENERATE_TIMEOUT_MS = 30_000;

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
};

type DriftEntry = {
  kind: 'model-drift' | 'missing-agent' | 'orphan-agent';
  agentId: string;
  detail: string;
};

type StatePayload = {
  ok: true;
  projectDir: string;
  packInstalled: boolean;
  generator: string;
  chainsDoc: string | null;
  chains: ChainEntry[];
  agents: AgentEntry[];
  drift: DriftEntry[];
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

const readBody = (req: http.IncomingMessage): Promise<Record<string, unknown>> => new Promise((resolve, reject) => {
  let body = '';
  req.on('data', (chunk: Buffer) => {
    body += chunk.toString('utf8');
    if (body.length > 64 * 1024) reject(new HttpError(400, 'body-too-large'));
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

/**
 * The agent model sits in the frontmatter between the first two `---` lines;
 * generated files quote the value, hand-written ones may not.
 */
const parseAgentModel = (markdown: string): string | null => {
  const lines = markdown.split(/\r?\n/);
  if (lines[0]?.trim() !== '---') return null;
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (end === -1) return null;
  for (const line of lines.slice(1, end)) {
    const match = /^model:\s*(.+)$/.exec(line.trim());
    if (!match) continue;
    let value = match[1].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    return value || null;
  }
  return null;
};

type ExpectedAgent = { agentId: string; model: string };

/**
 * Same derivation as generate-agents.mjs: tiers beat overlays beat the bare
 * persona, and a persona without any chain produces no agent. The expected
 * model is the first rung of the resolved chain (variant chain if present,
 * else the persona default).
 */
const deriveExpectedAgents = (chains: ChainEntry[]): ExpectedAgent[] => {
  const expected: ExpectedAgent[] = [];
  for (const chain of chains) {
    if (chain.tiers) {
      for (const [variant, rungs] of Object.entries(chain.tiers)) {
        if (isRungArray(rungs)) expected.push({ agentId: `${chain.persona}-${variant}`, model: rungs[0] });
      }
    } else if (chain.overlays) {
      for (const [variant, rungs] of Object.entries(chain.overlays)) {
        if (isRungArray(rungs)) expected.push({ agentId: `${chain.persona}-${variant}`, model: rungs[0] });
      }
    } else if (chain.default) {
      expected.push({ agentId: chain.persona, model: chain.default[0] });
    }
  }
  return expected;
};

const buildState = async (projectDir: string): Promise<StatePayload> => {
  const packDir = path.join(projectDir, '.opencode', 'oh-my-openchamber');
  const agentsDir = path.join(projectDir, '.opencode', 'agents');
  const generator = path.join(packDir, 'generate-agents.mjs');
  const payload: StatePayload = {
    ok: true,
    projectDir,
    packInstalled: false,
    generator,
    chainsDoc: null,
    chains: [],
    agents: [],
    drift: [],
  };

  let chains: ChainEntry[];
  let chainsDoc: string | null;
  try {
    const parsed = parseChains(await fsp.readFile(path.join(packDir, 'chains.json'), 'utf8'));
    chains = parsed.chains;
    chainsDoc = parsed.doc;
  } catch {
    return payload; // missing or invalid chains.json → pack not installed
  }
  payload.packInstalled = true;
  payload.chains = chains;
  payload.chainsDoc = chainsDoc;

  let files: string[] = [];
  try {
    files = (await fsp.readdir(agentsDir)).filter((name) => name.endsWith('.md')).sort();
  } catch {
    // No agents directory yet: every expected agent is simply missing.
  }
  const models = new Map<string, string | null>();
  const agents: AgentEntry[] = [];
  for (const file of files) {
    let model: string | null = null;
    try {
      model = parseAgentModel(await fsp.readFile(path.join(agentsDir, file), 'utf8'));
    } catch {
      // Unreadable agent file counts as "no model" rather than failing /state.
    }
    const id = file.slice(0, -3);
    models.set(id, model);
    agents.push({ id, file, model });
  }
  payload.agents = agents;

  const expected = deriveExpectedAgents(chains);
  const expectedIds = new Set(expected.map((entry) => entry.agentId));
  const drift: DriftEntry[] = [];
  for (const { agentId, model } of expected) {
    const actual = models.get(agentId);
    if (actual === undefined) {
      drift.push({ kind: 'missing-agent', agentId, detail: 'expected agent file not found' });
    } else if (actual !== model) {
      drift.push({ kind: 'model-drift', agentId, detail: `agent model '${actual ?? '—'}' ≠ first chain rung '${model}'` });
    }
  }
  for (const agent of agents) {
    if (agent.id === 'conductor') continue; // conductor is host-managed, never an orphan
    if (!expectedIds.has(agent.id)) {
      drift.push({ kind: 'orphan-agent', agentId: agent.id, detail: 'agent file is neither conductor.md nor an expected persona agent' });
    }
  }
  payload.drift = drift;
  return payload;
};

const runRegenerate = (generator: string, projectDir: string): Promise<{ stdout: string; stderr: string; code: number | null }> =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      [generator, projectDir],
      { timeout: GENERATE_TIMEOUT_MS, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const code = (error as (NodeJS.ErrnoException & { code?: number }) & { killed?: boolean })?.code ?? (error ? null : 0);
        resolve({ stdout: String(stdout), stderr: String(stderr), code: typeof code === 'number' ? code : null });
      },
    );
  });

const handleState = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  send(res, 200, await buildState(projectDir));
};

const handleRegenerate = async (res: http.ServerResponse, projectDir: string): Promise<void> => {
  const generator = path.join(projectDir, '.opencode', 'oh-my-openchamber', 'generate-agents.mjs');
  let output: { stdout: string; stderr: string; code: number | null };
  try {
    output = await runRegenerate(generator, projectDir);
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
      send(res, 200, { ok: true, startedAt: STARTED_AT, version: VERSION });
      return;
    }
    if (url.pathname === '/state' && req.method === 'GET') {
      await handleState(res, await absoluteDir(url.searchParams.get('projectDir'), 'projectDir'));
      return;
    }
    if (url.pathname === '/regenerate' && req.method === 'POST') {
      const body = await readBody(req);
      await handleRegenerate(res, await absoluteDir(body.projectDir, 'projectDir'));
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

server.listen(PORT, '127.0.0.1', () => {
  process.send?.({ readiness: 'listening' });
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 2000).unref();
  });
}
