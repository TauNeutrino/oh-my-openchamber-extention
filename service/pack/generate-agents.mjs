#!/usr/bin/env node
// Generates dispatchable persona subagent files for oh-my-openchamber.
//
// Reads the installed pack (<projectDir>/.opencode/oh-my-openchamber) and writes
// one OpenCode agent file per dispatchable persona route into
// <projectDir>/.opencode/agents/, data-driven from chains.json:
//
//   - persona with tiers       -> <persona>-<tier>.md      (worker-quick, ...)
//   - persona with overlays    -> <persona>-<overlay>.md   (worker-quick, ...)
//   - persona with only default-> <persona>.md             (artist, writer, ...)
//
// The agent model is the first rung of the resolved chain (variant chain if
// present, else the persona default), taken from chains.json at generation time.
//
// Self-managed doctrine: generated agent files are canonical once created — the
// user curates their prompt content and changes their model (via the OpenChamber
// extension UI). This script therefore NEVER overwrites an existing agent file;
// it only creates agent files that are still missing (bootstrap/first install).
//
// Importable (`import { generateAgents } from "./generate-agents.mjs"`) and CLI:
//   node generate-agents.mjs <projectDir>
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** SHA-256 hex digest of a string. */
const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/**
 * Derives the doctrine body of one agent file — heading + Core Directive +
 * overlay excerpt + footer — exactly as generateAgents/refreshAgents write it.
 * Single source for file generation AND per-agent doctrine digests
 * (computeAgentDigests); keeping both on one function rules out drift.
 */
function derivedBodyFor(markdown, persona, variant, agentId) {
  const sections = [];
  const directive = extractSection(markdown, "Core Directive");
  if (directive) {
    sections.push(directive);
  } else {
    console.warn(`generate-agents: ${persona}.md has no "## Core Directive" section — section omitted from "${agentId}".`);
  }
  if (variant) {
    const overlay = extractSection(markdown, `Overlay: ${variant}`);
    if (overlay) {
      sections.push(overlay);
    } else {
      console.warn(`generate-agents: ${persona}.md has no "## Overlay: ${variant}" section — section omitted from "${agentId}".`);
    }
  }
  const personaTitle = persona.charAt(0).toUpperCase() + persona.slice(1);
  const heading = variant ? `# ${personaTitle} [${variant}]` : `# ${personaTitle}`;
  const footer = [
    "---",
    "",
    "Task-specific briefing — route rationale, skills, and the return contract — is added by the conductor at dispatch time. This file is a thin, dispatchable excerpt of the persona doctrine; the full source remains `.opencode/oh-my-openchamber/personas/" + `${persona}.md` + "`.",
  ].join("\n");
  return [heading, "", sections.join("\n\n"), "", footer, ""].join("\n");
}

/**
 * Skill permissions baked into generated agent frontmatter (OpenCode V2 list
 * form — map form makes OpenCode silently skip the file). Rules run in order,
 * last matching rule wins: deny every skill, then re-allow the exceptions.
 * Personas without an entry keep the default (all skills allowed).
 */
const AGENT_SKILL_PERMISSIONS = {
  seeker: [
    { action: "skill", resource: "*", effect: "deny" },
    { action: "skill", resource: "codegraph", effect: "allow" },
  ],
};

/** YAML lines for an agent's skill permissions, or [] when unrestricted. */
function skillPermissionsYaml(agentId) {
  const rules = AGENT_SKILL_PERMISSIONS[agentId];
  if (!Array.isArray(rules) || rules.length === 0) return [];
  return [
    "permissions:",
    ...rules.flatMap((r) => [
      `  - action: ${r.action}`,
      `    resource: ${JSON.stringify(r.resource)}`,
      `    effect: ${r.effect}`,
    ]),
  ];
}

/**
 * Extract the content of a `## <heading>` section from markdown, up to the
 * next `## ` heading or EOF. Returns null (and lets the caller warn) when the
 * heading is not found.
 */
function extractSection(markdown, heading) {
  const lines = markdown.split(/\r?\n/);
  const headingRe = new RegExp(`^## ${escapeRegExp(heading)}\\s*$`);
  const start = lines.findIndex((line) => headingRe.test(line));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith("## ")) {
      end = i;
      break;
    }
  }
  const body = lines.slice(start, end).join("\n").replace(/\s+$/, "");
  return body.length > 0 ? body : null;
}

/** Derive the agent set from a chains.json personas section (data-driven). */
function deriveAgents(personas) {
  const agents = [];
  for (const [persona, spec] of Object.entries(personas)) {
    if (spec.tiers) {
      for (const tier of Object.keys(spec.tiers)) {
        agents.push({ persona, variant: tier, kind: "tier" });
      }
    } else if (spec.overlays) {
      for (const overlay of Object.keys(spec.overlays)) {
        agents.push({ persona, variant: overlay, kind: "overlay" });
      }
    } else if (spec.default) {
      agents.push({ persona, variant: null, kind: "bare" });
    } else {
      console.warn(`generate-agents: persona "${persona}" has no chain — skipped.`);
    }
  }
  return agents;
}

/**
 * Generate persona agent files for an installed oh-my-openchamber pack.
 * Existing agent files are never overwritten (they are self-managed, curated by
 * the user); only missing agent files are created.
 * Returns `{ created, untouched }` — agent names (without .md) per bucket.
 */
export function generateAgents(projectDir) {
  const packDir = join(resolve(projectDir), ".opencode", "oh-my-openchamber");
  const agentsDir = join(resolve(projectDir), ".opencode", "agents");
  mkdirSync(agentsDir, { recursive: true });

  let chains;
  try {
    chains = JSON.parse(readFileSync(join(packDir, "chains.json"), "utf8"));
  } catch (err) {
    throw new Error(`generate-agents: cannot read ${join(packDir, "chains.json")}: ${err.message}`);
  }
  const packVersion = (() => {
    try {
      const v = JSON.parse(readFileSync(join(packDir, "pack.json"), "utf8")).version;
      return typeof v === "string" && /^\d+\.\d+\.\d+/.test(v) ? v : null;
    } catch { return null; }
  })();
  const personas = chains.personas ?? {};

  let personaFiles;
  try {
    personaFiles = new Set(readdirSync(join(packDir, "personas")).filter((f) => f.endsWith(".md")));
  } catch (err) {
    throw new Error(`generate-agents: cannot read ${join(packDir, "personas")}: ${err.message}`);
  }

  const created = [];
  const untouched = [];
  for (const { persona, variant } of deriveAgents(personas)) {
    const agentId = variant ? `${persona}-${variant}` : persona;
    const personaFile = `${persona}.md`;
    if (!personaFiles.has(personaFile)) {
      console.warn(`generate-agents: missing persona file ${personaFile} — agent "${agentId}" skipped.`);
      continue;
    }

    const agentPath = join(agentsDir, `${agentId}.md`);
    if (existsSync(agentPath)) {
      untouched.push(agentId);
      continue;
    }

    // Resolve the chain: variant chain if given, else the persona default.
    const spec = personas[persona];
    const chain = (variant ? (spec.tiers?.[variant] ?? spec.overlays?.[variant]) : undefined)
      ?? spec.default;
    if (!Array.isArray(chain) || chain.length === 0) {
      console.warn(`generate-agents: no chain for route "${variant ? `${persona}/${variant}` : persona}" — agent "${agentId}" skipped.`);
      continue;
    }
    const model = chain[0];

    const markdown = readFileSync(join(packDir, "personas", personaFile), "utf8");
    const body = derivedBodyFor(markdown, persona, variant, agentId);

    const frontmatter = [
      "---",
      `description: ${persona}${variant ? ` ${variant}` : ""} — oh-my-openchamber persona agent (model from chains.json rung at generation time)`,
      "mode: subagent",
      `model: ${JSON.stringify(model)}`,
      ...skillPermissionsYaml(agentId),
      `doctrine-sha256: ${sha256(body)}`,
      ...(packVersion ? [`pack-version: ${packVersion}`] : []),
      "---",
    ].join("\n");

    const content = [frontmatter, "", body].join("\n");

    writeFileSync(agentPath, content, "utf8");
    created.push(agentId);
  }
  return { created, untouched };
}

const CUSTOM_BEGIN = "<!-- custom:begin -->";
const CUSTOM_END = "<!-- custom:end -->";

/** Split an agent file into { frontmatter, body } (frontmatter without the --- fences). */
function splitAgentFile(text) {
  const lines = String(text).split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return { frontmatter: null, body: String(text) };
  const close = lines.indexOf("---", 1);
  if (close === -1) return { frontmatter: null, body: String(text) };
  return {
    frontmatter: lines.slice(1, close).join("\n"),
    body: lines.slice(close + 1).join("\n").replace(/^\n+/, ""),
  };
}

/** Extract the marker-preserved custom block from a body, if present. */
function extractCustomBlock(body) {
  const begin = body.indexOf(CUSTOM_BEGIN);
  const end = body.indexOf(CUSTOM_END);
  if (begin === -1 || end === -1 || end < begin) return null;
  return body.slice(begin, end + CUSTOM_END.length).trim();
}

/**
 * Frontmatter contract for refresh: pack-owned lines (description, mode,
 * permissions, doctrine-sha256, pack-version) are regenerated on every
 * refresh; everything else — the model above all (user-curated via the
 * Pack Manager) and any custom keys — is preserved verbatim. Line-based:
 * `permissions:` owns its indented block, the rest are single-line keys.
 */
function stripPackOwnedFrontmatter(lines) {
  const out = [];
  let inPermissions = false;
  for (const line of lines) {
    if (inPermissions) {
      if (/^\s/.test(line) || line.trim() === "") continue;
      inPermissions = false;
    }
    if (/^(pack-version|doctrine-sha256|description|mode):\s*/.test(line)) continue;
    if (/^permissions:\s*$/.test(line)) { inPermissions = true; continue; }
    out.push(line);
  }
  return out.filter((l) => l.trim() !== "");
}

/**
 * Refresh persona agent files to the installed pack's current doctrine.
 * Update path for the oMoC Pack Manager extension:
 * - missing agent files are created (same content rules as generateAgents);
 * - existing files keep their user-curated frontmatter (model above all) and
 *   any `<!-- custom:begin --> … <!-- custom:end -->` block in the body,
 *   verbatim; pack-owned frontmatter (description, mode, permissions,
 *   doctrine-sha256, pack-version) and the derived doctrine body are refreshed;
 * - the `pack-version:` line in the frontmatter is added or updated.
 * Returns `{ refreshed, customPreserved, created }`.
 */
export function refreshAgents(projectDir) {
  const packDir = join(resolve(projectDir), ".opencode", "oh-my-openchamber");
  const agentsDir = join(resolve(projectDir), ".opencode", "agents");
  mkdirSync(agentsDir, { recursive: true });

  let chains;
  try {
    chains = JSON.parse(readFileSync(join(packDir, "chains.json"), "utf8"));
  } catch (err) {
    throw new Error(`generate-agents: cannot read ${join(packDir, "chains.json")}: ${err.message}`);
  }
  const packVersion = (() => {
    try {
      const v = JSON.parse(readFileSync(join(packDir, "pack.json"), "utf8")).version;
      return typeof v === "string" && /^\d+\.\d+\.\d+/.test(v) ? v : null;
    } catch { return null; }
  })();
  const personas = chains.personas ?? {};

  let personaFiles;
  try {
    personaFiles = new Set(readdirSync(join(packDir, "personas")).filter((f) => f.endsWith(".md")));
  } catch (err) {
    throw new Error(`generate-agents: cannot read ${join(packDir, "personas")}: ${err.message}`);
  }

  const created = [];
  const refreshed = [];
  const customPreserved = [];
  for (const { persona, variant } of deriveAgents(personas)) {
    const agentId = variant ? `${persona}-${variant}` : persona;
    const personaFile = `${persona}.md`;
    if (!personaFiles.has(personaFile)) {
      console.warn(`generate-agents: missing persona file ${personaFile} — agent "${agentId}" skipped.`);
      continue;
    }

    const agentPath = join(agentsDir, `${agentId}.md`);
    const markdown = readFileSync(join(packDir, "personas", personaFile), "utf8");
    const body = derivedBodyFor(markdown, persona, variant, agentId);

    if (!existsSync(agentPath)) {
      // Create path: same content rules as generateAgents (frontmatter with
      // skill permissions + doctrine stamp), missing-file bootstrap only.
      const specCreate = personas[persona];
      const chainCreate = (variant ? (specCreate.tiers?.[variant] ?? specCreate.overlays?.[variant]) : undefined)
        ?? specCreate.default;
      const modelCreate = Array.isArray(chainCreate) && chainCreate.length > 0 ? chainCreate[0] : null;
      if (!modelCreate) {
        console.warn(`generate-agents: no chain for route "${variant ? `${persona}/${variant}` : persona}" — agent "${agentId}" skipped.`);
        continue;
      }
      const frontmatter = [
        "---",
        `description: ${persona}${variant ? ` ${variant}` : ""} — oh-my-openchamber persona agent (model from chains.json rung at generation time)`,
        "mode: subagent",
        `model: ${JSON.stringify(modelCreate)}`,
        ...skillPermissionsYaml(agentId),
        `doctrine-sha256: ${sha256(body)}`,
        ...(packVersion ? [`pack-version: ${packVersion}`] : []),
        "---",
      ].join("\n");
      writeFileSync(agentPath, [frontmatter, "", body].join("\n"), "utf8");
      created.push(agentId);
      continue;
    }

    // Update path: preserve frontmatter + custom block, refresh the doctrine body.
    const existing = splitAgentFile(readFileSync(agentPath, "utf8"));
    if (!existing.frontmatter) {
      console.warn(`generate-agents: "${agentId}" has no frontmatter — skipped (not overwritten).`);
      continue;
    }
    const custom = extractCustomBlock(existing.body);

    // Pack-owned frontmatter (description, mode, permissions, doctrine-sha256,
    // pack-version) is regenerated; model and any user keys are preserved.
    const rest = stripPackOwnedFrontmatter(existing.frontmatter.split("\n"));
    const modelLine = rest.find((l) => /^model:\s*/.test(l));
    const restNoModel = modelLine ? rest.filter((l) => l !== modelLine) : rest;
    const fmLines = [
      `description: ${persona}${variant ? ` ${variant}` : ""} — oh-my-openchamber persona agent`,
      "mode: subagent",
      ...(modelLine ? [modelLine] : []),
      ...skillPermissionsYaml(agentId),
      `doctrine-sha256: ${sha256(body)}`,
      ...(packVersion ? [`pack-version: ${packVersion}`] : []),
      ...restNoModel,
    ];
    const nextBody = custom
      ? [body.trimEnd(), "", custom, ""].join("\n")
      : body;
    writeFileSync(agentPath, ["---", fmLines.join("\n"), "---", "", nextBody].join("\n"), "utf8");
    refreshed.push(agentId);
    if (custom) customPreserved.push(agentId);
  }
  return { created, refreshed, customPreserved };
}

/**
 * Per-agent doctrine digest for a pack directory (containing chains.json and
 * personas/). The staleness contract for the oMoC Pack Manager: an installed
 * agent is stale iff its stamped `doctrine-sha256` differs from the digest
 * here. Shipped as agents-digest.json at the pack root.
 */
export function computeAgentDigests(packRoot) {
  const chains = JSON.parse(readFileSync(join(packRoot, "chains.json"), "utf8"));
  const personas = chains.personas ?? {};
  const agents = {};
  for (const { persona, variant } of deriveAgents(personas)) {
    const personaFile = join(packRoot, "personas", `${persona}.md`);
    if (!existsSync(personaFile)) continue;
    const agentId = variant ? `${persona}-${variant}` : persona;
    const body = derivedBodyFor(readFileSync(personaFile, "utf8"), persona, variant, agentId);
    agents[agentId] = sha256(body);
  }
  return { agents };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("generate-agents.mjs")) {
  const digestIdx = process.argv.indexOf("--digest");
  if (digestIdx !== -1) {
    const dir = process.argv[digestIdx + 1] && !process.argv[digestIdx + 1].startsWith("--")
      ? process.argv[digestIdx + 1]
      : ".";
    process.stdout.write(JSON.stringify(computeAgentDigests(resolve(dir)), null, 2) + "\n");
    process.exit(0);
  }
  const projectDir = process.argv[2];
  const refresh = process.argv.includes("--refresh");
  if (!projectDir) {
    console.error("Usage: node generate-agents.mjs <projectDir> [--refresh]");
    process.exit(1);
  }
  if (refresh) {
    const { created, refreshed, customPreserved } = refreshAgents(projectDir);
    console.log(`Persona agents refreshed in ${join(resolve(projectDir), ".opencode", "agents")} — created ${created.length}, refreshed ${refreshed.length} (custom blocks preserved in ${customPreserved.length}):`);
    for (const agent of created) console.log(`  + created: ${agent}`);
    for (const agent of refreshed) console.log(`  ~ refreshed: ${agent}`);
    if (customPreserved.length) console.log(`  (custom block preserved: ${customPreserved.join(", ")})`);
  } else {
    const { created, untouched } = generateAgents(projectDir);
    console.log(`Persona agents in ${join(resolve(projectDir), ".opencode", "agents")} — created ${created.length}, left untouched ${untouched.length} (existing files are self-managed and never overwritten):`);
    for (const agent of created) console.log(`  + created: ${agent}`);
    for (const agent of untouched) console.log(`  = preserved: ${agent}`);
  }
}
