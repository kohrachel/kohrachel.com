import { afterEach, describe, expect, test } from "bun:test";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dir, "prune-merged-branches.sh");
const FAKE_GH = '#!/bin/sh\n[ -f "$FAKE_GH_FILE" ] || exit 1\ncat "$FAKE_GH_FILE"\n';

const tempDirs: string[] = [];

afterEach(() => {
  tempDirs
    .splice(0)
    .forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

function makeRepo() {
  const root = mkdtempSync(join(tmpdir(), "prune-branches-"));
  tempDirs.push(root);

  const origin = join(root, "origin.git");
  const work = join(root, "work");
  const bin = join(root, "bin");
  const prFile = join(root, "merged-prs.tsv");
  const gitConfig = join(root, "gitconfig");
  const env = {
    PATH: `${bin}:${process.env.PATH}`,
    HOME: root,
    GIT_CONFIG_GLOBAL: gitConfig,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
    FAKE_GH_FILE: prFile,
  };

  function run(cwd: string, command: string[]) {
    const result = Bun.spawnSync(command, { cwd, env });
    if (result.exitCode !== 0) {
      throw new Error(
        `${command.join(" ")} failed: ${result.stderr.toString()}`,
      );
    }
    return result.stdout.toString().trim();
  }

  const git = (...args: string[]) => run(work, ["git", ...args]);

  mkdirSync(bin);
  writeFileSync(join(bin, "gh"), FAKE_GH);
  chmodSync(join(bin, "gh"), 0o755);
  writeFileSync(gitConfig, "");
  writeFileSync(prFile, "");

  run(root, ["git", "init", "--quiet", "--bare", "-b", "main", origin]);
  run(root, ["git", "clone", "--quiet", origin, work]);
  git("checkout", "--quiet", "-b", "main");
  mkdirSync(join(work, "scripts"));
  copyFileSync(SCRIPT, join(work, "scripts", "prune-merged-branches.sh"));
  git("add", ".");
  git("commit", "--quiet", "-m", "first commit");
  git("push", "--quiet", "-u", "origin", "main");
  git("remote", "set-head", "origin", "main");

  function commit(name: string) {
    writeFileSync(join(work, `${name.replaceAll("/", "-")}.txt`), `${name}\n`);
    git("add", ".");
    git("commit", "--quiet", "-m", `add ${name}`);
    return git("rev-parse", "HEAD");
  }

  return {
    work,
    git,
    commit,

    branch(name: string, from = "main") {
      git("switch", "--quiet", "-c", name, from);
      const tip = commit(name);
      git("switch", "--quiet", "main");
      return tip;
    },

    mergeIntoMain(name: string, options: { squash?: boolean } = {}) {
      git("switch", "--quiet", "main");
      if (options.squash) {
        git("merge", "--quiet", "--squash", name);
        git("commit", "--quiet", "-m", `squash ${name}`);
      } else {
        git("merge", "--quiet", "--no-ff", "-m", `merge ${name}`, name);
      }
      git("push", "--quiet", "origin", "main");
      return git("rev-parse", "HEAD");
    },

    mergedPr(name: string, head: string, mergeCommit: string) {
      writeFileSync(
        prFile,
        `${readFileSync(prFile, "utf8")}${name}\t${head}\t${mergeCommit}\n`,
      );
    },

    ghFails() {
      rmSync(prFile);
    },

    stopMidRebase(worktree: string) {
      Bun.spawnSync(["git", "rebase", "--exec", "false", "HEAD~1"], {
        cwd: worktree,
        env: { ...env, GIT_SEQUENCE_EDITOR: "true" },
      });
      const status = run(worktree, ["git", "status"]);
      if (!status.includes("rebase in progress")) {
        throw new Error(`expected a rebase in progress, got: ${status}`);
      }
    },

    prune(...args: string[]) {
      return run(work, ["bash", "scripts/prune-merged-branches.sh", ...args]);
    },

    branches() {
      return git("for-each-ref", "refs/heads", "--format=%(refname:short)")
        .split("\n")
        .sort();
    },
  };
}

describe("branches that are deleted", () => {
  test("a branch whose pull request merged into main", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/done");
    repo.mergedPr("feat/done", tip, repo.mergeIntoMain("feat/done"));

    expect(repo.prune()).toContain("Deleted merged branch feat/done");
    expect(repo.branches()).toEqual(["main"]);
  });

  test("a branch whose pull request was squash-merged", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/squashed");
    const squash = repo.mergeIntoMain("feat/squashed", { squash: true });
    repo.mergedPr("feat/squashed", tip, squash);

    repo.prune();
    expect(repo.branches()).toEqual(["main"]);
  });

  test("a branch that was rebased on the remote before it merged", () => {
    const repo = makeRepo();
    repo.branch("feat/rebased");
    repo.git("switch", "--quiet", "main");
    repo.commit("something-else");
    repo.git("switch", "--quiet", "-c", "rebased-copy");
    repo.git("cherry-pick", "feat/rebased");
    const rebasedTip = repo.git("rev-parse", "HEAD");
    const merge = repo.mergeIntoMain("rebased-copy");
    repo.git("branch", "--quiet", "-D", "rebased-copy");
    repo.mergedPr("feat/rebased", rebasedTip, merge);

    repo.prune();
    expect(repo.branches()).toEqual(["main"]);
  });

  test("both branches of a stack once the bottom one reaches main", () => {
    const repo = makeRepo();
    repo.branch("feat/bottom");
    const topTip = repo.branch("feat/top", "feat/bottom");
    repo.git("switch", "--quiet", "feat/bottom");
    repo.git("merge", "--quiet", "--no-ff", "-m", "merge top", "feat/top");
    const stackMerge = repo.git("rev-parse", "HEAD");
    const bottomTip = stackMerge;
    repo.mergedPr("feat/top", topTip, stackMerge);
    repo.mergedPr("feat/bottom", bottomTip, repo.mergeIntoMain("feat/bottom"));

    repo.prune();
    expect(repo.branches()).toEqual(["main"]);
  });

  test("the deletion is written to the log with the full commit", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/done");
    repo.mergedPr("feat/done", tip, repo.mergeIntoMain("feat/done"));

    repo.prune();
    const log = readFileSync(
      join(repo.work, ".git", "prune-merged-branches.log"),
      "utf8",
    );
    expect(log).toContain(`deleted feat/done ${tip}`);
  });
});

describe("branches that are kept", () => {
  test("a branch with no pull request, even when main already has it", () => {
    const repo = makeRepo();
    repo.branch("feat/no-pr");
    const merge = repo.mergeIntoMain("feat/no-pr");
    repo.git("branch", "--quiet", "feat/empty", "main");
    repo.mergedPr("feat/someone-elses", merge, merge);

    expect(repo.prune()).toBe("");
    expect(repo.branches()).toEqual(["feat/empty", "feat/no-pr", "main"]);
  });

  test("a branch with unmerged work and no pull request", () => {
    const repo = makeRepo();
    repo.branch("feat/in-progress");

    repo.prune();
    expect(repo.branches()).toEqual(["feat/in-progress", "main"]);
  });

  test("a merged branch with a new commit made after the merge", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/more-work");
    repo.mergedPr("feat/more-work", tip, repo.mergeIntoMain("feat/more-work"));
    repo.git("switch", "--quiet", "feat/more-work");
    repo.commit("after-merge");
    repo.git("switch", "--quiet", "main");

    repo.prune();
    expect(repo.branches()).toEqual(["feat/more-work", "main"]);
  });

  test("a squash-merged branch with a new commit made after the merge", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/squashed");
    const squash = repo.mergeIntoMain("feat/squashed", { squash: true });
    repo.mergedPr("feat/squashed", tip, squash);
    repo.git("switch", "--quiet", "feat/squashed");
    repo.commit("after-squash");
    repo.git("switch", "--quiet", "main");

    repo.prune();
    expect(repo.branches()).toEqual(["feat/squashed", "main"]);
  });

  test("a stacked branch whose parent never reached main", () => {
    const repo = makeRepo();
    repo.branch("feat/bottom");
    const topTip = repo.branch("feat/top", "feat/bottom");
    repo.git("switch", "--quiet", "feat/bottom");
    repo.git("merge", "--quiet", "--no-ff", "-m", "merge top", "feat/top");
    repo.mergedPr("feat/top", topTip, repo.git("rev-parse", "HEAD"));
    repo.git("switch", "--quiet", "main");

    repo.prune();
    expect(repo.branches()).toEqual(["feat/bottom", "feat/top", "main"]);
  });

  test("a merged branch that is checked out in another worktree", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/open-elsewhere");
    repo.mergedPr(
      "feat/open-elsewhere",
      tip,
      repo.mergeIntoMain("feat/open-elsewhere"),
    );
    repo.git(
      "worktree",
      "add",
      "--quiet",
      join(repo.work, "..", "other"),
      "feat/open-elsewhere",
    );

    expect(repo.prune("--dry-run")).toBe("");
    repo.prune();
    expect(repo.branches()).toEqual(["feat/open-elsewhere", "main"]);
  });

  test("a merged branch that is mid-rebase in another worktree", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/rebasing");
    repo.mergedPr("feat/rebasing", tip, repo.mergeIntoMain("feat/rebasing"));
    const other = join(repo.work, "..", "other");
    repo.git("worktree", "add", "--quiet", other, "feat/rebasing");
    repo.stopMidRebase(other);

    expect(repo.prune("--dry-run")).toBe("");
    repo.prune();
    expect(repo.branches()).toEqual(["feat/rebasing", "main"]);
  });

  test("a merged branch that is the current checkout", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/current");
    repo.mergedPr("feat/current", tip, repo.mergeIntoMain("feat/current"));
    repo.git("switch", "--quiet", "feat/current");

    expect(repo.prune("--dry-run")).toBe("");
    repo.prune();
    expect(repo.branches()).toEqual(["feat/current", "main"]);
  });

  test("main, even when a merged pull request used that name", () => {
    const repo = makeRepo();
    const tip = repo.git("rev-parse", "main");
    repo.mergedPr("main", tip, tip);
    repo.git("switch", "--quiet", "--detach");

    repo.prune();
    expect(repo.branches()).toEqual(["main"]);
  });
});

describe("running it", () => {
  test("--dry-run lists the branch and deletes nothing", () => {
    const repo = makeRepo();
    const tip = repo.branch("feat/done");
    repo.mergedPr("feat/done", tip, repo.mergeIntoMain("feat/done"));

    expect(repo.prune("--dry-run")).toContain(
      "Would delete merged branch feat/done",
    );
    expect(repo.branches()).toEqual(["feat/done", "main"]);
    expect(
      existsSync(join(repo.work, ".git", "prune-merged-branches.log")),
    ).toBe(false);
  });

  test("does nothing, without failing, when GitHub can't be reached", () => {
    const repo = makeRepo();
    repo.branch("feat/done");
    repo.mergeIntoMain("feat/done");
    repo.ghFails();

    expect(repo.prune()).toBe("");
    expect(repo.branches()).toEqual(["feat/done", "main"]);
  });
});
