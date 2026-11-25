# Documentation governance (mandatory for all developers and agents)

This is the canonical documentation policy for this repository. It applies to **every** code change regardless of who or what makes it — Kiro, Claude Code, another AI coding agent, or a human developer. Tool instruction files (`CLAUDE.md`, `.claude/rules/`, `.kiro/steering/`) only point here; they must not restate or diverge from this policy.

## 1. Knowledge base

The root-level `docs/` directory is the single shared, tool-independent project knowledge base. Source code is the primary source of truth. `docs/status.md` distinguishes implemented, partial, and planned functionality. Older documents in `backend/docs/ai-automations/` and `.kiro/specs/` are historical context, not authoritative descriptions of current behavior.

Do not create separate documentation systems per tool. Do not duplicate project facts into `.kiro/`, `.claude/`, or other tool-specific locations. Do not assume another tool or developer will update the docs — whoever makes the change owns the documentation update.

## 2. Mandatory workflow for every development task

### Before implementation

1. Read `docs/README.md` and the relevant document(s) for the area you are changing.
2. Inspect the existing implementation in `backend/src/` before editing. Do not rely solely on old specs or vision docs.
3. Identify which documentation could be affected by the planned change (see the impact map below).

### After implementation

1. Review **all** code changes, not just the changed filenames.
2. Identify their actual impact — including indirect effects through shared code.
3. Update every affected section of `docs/`.
4. Verify each updated statement against the final implementation.
5. Report the updated documentation files in your final response. If no documentation update was necessary, explicitly say so and why.

A task is **not complete** while required documentation updates are outstanding.

## 3. Impact map (based on actual impact, not filenames)

| Implementation change | Documentation to update |
|---|---|
| New/removed/renamed API endpoint; request or response shape change; auth change | `docs/api.md` (and `docs/status.md` if status changes) |
| Database schema/model/relationship/connection change | `docs/data.md` |
| Business logic, agent graph, planner/analyser, provider, browser, or knowledge behavior change | `docs/workflows.md` |
| New external integration or change to an existing one | `docs/architecture.md` (integrations table) + `docs/workflows.md` if flow changed |
| Queue/job/background scheduling change | `docs/workflows.md` (queue section) + `docs/architecture.md` if topology changes |
| Architecture, bootstrap, middleware, module layout, or deployment change | `docs/architecture.md` |
| Environment variable, runtime config, or deployment/security config change | `docs/configuration.md` (names only — never values) |
| Test additions/removals, new prerequisites, changed known failures | `docs/testing.md` |
| Feature becomes implemented, partial, or planned status changes | `docs/status.md` |
| Change to a shared utility or provider used by multiple modules | All documents for the affected modules; trace call sites, not just the file path |

When in doubt, grep for call sites and update every doc whose claim is no longer true. Update only genuinely affected docs — do not churn unrelated files.

## 4. Cross-agent consistency rules

- Treat `docs/` as a common knowledge base shared with the other tools and with humans.
- Never write conflicting architecture, API, or database descriptions in tool-specific instruction files; point to `docs/` instead.
- Never leave API or database docs stale after a change.
- Never assume Kiro, Claude Code, or another developer will fix documentation you skipped.
- Respect documentation changes made by other tools or developers — read current `docs/` at the start of each task rather than relying on memory.
- Never put credentials or secret values in documentation; environment variable names are acceptable.

## 5. Lightweight git-based verification (advisory)

Git hooks can catch *mechanical* gaps but cannot judge semantics. A useful, dependency-free check is a `pre-commit` hook that warns when staged code changes exist under `backend/src/` but no file under `docs/` is staged in the same commit. It must be advisory (exit 0) so it never blocks unrelated changes, and it must never claim to verify correctness.

Recommended behavior:

```
staged code changes under backend/src/ AND no staged docs/ changes
  → print a reminder to review docs/governance.md and update affected docs
  → exit 0 (never block the commit)
```

Limitations: adding/removing a doc file does not prove it is the *right* doc; refactors with no externally visible behavior may legitimately need no doc update; commits that split code and docs into separate commits will warn; hooks are local-only (`.git/hooks` is not versioned) unless a `core.hooksPath` pointing at a tracked directory is configured. For stronger guarantees, require the final task report to list updated docs (or an explicit "none needed" justification) and review it in code review. Do not add CI dependencies or hard-failing gates for this policy.
