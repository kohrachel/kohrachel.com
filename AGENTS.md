<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project conventions

- Always use the Next.js `<Link>` component (`next/link`) for links instead of a raw `<a>` element.
- Prefer `const` over `let`. If a value is only reassigned because of how the code is laid out (set it, then maybe overwrite it), rewrite it as a ternary, `reduce` or small helper with early returns instead. Keep `let` for values that hold state over time, such as loop counters, timers, caches and running totals. ESLint's `prefer-const` rule catches the simple cases, but not these.
- Local branches are cleaned up automatically. A `SessionStart` hook in `.claude/settings.json` runs `scripts/prune-merged-branches.sh`, which deletes a local branch once its pull request has merged and all its work is in `main`. It never touches a branch without a merged pull request or one that is checked out in a worktree. Run it with `--dry-run` to see what it would delete. Deletions are logged in `.git/prune-merged-branches.log`.
- When opening a pull request, use `.github/pull_request_template.md` as the body (see the `open-pr` skill in `.claude/skills/open-pr/SKILL.md`): leave the Why/What TODOs for the human and put all agent-written text inside the collapsed `<details>` block.
- When a PR's base branch is another PR's branch (not `main`), it is part of a PR stack: link it into a GitHub stack with the `gh stack` extension (`gh extension install github/gh-stack`) instead of leaving it as two standalone PRs. Open each PR with the template body as usual, then run `gh stack link <bottom-pr> ... <top-pr>` (bottom to top), or `gh stack link <stack-number> <new-pr>` to add to an existing stack. Check with `gh stack view`. The `open-pr` skill has the steps.
