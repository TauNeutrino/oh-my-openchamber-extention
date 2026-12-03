// oMoC Pack Manager — panel UI (OpenChamber guest extension).
//
// Transport: the host serves this bundle as a classic script in a sandboxed
// iframe and talks to extension services through the guest bridge protocol
// (`openchamber.sdk`, v1): the frame posts `hello`, the host answers with
// `ready` pushes and id-correlated `result` messages, and `service-request`
// envelopes are proxied to the extension's own HTTP service with the Bearer
// token attached host-side (OPENCHAMBER_SERVICE_PORT/TOKEN never reach the
// frame). This mirrors @openchamber/sdk's connectHost()/serviceRequest(); the
// SDK is not a dependency of this package, so the protocol subset used here is
// implemented inline. Outside a host frame (static mock, direct file open) the
// bridge degrades to plain fetch() against relative paths.
//
// Design (v0.2): the agent files under `.opencode/agents/` are the canonical,
// self-managed source of truth. The USER edits agent models and prompt bodies
// ONLY here (POST /set-agent-model, POST /set-agent-body); chains.json is
// reference documentation. There is no drift: models that differ from
// chains.json simply carry an info-level "nicht dokumentiert" badge.

const CHANNEL = 'openchamber.sdk';
const API_VERSION = 1;
const REQUEST_TIMEOUT_MS = 45_000; // /regenerate runs the generator with a 30s timeout.

type Tone = 'success' | 'warning' | 'error' | 'info';

class BridgeError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'BridgeError';
    this.code = code;
  }
}

type ServiceResponse = { status: number; body: string };

type Bridge = {
  /** Resolves once the host greeted the frame (or immediately when standalone). */
  whenReady: Promise<{ directory: string | null; standalone: boolean }>;
  serviceRequest(payload: {
    method: 'GET' | 'POST';
    path: string;
    query?: Record<string, string>;
    body?: string;
  }): Promise<ServiceResponse>;
};

const connectBridge = (): Bridge => {
  const standalone = window.parent === window;
  if (standalone) {
    return {
      whenReady: Promise.resolve({ directory: null, standalone: true }),
      serviceRequest: async (payload) => {
        const url = new URL(payload.path, window.location.href);
        for (const [key, value] of Object.entries(payload.query ?? {})) {
          url.searchParams.set(key, value);
        }
        let response: Response;
        try {
          response = await fetch(url.toString(), {
            method: payload.method,
            headers: payload.body === undefined ? undefined : { 'content-type': 'application/json' },
            body: payload.body,
          });
        } catch (error) {
          throw new BridgeError('NETWORK', error instanceof Error ? error.message : String(error));
        }
        return { status: response.status, body: await response.text() };
      },
    };
  }

  const parent = window.parent;
  const pending = new Map<string, {
    resolve: (value: ServiceResponse) => void;
    reject: (error: BridgeError) => void;
    timer: ReturnType<typeof setTimeout>;
  }>();
  const ids = { value: 0 };
  let readyResolve: ((value: { directory: string | null; standalone: boolean }) => void) | null = null;
  const whenReady = new Promise<{ directory: string | null; standalone: boolean }>((resolve) => {
    readyResolve = resolve;
  });

  const onMessage = (event: MessageEvent): void => {
    if (event.source !== parent) return;
    const wire = event.data;
    if (!wire || typeof wire !== 'object' || wire.channel !== CHANNEL || wire.v !== API_VERSION) return;
    if (wire.type === 'ready') {
      readyResolve?.({ directory: typeof wire.payload?.directory === 'string' ? wire.payload.directory : null, standalone: false });
      readyResolve = null;
      return;
    }
    if (wire.type === 'directory' && readyResolve) {
      // Some hosts greet late frames with a directory push before `ready`.
      return;
    }
    if (wire.type !== 'result') return;
    const waiter = pending.get(String(wire.id));
    if (!waiter) return;
    pending.delete(String(wire.id));
    clearTimeout(waiter.timer);
    if (wire.ok === true) {
      const payload = wire.payload;
      if (!payload || typeof payload !== 'object'
        || !Number.isInteger((payload as { status?: unknown }).status)
        || typeof (payload as { body?: unknown }).body !== 'string') {
        waiter.reject(new BridgeError('HOST_REJECTED', 'Host service request result was malformed.'));
        return;
      }
      waiter.resolve(payload as ServiceResponse);
      return;
    }
    waiter.reject(new BridgeError(
      typeof wire.code === 'string' && wire.code ? wire.code : 'HOST_ERROR',
      typeof wire.error === 'string' ? wire.error : 'Host request failed.',
    ));
  };
  window.addEventListener('message', onMessage);
  parent.postMessage({ channel: CHANNEL, v: API_VERSION, type: 'hello' }, '*');

  return {
    whenReady,
    serviceRequest: (payload) => new Promise<ServiceResponse>((resolve, reject) => {
      const id = `oc-${ids.value += 1}`;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new BridgeError('HOST_TIMEOUT', 'Der Dienst hat nicht rechtzeitig geantwortet.'));
      }, REQUEST_TIMEOUT_MS);
      pending.set(id, { resolve, reject, timer });
      parent.postMessage({ channel: CHANNEL, v: API_VERSION, type: 'service-request', id, payload }, '*');
    }),
  };
};

// ---------------------------------------------------------------- data model

type ChainEntry = { model: string; variant: string | null; available: boolean | null };
const readChainEntry = (value: unknown): ChainEntry | null => {
  if (!value || typeof value !== 'object') return null;
  const rung = value as Record<string, unknown>;
  if (typeof rung.ref !== 'string' || !rung.ref.trim()) return null;
  const hash = rung.ref.indexOf('#');
  return {
    model: hash > 0 ? rung.ref.slice(0, hash) : rung.ref,
    variant: hash > 0 ? rung.ref.slice(hash + 1) : null,
    available: rung.available === true ? true : rung.available === false ? false : null,
  };
};

type ChainGroup = { label: string | null; rungs: ChainEntry[] };

type ChainRung = { ref: string; available: boolean | null };

type Chain = {
  persona: string;
  default: ChainRung[] | null;
  tiers: Record<string, ChainRung[]> | null;
  overlays: Record<string, ChainRung[]> | null;
};

type ModelInfo = { providerID: string; modelID: string; name: string; variants: string[] };
type ChainsModelRef = { providerID: string; modelID: string };
type ModelCatalog = {
  source: 'opencode' | 'none';
  fetchedAt: string;
  models: ModelInfo[];
  chainsModels: ChainsModelRef[];
};

type AgentRow = {
  id: string;
  file: string;
  model: string | null;
  modelAvailable: boolean | null;
  /** Info-level: the model is documented among the rungs of the persona's chain. */
  inReference: boolean;
  /** Characters of the prompt body (after the frontmatter closing `---`). */
  bodyLength: number;
  /** mtime approximation: the file was modified after chains.json. */
  customized: boolean;
  /** `pack-version:` frontmatter line of the agent file (null when absent). */
  agentPackVersion: string | null;
  /** agentPackVersion differs from the bundled pack version → "veraltet" badge. */
  stale: boolean;
};

type ReferenceEntry = { kind: 'missing-agent' | 'custom-agent'; agentId: string; detail: string };

type ReleaseInfo = { tag: string; version: string; url: string; checkedAt: string };

type ServiceState = {
  projectDir: string;
  packInstalled: boolean;
  generator: string | null;
  chainsDoc: string | null;
  chains: Chain[];
  agents: AgentRow[];
  reference: ReferenceEntry[];
  bundledPackVersion: string | null;
  installedPackVersion: string | null;
  packOutdated: boolean;
  latestRelease: ReleaseInfo | null;
  releaseNewer: boolean;
  codegraph: { cli: boolean; indexed: boolean };
  modelAvailability: {
    source: 'opencode' | 'none';
    fetchedAt: string | null;
    unavailableConfiguredCount: number | null;
    unavailableConfiguredRefs: string[];
  };
};

type ReportCase = {
  id: string;
  category: string;
  pass: boolean;
  checks: { type: string; pass: boolean; detail?: string }[];
  judge?: { routingAccuracy?: number; briefingAdequacy?: string; failureClass?: string; notes?: string } | null;
};

type HarnessReport = {
  started?: string;
  durationMs?: number;
  cases?: ReportCase[];
  summary?: {
    byCategory?: Record<string, { n?: number; passed?: number }>;
    passRate?: number;
    consistencyPassCubed?: number;
    weighted?: Record<string, number>;
  };
};

const parseJson = <T,>(body: string): T | null => {
  try {
    return JSON.parse(body) as T;
  } catch {
    return null;
  }
};

const errorDetail = (error: unknown): string => {
  if (error instanceof BridgeError) return `${error.code}: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
};

/**
 * Agents derived from chains, in generator order (tiers beat overlays beat the
 * bare persona). Used for card ordering, the "not generated yet" hint and the
 * reference model shown for missing agents.
 */
const derivedAgents = (chains: Chain[]): { id: string; model: string }[] => {
  const list: { id: string; model: string }[] = [];
  for (const chain of chains) {
    const tiers = chain.tiers && typeof chain.tiers === 'object' ? chain.tiers : null;
    const overlays = chain.overlays && typeof chain.overlays === 'object' ? chain.overlays : null;
    if (tiers) {
      for (const tier of Object.keys(tiers)) {
        const first = (tiers[tier] ?? [])[0];
        if (first && typeof first.ref === 'string') list.push({ id: `${chain.persona}-${tier}`, model: first.ref });
      }
    } else if (overlays) {
      for (const overlay of Object.keys(overlays)) {
        const first = (overlays[overlay] ?? [])[0];
        if (first && typeof first.ref === 'string') list.push({ id: `${chain.persona}-${overlay}`, model: first.ref });
      }
    } else if (chain.default?.length) {
      const first = chain.default[0];
      if (first && typeof first.ref === 'string') list.push({ id: chain.persona, model: first.ref });
    }
  }
  return list;
};

const chainGroupsFor = (chain: Chain): ChainGroup[] => {
  const groups: ChainGroup[] = [];
  const toEntries = (rungs: ChainRung[] | null | undefined): ChainEntry[] =>
    (Array.isArray(rungs) ? rungs : []).map(readChainEntry).filter((entry): entry is ChainEntry => entry !== null);
  if (chain.default?.length) {
    groups.push({ label: null, rungs: toEntries(chain.default) });
  }
  if (chain.tiers) {
    for (const [tier, rungs] of Object.entries(chain.tiers)) {
      groups.push({ label: tier, rungs: toEntries(rungs) });
    }
  }
  if (chain.overlays) {
    for (const [overlay, rungs] of Object.entries(chain.overlays)) {
      groups.push({ label: overlay, rungs: toEntries(rungs) });
    }
  }
  return groups;
};

// ------------------------------------------------------------------- helpers

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

const pct = (value: unknown): string => {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : null;
  return numeric === null ? '–' : `${Math.round(numeric * 100)} %`;
};

const shortModel = (model: string): string => {
  const slash = model.lastIndexOf('/');
  return slash > 0 ? model.slice(slash + 1) : model;
};

const trimTail = (text: string, max = 400): string => {
  const clean = text.trim();
  return clean.length > max ? `…${clean.slice(-max)}` : clean;
};

const fmtChars = (n: number): string => n.toLocaleString('de-DE');

// --------------------------------------------------------------------- style

const STYLE = `
.omoc {
  /* Fallbacks when the host injects no theme variables; the --oc-* values win. */
  --_f-fg: var(--oc-fg, #e4e4e2);
  --_f-muted: var(--oc-muted, #9a9a9a);
  --_f-card: var(--oc-card, rgba(127,127,127,.07));
  --_f-hover: var(--oc-hover, rgba(127,127,127,.14));
  --_f-border: var(--oc-border, rgba(127,127,127,.28));
  --_f-primary: var(--oc-primary, #4f7cf0);
  --_f-primary-foreground: var(--oc-primary-foreground, #ffffff);
  --_f-success: var(--oc-success, #35b264);
  --_f-warning: var(--oc-warning, #d99a08);
  --_f-destructive: var(--oc-destructive, #e5484d);
  --_f-info: var(--oc-info, #4f7cf0);
  --_f-mono: var(--oc-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  --_f-radius: var(--oc-radius, 8px);
 display:flex; flex-direction:column; gap:8px; padding:10px 12px 14px; min-width:0; color:var(--_f-fg); }
.omoc * { box-sizing:border-box; }
.omoc button { font:inherit; color:inherit; }
.omoc :focus-visible { outline:none; box-shadow:0 0 0 2px var(--_f-focus); }
.omoc-code { font-family:var(--_f-mono); }

.omoc-head { display:flex; flex-direction:column; gap:6px; }
.omoc-title { margin:0; font-size:13px; font-weight:600; letter-spacing:.01em; }
.omoc-fields { display:grid; grid-template-columns:1fr 1fr; gap:6px; min-width:0; }
.omoc-field { display:flex; flex-direction:column; gap:3px; min-width:0; }
.omoc-field > span { font-size:10px; text-transform:uppercase; letter-spacing:.06em; color:var(--_f-muted); }
.omoc-input {
  width:100%; min-width:0; padding:4px 7px; font-size:11px;
  color:var(--_f-fg); background:var(--_f-hover);
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
}
.omoc-input::placeholder { color:var(--_f-muted); }
.omoc-input:disabled { opacity:.55; }
@media (max-width: 460px) { .omoc-fields { grid-template-columns:1fr; } }
@media (max-width: 460px) {
  .omoc-stats { grid-template-columns:1fr 1fr; }
  .omoc-weight-stat { grid-column:1 / -1; }
}

.omoc-banner {
  display:flex; gap:8px; align-items:flex-start; padding:8px 10px; border-radius:var(--_f-radius);
  border:1px solid var(--_f-border); font-size:12px; line-height:1.45;
}
.omoc-banner-body { flex:1 1 auto; min-width:0; }
.omoc-banner-title { font-weight:600; }
.omoc-banner-text { color:var(--_f-muted); overflow-wrap:anywhere; white-space:pre-wrap; }
.omoc-banner-close {
  flex:none; border:0; background:transparent; cursor:pointer; padding:0 2px;
  color:var(--_f-muted); font-size:13px; line-height:1;
}
.omoc-banner-close:hover { color:var(--_f-fg); }
.omoc-banner-action {
  flex:none; margin-top:6px; padding:3px 9px; font-size:11px; cursor:pointer;
  border:1px solid var(--_f-border); border-radius:6px;
  background:transparent; color:var(--_f-fg);
}
.omoc-banner-action:hover { background:var(--_f-hover); }
.omoc-banner.is-success { border-color:var(--_f-success); }
.omoc-banner.is-warning { border-color:var(--_f-warning); }
.omoc-banner.is-error { border-color:var(--_f-destructive); }
.omoc-banner.is-info { border-color:var(--_f-info); }
.omoc-banner.is-success > .omoc-banner-title, .omoc-banner.is-success .omoc-glyph { color:var(--_f-success); }
.omoc-banner.is-warning > .omoc-banner-title, .omoc-banner.is-warning .omoc-glyph { color:var(--_f-warning); }
.omoc-banner.is-error > .omoc-banner-title, .omoc-banner.is-error .omoc-glyph { color:var(--_f-destructive); }
.omoc-banner.is-info > .omoc-banner-title, .omoc-banner.is-info .omoc-glyph { color:var(--_f-info); }
.omoc-glyph { flex:none; font-weight:700; }
.omoc-glyph.is-success { color:var(--_f-success); }
.omoc-banner .omoc-code { font-size:11px; }

.omoc-packbanner { display:flex; flex-direction:column; gap:6px; }
.omoc-packbanner:empty { display:none; }
.omoc-banner-action.is-primary {
  background:var(--_f-primary); color:var(--_f-primary-foreground);
  border-color:transparent; font-weight:600;
}
.omoc-banner-action.is-primary:hover:not(:disabled) { background:var(--_f-primary); filter:brightness(1.08); }
.omoc-banner-action.is-primary:disabled { opacity:.55; cursor:default; }
.omoc-banner-action.is-busy { position:relative; color:transparent !important; }
.omoc-banner-action.is-busy.is-primary::after {
  content:''; position:absolute; inset:0; margin:auto; width:12px; height:12px;
  border:2px solid var(--_f-primary-foreground); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
.omoc-banner-action.is-busy:not(.is-primary)::after {
  content:''; position:absolute; inset:0; margin:auto; width:10px; height:10px;
  border:2px solid var(--_f-muted); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
.omoc-pack-ok { display:flex; gap:6px; align-items:center; font-size:11px; color:var(--_f-muted); }

.omoc-tabs { display:flex; gap:2px; border-bottom:1px solid var(--_f-border); }
.omoc-tab {
  appearance:none; border:0; background:transparent; cursor:pointer;
  padding:6px 10px 7px; font-size:12px; color:var(--_f-muted);
  border-bottom:2px solid transparent; margin-bottom:-1px;
}
.omoc-tab:hover { color:var(--_f-fg); }
.omoc-tab[aria-selected="true"] { color:var(--_f-fg); border-bottom-color:var(--_f-primary); font-weight:600; }
.omoc-tab .omoc-count { font-size:10px; color:var(--_f-muted); margin-left:3px; }

.omoc-pane { display:flex; flex-direction:column; gap:8px; min-width:0; }
.omoc-tabpane { display:flex; flex-direction:column; gap:8px; min-width:0; }

.omoc-toolbar { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.omoc-btn {
  appearance:none; cursor:pointer; padding:5px 12px; font-size:12px; font-weight:600;
  border:1px solid transparent; border-radius:var(--_f-radius);
  background:var(--_f-primary); color:var(--_f-primary-foreground);
}
.omoc-btn:hover:not(:disabled) { filter:brightness(1.08); }
.omoc-btn:disabled { opacity:.55; cursor:default; }
.omoc-btn.is-busy { position:relative; color:transparent !important; }
.omoc-btn.is-busy::after {
  content:''; position:absolute; inset:0; margin:auto; width:12px; height:12px;
  border:2px solid var(--_f-primary-foreground); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
@keyframes omoc-spin { to { transform:rotate(360deg); } }
.omoc-btn-ghost {
  appearance:none; cursor:pointer; padding:5px 9px; font-size:11px;
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
  background:transparent; color:var(--_f-muted);
}
.omoc-btn-ghost:hover:not(:disabled) { color:var(--_f-fg); background:var(--_f-hover); }
.omoc-btn-ghost:disabled { opacity:.55; cursor:default; }
.omoc-btn-ghost.is-busy { position:relative; color:transparent !important; }
.omoc-btn-ghost.is-busy::after {
  content:''; position:absolute; inset:0; margin:auto; width:10px; height:10px;
  border:2px solid var(--_f-muted); border-right-color:transparent;
  border-radius:50%; animation:omoc-spin .7s linear infinite;
}
.omoc-btn-ghost.is-danger { color:var(--_f-destructive); border-color:var(--_f-destructive); }
.omoc-btn-ghost.is-danger:hover:not(:disabled) { color:var(--_f-destructive); background:var(--_f-hover); }
.omoc-hint { font-size:11px; color:var(--_f-muted); }

.omoc-card {
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
  background:var(--_f-card); overflow:hidden;
}
.omoc-card-head {
  display:flex; align-items:baseline; gap:8px; padding:7px 10px;
  border-bottom:1px solid var(--_f-border);
}
.omoc-agent-name { font-weight:650; font-size:12.5px; }
.omoc-card-badges { margin-left:auto; display:flex; gap:4px; flex-wrap:wrap; justify-content:flex-end; }
.omoc-card-body { padding:8px 10px 10px; display:flex; flex-direction:column; gap:7px; }

.omoc-agent-file { color:var(--_f-muted); font-size:10px; }

.omoc-chain-group { display:flex; gap:6px; align-items:baseline; min-width:0; flex-wrap:wrap; }
.omoc-chain-label {
  flex:none; font-size:10px; text-transform:uppercase; letter-spacing:.06em;
  color:var(--_f-muted); min-width:52px;
}
.omoc-rungs { display:flex; gap:4px; flex-wrap:wrap; align-items:center; min-width:0; }
.omoc-rung { font-size:11px; overflow-wrap:anywhere; }
.omoc-rung.is-primary { font-weight:700; color:var(--_f-fg); }
.omoc-rung.is-fallback { color:var(--_f-muted); }
.omoc-rung.is-fallback::after { content:'Fallback'; font-size:9px; margin-left:3px; opacity:.75; }
.omoc-arrow { color:var(--_f-muted); font-size:10px; }
.omoc-rung.is-empty { color:var(--_f-muted); font-style:italic; }

.omoc-model-row { display:flex; align-items:center; gap:8px; min-width:0; flex-wrap:wrap; }
.omoc-model-label {
  flex:none; font-size:10px; text-transform:uppercase; letter-spacing:.06em;
  color:var(--_f-muted);
}
.omoc-model-value {
  font-family:var(--_f-mono); font-size:12.5px; font-weight:650;
  overflow-wrap:anywhere; min-width:0;
}
.omoc-model-value.is-missing { font-weight:400; color:var(--_f-muted); font-style:italic; }
.omoc-pencil {
  flex:none; appearance:none; cursor:pointer; padding:2px 7px; font-size:11px;
  border:1px solid var(--_f-border); border-radius:6px;
  background:transparent; color:var(--_f-muted);
}
.omoc-pencil:hover:not(:disabled) { color:var(--_f-fg); background:var(--_f-hover); }
.omoc-pencil:disabled { opacity:.55; cursor:default; }
.omoc-model-edit { display:flex; gap:5px; align-items:center; width:100%; min-width:0; flex-wrap:wrap; }
.omoc-model-edit .omoc-input { flex:1 1 200px; font-family:var(--_f-mono); }
.omoc-model-hint { font-size:10.5px; color:var(--_f-muted); overflow-wrap:anywhere; }
.omoc-rung.is-unavailable { color:var(--_f-destructive); text-decoration:line-through; }
.omoc-rung-flag {
  font-size:9px; color:var(--_f-destructive); border:1px solid var(--_f-destructive);
  border-radius:4px; padding:0 3px; margin-left:1px;
}

.omoc-model-picker {
  flex:1 1 100%; display:flex; flex-direction:column; gap:6px; min-width:0;
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
  padding:8px; background:var(--_f-card);
}
.omoc-model-picker-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.omoc-model-picker-title { font-size:11px; font-weight:600; overflow-wrap:anywhere; }
.omoc-model-picker-close {
  flex:none; border:0; background:transparent; color:var(--_f-muted);
  cursor:pointer; font-size:14px; line-height:1; padding:0 2px;
}
.omoc-model-picker-close:hover { color:var(--_f-fg); }
.omoc-model-list {
  display:flex; flex-direction:column; gap:7px; max-height:280px; overflow:auto;
  border-top:1px solid var(--_f-border); border-bottom:1px solid var(--_f-border);
  padding:6px 0;
}
.omoc-model-list [hidden] { display:none !important; }
.omoc-model-group { display:flex; flex-direction:column; gap:3px; }
.omoc-model-group-label {
  font-size:9.5px; text-transform:uppercase; letter-spacing:.06em; color:var(--_f-muted);
  padding:2px 3px;
}
.omoc-model-option {
  display:flex; flex-direction:column; gap:3px; border-radius:6px; padding:2px 3px;
}
.omoc-model-option.is-current { background:var(--_f-hover); }
.omoc-model-option.is-unavailable { opacity:.55; }
.omoc-model-option-main {
  display:flex; flex-wrap:wrap; align-items:baseline; gap:6px; width:100%;
  appearance:none; border:0; background:transparent; color:var(--_f-fg);
  text-align:left; cursor:pointer; padding:3px 4px; border-radius:5px;
}
.omoc-model-option-main:hover:not(:disabled) { background:var(--_f-hover); }
.omoc-model-option-main:disabled { cursor:default; }
.omoc-model-option-name { font-size:11.5px; font-weight:600; overflow-wrap:anywhere; }
.omoc-model-option-id { font-family:var(--_f-mono); font-size:10px; color:var(--_f-muted); overflow-wrap:anywhere; }
.omoc-model-option-flag { font-size:9.5px; color:var(--_f-destructive); border:1px solid var(--_f-destructive); border-radius:4px; padding:0 3px; }
.omoc-model-option-current { font-size:9.5px; color:var(--_f-primary); padding-left:4px; }
.omoc-variant-chips { display:flex; flex-wrap:wrap; gap:4px; padding:0 4px 4px; }
.omoc-variant-chip {
  appearance:none; cursor:pointer; font-size:10px; padding:1px 7px;
  border:1px solid var(--_f-border); border-radius:999px;
  background:transparent; color:var(--_f-muted);
}
.omoc-variant-chip:hover:not(:disabled) { color:var(--_f-fg); background:var(--_f-hover); }
.omoc-variant-chip.is-current { color:var(--_f-primary-foreground); background:var(--_f-primary); border-color:transparent; font-weight:600; }
.omoc-variant-chip:disabled { opacity:.55; cursor:default; }
.omoc-model-manual { font-size:10.5px; color:var(--_f-muted); }
.omoc-model-manual > summary { cursor:pointer; user-select:none; }
.omoc-model-manual > summary:hover { color:var(--_f-fg); }
.omoc-model-manual-body { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-top:5px; }
.omoc-model-manual-body .omoc-input { flex:1 1 180px; font-family:var(--_f-mono); }

.omoc-details { border:0; padding:0; margin:0; }
.omoc-details > summary {
  cursor:pointer; font-size:10.5px; color:var(--_f-muted); user-select:none;
}
.omoc-details > summary:hover { color:var(--_f-fg); }
.omoc-doc {
  margin:6px 0 0; padding:7px 8px; font-size:10.5px; line-height:1.5; white-space:pre-wrap;
  overflow-wrap:anywhere; color:var(--_f-muted);
  background:var(--_f-hover); border-radius:6px; max-height:180px; overflow-y:auto;
}

.omoc-body-editor { display:flex; flex-direction:column; gap:6px; margin-top:6px; }
.omoc-textarea {
  width:100%; min-height:230px; resize:vertical; padding:8px 9px;
  font-family:var(--_f-mono); font-size:11px; line-height:1.55;
  color:var(--_f-fg); background:var(--_f-hover);
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
}
.omoc-textarea:disabled { opacity:.55; }
.omoc-textarea::placeholder { color:var(--_f-muted); }
.omoc-body-actions { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
.omoc-charcount { font-size:10px; color:var(--_f-muted); font-variant-numeric:tabular-nums; }
.omoc-ref-chain { display:flex; flex-direction:column; gap:5px; padding:7px 8px; background:var(--_f-hover); border-radius:6px; }
.omoc-ref-persona { font-size:11px; font-weight:650; }

.omoc-badge {
  flex:none; display:inline-block; padding:1px 6px 2px; font-size:9.5px; font-weight:650;
  letter-spacing:.03em; border-radius:999px; border:1px solid var(--_f-border);
  color:var(--_f-muted); white-space:nowrap;
}
.omoc-badge.is-success { border-color:var(--_f-success); color:var(--_f-success); }
.omoc-badge.is-warning { border-color:var(--_f-warning); color:var(--_f-warning); }
.omoc-badge.is-error { border-color:var(--_f-destructive); color:var(--_f-destructive); }
.omoc-badge.is-info { border-color:var(--_f-info); color:var(--_f-info); }

.omoc-skeleton { display:flex; flex-direction:column; gap:8px; }
.omoc-skeleton-item {
  height:64px; border-radius:var(--_f-radius);
  background:var(--_f-hover);
  animation:omoc-pulse 1.3s ease-in-out infinite;
}
.omoc-skeleton-item:nth-child(2) { animation-delay:.15s; }
.omoc-skeleton-item:nth-child(3) { animation-delay:.3s; }
@keyframes omoc-pulse { 0%,100% { opacity:.55; } 50% { opacity:1; } }

.omoc-stats { display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; }
.omoc-stat {
  padding:8px 10px; border:1px solid var(--_f-border);
  border-radius:var(--_f-radius); background:var(--_f-card); min-width:0;
}
.omoc-stat-value { font-size:17px; font-weight:700; font-variant-numeric:tabular-nums; }
.omoc-stat-label { font-size:10px; text-transform:uppercase; letter-spacing:.06em; color:var(--_f-muted); margin-top:2px; }
.omoc-weights { display:flex; gap:4px; flex-wrap:wrap; align-items:center; }
.omoc-weights > span { font-size:10.5px; color:var(--_f-muted); }
.omoc-chips { display:flex; gap:5px; flex-wrap:wrap; }

.omoc-table-wrap { overflow-x:auto; border:1px solid var(--_f-border); border-radius:var(--_f-radius); }
.omoc-table { width:100%; border-collapse:collapse; font-size:11.5px; min-width:520px; }
.omoc-table th {
  text-align:left; font-size:9.5px; text-transform:uppercase; letter-spacing:.06em;
  color:var(--_f-muted); font-weight:600; padding:6px 9px;
  border-bottom:1px solid var(--_f-border); white-space:nowrap;
}
.omoc-table td { padding:5px 9px; border-bottom:1px solid var(--_f-border); vertical-align:top; }
.omoc-table tr:last-child > td { border-bottom:0; }
.omoc-table .omoc-id { font-size:11px; white-space:nowrap; }
.omoc-table .omoc-cat { color:var(--_f-muted); white-space:nowrap; }
.omoc-mini { display:flex; gap:3px; flex-wrap:wrap; }
.omoc-judge { font-size:10.5px; color:var(--_f-muted); white-space:nowrap; }

.omoc-command {
  display:block; padding:7px 9px; font-size:10.5px; line-height:1.5; overflow-wrap:anywhere;
  background:var(--_f-hover); border-radius:6px;
  user-select:all; color:var(--_f-fg);
}

@media (prefers-color-scheme: light) {
  .omoc {
    --_f-fg: var(--oc-fg, #1a1c22);
    --_f-muted: var(--oc-muted, #61646b);
    --_f-card: var(--oc-card, #ffffff);
    --_f-hover: var(--oc-hover, #eceef1);
    --_f-border: var(--oc-border, #d6d9df);
    --_f-primary: var(--oc-primary, #3b63d8);
    --_f-primary-foreground: var(--oc-primary-foreground, #ffffff);
    --_f-success: var(--oc-success, #1b7f47);
    --_f-warning: var(--oc-warning, #a36508);
    --_f-destructive: var(--oc-destructive, #cd3439);
    --_f-info: var(--oc-info, #3b63d8);
  }
}
`;

// -------------------------------------------------------------------- app

type AppState =
  | { kind: 'connecting' }
  | { kind: 'loading' }
  | { kind: 'ready'; state: ServiceState }
  | { kind: 'failed'; title: string; detail: string };

type ReportState =
  | { kind: 'unloaded' }
  | { kind: 'loading' }
  | { kind: 'none' }
  | { kind: 'ready'; report: HarnessReport }
  | { kind: 'failed'; detail: string };

type Banner = {
  tone: Tone;
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
  sticky?: boolean;
};

const PROJECT_DIR_KEY = 'omoc.projectDir';
const PACK_DIR_KEY = 'omoc.packDir';
const DEFAULT_PROJECT_DIR = '/home/dev/coding/omoc-testing';
const DEFAULT_PACK_DIR = '/home/dev/coding/openchamber-orchestration';
const MAX_BODY_LENGTH = 100_000;

const root = document.querySelector('#app');
if (!root) throw new Error('missing #app');

const bridge = connectBridge();

const store = (() => {
  // Sandboxed frames may deny localStorage entirely; fall back to memory.
  const memory = new Map<string, string>();
  let usable = false;
  try {
    const probe = '__omoc_probe';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    usable = true;
  } catch {
    usable = false;
  }
  return {
    get(key: string): string | null {
      if (usable) {
        try {
          return window.localStorage.getItem(key);
        } catch {
          /* fall through */
        }
      }
      return memory.get(key) ?? null;
    },
    set(key: string, value: string): void {
      if (usable) {
        try {
          window.localStorage.setItem(key, value);
          return;
        } catch {
          /* fall through */
        }
      }
      memory.set(key, value);
    },
  };
})();

let projectDir = store.get(PROJECT_DIR_KEY) ?? DEFAULT_PROJECT_DIR;
let packDir = store.get(PACK_DIR_KEY) ?? DEFAULT_PACK_DIR;

let appState: AppState = { kind: 'connecting' };
let reportState: ReportState = { kind: 'unloaded' };
let activeTab: 'agents' | 'report' = 'agents';
let banner: Banner | null = null;
let bannerTimer: ReturnType<typeof setTimeout> | null = null;
let regenerating = false;
let inputsDirty = false;

// Ephemeral editing state — read by paint(), written by the card builders.
// modelPicker: the agent whose model popup is open (null = display).
// busy disables the picker while /set-agent-model runs.
type ModelPickerState = { id: string; query: string; expanded: string | null; busy: boolean };
let modelPicker: ModelPickerState | null = null;
// Live OpenCode model catalog for the picker (lazy, service-cached).
let modelCatalog: ModelCatalog | null = null;
let modelCatalogLoading: Promise<void> | null = null;
let modelCatalogError: string | null = null;
// Body editor bookkeeping per agent id: open editors survive repaints, drafts
// live in a map so a repaint never loses typed text.
const bodyOpen = new Set<string>();
const bodyDraft = new Map<string, string>();
const bodyCache = new Map<string, string>();
const bodyLoading = new Set<string>();
const bodySaving = new Set<string>();

// Serialized /state loads: a change while one is in flight re-runs afterwards,
// and only the latest issued load may paint.
let loadSeq = 0;
let loadBusy = false;
let loadDirty = false;

let reportSeq = 0;

const clearBannerTimer = (): void => {
  if (bannerTimer) {
    clearTimeout(bannerTimer);
    bannerTimer = null;
  }
};

const showBanner = (value: Banner, autoDismissMs = 0): void => {
  clearBannerTimer();
  banner = value;
  paint();
  if (!value.sticky && autoDismissMs > 0) {
    bannerTimer = setTimeout(() => {
      bannerTimer = null;
      if (banner === value) {
        banner = null;
        paint();
      }
    }, autoDismissMs);
  }
};

const dismissBanner = (): void => {
  clearBannerTimer();
  banner = null;
  paint();
};

const clearEditorCaches = (): void => {
  bodyDraft.clear();
  bodyCache.clear();
  bodyLoading.clear();
};

// ------------------------------------------------------------------ fetching

const serviceRequest = async (
  method: 'GET' | 'POST',
  path: string,
  options: { query?: Record<string, string>; body?: unknown } = {},
): Promise<unknown> => {
  const response = await bridge.serviceRequest({
    method,
    path,
    query: options.query,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const parsed = parseJson<Record<string, unknown>>(response.body);
  if (response.status >= 400) {
    throw new Error(
      (typeof parsed?.error === 'string' && parsed.error) || `Dienst antwortete mit HTTP ${response.status}`,
    );
  }
  if (!parsed || parsed.ok !== true) {
    throw new Error(typeof parsed?.error === 'string' && parsed.error ? parsed.error : 'Ungültige Antwort des Dienstes.');
  }
  return parsed;
};

const readModelInfo = (value: unknown): ModelInfo | null => {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.providerID !== 'string' || typeof raw.modelID !== 'string') return null;
  return {
    providerID: raw.providerID,
    modelID: raw.modelID,
    name: typeof raw.name === 'string' && raw.name ? raw.name : raw.modelID,
    variants: (Array.isArray(raw.variants) ? raw.variants : []).filter((variant): variant is string => typeof variant === 'string'),
  };
};

/** Lazy /models fetch (service caches 60 s); callers paint when it resolves. */
const ensureModelCatalog = async (): Promise<void> => {
  if (modelCatalog) return;
  if (modelCatalogLoading) return modelCatalogLoading;
  modelCatalogLoading = (async () => {
    try {
      const raw = await serviceRequest('GET', '/models', { query: { projectDir } }) as Record<string, unknown>;
      modelCatalog = {
        source: raw.source === 'opencode' ? 'opencode' : 'none',
        fetchedAt: typeof raw.fetchedAt === 'string' ? raw.fetchedAt : '',
        models: (Array.isArray(raw.models) ? raw.models : [])
          .map(readModelInfo)
          .filter((model): model is ModelInfo => model !== null),
        chainsModels: (Array.isArray(raw.chainsModels) ? raw.chainsModels : [])
          .flatMap((entry) => {
            if (!entry || typeof entry !== 'object') return [];
            const ref = entry as Record<string, unknown>;
            return typeof ref.providerID === 'string' && typeof ref.modelID === 'string'
              ? [{ providerID: ref.providerID, modelID: ref.modelID }]
              : [];
          }),
      };
      modelCatalogError = null;
    } catch (error) {
      modelCatalog = { source: 'none', fetchedAt: '', models: [], chainsModels: [] };
      modelCatalogError = errorDetail(error);
    } finally {
      modelCatalogLoading = null;
    }
  })();
  return modelCatalogLoading;
};

const asAgentRow = (raw: unknown): AgentRow | null => {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.id !== 'string' || typeof value.file !== 'string') return null;
  return {
    id: value.id,
    file: value.file,
    model: typeof value.model === 'string' && value.model ? value.model : null,
    modelAvailable: value.modelAvailable === true ? true : value.modelAvailable === false ? false : null,
    inReference: value.inReference === true,
    bodyLength: typeof value.bodyLength === 'number' && Number.isFinite(value.bodyLength) ? value.bodyLength : 0,
    customized: value.customized === true,
    agentPackVersion: typeof value.agentPackVersion === 'string' && value.agentPackVersion ? value.agentPackVersion : null,
    stale: value.stale === true,
  };
};

const readChainRung = (value: unknown): ChainRung | null => {
  if (!value || typeof value !== 'object') return null;
  const rung = value as Record<string, unknown>;
  if (typeof rung.ref !== 'string' || !rung.ref.trim()) return null;
  return { ref: rung.ref, available: rung.available === true ? true : rung.available === false ? false : null };
};

const readChain = (value: unknown): Chain | null => {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.persona !== 'string') return null;
  const rungs = (input: unknown): ChainRung[] => (Array.isArray(input) ? input : [])
    .map(readChainRung)
    .filter((rung): rung is ChainRung => rung !== null);
  const group = (input: unknown): Record<string, ChainRung[]> | null => {
    if (!input || typeof input !== 'object') return null;
    return Object.fromEntries(Object.entries(input as Record<string, unknown>).map(([key, list]) => [key, rungs(list)]));
  };
  return {
    persona: raw.persona,
    default: Array.isArray(raw.default) ? rungs(raw.default) : null,
    tiers: group(raw.tiers),
    overlays: group(raw.overlays),
  };
};

const stateFromRaw = (raw: Record<string, unknown>): ServiceState => ({
  projectDir: typeof raw.projectDir === 'string' ? raw.projectDir : projectDir,
  packInstalled: raw.packInstalled === true,
  generator: typeof raw.generator === 'string' ? raw.generator : null,
  chainsDoc: typeof raw.chainsDoc === 'string' ? raw.chainsDoc : null,
  chains: (Array.isArray(raw.chains) ? raw.chains : []).map(readChain).filter((chain): chain is Chain => chain !== null),
  agents: (Array.isArray(raw.agents) ? raw.agents : []).map(asAgentRow).filter((entry): entry is AgentRow => entry !== null),
  reference: (Array.isArray(raw.reference) ? raw.reference as ReferenceEntry[] : [])
    .filter((entry) => entry && typeof entry.kind === 'string' && typeof entry.agentId === 'string'),
  bundledPackVersion: typeof raw.bundledPackVersion === 'string' && raw.bundledPackVersion ? raw.bundledPackVersion : null,
  installedPackVersion: typeof raw.installedPackVersion === 'string' && raw.installedPackVersion ? raw.installedPackVersion : null,
  packOutdated: raw.packOutdated === true,
  latestRelease: (() => {
    if (!raw.latestRelease || typeof raw.latestRelease !== 'object') return null;
    const release = raw.latestRelease as Record<string, unknown>;
    return typeof release.tag === 'string' && typeof release.version === 'string'
      ? { tag: release.tag, version: release.version, url: typeof release.url === 'string' ? release.url : '', checkedAt: '' }
      : null;
  })(),
  releaseNewer: raw.releaseNewer === true,
  codegraph: (() => {
    const value = raw.codegraph && typeof raw.codegraph === 'object' ? raw.codegraph as Record<string, unknown> : {};
    return { cli: value.cli === true, indexed: value.indexed === true };
  })(),
  modelAvailability: (() => {
    const value = raw.modelAvailability && typeof raw.modelAvailability === 'object'
      ? raw.modelAvailability as Record<string, unknown>
      : {};
    return {
      source: value.source === 'opencode' ? 'opencode' : 'none',
      fetchedAt: typeof value.fetchedAt === 'string' ? value.fetchedAt : null,
      unavailableConfiguredCount: typeof value.unavailableConfiguredCount === 'number'
        && Number.isFinite(value.unavailableConfiguredCount)
        ? value.unavailableConfiguredCount
        : null,
      unavailableConfiguredRefs: (Array.isArray(value.unavailableConfiguredRefs) ? value.unavailableConfiguredRefs : [])
        .filter((ref): ref is string => typeof ref === 'string'),
    };
  })(),
});

const readState = async (): Promise<ServiceState> =>
  stateFromRaw(await serviceRequest('GET', '/state', { query: { projectDir } }) as Record<string, unknown>);

const checkServiceAlive = async (): Promise<boolean> => {
  try {
    await serviceRequest('GET', '/health');
    return true;
  } catch {
    return false;
  }
};

const loadState = async (): Promise<void> => {
  if (loadBusy) {
    loadDirty = true;
    return;
  }
  loadBusy = true;
  const seq = ++loadSeq;
  try {
    const state = await readState();
    if (seq !== loadSeq) return;
    appState = { kind: 'ready', state };
    if (banner && banner.sticky) dismissBanner();
    paint();
    // Warm the picker cache once per state load; badges already come from /state.
    void ensureModelCatalog().then(() => {
      if (modelPicker) paint();
    });
  } catch (error) {
    if (seq !== loadSeq) return;
    const alive = await checkServiceAlive();
    if (seq !== loadSeq) return;
    appState = {
      kind: 'failed',
      title: alive ? 'Zustand konnte nicht geladen werden' : 'Dienst nicht erreichbar',
      detail: errorDetail(error),
    };
    paint();
  } finally {
    loadBusy = false;
    if (loadDirty) {
      loadDirty = false;
      void loadState();
    }
  }
};

const loadReport = async (): Promise<void> => {
  const seq = ++reportSeq;
  reportState = { kind: 'loading' };
  paint();
  try {
    const raw = await serviceRequest('GET', '/report', { query: { projectDir, packDir } }) as Record<string, unknown>;
    if (seq !== reportSeq) return;
    if (raw.found === true) {
      const report = raw.report as HarnessReport | undefined;
      if (!report || typeof report !== 'object') throw new Error('Report enthält keine verwertbaren Daten.');
      reportState = { kind: 'ready', report };
    } else {
      reportState = { kind: 'none' };
    }
    paint();
  } catch (error) {
    if (seq !== reportSeq) return;
    reportState = { kind: 'failed', detail: errorDetail(error) };
    paint();
  }
};

const applyDirs = (): void => {
  projectDir = (inputProject.value.trim() || DEFAULT_PROJECT_DIR);
  packDir = (inputPack.value.trim() || DEFAULT_PACK_DIR);
  store.set(PROJECT_DIR_KEY, projectDir);
  store.set(PACK_DIR_KEY, packDir);
  modelPicker = null;
  modelCatalog = null;
  modelCatalogError = null;
  bodyOpen.clear();
  clearEditorCaches();
  void loadState();
  if (reportState.kind !== 'unloaded') void loadReport();
};

// -------------------------------------------------------------- user actions

/** Replaces one agent entry in the current state (used after a successful save). */
const mergeAgent = (entry: AgentRow): void => {
  if (appState.kind !== 'ready') return;
  const agents = appState.state.agents;
  const index = agents.findIndex((agent) => agent.id === entry.id);
  if (index === -1) agents.push(entry);
  else agents[index] = entry;
};

const fetchAgentBody = async (id: string): Promise<void> => {
  if (bodyCache.has(id) || bodyLoading.has(id)) return;
  bodyLoading.add(id);
  paint();
  try {
    const raw = await serviceRequest('GET', '/agent-body', { query: { projectDir, agentId: id } }) as Record<string, unknown>;
    if (typeof raw.body === 'string') bodyCache.set(id, raw.body);
  } catch (error) {
    bodyCache.set(id, '');
    showBanner({ tone: 'error', title: `Prompt von ${id} konnte nicht geladen werden`, detail: errorDetail(error) });
    paint();
    return;
  } finally {
    bodyLoading.delete(id);
  }
  paint();
};

const saveAgentBody = async (id: string, value: string): Promise<void> => {
  if (bodySaving.has(id)) return;
  if (value.trim().length === 0) {
    showBanner({ tone: 'error', title: 'Prompt ist leer', detail: 'Der Prompt-Text darf nicht leer sein.' });
    return;
  }
  if (value.length > MAX_BODY_LENGTH) {
    showBanner({ tone: 'error', title: 'Prompt zu lang', detail: `${fmtChars(value.length)} Zeichen — erlaubt sind ${fmtChars(MAX_BODY_LENGTH)}.` });
    return;
  }
  bodySaving.add(id);
  bodyDraft.set(id, value); // keep the typed text alive across the repaint
  paint();
  try {
    const raw = await serviceRequest('POST', '/set-agent-body', { body: { projectDir, agentId: id, body: value } }) as Record<string, unknown>;
    bodySaving.delete(id);
    bodyCache.set(id, value);
    bodyDraft.delete(id);
    const agent = appState.kind === 'ready' ? appState.state.agents.find((entry) => entry.id === id) : undefined;
    if (agent) {
      mergeAgent({ ...agent, bodyLength: typeof raw.bodyLength === 'number' ? raw.bodyLength : value.length, customized: true });
    }
    showBanner({ tone: 'success', title: `Prompt von ${id} gespeichert` }, 4_000);
    paint();
  } catch (error) {
    bodySaving.delete(id);
    showBanner({ tone: 'error', title: `Prompt von ${id} konnte nicht gespeichert werden`, detail: errorDetail(error) });
    paint();
  }
};

const saveAgentModel = async (id: string, value: string): Promise<void> => {
  if (modelPicker?.busy) return;
  const trimmed = value.trim();
  const MODEL_RE = /^[\w.-]+\/[\w.-]+(#\w+)?$/;
  if (!MODEL_RE.test(trimmed)) {
    showBanner({
      tone: 'error',
      title: 'Ungültiges Modell',
      detail: 'Format: provider/model[#variant], z. B. opencode-go/glm-5.3-flash#high',
    });
    return;
  }
  modelPicker = { id, query: modelPicker?.query ?? '', expanded: modelPicker?.expanded ?? null, busy: true };
  paint();
  try {
    const raw = await serviceRequest('POST', '/set-agent-model', { body: { projectDir, agentId: id, model: trimmed } }) as Record<string, unknown>;
    const entry = asAgentRow(raw.agent);
    if (!entry) throw new Error('Der Dienst lieferte keinen aktualisierten Agenten.');
    mergeAgent(entry);
    modelPicker = null;
    showBanner({ tone: 'success', title: `Modell von ${id} gespeichert`, detail: trimmed }, 4_000);
    paint();
  } catch (error) {
    // Revert: close the picker and fall back to the previously stored model.
    modelPicker = null;
    showBanner({ tone: 'error', title: `Modell von ${id} konnte nicht gespeichert werden`, detail: errorDetail(error) });
    paint();
  }
};

// --------------------------------------------------------------- regenerate

const runRegenerate = async (): Promise<void> => {
  if (regenerating) return;
  regenerating = true;
  paint();
  try {
    const raw = await serviceRequest('POST', '/regenerate', { body: { projectDir } }) as Record<string, unknown>;
    const output = (raw.output ?? {}) as { stdout?: unknown; stderr?: unknown; code?: unknown };
    const stderr = typeof output.stderr === 'string' ? output.stderr : '';
    const code = typeof output.code === 'number' ? output.code : 0;
    appState = { kind: 'ready', state: stateFromRaw(raw) };
    const state = (appState as { kind: 'ready'; state: ServiceState }).state;
    const warning = code !== 0 || stderr.trim().length > 0;
    showBanner({
      tone: warning ? 'warning' : 'success',
      title: warning ? 'Generierung beendet, mit Ausgabe' : 'Fehlende Agents erzeugt',
      detail: [
        `${state.agents.length} Agenten · ${state.reference.length} Referenz-Hinweis${state.reference.length === 1 ? '' : 'e'}`,
        stderr.trim() ? `stderr: ${trimTail(stderr)}` : '',
      ].filter(Boolean).join('\n') || undefined,
    }, 12_000);
    paint();
  } catch (error) {
    showBanner({
      tone: 'error',
      title: 'Generierung fehlgeschlagen',
      detail: errorDetail(error),
    });
  } finally {
    regenerating = false;
    paint();
  }
};

// ------------------------------------------------------------ pack activate/update

let packBusy: 'activate' | 'update-release' | 'update-bundled' | 'fresh-install' | 'deactivate' | null = null;

/** Summarises an activate/update response for the feedback banner. */
const packOutputDetail = (raw: Record<string, unknown>): string | undefined => {
  const output = (raw.output ?? {}) as { steps?: unknown; stdout?: unknown; stderr?: unknown; code?: unknown };
  const steps = Array.isArray(output.steps) ? output.steps.filter((s): s is string => typeof s === 'string') : [];
  const stdout = typeof output.stdout === 'string' ? output.stdout : '';
  const stderr = typeof output.stderr === 'string' ? output.stderr : '';
  const code = typeof output.code === 'number' ? output.code : 0;
  const parts = [steps.join(' · '), stdout.trim() ? trimTail(stdout, 240) : ''];
  if (stderr.trim() || code !== 0) parts.push(`stderr: ${trimTail(stderr)}`);
  return parts.filter(Boolean).join('\n') || undefined;
};

const runPackActivate = async (): Promise<void> => {
  if (packBusy) return;
  packBusy = 'activate';
  paint();
  try {
    const raw = await serviceRequest('POST', '/activate', { body: { projectDir } }) as Record<string, unknown>;
    appState = { kind: 'ready', state: stateFromRaw(raw) };
    clearEditorCaches();
    showBanner({ tone: 'success', title: 'Pack aktiviert', detail: packOutputDetail(raw) }, 10_000);
    paint();
  } catch (error) {
    showBanner({ tone: 'error', title: 'Aktivierung fehlgeschlagen', detail: errorDetail(error) });
  } finally {
    packBusy = null;
    paint();
  }
};

const runPackUpdate = async (source: 'release' | 'bundled'): Promise<void> => {
  if (packBusy) return;
  packBusy = source === 'release' ? 'update-release' : 'update-bundled';
  paint();
  try {
    const raw = await serviceRequest('POST', '/update-pack', { body: { projectDir, source } }) as Record<string, unknown>;
    appState = { kind: 'ready', state: stateFromRaw(raw) };
    clearEditorCaches();
    const output = (raw.output ?? {}) as { source?: unknown; fetchedFiles?: unknown };
    const fromRelease = output.source === 'release';
    const fetched = typeof output.fetchedFiles === 'number' ? output.fetchedFiles : null;
    showBanner({
      tone: 'success',
      title: fromRelease
        ? `Release gepullt${fetched !== null ? ` (${fetched} Dateien, sha256-geprüft)` : ''}`
        : 'Pack aktualisiert (gebündelt)',
      detail: packOutputDetail(raw),
    }, 12_000);
    paint();
  } catch (error) {
    showBanner({ tone: 'error', title: 'Aktualisierung fehlgeschlagen', detail: errorDetail(error) });
  } finally {
    packBusy = null;
    paint();
  }
};

const runFreshInstall = async (): Promise<void> => {
  if (packBusy) return;
  packBusy = 'fresh-install';
  paint();
  try {
    const raw = await serviceRequest('POST', '/fresh-install', { body: { projectDir } }) as Record<string, unknown>;
    appState = { kind: 'ready', state: stateFromRaw(raw) };
    clearEditorCaches();
    showBanner({ tone: 'success', title: 'Fresh-Install abgeschlossen', detail: packOutputDetail(raw) }, 12_000);
    paint();
  } catch (error) {
    showBanner({ tone: 'error', title: 'Fresh-Install fehlgeschlagen', detail: errorDetail(error) });
  } finally {
    packBusy = null;
    paint();
  }
};

const runDeactivate = async (): Promise<void> => {
  if (packBusy) return;
  packBusy = 'deactivate';
  paint();
  try {
    const raw = await serviceRequest('POST', '/deactivate', { body: { projectDir } }) as Record<string, unknown>;
    appState = { kind: 'ready', state: stateFromRaw(raw) };
    clearEditorCaches();
    showBanner({ tone: 'success', title: 'Pack deaktiviert', detail: packOutputDetail(raw) }, 12_000);
    paint();
  } catch (error) {
    showBanner({ tone: 'error', title: 'Deaktivierung fehlgeschlagen', detail: errorDetail(error) });
  } finally {
    packBusy = null;
    paint();
  }
};

// -------------------------------------------------------------- dom builders

const badge = (tone: Tone | 'neutral', label: string, title?: string): HTMLElement => {
  const node = el('span', `omoc-badge${tone === 'neutral' ? '' : ` is-${tone}`}`, label);
  if (title) node.title = title;
  return node;
};

const buildBanner = (value: Banner): HTMLElement => {
  const node = el('div', `omoc-banner is-${value.tone}`);
  node.setAttribute('role', 'status');
  node.append(el('span', 'omoc-glyph',
    value.tone === 'success' ? '✓' : value.tone === 'error' ? '×' : value.tone === 'warning' ? '!' : 'i'));
  const body = el('div', 'omoc-banner-body');
  body.append(el('div', 'omoc-banner-title', value.title));
  if (value.detail) {
    const text = el('div', 'omoc-banner-text', value.detail);
    body.append(text);
  }
  node.append(body);
  if (value.action) {
    const action = el('button', 'omoc-banner-action', value.action.label);
    action.type = 'button';
    action.addEventListener('click', value.action.onClick);
    node.append(action);
  }
  const close = el('button', 'omoc-banner-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Hinweis schließen');
  close.addEventListener('click', dismissBanner);
  node.append(close);
  return node;
};

/**
 * Compact CodeGraph readiness line for the active project. The pack's seeker
 * agent may use exactly one skill (`codegraph`), which shells out to the CLI
 * and reads the project index — so both pieces are reported here.
 */
const buildCodegraphHint = (state: ServiceState): HTMLElement => {
  const row = el('div', 'omoc-pack-ok');
  if (!state.codegraph.cli) {
    row.append(badge('warning', 'codegraph'), el('span', '',
      'CodeGraph-CLI nicht im PATH gefunden — die codegraph-Skill des Seeker-Agents benötigt sie.'));
    row.title = 'Die Skill startet `codegraph` aus dem PATH; ohne CLI ist sie für den Seeker-Agent nicht nutzbar.';
    return row;
  }
  if (!state.codegraph.indexed) {
    row.append(badge('info', 'codegraph'), el('span', '',
      'Projekt hat noch keinen .codegraph/-Index — die Skill findet nichts zum Abfragen.'));
    row.title = 'Die CLI ist installiert; der Projektordner enthält aber noch kein .codegraph/-Verzeichnis.';
    return row;
  }
  row.append(badge('success', 'codegraph'), el('span', '', 'bereit (CLI + Projektindex)'));
  return row;
};

const buildModelHint = (state: ServiceState): HTMLElement | null => {
  const availability = state.modelAvailability;
  const row = el('div', 'omoc-pack-ok');
  if (availability.source !== 'opencode') {
    row.append(badge('info', 'modelle'), el('span', '',
      'Verfügbare Modelle konnten nicht geladen werden (opencode CLI).'));
    row.title = 'Die Modellliste (`opencode api get /api/model`) ist nicht erreichbar; Verfügbarkeits-Badges entfallen, die Modellauswahl bleibt manuell möglich.';
    return row;
  }
  const count = availability.unavailableConfiguredCount ?? 0;
  if (count <= 0) return null;
  const refs = availability.unavailableConfiguredRefs;
  const shown = refs.length > 6 ? [...refs.slice(0, 6), '…'] : refs;
  row.append(badge('warning', 'modelle'), el('span', '',
    `${count} konfigurierte Modelle sind nicht verfügbar: ${shown.join(', ')}`));
  row.title = refs.join('\n');
  return row;
};

/**
 * Persistent pack state banner (above the tabs). Drives the extension's role
 * as distribution vehicle: activate when missing, update when outdated,
 * subtle confirmation when fresh.
 */
const buildPackBanner = (state: ServiceState): HTMLElement | null => {
  const bundled = state.bundledPackVersion;
  if (!state.installedPackVersion) {
    const node = el('div', 'omoc-banner is-info');
    node.setAttribute('role', 'status');
    node.append(el('span', 'omoc-glyph', 'i'));
    const body = el('div', 'omoc-banner-body');
    body.append(el('div', 'omoc-banner-title', 'Pack nicht installiert'));
    body.append(el('div', 'omoc-banner-text',
      `In ${state.projectDir || projectDir} ist oh-my-openchamber nicht installiert. Die Extension bringt das Pack mit (v${bundled ?? '?'}).`));
    const action = el('button', `omoc-banner-action is-primary${packBusy === 'activate' ? ' is-busy' : ''}`, 'Pack aktivieren');
    action.type = 'button';
    action.disabled = packBusy !== null || !projectDir.trim();
    action.addEventListener('click', () => void runPackActivate());
    body.append(action);
    node.append(body);
    return node;
  }
  if (state.releaseNewer && state.latestRelease) {
    const release = state.latestRelease;
    const node = el('div', 'omoc-banner is-info');
    node.setAttribute('role', 'status');
    node.append(el('span', 'omoc-glyph', 'i'));
    const body = el('div', 'omoc-banner-body');
    body.append(el('div', 'omoc-banner-title', `Neues Pack-Release ${release.version} verfügbar`));
    body.append(el('div', 'omoc-banner-text',
      'Vom Pack-Repository (GitHub, manifest- und sha256-geprüft). Agentendateien behalten Modell und <!-- custom:begin -->-Blöcke; chains.json bleibt unangetastet.'));
    const action = el('button', `omoc-banner-action is-primary${packBusy === 'update-release' ? ' is-busy' : ''}`, 'Aus GitHub aktualisieren');
    action.type = 'button';
    action.disabled = packBusy !== null || !projectDir.trim();
    action.addEventListener('click', () => void runPackUpdate('release'));
    body.append(action);
    const fallback = el('button', `omoc-banner-action${packBusy === 'update-bundled' ? ' is-busy' : ''}`, 'Alternativ: gebündelt aktualisieren');
    fallback.type = 'button';
    fallback.title = 'Offline-Pfad: die bei Build gebündelte Pack-Version (ohne GitHub-API).';
    fallback.disabled = packBusy !== null || !projectDir.trim();
    fallback.addEventListener('click', () => void runPackUpdate('bundled'));
    body.append(fallback);
    node.append(body);
    return node;
  }
  if (state.packOutdated) {
    const node = el('div', 'omoc-banner is-warning');
    node.setAttribute('role', 'status');
    node.append(el('span', 'omoc-glyph', '!'));
    const body = el('div', 'omoc-banner-body');
    body.append(el('div', 'omoc-banner-title',
      `Pack veraltet (installiert ${state.installedPackVersion} → verfügbar ${bundled ?? '?'})`));
    body.append(el('div', 'omoc-banner-text',
      'Aktualisieren überschreibt Pack-Ressourcen und frischt die Agent-Doctrine auf — Modelle, chains.json und <!-- custom:begin -->-Blöcke bleiben erhalten.'));
    const action = el('button', `omoc-banner-action is-primary${packBusy === 'update-bundled' ? ' is-busy' : ''}`, 'Pack aktualisieren');
    action.type = 'button';
    action.disabled = packBusy !== null || !projectDir.trim();
    action.addEventListener('click', () => void runPackUpdate('bundled'));
    body.append(action);
    node.append(body);
    return node;
  }
  const ok = el('div', 'omoc-pack-ok');
  ok.append(el('span', 'omoc-glyph is-success', '✓'), el('span', '', `oh-my-openchamber v${bundled ?? '?'} aktuell`));
  return ok;
};

const buildRungs = (group: ChainGroup): HTMLElement => {
  const wrap = el('div', 'omoc-chain-group');
  if (group.label) wrap.append(el('span', 'omoc-chain-label', group.label));
  const rungs = el('span', 'omoc-rungs');
  if (group.rungs.length === 0) {
    rungs.append(el('span', 'omoc-rung is-empty', 'keine Rungs'));
  }
  group.rungs.forEach((rung, index) => {
    if (index > 0) rungs.append(el('span', 'omoc-arrow', '→'));
    const full = rung.variant ? `${rung.model}#${rung.variant}` : rung.model;
    const unavailable = rung.available === false;
    const node = el('span', `${index === 0 ? 'omoc-rung is-primary' : 'omoc-rung is-fallback'}${unavailable ? ' is-unavailable' : ''}`, shortModel(full));
    node.title = unavailable ? `${full} — nicht verfügbar (fehlt in der OpenCode-Modellliste)` : full;
    rungs.append(node);
    if (unavailable) rungs.append(el('span', 'omoc-rung-flag', 'nicht verfügbar'));
  });
  wrap.append(rungs);
  return wrap;
};

// ---------------------------------------------------------------- agent card

const splitModelRef = (ref: string | null): { base: string; variant: string | null } => {
  if (!ref) return { base: '', variant: null };
  const hash = ref.indexOf('#');
  return hash > 0 ? { base: ref.slice(0, hash), variant: ref.slice(hash + 1) } : { base: ref, variant: null };
};

/**
 * Model popup: searchable list grouped by provider (name primary, id secondary),
 * variant chips on expansion, unavailable entries greyed out and not selectable,
 * plus a manual-entry fallback for models the live list does not know.
 */
const buildModelPicker = (agentId: string, current: string | null): HTMLElement => {
  const picker = modelPicker;
  if (!picker) return el('span');
  const { base: currentBase, variant: currentVariant } = splitModelRef(current);
  const wrap = el('div', 'omoc-model-picker');
  const head = el('div', 'omoc-model-picker-head');
  head.append(el('span', 'omoc-model-picker-title', `Modell für ${agentId}`));
  const close = el('button', 'omoc-model-picker-close', '×') as HTMLButtonElement;
  close.type = 'button';
  close.setAttribute('aria-label', 'Modellauswahl schließen');
  close.addEventListener('click', () => {
    modelPicker = null;
    paint();
  });
  head.append(close);
  wrap.append(head);

  const search = el('input', 'omoc-input') as HTMLInputElement;
  search.type = 'search';
  search.placeholder = 'Modell suchen (Name, provider/model) …';
  search.value = picker.query;
  search.spellcheck = false;
  search.setAttribute('aria-label', `Modelle für ${agentId} durchsuchen`);
  wrap.append(search);

  const list = el('div', 'omoc-model-list');
  const catalog = modelCatalog;
  const filterables: HTMLElement[] = [];
  if (!catalog) {
    list.append(el('span', 'omoc-hint', modelCatalogError
      ? `Modellliste nicht verfügbar (${modelCatalogError}) — nutze „Eigenes Modell…“.`
      : 'Modellliste wird geladen …'));
  } else {
    const liveKeys = new Set(catalog.models.map((model) => `${model.providerID}/${model.modelID}`));
    const extras: ModelInfo[] = catalog.chainsModels
      .filter((model) => !liveKeys.has(`${model.providerID}/${model.modelID}`))
      .map((model) => ({ ...model, name: `${model.modelID} (chains.json)`, variants: [] }));
    const all = [...catalog.models, ...extras];
    const byProvider = new Map<string, ModelInfo[]>();
    for (const model of all) {
      const bucket = byProvider.get(model.providerID) ?? [];
      bucket.push(model);
      byProvider.set(model.providerID, bucket);
    }
    for (const [providerID, models] of [...byProvider.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const group = el('div', 'omoc-model-group');
      group.append(el('div', 'omoc-model-group-label', providerID));
      for (const model of models) {
        const key = `${providerID}/${model.modelID}`;
        // The live list decides availability; chains-only refs are unknown (but
        // selectable) when the live list is entirely unavailable.
        const available = catalog.source === 'opencode' ? liveKeys.has(key) : null;
        const row = el('div', `omoc-model-option${available === false ? ' is-unavailable' : ''}${currentBase === key ? ' is-current' : ''}`);
        row.dataset.search = `${model.name} ${key}`.toLowerCase();
        const main = el('button', 'omoc-model-option-main') as HTMLButtonElement;
        main.type = 'button';
        main.disabled = available === false || picker.busy;
        const name = el('span', 'omoc-model-option-name', model.name);
        const id = el('span', 'omoc-model-option-id', key);
        main.append(name, id);
        if (available === false) main.append(el('span', 'omoc-model-option-flag', 'nicht verfügbar'));
        main.addEventListener('click', () => {
          if (available === false) return;
          if (model.variants.length === 0) {
            void saveAgentModel(agentId, key);
            return;
          }
          modelPicker = { ...(modelPicker as ModelPickerState), expanded: key };
          paint();
        });
        row.append(main);

        if (available !== false && model.variants.length > 0 && picker.expanded === key) {
          const chips = el('div', 'omoc-variant-chips');
          const addChip = (label: string, variant: string | null, selected: boolean): void => {
            const chip = el('button', `omoc-variant-chip${selected ? ' is-current' : ''}`, label) as HTMLButtonElement;
            chip.type = 'button';
            chip.disabled = picker.busy;
            chip.addEventListener('click', () => void saveAgentModel(agentId, variant ? `${key}#${variant}` : key));
            chips.append(chip);
          };
          addChip('Standard', null, currentBase === key && !currentVariant);
          for (const variant of model.variants) {
            addChip(`#${variant}`, variant, currentBase === key && currentVariant === variant);
          }
          row.append(chips);
        } else if (currentBase === key) {
          row.append(el('span', 'omoc-model-option-current', 'aktuell'));
        }
        group.append(row);
      }
      list.append(group);
      filterables.push(group);
    }
    if (all.length === 0) list.append(el('span', 'omoc-hint', 'Keine Chat-Modelle in der Liste.'));
  }
  wrap.append(list);

  const applyFilter = (): void => {
    const query = search.value.trim().toLowerCase();
    for (const group of filterables) {
      let visible = 0;
      for (const node of Array.from(group.querySelectorAll<HTMLElement>('.omoc-model-option'))) {
        const match = query.length === 0 || (node.dataset.search ?? '').includes(query);
        node.hidden = !match;
        if (match) visible += 1;
      }
      group.hidden = visible === 0;
    }
  };
  search.addEventListener('input', applyFilter);

  const manual = el('details', 'omoc-model-manual');
  manual.append(el('summary', '', 'Eigenes Modell…'));
  const manualWrap = el('div', 'omoc-model-manual-body');
  const manualInput = el('input', 'omoc-input omoc-code') as HTMLInputElement;
  manualInput.type = 'text';
  manualInput.spellcheck = false;
  manualInput.placeholder = 'provider/model[#variant]';
  manualInput.value = current ?? '';
  manualInput.disabled = picker.busy;
  manualInput.setAttribute('aria-label', `Eigenes Modell für ${agentId}`);
  const manualSave = el('button', `omoc-btn${picker.busy ? ' is-busy' : ''}`, 'Übernehmen') as HTMLButtonElement;
  manualSave.type = 'button';
  manualSave.disabled = picker.busy;
  manualSave.addEventListener('click', () => void saveAgentModel(agentId, manualInput.value));
  manualInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void saveAgentModel(agentId, manualInput.value);
    }
  });
  manualWrap.append(manualInput, manualSave);
  manual.append(manualWrap);
  wrap.append(manual);
  return wrap;
};

/**
 * One card per agent. The model is the prominent element and editable inline;
 * chains.json only contributes reference information (badges, expected model
 * for agents that were never generated).
 */
const buildAgentCard = (agentId: string, state: ServiceState, expected: Map<string, string>): HTMLElement => {
  const agent = state.agents.find((entry) => entry.id === agentId) ?? null;
  const derived = expected.has(agentId);
  const isConductor = agentId === 'conductor';
  const isMissing = derived && !agent;
  const isCustom = !derived && !isConductor;

  const card = el('div', 'omoc-card');
  const head = el('div', 'omoc-card-head');
  const nameWrap = el('span', 'omoc-agent-name');
  nameWrap.append(document.createTextNode(agentId));
  if (agent?.file) nameWrap.append(el('span', 'omoc-agent-file', ` ${agent.file}`));
  head.append(nameWrap);
  const badges = el('span', 'omoc-card-badges');
  if (isMissing) {
    badges.append(badge('info', 'noch nicht erzeugt', 'Erwarteter Persona-Agent aus chains.json — die Datei existiert noch nicht.'));
  } else if (isCustom) {
    badges.append(badge('info', 'custom', 'Nicht aus chains.json ableitbar — eigener Agent.'));
  }
  if (agent && !isConductor && !agent.inReference) {
    badges.append(badge('info', 'nicht dokumentiert', 'Modell ist in chains.json nicht dokumentiert (nur Referenz-Info).'));
  }
  if (agent?.customized) {
    badges.append(badge('neutral', 'angepasst', 'Datei nach der Pack-Installation geändert (mtime-Vergleich mit chains.json — Approximation).'));
  }
  if (agent?.stale) {
    badges.append(badge('warning', 'veraltet',
      `Agent-Version ${agent.agentPackVersion ?? '?'} ≠ Pack ${state.bundledPackVersion ?? '?'} — Doctrine-Inhalte via „Agents aktualisieren“ auffrischen (Modell bleibt erhalten).`));
  }
  if (isConductor) {
    badges.append(badge('neutral', 'Host', 'conductor.md wird vom Host verwaltet.'));
  }
  if (badges.childElementCount > 0) head.append(badges);
  card.append(head);

  const body = el('div', 'omoc-card-body');

  // --- model row (prominent, inline-editable) ---
  const modelRow = el('div', 'omoc-model-row');
  if (isMissing) {
    modelRow.append(el('span', 'omoc-model-label', 'Modell (Referenz)'));
    const expectedModel = expected.get(agentId) ?? '';
    const value = el('span', 'omoc-model-value is-missing', expectedModel || '—');
    value.title = `Erster Rung der Kette in chains.json: ${expectedModel}`;
    modelRow.append(value);
    modelRow.append(el('span', 'omoc-model-hint', 'Agentendatei fehlt — entsteht beim „Fehlende Agents erzeugen“.'));
  } else if (modelPicker && modelPicker.id === agentId) {
    modelRow.append(buildModelPicker(agentId, agent?.model ?? null));
  } else if (agent) {
    modelRow.append(el('span', 'omoc-model-label', 'Modell'));
    const model = agent.model;
    const value = el('span', `omoc-model-value${model ? '' : ' is-missing'}`, model ? model : 'kein Modell gesetzt');
    if (model) value.title = model;
    modelRow.append(value);
    if (model && agent.modelAvailable === false) {
      modelRow.append(badge('warning', 'nicht verfügbar',
        'Dieses Modell fehlt in der OpenCode-Modellliste (`opencode api get /api/model`) oder ist kein Chat-Modell.'));
    }
    const pencil = el('button', 'omoc-pencil', '✎ Modell') as HTMLButtonElement;
    pencil.type = 'button';
    pencil.setAttribute('aria-label', `Modell von ${agentId} bearbeiten`);
    pencil.addEventListener('click', () => {
      modelPicker = { id: agentId, query: '', expanded: null, busy: false };
      paint();
      void ensureModelCatalog().then(() => {
        if (modelPicker?.id === agentId) paint();
      });
    });
    modelRow.append(pencil);
    if (!agent.inReference && !isConductor) {
      modelRow.append(el('span', 'omoc-model-hint', 'Modell steht nicht in chains.json — erlaubt, nur ein Hinweis.'));
    }
  }
  body.append(modelRow);

  // --- prompt body editor (expandable) ---
  if (agent) {
    const details = el('details', 'omoc-details');
    if (bodyOpen.has(agentId)) details.open = true;
    const summary = el('summary', '', `Prompt bearbeiten · ${fmtChars(agent.bodyLength)} Zeichen`);
    details.append(summary);

    const editor = el('div', 'omoc-body-editor');
    const textarea = el('textarea', 'omoc-textarea omoc-code') as HTMLTextAreaElement;
    textarea.spellcheck = false;
    textarea.maxLength = MAX_BODY_LENGTH;
    textarea.setAttribute('aria-label', `Prompt von ${agentId}`);
    const saving = bodySaving.has(agentId);
    const loading = bodyLoading.has(agentId) && !bodyCache.has(agentId);
    textarea.value = bodyDraft.get(agentId) ?? bodyCache.get(agentId) ?? '';
    if (loading) textarea.placeholder = 'Lade Prompt …';
    textarea.disabled = saving;
    textarea.addEventListener('input', () => {
      bodyDraft.set(agentId, textarea.value);
      count.textContent = `${fmtChars(textarea.value.length)} / ${fmtChars(MAX_BODY_LENGTH)} Zeichen`;
    });
    const actions = el('div', 'omoc-body-actions');
    const save = el('button', `omoc-btn${saving ? ' is-busy' : ''}`, 'Prompt speichern') as HTMLButtonElement;
    save.type = 'button';
    save.disabled = saving;
    const discard = el('button', 'omoc-btn-ghost', 'Verwerfen') as HTMLButtonElement;
    discard.type = 'button';
    discard.disabled = saving;
    const count = el('span', 'omoc-charcount', `${fmtChars(textarea.value.length)} / ${fmtChars(MAX_BODY_LENGTH)} Zeichen`);
    save.addEventListener('click', () => void saveAgentBody(agentId, textarea.value));
    discard.addEventListener('click', () => {
      const restored = bodyCache.get(agentId) ?? '';
      bodyDraft.delete(agentId);
      textarea.value = restored;
      count.textContent = `${fmtChars(restored.length)} / ${fmtChars(MAX_BODY_LENGTH)} Zeichen`;
    });
    actions.append(save, discard, count);
    editor.append(textarea, actions);
    details.append(editor);
    details.addEventListener('toggle', () => {
      if (details.open) {
        bodyOpen.add(agentId);
        if (!bodyCache.has(agentId)) void fetchAgentBody(agentId);
      } else {
        bodyOpen.delete(agentId);
        bodyDraft.delete(agentId);
      }
    });
    body.append(details);
  }

  card.append(body);
  return card;
};

const buildAgentsTab = (state: ServiceState): HTMLElement => {
  const wrap = el('div', 'omoc-tabpane');

  const toolbar = el('div', 'omoc-toolbar');
  const button = el('button', `omoc-btn${regenerating ? ' is-busy' : ''}`, 'Fehlende Agents erzeugen');
  button.type = 'button';
  button.disabled = regenerating || !projectDir.trim();
  button.addEventListener('click', () => {
    void runRegenerate();
  });
  toolbar.append(button);
  const updateButton = el('button', `omoc-btn-ghost${packBusy === 'update-bundled' ? ' is-busy' : ''}`, 'Agents aktualisieren') as HTMLButtonElement;
  updateButton.type = 'button';
  updateButton.disabled = packBusy !== null || regenerating || !projectDir.trim();
  updateButton.title = 'Agent-Doctrine auffrischen (Pack aktualisieren, gebündelt): Modelle und <!-- custom:begin -->-Blöcke bleiben erhalten.';
  updateButton.addEventListener('click', () => {
    void runPackUpdate('bundled');
  });
  toolbar.append(updateButton);
  const freshButton = el('button', `omoc-btn-ghost${packBusy === 'fresh-install' ? ' is-busy' : ''}`, 'Fresh-Install (Pack zurücksetzen)') as HTMLButtonElement;
  freshButton.type = 'button';
  freshButton.disabled = packBusy !== null || !projectDir.trim();
  freshButton.title = 'Destruktiv: löscht das Pack-Verzeichnis, die pack-eigenen Skills und ALLE Agentendateien (inkl. conductor.md, Modelle und custom-Blöcke). Danach Neuinstallation aus dem gebündelten Pack.';
  let freshArmed = false;
  const disarmFresh = () => {
    freshArmed = false;
    freshButton.textContent = 'Fresh-Install (Pack zurücksetzen)';
    freshButton.classList.remove('is-danger');
  };
  freshButton.addEventListener('click', () => {
    if (!freshArmed) {
      freshArmed = true;
      freshButton.textContent = 'Wirklich? Alles zurücksetzen';
      freshButton.classList.add('is-danger');
      freshButton.focus();
      return;
    }
    disarmFresh();
    void runFreshInstall();
  });
  freshButton.addEventListener('blur', disarmFresh);
  toolbar.append(freshButton);
  const deactivateButton = el('button', `omoc-btn-ghost${packBusy === 'deactivate' ? ' is-busy' : ''}`, 'Pack deaktivieren') as HTMLButtonElement;
  deactivateButton.type = 'button';
  deactivateButton.disabled = packBusy !== null || !projectDir.trim();
  deactivateButton.title = 'Destruktiv: entfernt Pack-Verzeichnis, pack-eigene Skills und ALLE Agentendateien (inkl. conductor.md, Modelle und custom-Blöcke). Es wird nichts neu installiert; eigene User-Skills bleiben.';
  let deactivateArmed = false;
  const disarmDeactivate = () => {
    deactivateArmed = false;
    deactivateButton.textContent = 'Pack deaktivieren';
    deactivateButton.classList.remove('is-danger');
  };
  deactivateButton.addEventListener('click', () => {
    if (!deactivateArmed) {
      deactivateArmed = true;
      deactivateButton.textContent = 'Wirklich deaktivieren? Nichts wird neu installiert';
      deactivateButton.classList.add('is-danger');
      deactivateButton.focus();
      return;
    }
    disarmDeactivate();
    void runDeactivate();
  });
  deactivateButton.addEventListener('blur', disarmDeactivate);
  toolbar.append(deactivateButton);
  const refresh = el('button', 'omoc-btn-ghost', 'Zustand neu laden');
  refresh.type = 'button';
  refresh.disabled = regenerating;
  refresh.addEventListener('click', () => {
    void loadState();
  });
  toolbar.append(refresh);
  const missingCount = state.reference.filter((entry) => entry.kind === 'missing-agent').length;
  toolbar.append(el('span', 'omoc-hint', `${state.agents.length} Agenten · ${missingCount} fehlen`));
  wrap.append(toolbar);
  wrap.append(el('div', 'omoc-hint', 'Existierende Agentendateien werden nie verändert — es werden nur fehlende Dateien neu angelegt. „Agents aktualisieren“ frischt die Doctrine-Inhalte auf und behält Modell und <!-- custom:begin -->-Blöcke.'));

  // Partial install: pack.json exists but chains.json is missing/unreadable.
  // The fully-missing case is covered by the header-level pack banner.
  if (!state.packInstalled && state.installedPackVersion) {
    const notice = el('div', 'omoc-banner is-warning');
    notice.setAttribute('role', 'status');
    notice.append(el('span', 'omoc-glyph', '!'));
    const body = el('div', 'omoc-banner-body');
    body.append(el('div', 'omoc-banner-title', 'Pack unvollständig'));
    body.append(el('div', 'omoc-banner-text', `In ${state.projectDir || projectDir} fehlt oder ist unlesbar: .opencode/oh-my-openchamber/chains.json. „Pack aktivieren“ repariert die Installation.`));
    notice.append(body);
    wrap.append(notice);
  }

  // Card order: derived agents in generator order, then conductor, then custom files.
  const expected = new Map<string, string>();
  for (const derived of derivedAgents(state.chains)) expected.set(derived.id, derived.model);
  const derivedIds = [...expected.keys()];
  const rest = state.agents.filter((agent) => !expected.has(agent.id));
  const ordered = [...derivedIds, ...rest.map((agent) => agent.id)];

  const cards = el('div', 'omoc-cards');
  cards.style.display = 'flex';
  cards.style.flexDirection = 'column';
  cards.style.gap = '8px';
  for (const id of ordered) cards.append(buildAgentCard(id, state, expected));
  if (state.chains.length === 0 && state.agents.length === 0) {
    const empty = el('div', 'omoc-card');
    const emptyBody = el('div', 'omoc-card-body');
    emptyBody.append(el('span', 'omoc-hint', 'Keine Personas in chains.json gefunden.'));
    empty.append(emptyBody);
    cards.append(empty);
  }
  wrap.append(cards);

  // chains.json is documentation now — collapsed reference at the bottom.
  if (state.chains.length > 0) {
    const details = el('details', 'omoc-details');
    details.append(el('summary', '', 'chains.json – Referenz (nur Dokumentation)'));
    const ref = el('div', 'omoc-doc');
    ref.style.display = 'flex';
    ref.style.flexDirection = 'column';
    ref.style.gap = '8px';
    for (const chain of state.chains) {
      const block = el('div', 'omoc-ref-chain');
      block.append(el('span', 'omoc-ref-persona', chain.persona));
      for (const group of chainGroupsFor(chain)) block.append(buildRungs(group));
      ref.append(block);
    }
    details.append(ref);
    if (state.chainsDoc?.trim()) {
      const doc = el('pre', 'omoc-doc omoc-code', state.chainsDoc);
      details.append(doc);
    }
    wrap.append(details);
  }
  return wrap;
};

const buildReportTab = (): HTMLElement => {
  const wrap = el('div', 'omoc-tabpane');
  const toolbar = el('div', 'omoc-toolbar');
  const refresh = el('button', 'omoc-btn-ghost', 'Report neu laden');
  refresh.type = 'button';
  refresh.disabled = reportState.kind === 'loading';
  refresh.addEventListener('click', () => {
    void loadReport();
  });
  toolbar.append(refresh);
  wrap.append(toolbar);

  if (reportState.kind === 'unloaded' || reportState.kind === 'loading') {
    const skeleton = el('div', 'omoc-skeleton');
    if (reportState.kind === 'unloaded') void loadReport();
    for (let i = 0; i < 3; i += 1) skeleton.append(el('div', 'omoc-skeleton-item'));
    wrap.append(skeleton);
    return wrap;
  }

  if (reportState.kind === 'failed') {
    const failed = el('div', 'omoc-banner is-error');
    failed.setAttribute('role', 'status');
    failed.append(el('span', 'omoc-glyph', '×'));
    const body = el('div', 'omoc-banner-body');
    body.append(el('div', 'omoc-banner-title', 'Report konnte nicht geladen werden'));
    body.append(el('div', 'omoc-banner-text', reportState.detail));
    failed.append(body);
    wrap.append(failed);
    return wrap;
  }

  if (reportState.kind === 'none') {
    const none = el('div', 'omoc-banner is-info');
    none.setAttribute('role', 'status');
    none.append(el('span', 'omoc-glyph', 'i'));
    const body = el('div', 'omoc-banner-body');
    body.append(el('div', 'omoc-banner-title', 'Harness noch nicht gelaufen'));
    body.append(el('div', 'omoc-banner-text', `Kein Report im Pack-Verzeichnis (${packDir}). Starte den Routing-Harness mit:`));
    const command = el('code', 'omoc-command omoc-code',
      `node ${packDir}/evals/run.mjs --project ${projectDir} --suite routing`);
    body.append(command);
    none.append(body);
    wrap.append(none);
    return wrap;
  }

  const report = reportState.report;
  const summary = report.summary ?? {};
  const byCategory = summary.byCategory ?? {};
  const weighted = summary.weighted ?? {};

  const stats = el('div', 'omoc-stats');
  const stat = (value: string, label: string): HTMLElement => {
    const node = el('div', 'omoc-stat');
    node.append(el('div', 'omoc-stat-value', value));
    node.append(el('div', 'omoc-stat-label', label));
    return node;
  };
  stats.append(stat(pct(summary.passRate), 'Pass-Rate'));
  stats.append(stat(pct(summary.consistencyPassCubed), 'Konsistenz (pass³)'));
  const weightEntries = Object.entries(weighted).filter(([, value]) => typeof value === 'number');
  const weightTotal = weightEntries.reduce((sum, [, value]) => sum + (value as number), 0);
  const weightLabel = weightEntries.length > 0
    ? weightEntries.map(([key, value]) => `${key} ${Math.round(((value as number) / (weightTotal || 1)) * 100)}%`).join(' · ')
    : '–';
  const weightedStat = stat(weightLabel, 'Gewichtung (Komposit)');
  weightedStat.classList.add('omoc-weight-stat');
  stats.append(weightedStat);
  wrap.append(stats);

  const chips = el('div', 'omoc-chips');
  const categories = Object.entries(byCategory);
  for (const [category, value] of categories) {
    const n = typeof value.n === 'number' ? value.n : 0;
    const passed = typeof value.passed === 'number' ? value.passed : 0;
    const tone: Tone = passed === n && n > 0 ? 'success' : passed === 0 ? 'error' : 'warning';
    chips.append(badge(tone, `${category} ${passed}/${n}`, `${passed} von ${n} bestanden`));
  }
  if (categories.length === 0) chips.append(el('span', 'omoc-hint', 'Keine Kategorien im Report.'));
  wrap.append(chips);

  const cases = report.cases ?? [];
  if (cases.length > 0) {
    const scroll = el('div', 'omoc-table-wrap');
    const table = el('table', 'omoc-table');
    const thead = el('thead');
    const headRow = el('tr');
    for (const label of ['Case', 'Kategorie', 'Ergebnis', 'Fehlgeprüft', 'Judge']) {
      headRow.append(el('th', '', label));
    }
    thead.append(headRow);
    table.append(thead);
    const tbody = el('tbody');
    for (const entry of cases) {
      const row = el('tr');
      row.append(el('td', 'omoc-id', entry.id ?? '–'));
      row.append(el('td', 'omoc-cat', entry.category ?? '–'));
      const passCell = el('td');
      passCell.append(badge(entry.pass === true ? 'success' : 'error', entry.pass === true ? 'Pass' : 'Fail'));
      row.append(passCell);
      const failedCell = el('td');
      const failedTypes = [...new Set((entry.checks ?? []).filter((check) => check?.pass === false).map((check) => check.type ?? 'unbekannt'))];
      const minis = el('span', 'omoc-mini');
      if (failedTypes.length === 0) {
        minis.append(el('span', 'omoc-judge', '–'));
      } else {
        for (const type of failedTypes) minis.append(badge('warning', type));
      }
      failedCell.append(minis);
      row.append(failedCell);
      const judge = entry.judge;
      const judgeCell = el('td');
      if (judge && (judge.routingAccuracy !== undefined || judge.briefingAdequacy !== undefined || judge.failureClass !== undefined)) {
        const parts: string[] = [];
        if (judge.routingAccuracy !== undefined) parts.push(`RA ${judge.routingAccuracy}`);
        if (judge.briefingAdequacy !== undefined) parts.push(`BA ${judge.briefingAdequacy}`);
        if (judge.failureClass) parts.push(judge.failureClass);
        const judgeNode = el('span', 'omoc-judge', parts.join(' · '));
        if (judge.notes) judgeNode.title = judge.notes;
        judgeCell.append(judgeNode);
      } else {
        judgeCell.append(el('span', 'omoc-judge', '–'));
      }
      row.append(judgeCell);
      tbody.append(row);
    }
    table.append(tbody);
    scroll.append(table);
    wrap.append(scroll);
  } else {
    wrap.append(el('span', 'omoc-hint', 'Der Report enthält keine Cases.'));
  }
  return wrap;
};

// -------------------------------------------------------------------- paint

const inputProject = el('input', 'omoc-input omoc-code') as HTMLInputElement;
inputProject.type = 'text';
inputProject.value = projectDir;
inputProject.spellcheck = false;
inputProject.placeholder = DEFAULT_PROJECT_DIR;
inputProject.setAttribute('aria-label', 'Projekt-Verzeichnis');

const inputPack = el('input', 'omoc-input omoc-code') as HTMLInputElement;
inputPack.type = 'text';
inputPack.value = packDir;
inputPack.spellcheck = false;
inputPack.placeholder = DEFAULT_PACK_DIR;
inputPack.setAttribute('aria-label', 'Pack-Repository');

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
const onDirInput = (): void => {
  inputsDirty = true;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    if (!inputsDirty) return;
    inputsDirty = false;
    applyDirs();
  }, 450);
};
inputProject.addEventListener('input', onDirInput);
inputPack.addEventListener('input', onDirInput);

const tabAgents = el('button', 'omoc-tab', 'Agents & Modelle') as HTMLButtonElement;
tabAgents.type = 'button';
const tabReport = el('button', 'omoc-tab', 'Harness-Report') as HTMLButtonElement;
tabReport.type = 'button';

const paneHost = el('div', 'omoc-pane');

const selectTab = (tab: 'agents' | 'report'): void => {
  activeTab = tab;
  paint();
};

tabAgents.addEventListener('click', () => selectTab('agents'));
tabReport.addEventListener('click', () => selectTab('report'));

const head = el('div', 'omoc-head');
head.append(el('h1', 'omoc-title', 'oMoC Pack Manager'));
const fields = el('div', 'omoc-fields');
const fieldProject = el('div', 'omoc-field');
fieldProject.append(el('span', '', 'Projekt-Verzeichnis'));
fieldProject.append(inputProject);
const fieldPack = el('div', 'omoc-field');
fieldPack.append(el('span', '', 'Pack-Repository'));
fieldPack.append(inputPack);
fields.append(fieldProject, fieldPack);
head.append(fields);

const bannerHost = el('div', 'omoc-bannerhost');
const packBannerHost = el('div', 'omoc-packbanner');
const tabs = el('div', 'omoc-tabs');
tabs.setAttribute('role', 'tablist');
tabs.append(tabAgents, tabReport);

const panel = el('div', 'omoc');
panel.append(head, packBannerHost, bannerHost, tabs, paneHost);
const styleNode = document.createElement('style');
styleNode.textContent = STYLE;
document.head.append(styleNode);
root.replaceChildren(panel);

const paint = (): void => {
  bannerHost.replaceChildren(...(banner ? [buildBanner(banner)] : []));
  const packNodes: HTMLElement[] = [];
  if (appState.kind === 'ready' && activeTab === 'agents') {
    const packBanner = buildPackBanner(appState.state);
    if (packBanner) packNodes.push(packBanner);
    packNodes.push(buildCodegraphHint(appState.state));
    const modelHint = buildModelHint(appState.state);
    if (modelHint) packNodes.push(modelHint);
  }
  packBannerHost.replaceChildren(...packNodes);
  tabAgents.setAttribute('aria-selected', String(activeTab === 'agents'));
  tabReport.setAttribute('aria-selected', String(activeTab === 'report'));
  tabAgents.classList.toggle('is-active', activeTab === 'agents');

  if (activeTab === 'agents') {
    tabAgents.textContent = 'Agents & Modelle';
    tabReport.textContent = 'Harness-Report';
    if (appState.kind === 'connecting' || appState.kind === 'loading') {
      paneHost.replaceChildren(buildSkeleton('Verbinde mit Dienst …'));
    } else if (appState.kind === 'failed') {
      paneHost.replaceChildren(buildFailedPane(appState.title, appState.detail));
    } else {
      paneHost.replaceChildren(buildAgentsTab(appState.state));
    }
  } else {
    tabAgents.textContent = 'Agents & Modelle';
    tabReport.textContent = 'Harness-Report';
    paneHost.replaceChildren(buildReportTab());
  }
};

const buildSkeleton = (hint: string): HTMLElement => {
  const wrap = el('div', 'omoc-skeleton');
  for (let i = 0; i < 3; i += 1) wrap.append(el('div', 'omoc-skeleton-item'));
  wrap.append(el('span', 'omoc-hint', hint));
  return wrap;
};

const buildFailedPane = (title: string, detail: string): HTMLElement => {
  const failed = el('div', 'omoc-banner is-error');
  failed.setAttribute('role', 'status');
  failed.append(el('span', 'omoc-glyph', '×'));
  const body = el('div', 'omoc-banner-body');
  body.append(el('div', 'omoc-banner-title', title));
  body.append(el('div', 'omoc-banner-text', detail));
  const retry = el('button', 'omoc-banner-action', 'Erneut versuchen');
  retry.type = 'button';
  retry.addEventListener('click', () => {
    void loadState();
  });
  body.append(retry);
  failed.append(body);
  return failed;
};

// --------------------------------------------------------------------- boot

void (async () => {
  paint();
  const ready = await bridge.whenReady;
  // Prefill the project field with the host's open directory when nothing is stored.
  if (ready.directory && !store.get(PROJECT_DIR_KEY)) {
    projectDir = ready.directory;
    inputProject.value = projectDir;
    store.set(PROJECT_DIR_KEY, projectDir);
  }
  appState = { kind: 'loading' };
  paint();
  void loadState();
})();
