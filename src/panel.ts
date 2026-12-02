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

type ChainEntry = { model: string; variant: string | null };
const readChainEntry = (value: unknown): ChainEntry | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const hash = value.indexOf('#');
  return hash > 0
    ? { model: value.slice(0, hash), variant: value.slice(hash + 1) }
    : { model: value, variant: null };
};

type ChainGroup = { label: string | null; rungs: ChainEntry[] };

type Chain = {
  persona: string;
  default: string[] | null;
  tiers: Record<string, string[]> | null;
  overlays: Record<string, string[]> | null;
};

type AgentRow = { id: string; file: string; model: string | null };

type DriftKind = 'model-drift' | 'missing-agent' | 'orphan-agent';

type Drift = { kind: string; agentId: string; detail: string };

type ServiceState = {
  projectDir: string;
  packInstalled: boolean;
  generator: string | null;
  chainsDoc: string | null;
  chains: Chain[];
  agents: AgentRow[];
  drift: Drift[];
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

/** Ids the generator expects for one persona — derived exactly like generate-agents.mjs. */
const expectedIdsFor = (chain: Chain): string[] => {
  const ids: string[] = [];
  const tiers = chain.tiers && typeof chain.tiers === 'object' ? chain.tiers : null;
  const overlays = chain.overlays && typeof chain.overlays === 'object' ? chain.overlays : null;
  if (chain.default?.length && !tiers && !overlays) ids.push(chain.persona);
  if (tiers) for (const tier of Object.keys(tiers)) ids.push(`${chain.persona}-${tier}`);
  if (overlays) for (const overlay of Object.keys(overlays)) ids.push(`${chain.persona}-${overlay}`);
  return ids;
};

const chainGroupsFor = (chain: Chain): ChainGroup[] => {
  const groups: ChainGroup[] = [];
  if (chain.default?.length) {
    groups.push({ label: null, rungs: chain.default.map(readChainEntry).filter((entry): entry is ChainEntry => entry !== null) });
  }
  if (chain.tiers) {
    for (const [tier, rungs] of Object.entries(chain.tiers)) {
      groups.push({ label: tier, rungs: (rungs ?? []).map(readChainEntry).filter((entry): entry is ChainEntry => entry !== null) });
    }
  }
  if (chain.overlays) {
    for (const [overlay, rungs] of Object.entries(chain.overlays)) {
      groups.push({ label: overlay, rungs: (rungs ?? []).map(readChainEntry).filter((entry): entry is ChainEntry => entry !== null) });
    }
  }
  return groups;
};

const DRIFT_LABEL: Record<string, string> = {
  'model-drift': 'Modell-Drift',
  'missing-agent': 'Fehlt',
  'orphan-agent': 'Verwaist',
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
.omoc-banner .omoc-code { font-size:11px; }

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
.omoc-hint { font-size:11px; color:var(--_f-muted); }

.omoc-card {
  border:1px solid var(--_f-border); border-radius:var(--_f-radius);
  background:var(--_f-card); overflow:hidden;
}
.omoc-card-head {
  display:flex; align-items:baseline; gap:8px; padding:7px 10px;
  border-bottom:1px solid var(--_f-border);
}
.omoc-persona { font-weight:650; font-size:12.5px; }
.omoc-card-badges { margin-left:auto; display:flex; gap:4px; flex-wrap:wrap; justify-content:flex-end; }
.omoc-card-body { padding:7px 10px 9px; display:flex; flex-direction:column; gap:7px; }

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

.omoc-rows { display:flex; flex-direction:column; }
.omoc-row {
  display:flex; align-items:center; gap:8px; padding:4px 0; min-width:0;
  border-top:1px solid var(--_f-border);
}
.omoc-row:first-child { border-top:0; }
.omoc-agent { flex:none; font-size:12px; }
.omoc-agent-file { color:var(--_f-muted); font-size:10px; margin-left:4px; }
.omoc-model {
  margin-left:auto; min-width:0; text-align:right; font-size:11px;
  color:var(--_f-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
}
.omoc-model.is-missing { font-style:italic; }
.omoc-row-detail { font-size:10.5px; color:var(--_f-muted); overflow-wrap:anywhere; padding:0 0 3px; }
.omoc-row-detail.is-drift { color:var(--_f-warning); }
.omoc-row-detail.is-missing { color:var(--_f-destructive); }

.omoc-badge {
  flex:none; display:inline-block; padding:1px 6px 2px; font-size:9.5px; font-weight:650;
  letter-spacing:.03em; border-radius:999px; border:1px solid var(--_f-border);
  color:var(--_f-muted); white-space:nowrap;
}
.omoc-badge.is-success { border-color:var(--_f-success); color:var(--_f-success); }
.omoc-badge.is-warning { border-color:var(--_f-warning); color:var(--_f-warning); }
.omoc-badge.is-error { border-color:var(--_f-destructive); color:var(--_f-destructive); }
.omoc-badge.is-info { border-color:var(--_f-info); color:var(--_f-info); }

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
let activeTab: 'chains' | 'report' = 'chains';
let banner: Banner | null = null;
let bannerTimer: ReturnType<typeof setTimeout> | null = null;
let regenerating = false;
let inputsDirty = false;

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

const readState = async (): Promise<ServiceState> => {
  const raw = await serviceRequest('GET', '/state', { query: { projectDir } }) as Record<string, unknown>;
  const chains = Array.isArray(raw.chains) ? raw.chains as Chain[] : [];
  const agents = Array.isArray(raw.agents) ? raw.agents as AgentRow[] : [];
  const drift = Array.isArray(raw.drift)
    ? (raw.drift as Drift[]).filter((entry) => entry && typeof entry.kind === 'string' && typeof entry.agentId === 'string')
    : [];
  return {
    projectDir: typeof raw.projectDir === 'string' ? raw.projectDir : projectDir,
    packInstalled: raw.packInstalled === true,
    generator: typeof raw.generator === 'string' ? raw.generator : null,
    chainsDoc: typeof raw.chainsDoc === 'string' ? raw.chainsDoc : null,
    chains,
    agents,
    drift,
  };
};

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
  void loadState();
  if (reportState.kind !== 'unloaded') void loadReport();
};

// --------------------------------------------------------------- regenerate

const runRegenerate = async (): Promise<void> => {
  if (regenerating) return;
  regenerating = true;
  appState = appState.kind === 'ready' ? appState : { kind: 'loading' };
  paint();
  try {
    const raw = await serviceRequest('POST', '/regenerate', { body: { projectDir } }) as Record<string, unknown>;
    const output = (raw.output ?? {}) as { stdout?: unknown; stderr?: unknown; code?: unknown };
    const stdout = typeof output.stdout === 'string' ? output.stdout : '';
    const stderr = typeof output.stderr === 'string' ? output.stderr : '';
    const code = typeof output.code === 'number' ? output.code : 0;
    const state: ServiceState = {
      projectDir: typeof raw.projectDir === 'string' ? raw.projectDir : projectDir,
      packInstalled: raw.packInstalled === true,
      generator: typeof raw.generator === 'string' ? raw.generator : null,
      chainsDoc: typeof raw.chainsDoc === 'string' ? raw.chainsDoc : null,
      chains: Array.isArray(raw.chains) ? raw.chains as Chain[] : [],
      agents: Array.isArray(raw.agents) ? raw.agents as AgentRow[] : [],
      drift: Array.isArray(raw.drift)
        ? (raw.drift as Drift[]).filter((entry) => entry && typeof entry.kind === 'string' && typeof entry.agentId === 'string')
        : [],
    };
    appState = { kind: 'ready', state };
    const warning = code !== 0 || stderr.trim().length > 0;
    showBanner({
      tone: warning ? 'warning' : 'success',
      title: warning ? 'Generierung beendet, mit Ausgabe' : 'Agenten neu generiert',
      detail: [
        `${state.agents.length} Agenten · ${state.drift.length} Drift-Befund${state.drift.length === 1 ? '' : 'e'}`,
        stderr.trim() ? `stderr: ${trimTail(stderr)}` : stdout.trim() && code !== 0 ? `stdout: ${trimTail(stdout)}` : '',
      ].filter(Boolean).join('\n') || undefined,
    }, 12_000);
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

// -------------------------------------------------------------- dom builders

const badge = (tone: Tone, label: string, title?: string): HTMLElement => {
  const node = el('span', `omoc-badge is-${tone}`, label);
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
    const node = el('span', index === 0 ? 'omoc-rung is-primary' : 'omoc-rung is-fallback', shortModel(full));
    node.title = full;
    rungs.append(node);
  });
  wrap.append(rungs);
  return wrap;
};

const buildPersonaCard = (chain: Chain, state: ServiceState): HTMLElement => {
  const expected = expectedIdsFor(chain);
  const agentsById = new Map(state.agents.map((agent) => [agent.id, agent]));
  const driftByAgent = new Map<string, Drift[]>();
  for (const entry of state.drift) {
    if (entry.kind === 'orphan-agent') continue;
    if (!expected.includes(entry.agentId)) continue;
    const list = driftByAgent.get(entry.agentId) ?? [];
    list.push(entry);
    driftByAgent.set(entry.agentId, list);
  }

  const card = el('div', 'omoc-card');
  const head = el('div', 'omoc-card-head');
  head.append(el('span', 'omoc-persona', chain.persona));
  card.append(head);

  const body = el('div', 'omoc-card-body');
  for (const group of chainGroupsFor(chain)) body.append(buildRungs(group));
  if (chainGroupsFor(chain).length === 0) body.append(buildRungs({ label: null, rungs: [] }));

  const rows = el('div', 'omoc-rows');
  if (expected.length === 0) {
    rows.append(el('div', 'omoc-row-detail', 'Keine erwarteten Agenten (keine Rungs definiert).'));
  }
  for (const id of expected) {
    const agent = agentsById.get(id);
    const drifts = driftByAgent.get(id) ?? [];
    const missing = drifts.some((entry) => entry.kind === 'missing-agent');
    const row = el('div', 'omoc-row');
    const name = el('span', 'omoc-agent');
    name.append(document.createTextNode(id));
    if (agent?.file) name.append(el('span', 'omoc-agent-file', agent.file));
    row.append(name);
    if (missing) {
      row.append(el('span', 'omoc-model is-missing', 'Agentendatei fehlt'));
    } else {
      const model = el('span', 'omoc-model', agent?.model ? shortModel(agent.model) : 'kein Modell gesetzt');
      if (agent?.model) model.title = agent.model;
      row.append(model);
    }
    const badges = el('span', 'omoc-card-badges');
    for (const entry of drifts) {
      badges.append(badge(
        entry.kind === 'model-drift' ? 'warning' : 'error',
        DRIFT_LABEL[entry.kind] ?? entry.kind,
        entry.detail ?? '',
      ));
    }
    if (badges.childElementCount > 0) row.append(badges);
    rows.append(row);
    const detail = drifts[0]?.detail;
    if (detail) {
      const tone = missing ? 'is-missing' : 'is-drift';
      rows.append(el('div', `omoc-row-detail ${tone}`, detail));
    }
  }
  body.append(rows);
  card.append(body);
  return card;
};

/** One card for everything the chains don't claim: orphan agents and unmatched drift. */
const buildUnmatchedCard = (
  orphans: { agent: AgentRow; drift?: Drift }[],
  unmatched: Drift[],
): HTMLElement | null => {
  if (orphans.length === 0 && unmatched.length === 0) return null;
  const card = el('div', 'omoc-card');
  const head = el('div', 'omoc-card-head');
  head.append(el('span', 'omoc-persona', 'Nicht zugeordnet'));
  const badges = el('div', 'omoc-card-badges');
  if (orphans.length > 0) badges.append(badge('info', `${orphans.length} verwaist`));
  if (unmatched.length > 0) badges.append(badge('warning', `${unmatched.length} Drift`));
  head.append(badges);
  card.append(head);

  const body = el('div', 'omoc-card-body');
  const rows = el('div', 'omoc-rows');
  for (const orphan of orphans) {
    const row = el('div', 'omoc-row');
    const name = el('span', 'omoc-agent');
    name.append(document.createTextNode(orphan.agent.id));
    if (orphan.agent.file) name.append(el('span', 'omoc-agent-file', orphan.agent.file));
    row.append(name);
    const model = el('span', 'omoc-model', orphan.agent.model ? shortModel(orphan.agent.model) : 'kein Modell gesetzt');
    if (orphan.agent.model) model.title = orphan.agent.model;
    row.append(model);
    row.append(badge('info', 'Verwaist', orphan.drift?.detail ?? 'Gehört zu keiner Kette.'));
    rows.append(row);
    const detail = orphan.drift?.detail;
    if (detail) rows.append(el('div', 'omoc-row-detail', detail));
  }
  for (const entry of unmatched) {
    const row = el('div', 'omoc-row');
    row.append(el('span', 'omoc-agent', entry.agentId));
    row.append(badge(entry.kind === 'missing-agent' ? 'error' : 'warning', DRIFT_LABEL[entry.kind] ?? entry.kind, entry.detail ?? ''));
    rows.append(row);
    if (entry.detail) {
      const tone = entry.kind === 'missing-agent' ? 'is-missing' : 'is-drift';
      rows.append(el('div', `omoc-row-detail ${tone}`, entry.detail));
    }
  }
  body.append(rows);
  card.append(body);
  return card;
};

const buildChainsTab = (state: ServiceState): HTMLElement => {
  const wrap = el('div', 'omoc-tabpane');

  const toolbar = el('div', 'omoc-toolbar');
  const button = el('button', `omoc-btn${regenerating ? ' is-busy' : ''}`, 'Agents neu generieren');
  button.type = 'button';
  button.disabled = regenerating || !projectDir.trim();
  button.addEventListener('click', () => {
    void runRegenerate();
  });
  toolbar.append(button);
  const refresh = el('button', 'omoc-btn-ghost', 'Zustand neu laden');
  refresh.type = 'button';
  refresh.disabled = regenerating;
  refresh.addEventListener('click', () => {
    void loadState();
  });
  toolbar.append(refresh);
  toolbar.append(el('span', 'omoc-hint', `${state.agents.length} Agenten · ${state.drift.length} Drift`));
  wrap.append(toolbar);

  if (!state.packInstalled) {
    const notice = el('div', 'omoc-banner is-warning');
    notice.setAttribute('role', 'status');
    notice.append(el('span', 'omoc-glyph', '!'));
    const body = el('div', 'omoc-banner-body');
    body.append(el('div', 'omoc-banner-title', 'Pack nicht installiert'));
    body.append(el('div', 'omoc-banner-text', `In ${state.projectDir || projectDir} wurde kein oh-my-openchamber-Pack gefunden (.opencode/oh-my-openchamber fehlt).`));
    notice.append(body);
    wrap.append(notice);
  }

  const driftByAgent = new Map<string, Drift[]>();
  for (const entry of state.drift) {
    const list = driftByAgent.get(entry.agentId) ?? [];
    list.push(entry);
    driftByAgent.set(entry.agentId, list);
  }
  const expectedAll = new Set<string>();
  for (const chain of state.chains) {
    for (const id of expectedIdsFor(chain)) expectedAll.add(id);
  }
  const orphans = state.agents
    .filter((agent) => !expectedAll.has(agent.id))
    .map((agent) => ({ agent, drift: (driftByAgent.get(agent.id) ?? []).find((entry) => entry.kind === 'orphan-agent') }));
  const unmatched = state.drift.filter((entry) => entry.kind !== 'orphan-agent' && !expectedAll.has(entry.agentId));

  const cards = el('div', 'omoc-cards');
  cards.style.display = 'flex';
  cards.style.flexDirection = 'column';
  cards.style.gap = '8px';
  for (const chain of state.chains) {
    cards.append(buildPersonaCard(chain, state));
  }
  const unmatchedCard = buildUnmatchedCard(orphans, unmatched);
  if (unmatchedCard) cards.append(unmatchedCard);
  if (state.chains.length === 0) {
    const empty = el('div', 'omoc-card');
    empty.append(el('div', 'omoc-card-body', '') as HTMLElement);
    empty.lastElementChild?.append(el('span', 'omoc-hint', 'Keine Personas in chains.json gefunden.'));
    cards.append(empty);
  }
  wrap.append(cards);

  if (state.chainsDoc?.trim()) {
    const details = el('details', 'omoc-details');
    details.append(el('summary', '', 'chains.json – Hinweis des Packs'));
    const doc = el('pre', 'omoc-doc omoc-code', state.chainsDoc);
    details.append(doc);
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

const tabChains = el('button', 'omoc-tab', 'Chains & Agents') as HTMLButtonElement;
tabChains.type = 'button';
const tabReport = el('button', 'omoc-tab', 'Harness-Report') as HTMLButtonElement;
tabReport.type = 'button';

const paneHost = el('div', 'omoc-pane');

const selectTab = (tab: 'chains' | 'report'): void => {
  activeTab = tab;
  paint();
};

tabChains.addEventListener('click', () => selectTab('chains'));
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
const tabs = el('div', 'omoc-tabs');
tabs.setAttribute('role', 'tablist');
tabs.append(tabChains, tabReport);

const panel = el('div', 'omoc');
panel.append(head, bannerHost, tabs, paneHost);
const styleNode = document.createElement('style');
styleNode.textContent = STYLE;
document.head.append(styleNode);
root.replaceChildren(panel);

const paint = (): void => {
  bannerHost.replaceChildren(...(banner ? [buildBanner(banner)] : []));
  tabChains.setAttribute('aria-selected', String(activeTab === 'chains'));
  tabReport.setAttribute('aria-selected', String(activeTab === 'report'));
  tabChains.classList.toggle('is-active', activeTab === 'chains');

  if (activeTab === 'chains') {
    tabChains.textContent = 'Chains & Agents';
    tabReport.textContent = 'Harness-Report';
    if (appState.kind === 'connecting' || appState.kind === 'loading') {
      paneHost.replaceChildren(buildSkeleton('Verbinde mit Dienst …'));
    } else if (appState.kind === 'failed') {
      paneHost.replaceChildren(buildFailedPane(appState.title, appState.detail));
    } else {
      paneHost.replaceChildren(buildChainsTab(appState.state));
    }
  } else {
    tabChains.textContent = 'Chains & Agents';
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
