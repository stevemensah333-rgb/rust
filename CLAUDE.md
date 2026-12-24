# Rust Coast: notes for Claude Code

@AGENTS.md

**[AGENTS.md](AGENTS.md) is binding.** It holds every project rule: the
non-negotiables (offline, privacy, budgets, both builds, `.rustcoast`
compatibility, content as data, pure `src/sim`, no invented science
values, asset licences, accessibility), the Field Scan model status, the
stack, the working style and the push targets. Read it in full before any
task. If this file and AGENTS.md ever disagree, AGENTS.md wins.

The product specification is [docs/product-spec.md](docs/product-spec.md)
and the code map is [docs/architecture.md](docs/architecture.md).

The rule Claude sessions rely on most: if a task conflicts with the
specification or needs a material product decision it does not cover,
**stop and ask. Don't guess.**

## Claude-specific notes

- Before saying a task is done: run tests, run the build, and for anything
  touching offline behaviour, check it offline. Show the evidence in your
  reply, not just a summary.
- Several Claude sessions may work in parallel git worktrees under
  `.claude/worktrees/`. Work and commit only in your own worktree; stage
  explicit paths; never use the shared stash blindly.
- `.claude/` and `.superpowers/` are local working folders. Never commit
  them. Private briefs, audits and the contest kit stay outside git.
- End commit messages with the attribution line given in the session's
  instructions.
- When a milestone finishes, update `docs/progress.md` (what's done,
  what's next, open questions), as AGENTS.md says.
