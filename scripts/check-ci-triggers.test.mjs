// Documentation CI has to run on every commit that can reach the published site. It used to skip pushes to main
// (`push: branches-ignore: [main]`), so a direct push shipped through the deploy job without the navigation, parity,
// API-surface, build or URL-form checks ever running for it. This holds the trigger configuration, because the
// difference between "main is checked" and "main looks checked" is one line of YAML nobody reads again.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const workflows = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  ".github",
  "workflows",
);

/** The lines of a workflow file, whatever line ending the checkout gave it. */
function workflowLines(name = "ci.yml") {
  return readFileSync(path.join(workflows, name), "utf8").split(/\r\n|\r|\n/);
}

/** The indented lines under a key, up to the next line at the same or a shallower indent. */
function blockUnder(lines, key, indent) {
  const start = lines.findIndex((line) => line === `${" ".repeat(indent)}${key}:`);
  if (start < 0) {
    return null;
  }
  const block = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() === "") {
      continue;
    }
    const lineIndent = line.length - line.trimStart().length;
    if (lineIndent <= indent) {
      break;
    }
    block.push(line.trim());
  }
  return block;
}

test("a push to main runs the same checks a pull request does", () => {
  const lines = workflowLines();
  const push = blockUnder(lines, "push", 2);
  assert.notEqual(push, null, "the workflow has no push trigger");
  assert.equal(
    push.some((line) => line.startsWith("branches-ignore")),
    false,
    "the push trigger still excludes a branch, so a push to that branch skips these checks",
  );
  assert.equal(
    push.some((line) => /^-\s*main$/.test(line)),
    false,
    "the push trigger still lists main as excluded",
  );
});

test("the pull-request trigger and the parity check are still there", () => {
  const lines = workflowLines();
  assert.notEqual(blockUnder(lines, "pull_request", 2), null, "the pull-request trigger is gone");
  const source = lines.join("\n");
  assert.match(source, /npm run check:framework-parity/, "the framework parity step is gone");
  assert.match(source, /npm run build/, "the documentation build step is gone");
});

test("finds the workflow, so an empty read cannot pass for a correct one", () => {
  assert.ok(workflowLines().length > 30);
});

// The deployed pages print the version npm serves, and that number is read when the deploy build runs.
// With only a push trigger, publishing a release leaves the site naming the previous version until
// somebody happens to push a docs commit. The daily schedule is what makes the number self-heal; the
// manual trigger is what lets a release be reflected the same day. Deleting either restores exactly
// the staleness this workflow was given a schedule to prevent, so it is held here rather than in a
// comment nobody reads.
test("the deploy workflow rebuilds without a push", () => {
  const lines = workflowLines("deploy.yml");
  const source = lines.join("\n");
  assert.notEqual(blockUnder(lines, "schedule", 2), null, "the deploy workflow has no schedule trigger");
  assert.match(source, /^\s*- cron: /m, "the deploy schedule has no cron expression");
  assert.ok(lines.includes("  workflow_dispatch:"), "the deploy workflow has no manual trigger");
  assert.match(source, /branches: \[main\]/, "the deploy workflow no longer deploys main on push");
});
