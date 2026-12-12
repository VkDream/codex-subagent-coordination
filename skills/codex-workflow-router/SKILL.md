---
name: codex-workflow-router
description: Use when a request spans multiple capabilities or asks Codex to discover, compare, select, or chain Skills, MCP tools, models, subagents, or knowledge-base-backed project stages; choose the smallest useful route and gate mutating actions.
metadata:
  short-description: Route work with minimal Skills, MCP tools, and subagents
---

# Codex Workflow Router

Use this as the front-door router for work that needs more than one capability. Choose the smallest useful set of Skills, MCP tools, and agents, then return a bounded result to the caller. Global rules, user authorization, and the selected specialist Skill remain authoritative. Native agent handoff is the default; page-based stage relay is opt-in.

## When to use

Use this Skill when the user asks to choose or chain Skills, tools, or agents; combines domains such as research, code, browser state, external services, or artifact creation; asks about current capability or compatibility; or wants a recurring or knowledge-base project workflow routed.

Do not load it for a clear single-domain task with an obvious specialist Skill.

## Routing method

1. Identify the requested outcome, task type, authorization, constraints, and observable finish condition. Separate explicit requests from assumptions. Simple, clear tasks proceed directly without a separate analysis or Plan phase. For complex or unclear work, do only the planning needed to choose a route. State the understanding and shortest route in one or two sentences; ask only about a gap that could change the action or result.
2. Select one primary Skill from the user's personal, bundled, or installed Skills. A downloaded Skill is reference material until runtime discovery confirms it is available. Add one supporting Skill only for a distinct required phase; add another only when a separate indispensable phase needs it. Load references only under the conditions below.
3. For engineering, technical research, external systems, or current evidence, apply the global MCP_GATE before shell searches, direct reads, or ordinary web browsing. Exact CWD, target path, project identity, and index-presence checks may precede the probe. Configured or listed tools do not prove that a tool was called.
   - OpenAI product or API facts: OpenAI Developers Docs MCP; if unavailable, use the openai-docs Skill with official OpenAI sources.
   - Third-party library or API documentation: resolve the library and verify the project's current dependency version first, then use Context7. Distinguish declared ranges from resolved or installed versions. If the matching version is unknown or unavailable, state that gap and use official documentation without silently substituting the latest version. Documentation lookup does not authorize an upgrade.
   - Indexed cross-file structure or call graphs: CodeGraph. If its tool or a relevant index is unavailable, use the narrowest source search and reads.
   - GitHub evidence: local mcp__github__ first; use the GitHub Connector only if that route lacks the needed capability.
   - Public web, signed-in Chrome, in-app browser, isolated web testing, native Windows UI, data analysis, and local JavaScript: use the corresponding web, Chrome, in-app browser, Playwright, computer-use, Data Analytics MCP, or bounded Node REPL route.
   - A direct read is allowed when an exact file, symbol, or line is strictly narrower and no cross-file relation or current external fact is needed; record DIRECT_READ_NARROWER:<target>.
   - Use no MCP only with one of these reasons: NO_RELEVANT_MCP; MCP_UNAVAILABLE:<server>; DIRECT_READ_NARROWER:<target>; MCP_NOT_USEFUL:<server/tool> after one bounded probe establishes the limitation. Keep any fallback narrow and report failures or unknowns.
4. Keep work direct when it is small and inseparable. Otherwise dispatch only necessary, independent packages, in parallel where useful, under the roles and delegation limits in global AGENTS.md. Each short dispatch contains only the goal, exact scope, existing evidence, required checks, and expected result. Keep write scopes separate, route each callback to its immediate parent, and name one executor for any shared integration build or run. Ordinary work does not require the full 00–05 chain.
   For native engineering dispatches, use the native section of references/relay-callback.md before spawning and when consuming results. Reuse the section if unchanged. Read the local checks for dispatch, binding or acceptance, and the model inventory step for migrations. Use the page section only for enabled page relay.
5. Select a reference only when it changes the route:
   - Read references/personal-skill-map.md for recurring workflows or ambiguous cross-domain requests; use it as an index, not a bundle.
   - Read references/capability-map.md only when a complete local inventory is needed; read references/online-skill-sources.md only when evaluating public Skills.
   - Read only the applicable section of references/quality-gates.md when the request needs stronger evidence traceability, design discipline, or context reduction. Keep a gate off unless it changes a real decision or check.
   - Read references/kb-stage-relay.md only when the user explicitly enables relay, automatic task switching, or the next stage of an already active relay. Ordinary agent handoffs do not create or switch user pages.
6. For version or “latest” questions, distinguish the configured expression, published/latest version, resolved or installed version, running version, and compatibility. Mark any unavailable fact UNKNOWN; never infer it from a version label.
7. Apply the global AGENTS.md rules for authorization, Git, safety, model/service settings, process ownership, and failure recovery. A route recommendation grants no permission to install a Skill, write externally, alter data, invoke Git, or touch hardware, MES, or production. On an actual failure, preserve the evidence and follow the global diagnostic route before speculative fixes; do not repeat an attempt without new evidence.

## Completion and route record

Group questions about the same snapshot. Select fields and merge overlapping ranges before displaying results. Keep exact errors, locations, conflicting values and coverage gaps. Recheck affected evidence after a change. Use one agreed set of focused checks and stop when it establishes the requested result. Do not add checks, tests, or role stages without a requirement or a concrete risk.

For technical/project delivery and relay callbacks, report MCP_ROUTE, MCP_EVIDENCE, and MCP_FALLBACK as required by global rules. Record actual calls and their evidence; tool availability or configuration alone is not use. Include PROCESS_OWNERSHIP and PROCESS_CLEANUP when this task started a background or long-lived process. Do not create a separate routing form or empty-field report for ordinary work.