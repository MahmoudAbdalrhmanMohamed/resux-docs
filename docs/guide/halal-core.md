# Resux Halal Core

Resux Halal Core is a framework-level project policy and safety subsystem. It scans a project, evaluates configured rules, produces reports, and can block development, builds, production startup, or deployment when the result requires action.

It is **not** an official Islamic fatwa, a religious certification, or a substitute for a qualified human reviewer. It is automated software-policy tooling with an explicit human-review path for uncertain cases.

## What it scans

The local scanner can inspect project information such as:

- page, component, server, and route file names
- project text files, including `public/` and `assets/` (see [What the build scanner reads](#what-the-build-scanner-reads))
- project metadata and policy description
- package names and dependencies
- routes and server endpoints
- environment variable **names**, not secret values
- configured evidence supplied by the project owner

Scanner safety behavior includes:

- binary files and ignored folders and files are skipped
- a symbolic link whose target stays inside the project is followed, and the target is read once however many links reach it; a link that resolves outside the project is recorded in the report as a skip with the reason `symlink`, and the build refuses to inline a module through it
- traversal is constrained to the application root
- large text files are read in full, in 100 KB chunks that overlap a little; a file over 100 MB fails the build instead of being partly scanned
- a file past the 2,000,000-character analysis budget is still read as text, and the strings it builds or assembles at run time are reported for review, naming the file and the budget
- sensitive-looking values are redacted before optional remote classification

## Status model

Every evaluation returns one of four statuses:

| Status | Meaning | Default effect |
| --- | --- | --- |
| `allowed` | No blocking rule was detected | Continue |
| `warning` | A concern was detected but is not automatically blocked | Continue unless strict mode is enabled |
| `review_required` | Context is ambiguous and a signed human approval is required | Stop development/build until approval is valid |
| `blocked` | The project matches a blocking rule | Stop according to the active guard policy |

A result also includes a risk level, confidence value, categories, reasons, matched files/snippets, and a recommended action.

## When guards run

- `resux dev` runs a local project check before starting development.
- `resux build` scans the project and generates a report.
- `resux preview` verifies the report stored in the build output.
- Production server startup requires an authenticated report.
- Deployment guard validation requires an authenticated report.

No environment variable, including `NODE_ENV=test` and `VITEST`, skips these guards. A configuration field that tries to disable Halal Core is rejected with an error.

## Generated reports

A build report is written to the selected output directory, normally `.resux`:

```txt
.resux/
  halal-report.json
  halal-report.md
```

`halal-report.json` is intended for tooling and deployment checks. `halal-report.md` is a readable summary.

Typical JSON shape:

```json
{
  "status": "review_required",
  "riskLevel": "high",
  "categories": ["example-category"],
  "confidence": 0.82,
  "reasons": ["The project needs contextual review."],
  "matchedFiles": ["pages/example.vue"],
  "matchedSnippets": ["redacted sample"],
  "recommendedAction": "Submit a review request.",
  "createdDate": "2026-08-01T00:00:00.000Z",
  "signature": "hmac-sha256:..."
}
```

Do not treat the confidence score as a religious or legal certainty. It describes classifier confidence only.

## Report integrity and authentication

Two signature modes exist:

- `sha256:` is an unkeyed checksum suitable for detecting accidental/local report edits.
- `hmac-sha256:` is an authenticated signature created with a private secret.

`resux deploy` always requires an authenticated HMAC report. `resux start` and `resux preview` reject a report that does not verify, with one exception: a start that sets `RESUX_HALAL_ALLOW_UNVERIFIABLE_REPORT=true` serves an `hmac-sha256:` report it has no secret to check, and warns that nothing in the process can check it, so a report whose status was edited from blocked to allowed serves under it too. The flag cannot override a requirement the build recorded: a build that required an authenticated report records that requirement inside the signed report, and start refuses that artifact whatever the flag says. The production server (`node .output/server/index.mjs`) checks the report when it boots (1.4.7 and later; 1.4.6 and earlier checked on the first request). If the check fails, it prints the reason and the process exits before it listens. The check is registered by a generated `.resux-nitro/plugins/resux-halal-guard.ts` and `nitro.config.ts`; a `nitro.config.ts` with a custom `plugins` list is not changed and keeps the first-request check. When no signing secret is configured and authentication is not required, the server prints a warning and keeps running. Configure a secret with at least 32 characters before producing the production artifact:

```sh
export RESUX_HALAL_REPORT_SIGNING_SECRET="replace-with-a-long-random-private-secret"
```

To require authenticated reports even when no secret is present at runtime, set `halalAI.requireAuthenticated: true` in the policy or `RESUX_HALAL_REPORT_REQUIRE_AUTHENTICATED=true` in the environment. A build with either setting fails when `RESUX_HALAL_REPORT_SIGNING_SECRET` is missing, and so does any halal build that resolves a deployment target, whether or not either setting is on. At runtime the production server reads only the environment: `RESUX_HALAL_REPORT_REQUIRE_AUTHENTICATED=true` or a configured `RESUX_HALAL_REPORT_SIGNING_SECRET` makes it reject a report that is not authenticated. The policy setting is not read there, so keep the secret in the runtime environment.

Keep the same secret available wherever the production report is verified. Store it in CI/deployment secrets, never in source control or client runtime configuration.

The signature covers the complete report payload. Editing the status, reasons, categories, files, timestamp, or any other signed field invalidates verification.

## Content the scan could not inspect

Content the scan could not inspect is not content that passed. Anything the scanner cannot inspect - a blob whose decoded bytes are not text, a long base64 run outside a `data:` URI, a file an analyzer cannot parse, source that builds text at run time - is a `review_required` finding that names the file and the reason. It is not a `blocked` result, because nothing was matched; it is not `allowed`, because nothing was read.

This covers both shapes an uninspected blob arrives in: a `data:` URI that declares itself text and then cannot be decoded, and a long base64 run with no `data:` prefix whose bytes are binary. Both are replaced with a placeholder so the rest of the file is still scanned, and both are recorded.

An embedded image or font in a `data:` URI is not one of these. Its type says it is binary before anything is decoded, so it is left out of the scanned text and asks for no approval; [What the build scanner reads](#what-the-build-scanner-reads) describes that rule.

A file the scan cannot read at all is a third case, and it is not a review finding: the scan stops with an error naming the file, because every file inside it would go unscanned.

The consequence is deliberate: a project whose scanned source carries one of those blobs needs one signed approval, and a project that wants none can keep the file out of the scanned folders or remove the blob. The alternative - treating unreadable content as clean - makes the verdict describe less than the project.

## `review_required`: what actually happens

`review_required` does **not** currently email you, upload the project, create a GitHub issue, or contact a central Resux service.

The current workflow is local and manual:

1. The command prints the report and stops the protected action.
2. The developer runs:

   ```sh
   resux halal submit-review
   ```

3. Resux creates a local request bundle, normally:

   ```txt
   .resux/halal-review-request.json
   ```

4. The developer sends that file to the organization or person responsible for review.
5. The reviewer returns a signed file named:

   ```txt
   halal-review-approval.json
   ```

6. The developer places the approval in the application root.
7. Resux verifies the signature and review context before allowing the project to continue.

The request bundle includes project metadata, review contact details, evidence, a generated project summary, and a timestamp. It should be reviewed before sharing because it may still contain project information even though sensitive values are redacted.

### Approval is the fallback, not the fix

A `review_required` finding is usually a question about code you can answer by changing the code. The joined-array finding is the common case: `["a", "b"].join(" ")` on constants is folded and scanned, while the same call with one element built at run time is text the scanner cannot compute. Making every element a build-time constant clears the finding with no request and no signature. Ask for review when the content genuinely has to be assembled at run time or comes from data, not to get a build through.

### What an approval covers

An approval is bound to the report it was signed against. The evidence hash covers that report, so a change to the scanned content or to the scan itself stops an old approval verifying: it is not a standing permission for the project. An approval applies to `review_required` findings only. Nothing clears a `blocked` finding - no flag, no configuration key and no approval - and the way through is to change the content the finding names.

## Review approval signing

Review approvals use a different secret from report signing:

```sh
export RESUX_HALAL_REVIEW_SIGNING_SECRET="replace-with-another-long-random-secret"
```

The secret must be at least 32 characters. Do not reuse the report secret.

Approval verification checks the signature and relevant context such as status, project identity/evidence context, and expiry. Invalid, expired, malformed, or mismatched approvals fail closed.

Verify a received approval with:

```sh
resux halal verify-review
```

## Project policy

Create `resux.halal.config.ts` when project context or a review contact must be declared:

```ts
import { defineResuxHalalPolicy } from 'resuxjs/halal'

export default defineResuxHalalPolicy({
  projectName: 'Security Education Portal',
  projectType: 'education',
  description: 'A defensive training site explaining common attacks and prevention.',
  reviewContact: {
    name: 'Compliance lead',
    email: 'compliance@example.com'
  },
  evidence: [
    'The content is educational and does not provide operational abuse tooling.'
  ],
  halalAI: {
    strict: true,
    blockProductionBuild: true
  }
})
```

Policy configuration may make enforcement stricter. Core blocking behavior is not intended to be disabled through project configuration.

`halalAI` and `projectType` can be set in either file. The framework reads both keys from `resux.config.ts`, and a `resux.halal.config.ts` takes precedence when one exists: its values are applied over the ones in the main config. Whichever file you use, the build folds the resulting policy into the config it ships, so the deployment enforces it, and neither placement warns.

When loading `resux.config.ts` or `resux.halal.config.ts`, Halal Core and the Resux CLI automatically load `.env.local` and `.env` from the application root (`.env.local` takes precedence over `.env`, existing process environment variables are never overwritten, `export ` prefixes and unquoted `#` inline comments are stripped, and `VITE_*` variables are left to Vite's mode-aware `.env.<mode>` resolution). Temporary transpiled config files are resolved in the project root and cleaned up immediately without creating `.resux/server` prematurely.

## What the build scanner reads

The source scan reads project text files, including `public/` and `assets/`. It skips `node_modules`, `.git`, `.github`, `.output`, `.nitro`, `.resux`, `package-lock.json`, and, outside the source folders, `dist`, `build` and anything listed in `.gitignore`. It also skips the build directory a project configures, by name: the `buildDir` in `resux.config.ts` or in `nitro.config.ts` (a separate setting, default `.output`). Nothing is skipped because it looks like a build output. A directory is excluded only when its name is one of the defaults or the one the project declares, so a source folder that happens to contain `server/index.mjs` or `server/chunks` is scanned like any other source folder. Inside `pages`, `components`, `layouts`, `server`, `plugins`, `middleware`, `islands`, `composables`, `utils` and `shared` the scanner ignores neither `.gitignore` nor folders named `build` or `dist`, because the build bundles those files.

- File types: every text file is read, whatever its extension, including extensionless files. The scanner checks `.ts .js .mjs .cjs .mts .cts .jsx .tsx .vue .astro .svelte .html .htm .json .md .txt .css .scss .sass .less .svg .xml .yml .yaml .csv .toml .webmanifest` first, then decides anything else by content (magic numbers and a control-byte sample), so images, fonts, archives and videos are not read while a text file behind an unusual extension still is.
- Large files are read in full, in 100 KB chunks that overlap a little, so a word on a chunk edge is still found. A file over 100 MB fails the build rather than being partly scanned.
- Embedded base64 is judged by what it is. A text data URI (HTML, JSON, XML, SVG, JavaScript) or a long readable base64 run is decoded and scanned. A binary one - an image or a font in a `data:` URI - is left out before anything is decoded, so random letters inside it cannot trigger a rule and it asks for no approval. A long base64 run with no `data:` prefix whose bytes are not text is [content the scan could not inspect](#content-the-scan-could-not-inspect), which is a review finding.

Every finding names the file's path relative to the project root, so a hit in a build directory that should have been excluded is visible as such instead of reading as a bare filename.

### What the scan leaves out

The signed source report separates exclusions from findings. `halal-report.json` records `scanSkips` by path and reason, and `halal-report.md` shows those entries under "Content Scan Scope Exclusions". An entry can identify a whole path (such as an ignored folder or external symlink) or part of a text file (such as a non-text embedded `data:` URI). Those bytes were not checked. Listing an exclusion does not approve its contents.

The built-output pass prints counts for paths or spans excluded from keyword checking. That includes source maps, generated hashes and build IDs, framework-owned literal runs, identifiers attributed to the minifier, and dependency-only client chunks. The dependency-only chunks still get the domain check. Normal app text remains in scope. With no readable source map, the project's own sources decide which names were written: a name that appears in neither the project sources nor the map is blanked before the keyword rules see it. A project source the walk cannot read is named as a review finding, and the map then decides alone.

Not covered: strings whose value only exists when the app runs (environment variables, network responses, user input, state), content fetched from another server, text inside images, and paraphrases a keyword rule cannot see. Files and folders skipped by the rules above, including anything in `.gitignore` outside the source folders, are not scanned. A value that only exists at request time is not seen by this pass at all; it is seen on the way out, by [the runtime response scan](#runtime-response-scanning).

## A module the scan does not read is not inlined

The scan and the build answer the same question about the same files, so a module the content scan never reads is not bundled. A page that imports `../shared/label`, where `shared/label.ts` is a symlink out of the project, or a file inside a folder the project's `.gitignore` excludes, stops the build with one sentence naming the importer, the specifier as it was written, and the reason:

```txt
[resux] pages/index.vue imports "../shared/label", a module Halal Core does not scan: it resolves outside the project root, through a symlink. Halal Core does not inline a module the content scan never reads, because the build would ship content its report calls clean. Move the file into the project and out of an ignored folder, or import it from a path the scan reads.
```

`resux dev` fails the request with the same sentence, so a development verdict never says allowed for a file the build refuses.

A package is exempt: a bare specifier, or a resolved path inside a `node_modules` directory, is judged by the dependency scan instead, so `npm link`, pnpm, workspaces and packed tarballs keep building. A `.json` data file has its own version of the rule, described in [Current Limits](/reference/limits).

## The second pass over the built output

The source scan skips `.output` because the folder does not exist until the build runs. Once the build writes it, a second pass reads the finished output, the client chunks and the server bundle, including the part of `node_modules` the bundler used. It is the only pass that sees exactly what ships.

- Hits are review-required, never an automatic block, because a bundled library can contain a dictionary word the project never wrote. Approve them with a signed `halal-review-approval.json` (see [Review approval signing](#review-approval-signing)).
- Generated names are not read as text. Chunk filenames (`m68.aB3dK9mQ.mjs`, and the `.br` and `.gz` copies beside them), hashed client asset names and the build id Nitro writes are content hashes: nobody typed them, they change whenever the code changes, and any four letters turn up in one now and then. The hash part of those names is blanked before the rules run, so a clean build cannot fail on letters that exist only because of a hash.
- Only those generated shapes are blanked. A name the project chose is read as text, so a file called `notes.mjs` or `csam-notes.mjs` is scanned in full, and a hit in written text still needs approval exactly as before.
- A name the bundler mangled inside a bundle is not read as a term at all. Every Latin keyword rule matches a whole word, so a term inside a longer run of letters or digits - a minifier's `_kExcSam9fQ`, a composed `csamnotes` - is not a hit: it does not stop the build, become a review finding, or ask for a signed approval. The source pass and the runtime scans use the same rule, so the passes cannot disagree about what a word is. Written text still is content: `csam-notes.mjs` is scanned in full, because a separator ends a word.
- Everything else in `.output` is scanned in full, bundled dependency code and every string in it. Turn the pass off with `halalAI.scanBuiltOutput: false` only if you accept that nothing in the shipped output is checked.

## How the keyword rules match

The keyword rules match normalized text, so common ways of hiding a blocked word do not work: zero-width and invisible characters, diacritics, lookalike Cyrillic and Greek letters, HTML entities, letter spacing, leetspeak, and string-literal concatenation or `.join('')`. From 1.4.7 the scanner also decodes JS `\u` and `\x` escapes, CSS escapes and URL encoding, and joins words split by an HTML comment or an inline tag (`ca<!-- -->sino`).

From 1.4.8 the scanner also works out words that code builds from literals, without running the code. It reads the code as a syntax tree and computes pure string, number and array operations on literal values and on variables declared once with `const`: concatenation and template strings, `atob` and `Buffer.from` with base64 or hex, `String.fromCharCode` (including spread and `.map`), `.split().reverse().join()`, `.replace()`, `.slice()`, case changes and `decodeURIComponent`. The computed text is then checked by the same rules as plain text, so `atob("Y2FzaW5v")` fails the build like `casino`. This covers `.ts .js .mjs .cjs .mts .cts .jsx .tsx` files and the script and template parts of `.vue`, `.astro`, `.svelte`, `.html` and `.htm` files. It is bounded: if an expression or file exceeds a folding budget, the scan keeps the derived strings it could check and records a review finding for the unfinished analysis. A size, depth, step or expression-count limit does not turn an unseen value into a passing result.

The scanner cannot see a value that exists only at run time, such as one read from an environment variable, a request or a database. The optional AI second opinion and [the runtime response scan](#runtime-response-scanning) are the layers that can review those.

A Latin keyword is a word, not a run of letters. Every Latin pattern in every keyword rule matches only where the term does not sit inside a longer run of letters or digits: `casino` matches in `casino`, `casinos`, `/casino/royale`, `casino-nights` and `CASINO_API_KEY`, and not in `casinoRoyale`, `myCasino`, `casino2` or `_kExcSam9fQ`. Any separator ends a word - a space, punctuation, a slash, a hyphen, an underscore - and a letter or a digit does not; a trailing `s` counts as the same word. Arabic patterns stay bare on purpose: Arabic attaches its articles and prepositions to the word (`القمار` carries `قمار`), so a boundary would stop matching the ordinary written form, and a generated name never holds Arabic. The same rules serve the source scan, the built-output pass, the runtime response scan and `readHalalBody`, so a term is a hit in all of them or in none.

`baccarat` is judged by context. The perfume "Baccarat Rouge 540" and baccarat crystal do not block a build when a fragrance or crystal word is next to the term and the text has no gambling signal. A bare `baccarat`, or any gambling signal in the same text, still blocks. Every other gambling word stays a hard block.

Five short stems are matched as words, not as any run of letters: `riba`, `zina`, `betting`, `hitman` and `dumps`. They do not match inside a longer word, so place names and surnames such as Guariba, Palazzina, Bettingen and Whitman do not block a build. They still match as a word (`riba`, `zina`, `betting`), across a separator or case change (`riba_loans`, `RibaFinance`, `OnlineBetting`), with a number (`riba2`), after normalization (`r1ba`, `r i b a`), and in a short list of glued compounds: `ribaloans`, `ribafinance`, `ribalending`, `ribabanking`, `ribainterest`, `ribamortgage`, `ribacredit`, `ribacalculator`; `onlinebetting`, `sportsbetting`, `livebetting`, `mobilebetting`, `cryptobetting`, `bettingsite`, `bettingapp`, `bettingtips`, `bettingodds`, `bettingonline`, `bettingplatform`; `zinaapp`, `zinadating`, `zinasite`; `hitmanforhire`, `hitmanservice`, `hitmanhire`. `dumps` follows the same rule with the compounds that name card data: prefixes `card`, `cc`, `cvv`, `bank`, `atm`, `track`, `ssn` and `fullz`, and suffixes `shop`, `store`, `market`, `sale`, `forsale`, `seller` and `online`, so `carddumps` and `dumpsshop` match. Other glued forms of these five stems, for example `ribaxyz`, no longer match on the keyword alone. Every other Latin keyword rule is a word of its own in the same way: `casino`, `jackpot`, `roulette` and the rest match as whole words, never inside a longer run of letters or digits.

## Allowing a data file (owner decision)

Some data files hold real words that are not content, for example a list of countries and cities with towns named Casino or Jackpot. A whole-word town name still matches a rule, so the project owner can name such a file in `resux.halal-allow.json` at the project root:

```json
{
  "files": [
    {
      "path": "assets/countries.json",
      "sha256": "<sha-256 hex of the file>",
      "reason": "Country and city names from a public list, data only"
    }
  ]
}
```

- Only `.json` and `.csv` files can be listed. Code, markup and text files are always scanned.
- `path` is one relative path inside the project. Wildcards, absolute paths and `..` are rejected.
- `sha256` binds the entry to the exact bytes of the file. If the file changes by one byte, the entry stops applying and the file is scanned again. Create the hash with `sha256sum assets/countries.json`.
- `reason` is required (at least 10 characters).
- Files over 20 MB are scanned and cannot be allowed.
- Every applied entry is written to `halal-report.json` as `allowedDataFiles` and to `halal-report.md` under "Data Files Allowed By The Project Owner", with its hash and reason. An entry that was not applied (bad entry, changed file, missing file) is listed as `allowlistNotes`. Both fields are part of the signed report.
- The allowlist is an owner decision, not a bypass of the framework's rules. It skips only the named file. Every other file is scanned as before, and the entry does not change any rule or category.

The allowlist skips the keyword scan for that file. It does not make the file's content reviewed: if you list a file, you are saying it is data you have checked.

## Build-time model second opinion (optional)

Some keyword hits are ambiguous, such as a news story that mentions a casino. A project can ask a model for a second opinion on those hits. It is off by default.

```ts
// resux.halal.config.ts
import { defineResuxHalalPolicy } from 'resuxjs/halal'

export default defineResuxHalalPolicy({
  halalAI: {
    secondOpinion: { enabled: true, model: 'your-model' }
  }
})
```

It uses `RESUX_AI_ENDPOINT` and `RESUX_AI_API_KEY`. The endpoint must be HTTPS (plain HTTP only for localhost). `RESUX_HALAL_SECOND_OPINION=true` turns it on from the environment. `RESUX_AI_MODEL` sets the model id when the policy does not set `model`.

- It runs only on a result that is a `warning`, never on `allowed`, `review_required` or `blocked`.
- It can only move a `warning` to `review_required`. It cannot allow anything, lower a status or unblock a blocked project. A confident `benign` answer leaves the warning as it was.
- It fails closed. A missing endpoint or key, a timeout, a network or HTTP error, invalid JSON, a wrong schema or a confidence below the floor all become `review_required`. If the evidence exceeds 20 distinct excerpts or any redacted excerpt would exceed 600 characters, the check sends nothing to the model and records why review is needed. The floor is 0.8, and `secondOpinion.minConfidence` can only raise it.
- The scanned text is untrusted data. The prompt is fixed, the model gets no tools, and the answer must be one JSON object with a verdict (`benign`, `violation` or `unsure`) and a confidence. Nothing the model writes is copied into the report.
- Only the matched snippet and about 200 characters around it are sent, after redaction of emails, tokens and keys.
- The report records the model id, the prompt hash and the verdict inside the signed report. Answers are cached by content hash in the output directory; failures are not cached.

The human review request includes a redacted sample labelled non-authoritative. Its file excerpts and translation sample are context for a reviewer, not a policy verdict.

A model can be wrong, and the text it reads can try to steer it. That is why it can only add a human review.

## Runtime response scanning

The server scans its own responses at request time with the same keyword rules the build uses. It is on by default.

- Rendered HTML pages and server-handler results (strings and JSON objects) are checked before they are sent.
- A response that matches a blocked or review-required pattern is withheld: the client receives status 451 and a safe body that never echoes the flagged content, and the server logs the route and matched categories. The body carries `content_withheld`.
- A response with a warning is served and logged.
- Verdicts are cached by content hash (up to 1000 unique bodies), so a repeated response is essentially free. The first scan of a unique body costs on the order of 1-3 ms per KB. Measured on a 950,135-character server-rendered page: 2.4 s in 1.4.12, 6.2 s in 1.4.11.
- `halalAI.runtimeScanMaxCharacters` counts the response body, in characters - the number a project can measure. The scan also reads the kind, route, id and title the response carries, and that wrapper is always scanned in full; it is not charged to the limit. A limit of 200 therefore serves a 200-character body and refuses 201, and the refusal names the body's size and the limit it crossed.
- A body longer than 500,000 characters (256,000 before 1.4.12) cannot be fully inspected within a bounded time and is refused with status 451. Fail-closed keeps uninspected content from passing. That refusal is not a finding about the content: the body carries `content_too_large_to_scan`, names the body's size, the limit and `halalAI.runtimeScanMaxCharacters`, and says the content was not judged. An ordinary list endpoint, report export or large table that crosses the ceiling therefore fails closed until the project raises it deliberately.
- A response withheld because the project's policy could not be loaded carries `halal_config_error` and says the response was not checked.

```ts
export default {
  halalAI: {
    runtimeScanMaxCharacters: 500000, // default; bodies beyond this are refused
  },
};
```

The scan cannot be turned off. `halalAI.runtimeScan: false` is rejected at config load, because this is the only layer that reads content which exists only while the server runs, and nothing else inspects that content on its way to the browser. The ceiling is the supported way to serve a larger body.

This is the deterministic keyword layer only. Handler results returned as a raw `Response` object are not scanned.

### Why the scan cannot be turned off

`halalAI.runtimeScan: false` was documented and never took effect in a deployment: the server read its policy from the working directory, so a project's `halalAI` block was ignored and the scan ran on the defaults either way. A switch that promises a bypass and delivers a silent one is worse than no switch, so it is now refused at config load with a message that says the scan is the only layer reading request-time content and that `halalAI.runtimeScanMaxCharacters` is the way to serve a larger body.

What the ceiling changes, and what it does not:

- Raising it lets the scan read a larger body. It does not remove the scan: a body still has to pass the same rules.
- A body over the ceiling is refused, never served uninspected.
- Request bodies (`readHalalBody`) are governed by their own path and are withheld with 451 when they are flagged.

A policy that reaches the server is the one the build shipped. A deployment resolves it from the compiled config in its own build output, not from the directory the host started the process in, so the settings above hold wherever the server runs.

The build writes that compiled config only into directories it produced: the build directory it wrote to and `.output/server`. It never writes into a project's source folder, so a project's own `src/server/config.mjs` is left as it is.

Where a deployment looks for its policy is decided by a record the build writes. Beside the compiled config in every server directory it produced, the build writes `halal-policy-provenance.json`: the app root, the build directory, and a SHA-256 of the `config.mjs` it wrote. A directory counts as a build output only when that record is there and the hash still matches the config beside it, so a source folder that happens to hold a `server/index.mjs` and a `config.mjs` is read as source and the project's own `resux.config` and `resux.halal.config` stay the policy. If no source config exists either, the server refuses with a message naming that directory rather than enforcing whatever it holds or dropping to the defaults.

A declared build directory that carries no record, from a build made before the framework wrote one, is still read, with a warning that names it and asks for a rebuild. A build that cannot write the record stops instead of shipping an artifact that cannot be identified.

The names set the order: the project's declared `buildDir` is asked first, then `.output` and `.resux`, then any directory under the app root that carries the record, and a declared name with no record last.

## Optional AI-assisted classification

The default evaluator is local-first. Optional remote AI classification must be explicitly configured.

Security requirements include:

- HTTPS endpoints are required; plain HTTP is permitted only for localhost development.
- URL credentials are rejected.
- requests have a timeout
- malformed or invalid responses fail closed
- secrets, bearer tokens, JWT-like values, passwords, API keys, private keys, and credential-bearing URLs are redacted

The timeout can be configured in milliseconds:

```sh
export RESUX_AI_TIMEOUT_MS=15000
```

Only send project summaries to a service you trust. Redaction reduces risk but cannot guarantee that every sensitive business detail is removed.

## CI example

```yaml
- name: Install
  run: npm ci

- name: Build Resux application
  env:
    RESUX_HALAL_REPORT_SIGNING_SECRET: ${{ secrets.RESUX_HALAL_REPORT_SIGNING_SECRET }}
    RESUX_HALAL_REVIEW_SIGNING_SECRET: ${{ secrets.RESUX_HALAL_REVIEW_SIGNING_SECRET }}
  run: npm run build
```

Do not expose these secrets to untrusted pull-request builds. Use the secret-handling rules of your CI provider.

## Notification automation

Automatic review delivery is not part of the current framework implementation. A future integration could upload the request as a protected workflow artifact and create a private GitHub issue or send an organization notification, but that requires a separate authenticated service/workflow and careful source-code privacy controls.

## Limitations

- Static scanning can produce false positives and false negatives.
- Contextual religious, legal, and ethical decisions require qualified human review.
- Open-source forks can modify or remove framework enforcement.
- A valid signature proves that a holder of the configured secret signed the payload; it does not prove the reviewer is qualified.
- Report files can contain project metadata and matched evidence. Protect them as internal build artifacts when appropriate.
