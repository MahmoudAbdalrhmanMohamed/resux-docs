// GitHub Pages answers /path from path.html and /path/ from path/index.html. VitePress with cleanUrls emits only
// the first, so a link written with a trailing slash lands on a 404. Copying each built page to path/index.html
// makes both forms resolve on a static host, with no redirect layer and nothing to run at request time: the copies
// carry the same absolute asset URLs as the originals, because the site is built with a base path.
//
// Run from the repository root after `vitepress build docs`, which is what `npm run build` does.
import { copyFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";

const dist = path.resolve(process.argv[2] ?? "docs/.vitepress/dist");
// A 404 page is served by the host for missing paths; it has no canonical URL to answer.
const SKIP = new Set(["404.html"]);

async function* htmlFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* htmlFiles(full);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      yield full;
    }
  }
}

let written = 0;
for await (const file of htmlFiles(dist)) {
  const relative = path.relative(dist, file).split(path.sep).join("/");
  if (SKIP.has(relative) || path.basename(file) === "index.html") {
    continue;
  }
  const target = path.join(file.slice(0, -".html".length), "index.html");
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(file, target);
  written += 1;
}

console.log(`[trailing-slash] wrote ${written} index.html copies into ${path.relative(process.cwd(), dist)}`);
