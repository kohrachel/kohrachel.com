#!/usr/bin/env bash
# Deletes local branches whose pull request has merged and whose work is all
# in the default branch. Branches without a merged pull request, and branches
# checked out in any worktree, are never touched.
#
# Usage: scripts/prune-merged-branches.sh [--dry-run]
# Deletions are recorded in <git dir>/prune-merged-branches.log.

set -u
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
export GIT_TERMINAL_PROMPT=0

dry_run=false
[ "${1:-}" = "--dry-run" ] && dry_run=true

cd "$(dirname "$0")/.." 2>/dev/null || exit 0
command -v git >/dev/null 2>&1 || exit 0
command -v gh >/dev/null 2>&1 || exit 0
git rev-parse --git-dir >/dev/null 2>&1 || exit 0

default_ref=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null) || default_ref=origin/main
default_branch=${default_ref#origin/}
git fetch --quiet origin "$default_branch" 2>/dev/null
git rev-parse --verify --quiet "$default_ref^{commit}" >/dev/null || exit 0

# One line per merged pull request: branch, last commit of the PR, merge commit.
merged=$(gh pr list --state merged --limit 200 \
  --json headRefName,headRefOid,isCrossRepository,mergeCommit \
  --jq '.[] | select(.isCrossRepository | not) | [.headRefName, .headRefOid, (.mergeCommit.oid // "-")] | @tsv' \
  2>/dev/null) || exit 0
[ -n "$merged" ] || exit 0

git_common=$(git rev-parse --git-common-dir)
log_file="$git_common/prune-merged-branches.log"

# Branches checked out in a worktree, or mid-rebase or mid-bisect in one.
in_use=$(
  git worktree list --porcelain | sed -n 's|^branch refs/heads/||p'
  for dir in "$git_common" "$git_common"/worktrees/*; do
    cat "$dir/rebase-merge/head-name" "$dir/rebase-apply/head-name" \
      "$dir/BISECT_START" 2>/dev/null
  done | sed 's|^refs/heads/||'
)

has_commit() {
  git cat-file -e "$1^{commit}" 2>/dev/null
}

is_within() {
  has_commit "$1" && has_commit "$2" && git merge-base --is-ancestor "$1" "$2" 2>/dev/null
}

# The branch tip is already in the default branch, as the same commits or as
# rebased copies of them.
tip_in_default() {
  local unmerged
  is_within "$1" "$default_ref" && return 0
  unmerged=$(git cherry "$default_ref" "$1" 2>/dev/null) || return 1
  ! printf '%s\n' "$unmerged" | grep -q '^+'
}

# The branch has nothing beyond what one of its pull requests merged, and that
# merge has reached the default branch. Covers squash merges.
tip_in_merged_pr() {
  local tip=$1 prs=$2 head merge
  while IFS=$'\t' read -r _ head merge; do
    [ "$merge" != "-" ] || continue
    is_within "$merge" "$default_ref" || continue
    if [ "$tip" = "$head" ] || is_within "$tip" "$head"; then
      return 0
    fi
  done <<EOF
$prs
EOF
  return 1
}

git for-each-ref refs/heads --format='%(refname:short) %(objectname)' |
  while read -r branch tip; do
    [ "$branch" != "$default_branch" ] || continue
    if printf '%s\n' "$in_use" | grep -qxF -- "$branch"; then
      continue
    fi

    prs=$(printf '%s\n' "$merged" | awk -F'\t' -v b="$branch" '$1 == b')
    [ -n "$prs" ] || continue

    tip_in_default "$tip" || tip_in_merged_pr "$tip" "$prs" || continue

    short=$(git rev-parse --short "$tip")
    if $dry_run; then
      echo "Would delete merged branch $branch (at $short)"
      continue
    fi

    [ "$(git rev-parse --verify --quiet "refs/heads/$branch")" = "$tip" ] || continue
    if git branch -D -- "$branch" >/dev/null 2>&1; then
      echo "Deleted merged branch $branch (was $short)"
      echo "$(date '+%Y-%m-%d %H:%M:%S') deleted $branch $tip" >>"$log_file" 2>/dev/null
    fi
  done

exit 0
