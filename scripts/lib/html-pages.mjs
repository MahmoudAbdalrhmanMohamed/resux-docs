// Every .html file under a built output directory, depth first. Shared by the step that emits the
// trailing-slash forms and the check that verifies them, so the two cannot disagree about what a page is.
import { readdir } from "node:fs/promises";
import path from "node:path";

export async function* htmlFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* htmlFiles(full);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      yield full;
    }
  }
}
