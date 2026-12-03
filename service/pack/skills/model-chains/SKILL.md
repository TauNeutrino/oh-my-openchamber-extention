---
name: model-chains
description: Safe management of persona agents and their model chains for the oh-my-openchamber conductor. Use when a dispatched persona subagent aborts, errors or stalls on model/provider problems; when chains.json changed and the persona agents must be regenerated; when a persona agent is missing; or when guiding the user through model configuration after every fallback rung failed.
---

# Model chains — agent/model management

Chains live in `.opencode/oh-my-openchamber/chains.json`; persona agents live in
`.opencode/agents/`. chains.json is **reference documentation** of the model
chains and fallback rungs — it is not the runtime source. Each persona agent file
is a **self-managed canonical file**: the user curates its prompt content and its
model. Models are changed **only by the user, via the OpenChamber extension panel
"oMoC Pack Manager"** — the conductor never edits agent models, never rewrites
agent files, and never edits chains.json to change a live route. Escalation
between tiers is simply dispatching the higher-tier persona agent (e.g.
`worker-low` → `worker-high`); each tier agent carries its own model.

## Regenerate agents (bootstrap only)

```bash
node .opencode/oh-my-openchamber/generate-agents.mjs <projectDir>
```

The script creates persona agent files that are still **missing**, derived from
chains.json and the persona doctrine files. It **never overwrites** existing
agent files — curated/self-managed files are left untouched — and it never
touches persona doctrine, routes.md or your work order. Use it on first install
or when a persona agent file is absent; it is not a way to change models.

## When a dispatch aborts, errors or stalls

Treat this as a route incident, not a task failure. Procedure:

1. **Classify.** Read the dispatch tool result. Model/provider errors (unknown
   model, 401/403, provider timeout, empty stream that repeats across a retry) →
   this skill. Task-content errors → the ordinary ESCALATE path
   (`protocols/running.md`), not this skill. A stall (no output for ~5 minutes
   on a paid rung) counts as an abort after one patient check of the background
   task state.
2. **One identical retry.** Re-issue the exact same dispatch once. If it fails
   the same way, do not burn further retries on a dead model.
3. **Escalate to the higher tier (fresh dispatch).** Primary escalation is a
   fresh dispatch to the higher-tier persona agent of the same persona (e.g.
   `worker-low` → `worker-high`): when the conductor learns of a worker problem,
   the child session has usually already finished — subagents report back on
   idle — and the completed evidence stays in the work order. Re-dispatch the
   suborder, flagging `escalated: <low> → <high>` in the route rationale.
   *In-place variant, only while the child session is still live (a stall
   noticed via the background task state before the report arrives) — the
   canonical full version is `## Session escalation — exact procedure` in
   conductor.md; same commands, no drift:*
   1. Read the target tier's model from the agent file frontmatter:
      `.opencode/agents/<higher-tier>.md`, line `model: provider/model#variant`.
      (Reading agent files is allowed; never edit them — agent-config changes
      are user-only via the oMoC Pack Manager panel.)
   2. Switch the agent: `opencode api post /api/session/<childSessionID>/agent
      --data '{"agent":"<higher-tier>"}' …` → expect HTTP 204 (empty success
      body).
   3. Switch the model — the body requires BOTH `modelID` AND `id` keys (schema
      quirk; either one alone returns 400 Missing key):
      `opencode api post /api/session/<childSessionID>/model --data
      '{"model":{"providerID":"<provider>","modelID":"<model>","id":"<model>","variant":"<variant>"}}' …`
      Parse from the agent file: `provider/model#variant` →
      `providerID=provider`, `modelID=model`, `id=model`; include `"variant"`
      only when the file's model has a `#variant` suffix, otherwise omit the key
      entirely. Why both calls: the session model survives an agent switch —
      switching only the agent would keep running on the old tier's session
      model.
   4. Continue the session with a follow-up prompt:
      `opencode api post /api/session/<childSessionID>/prompt --data
      '{"text":"<continuation briefing: what changed, what to finish, return contract reminder>"}' …`
   5. Wait for idle by polling
      `opencode api post /api/experimental/session/<childSessionID>/wait …`
      (each call returns 204 when idle; HTTP 499/non-zero exit means still
      running — keep polling).
   6. Flag the escalation in the route rationale:
      `escalated: <low-tier> → <high-tier> (in-place, context preserved)` and
      record it in the work order.
   7. Fallback: if any call returns 4xx or the switch does not take effect
      (verify via `opencode api get /api/session/<childSessionID>` → agent/model
      fields), fall back to a fresh dispatch at the higher tier; do not retry
      the switch loop more than once.
   Transport always: `opencode api post <path> --data '<json>' --param
   'location[directory]=<project>'`; child session id from the dispatch
   result/metadata. This is a runtime escalation of the child session, not an
   agent-config edit.
4. **Recommend, don't change.** The conductor may not change agent models. On a
   repeated model failure, report to the user with a concrete recommendation:
   - the affected agent id (e.g. `worker-low`),
   - its current model (read from the agent file's frontmatter),
   - the suggested next rung from that persona's chain in chains.json (used here
     as documentation of the fallback order), and
   - where to apply it: the OpenChamber extension panel **"oMoC Pack Manager"**,
     which manages the agent files and their models.
   While the user has not changed the model, route around the dead agent:
   dispatch a healthy neighboring route (e.g. the higher tier of the same
   persona) and flag it in the route rationale. The panel remains the place for
   **permanent** model changes — agent-config edits stay user-only; the
   switch in step 3 is a per-session runtime escalation.
5. **Record.** Every route change is an amendment with evidence: what was
   attempted, the exact error, the recommendation given. Record the route
   amendment in the work order — the route line shows the final route; the
   rationale carries the failure history and the user's decision.

## All rungs exhausted — ask the user

If every rung documented in chains.json fails in turn (verified by the user
trying them in the panel), stop. Do not invent models. Ask the user and walk
them through the options in this order:

1. **Use a different existing model.** Offer the models currently available to
   the project (OpenChamber model list / the provider's model catalog), matching
   the chain's intent (family, cost tier, capability). The user applies the
   change in the "oMoC Pack Manager" panel; you only re-dispatch.
2. **Add a new provider/model.** Guide them: pick the provider id and model id
   from their provider config (`opencode.json(c)` → providers). The user adds
   credentials and sets the agent's model in the panel. If a provider is not
   configured yet, point them to the provider's `package` +
   `settings.apiKey` entries and let them add credentials outside this skill.
3. **Accept a degraded route.** Downgrade the suborder to a persona/tier whose
   agent currently runs on a healthy model, flag the reduction, re-split if
   needed.

After any user decision in the panel: re-dispatch with the route amendment
flagged in the work order. The conductor never edits agent models itself.
