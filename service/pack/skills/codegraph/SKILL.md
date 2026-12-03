---
name: CodeGraph
description: Local code knowledge graph via the codegraph CLI (no MCP). Use before grep/read guessing whenever code impact, call paths, or implementations are needed — and only in repositories indexed by CodeGraph.
---

# CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for the `codegraph` CLI BEFORE grep/find or reading files when you need to understand, locate, or impact-check code. The CLI is installed locally (no MCP server; run CLI commands in the shell). If there is no `.codegraph/` directory at the repo root, skip CodeGraph entirely — indexing is the user's decision; fall back to normal search (`rg`, glob, reads).

## Commands

- `codegraph explore "<symbol names or question>"` — one call: the relevant symbols' verbatim line-numbered source plus the call paths between them, including dynamic-dispatch hops grep cannot follow.
- `codegraph impact <symbol>` — blast radius before editing.
- `codegraph callers <symbol>` / `codegraph callees <symbol>` — who calls it / what it calls.
- `codegraph implementations <symbol>` — every implementing site.
- `codegraph affected <symbol>` — what a change to the symbol touches.
- `codegraph cycles` — import/call cycles.
- `codegraph query "<pattern>"` — structured query.
- `codegraph status` — index state.

## Discipline

- These commands read the index and sources; never run a command that mutates files.
- Report findings as `file:line` references — the CLI output is line-numbered, cite it as-is.
- If the index looks stale (`codegraph status` says so), say so in the report instead of silently trusting it.
