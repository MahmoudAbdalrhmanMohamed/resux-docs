// GitHub Pages answers /path from path.html and /path/ from path/index.html. VitePress with cleanUrls emits only
// the first, so a link written with a trailing slash lands on a 404. Copying each built page to path/index.html
// makes both forms resolve on a static host, with no redirect layer and nothing to run at request time: the copies
// carry the same absolute asset URLs as the originals, because the site is built with a base path.
//
// Run from the repository root after `vitepress build docs`, which is what `npm run build` does.
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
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

// The skip above is only correct while the host's 404 page exists. If it ever stops being emitted, this step
// would quietly stop covering it, so say so loudly instead.
const notFoundPage = path.join(dist, "404.html");
try {
  await readFile(notFoundPage);
} catch {
  console.error(`[trailing-slash] ${path.relative(dist, notFoundPage)} is missing; the build no longer emits a 404 page`);
  process.exit(1);
}

const written = [];
const alreadyThere = [];
const collisions = [];
for await (const file of htmlFiles(dist)) {
  const relative = path.relative(dist, file).split(path.sep).join("/");
  if (SKIP.has(relative) || path.basename(file) === "index.html") {
    continue;
  }
  const target = path.join(file.slice(0, -".html".length), "index.html");
  const source = await readFile(file);
  // Something may already live at that URL: a page a project emits itself, for example public/foo/index.html
  // beside docs/foo.md. Overwriting it would serve one page at the other's address and nobody would notice, so a
  // different file at that path is an error, not something to replace.
  const existing = await readFile(target).catch(() => null);
  if (existing) {
    if (existing.equals(source)) {
      alreadyThere.push(relative);
    } else {
      collisions.push(relative);
    }
    continue;
  }
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, source);
  written.push(relative);
}

if (collisions.length > 0) {
  for (const relative of collisions) {
    console.error(`[trailing-slash] ${relative.slice(0, -".html".length)}/index.html already exists and differs from ${relative}`);
  }
  console.error(`[trailing-slash] ${collisions.length} path(s) already hold a different page; refusing to overwrite them`);
  process.exit(1);
}

console.log(
  `[trailing-slash] wrote ${written.length} index.html copies into ${path.relative(process.cwd(), dist)}`
  + (alreadyThere.length > 0 ? `, ${alreadyThere.length} already present and identical` : ""),
);
