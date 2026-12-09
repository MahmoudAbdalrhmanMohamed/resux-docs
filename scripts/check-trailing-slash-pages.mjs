// The deployed site has to answer both /path and /path/, because a link written either way should not 404.
// This reads the built output, which is what the Pages workflow uploads, so it fails a build that would ship a
// page in one form only.
import { access } from "node:fs/promises";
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

let missing = 0;
for (const page of SAMPLE) {
  const forms = page === "index.html"
    ? [path.join(dist, "index.html")]
    : [path.join(dist, page), path.join(dist, page.slice(0, -".html".length), "index.html")];
  for (const file of forms) {
    try {
      await access(file);
    } catch {
      missing += 1;
      console.error(`[trailing-slash] missing ${path.relative(dist, file).split(path.sep).join("/")}`);
    }
  }
}

if (missing > 0) {
  console.error(`[trailing-slash] ${missing} page form(s) missing; both /path and /path/ have to resolve`);
  process.exit(1);
}

console.log(`[trailing-slash] ${SAMPLE.length} sampled pages exist as both /path and /path/index.html`);
