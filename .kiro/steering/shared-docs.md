# Shared Project Documentation

The repository-level `docs/` directory is the shared, tool-independent knowledge base for this project. Kiro, Claude Code, other AI agents, and humans read and update the same files. Source code in `backend/src/` remains the primary source of truth.

## Canonical policy

`docs/governance.md` is the single mandatory documentation policy for **every** code change, regardless of which tool or developer makes it. Follow it exactly; do not maintain a separate or divergent policy in Kiro steering or specs.

In summary:

- **Before implementation:** read `docs/README.md` and the relevant document(s); inspect existing implementation (`docs/status.md` marks implemented/partial/planned); identify which docs could be affected.
- **After implementation:** review all code changes, identify actual impact (including shared utilities), update every affected `docs/` section, verify against final implementation, and report updated documentation files in the final response. If no update was needed, state why.
- Never mark a task complete while required documentation updates remain outstanding.
- Never assume Claude Code, another agent, or a human will update docs for you; never ignore documentation changes they made. Read current `docs/` at the start of each task.

## Ownership boundaries

- Do not duplicate project facts into `.kiro/steering/`, `.kiro/specs/`, `.claude/`, or `backend/docs/ai-automations/`. Existing Kiro steering/spec files remain as-is for Kiro's workflow; when they conflict with `docs/`, the shared docs win.
- Never record credentials or secret values in documentation. Environment variable names are acceptable; values are not.
