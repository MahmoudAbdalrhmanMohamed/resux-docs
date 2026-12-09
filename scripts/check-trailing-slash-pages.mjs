// The deployed site has to answer both /path and /path/, because a link written either way should not 404.
// This reads the built output, which is what the Pages workflow uploads, so it fails a build that would ship a
// page in one form only.
//
// The second half is the part that keeps the two forms honest: `<name>/index.html` is a copy of `<name>.html`, and
// two copies drift unless something notices. Every pair is compared byte for byte here, so a future change that
// rewrites one form and not the other fails CI instead of shipping two different pages under one URL.
import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";

const dist = path.resolve(process.argv[2] ?? "docs/.vitepress/dist");
// A sample across the sections, including the page whose trailing-slash 404 was reported.
const SAMPLE = [
  "index.html",
  "guide/components.html",
  "guide/deployment.html",
  "guide/resumability-handlers.html",
  "reference/api-index.html",
  "reference/halal.html",
];

let problems = 0;

for (const page of SAMPLE) {
  const forms = page === "index.html"
    ? [path.join(dist, "index.html")]
    : [path.join(dist, page), path.join(dist, page.slice(0, -".html".length), "index.html")];
  for (const file of forms) {
    try {
      await access(file);
    } catch {
      problems += 1;
      console.error(`[trailing-slash] missing ${path.relative(dist, file).split(path.sep).join("/")}`);
    }
  }
}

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

let pairs = 0;
for await (const file of htmlFiles(dist)) {
  if (path.basename(file) === "index.html" || path.basename(file) === "404.html") {
    continue;
  }
  const copy = path.join(file.slice(0, -".html".length), "index.html");
  try {
    await access(copy);
  } catch {
    problems += 1;
    console.error(`[trailing-slash] ${path.relative(dist, file).split(path.sep).join("/")} has no trailing-slash form`);
    continue;
  }
  pairs += 1;
  const [original, duplicate] = await Promise.all([readFile(file), readFile(copy)]);
  if (!original.equals(duplicate)) {
    problems += 1;
    console.error(`[trailing-slash] ${path.relative(dist, file).split(path.sep).join("/")} and its trailing-slash form differ`);
  }
}

if (problems > 0) {
  console.error(`[trailing-slash] ${problems} problem(s); both /path and /path/ have to resolve, and to the same bytes`);
  process.exit(1);
}

console.log(`[trailing-slash] ${SAMPLE.length} sampled pages exist as both /path and /path/index.html, and all ${pairs} pairs are byte-identical`);
