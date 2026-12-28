# Halal Core API (`resuxjs/halal`)

`resuxjs/halal` re-exports Resux Halal Core's programmatic policy, scanner/evaluator, lifecycle enforcement, runtime-content guard, signed review-memory, AI-classification, integrity, CLI-runner, and reporting utilities.

Read [Resux Halal Core](/guide/halal-core) first for the status model, guard lifecycle, report signing, review workflow, security model, limitations, and the important statement that this subsystem is software policy tooling—not a fatwa or religious certification.

::: warning Environment
Most project-scanning, report, enforcement, configuration-loading, integrity, and CLI APIs are Node/server/build tooling. Runtime-content evaluation can call a configured remote AI endpoint. Do not bundle this package wholesale into browser code.
:::

## Status types

```ts
type HalalGuardStatus =
  | 'allowed'
  | 'warning'
  | 'review_required'
  | 'blocked'

interface HalalCheckResult {
  status: HalalGuardStatus
  riskLevel: 'low' | 'medium' | 'high' | 'critical'
  categories: string[]
  confidence: number
  reasons: string[]
  matchedFiles: string[]
  matchedSnippets: string[]
  recommendedAction: string
  /** Data files the owner allowed in resux.halal-allow.json, with their hashes and reasons. */
  allowedDataFiles?: Array<{ path: string; sha256: string; reason: string }>
  /** Allowlist entries that were not applied, and why. */
  allowlistNotes?: Array<{ path: string; reason: string }>
  /** Every path the content scan left out, with its reason. */
  scanSkips?: Array<{ path: string; reason: string }>
  /** How many dependencies the project declares across all four manifest fields - dependencies, devDependencies, optionalDependencies and peerDependencies - and how many of their manifests the scan could read. All four reach the dependency rules, so a package declared only as an optional or a peer dependency is judged like any other. When the count read is short, the rest were judged by package name alone, so a description or a keyword the rules refuse was never seen. Part of the signed report, written only when the project declares one. */
  dependencyMetadata?: { declared: number; read: number }
  /** Every declared package, the manifest field it came from - `dependencies`, `devDependencies`, `optionalDependencies` or `peerDependencies` - and whether this tree installs it, so a package that matches a rule but does not install on this platform (`fsevents` on Linux) is a finding a person can see and waive rather than one nobody sees. Part of the signed report, written only when the project declares one. */
  declaredDependencies?: Array<{ name: string; field: string; installed: boolean }>
  /** The translation catalogs the scan read for the review sample, the ones it found and did not read with the reason, and whether the list came from the config or a fallback walk of i18n/ and locales/. Part of the signed report. */
  translationCatalogs?: { read: string[]; notRead: Array<{ path: string; reason: string }>; source: 'config' | 'fallback' }
  /** Format 2 always records requireAuthenticated, true or false. A format-2 file without the field was edited after the build. */
  reportFormat?: number
  /** Whether the build required an authenticated report. Part of the signed payload, so a start reads it from the artifact. */
  requireAuthenticated?: boolean
  explanation?: string
  secondOpinion?: {
    modelId: string
    promptHash: string
    verdict: 'benign' | 'violation' | 'unsure' | 'error'
    confidence: number
    cached: boolean
    escalated: boolean
    failure?: string
  }
  signature?: string
  createdDate?: string
}
```

Do not interpret `confidence` as religious/legal certainty; it is an evaluator/classifier confidence field.

## Policy API

### Main types

```ts
interface ReviewContact {
  name: string
  email: string
}

interface ReviewEvidence {
  type: string
  path: string
  description: string
}

interface HalalAIConfig {
  enabled?: boolean
  strict?: boolean
  blockProductionBuild?: boolean
  requireAuthenticated?: boolean
  scanRoutes?: boolean
  scanMeta?: boolean
  scanContent?: boolean
  scanExternalLinks?: boolean
  scanRuntimeConfig?: boolean
  scanDynamicCode?: boolean
  scanSegmentedStems?: boolean
  scanDependencies?: boolean
  /** Final pass over the built `.output`. On by default; hits are review-required. */
  scanBuiltOutput?: boolean
  /** A response longer than this is refused with 451 instead of passing uninspected. Default 500000. */
  runtimeScanMaxCharacters?: number
  categories?: Record<string, 'block' | 'warn' | 'review' | 'allow'>
  secondOpinion?: {
    enabled?: boolean
    model?: string
    timeoutMs?: number
    minConfidence?: number
  }
}

interface ResuxHalalPolicy {
  projectName?: string
  projectType?: string
  description?: string
  reviewContact?: ReviewContact
  evidence?: ReviewEvidence[]
  halalAI?: HalalAIConfig
}
```

### `defineResuxHalalPolicy()`

```ts
function defineResuxHalalPolicy(
  config: ResuxHalalPolicy
): ResuxHalalPolicy
```

The helper validates the policy and returns it. It is not a no-op identity helper because validation rejects configured attempts to disable/bypass protected core behavior.

```ts
import { defineResuxHalalPolicy } from 'resuxjs/halal'

export default defineResuxHalalPolicy({
  projectName: 'Education portal',
  projectType: 'education',
  halalAI: {
    strict: true
  }
})
```

### `validatePolicyConfig()`

```ts
function validatePolicyConfig(
  config: Record<string, any>
): ResuxHalalPolicy
```

Rejected top-level bypass fields currently include `enabled`, `mode`, `ignoreCoreRules`, `allowBlockedCategories`, `disableHarmDetection`, `removeDefaultRules`, and `halalGuard`. `halalAI.enabled: false` is also rejected by the current validator. No environment variable, including `NODE_ENV=test` and `VITEST`, skips the lifecycle guards.

`halalAI.runtimeScan` is not a policy key: the runtime scan cannot be turned off, and a config that sets it to `false` is refused at load. Use `runtimeScanMaxCharacters` to serve a larger body.

Three fields were removed from the policy type in 1.12.0 because no rule read them: `stricterRules` (and the two switches it named, `blockAiChatWithoutModeration` and `blockUnmoderatedUserUploads`), `additionalBlockedCategories`, and `internalTeamNotes`. A policy that still sets one is refused with `Unsupported configuration field "<field>". It is not part of the policy any more, and no rule ever read it, so setting it would not change the scan.` Per-category actions belong in `halalAI.categories`, which the scan does read: `categories: { gambling: 'allow' }` and so on. An action outside the four - `'block'`, `'warn'`, `'review'`, `'allow'` - stops the build, naming the category, the value and the set: `[resux] Unsupported halalAI.categories["gambling"] "blocked". Resux supports "block", "warn", "review", "allow".` `stricterRules` and `internalTeamNotes` have no replacement.

`halalAI.secondOpinion` is optional and off by default. It can only move a `warning` result to `review_required`. See [Halal Core](/guide/halal-core#build-time-model-second-opinion-optional).

### Configuration loaders

```ts
function loadMainResuxConfig(
  appRoot: string
): Promise<Record<string, any>>

function loadProjectPolicy(
  appRoot: string
): Promise<ResuxHalalPolicy>
```

`loadProjectPolicy()` combines supported main-config context with the first found `resux.halal.config.ts|js|mjs`, then validates the result. Both loaders automatically read `.env.local` and `.env` from `appRoot` without overwriting existing process environment variables or `VITE_*` keys, and transpile TypeScript config files via a temporary root-level module that is cleaned up immediately.

## Project scanner and rule evaluator

### `scanProject()`

```ts
function scanProject(appRoot: string): {
  routes: string[]
  pages: string[]
  components: string[]
  apiRoutes: unknown
  metadata: unknown
  envNames: string[]
  dependencies: Record<string, string>
  i18nWords: string[]
  contentTexts: Array<{ file: string; text: string }>
  endpoints: string[]
}
```

The exact subordinate scanner result types are inferred from their implementations; callers should normally pass the returned object directly to `evaluateRules()` rather than depending on undocumented extra scanner fields.

The scanner reads `.gitignore` through the exported `getGitignoredPaths(appRoot)` helper in its implementation module, while the package entry point explicitly exports `scanProject`.

### `evaluateRules()`

```ts
function evaluateRules(
  scannedData: {
    routes: string[]
    pages: string[]
    components: string[]
    metadata: {
      title?: string
      description?: string
      meta?: Record<string, string>
    }
    envNames: string[]
    dependencies: Record<string, string>
    i18nWords: string[]
    contentTexts: Array<{ file: string; text: string }>
    endpoints: string[]
  },
  policy: ResuxHalalPolicy
): HalalCheckResult
```

Use `scanProject()` + `evaluateRules()` when you need the same local scanner/rule engine programmatically without running a guard that may terminate the process.

### When the scanner cannot read or analyze something

The scanner never passes a project it could not read, and it says which way each failure went. The rule is the same everywhere:

- **Something the scanner cannot read stops the build, and the error names the path.** That covers a file it cannot read, a folder it cannot list (every file inside it would go unscanned), an entry that disappears between being listed and being read, a file whose first bytes cannot be read, a file whose text cannot be prepared for the scan, a scan directory or project root that is not there, and a project `package.json` that cannot be read, is not valid JSON, or does not hold a JSON object. A broken file, a wrong path or a broken manifest is a broken build setup, and the build says so instead of scanning around it.
- **A file the scanner can read but cannot analyze becomes a review finding naming the file.** The constant folder and the dynamic-construct check report this way, including for input too deeply nested for the parser. The built-output pass reports analyzer failures the same way: its findings arrive separately from the text it splits into project and dependency chunks, and they reach the verdict. So does an installed dependency whose own `package.json` cannot be read: that one is a third-party install rather than a broken project, so it does not stop the build, but the package is no longer judged by its name alone without a person seeing it.

Two things are not failures, and they are the only cases where nothing is reported: a project with no `package.json` has no dependencies to judge, and a project that has not been built has nothing in its output to scan. A dependency that is simply not installed is skipped, which is different from one installed with a manifest the scanner cannot read.

## Lifecycle enforcement

```ts
function enforceDevGuard(
  appRoot: string,
  outDir: string
): Promise<void>

function enforceBuildGuard(
  appRoot: string,
  outDir: string
): Promise<void>

function enforcePreviewGuard(outDir: string): void
function enforceProductionServerGuard(outDir: string): void
function enforceDeploymentGuard(outDir: string): void
```

These functions are enforcement APIs, not pure validators. They can print reports/errors and call `process.exit(1)` when integrity, report verification, policy status, strict mode, or review approval blocks the requested operation.

Production-server and deployment guards require authenticated on-disk report verification. See the [Halal Core guide](/guide/halal-core#report-integrity-and-authentication).

### `registerHalalCoreHooks()`

```ts
function registerHalalCoreHooks(
  hooks: any,
  appRoot: string,
  outDir: string
): void
```

The helper registers build/dev guard callbacks when the supplied object exposes `hook()`. This is a low-level integration helper; normal framework commands already run the appropriate guard paths.

## Runtime-content API

### Content and option types

```ts
type HalalRuntimeContentKind =
  | 'dynamic_page'
  | 'advertisement'
  | 'api_response'
  | 'user_content'

interface HalalRuntimeContent {
  id?: string
  kind: HalalRuntimeContentKind
  route?: string
  title?: string
  text?: string
  url?: string
  advertiser?: string
  payload?: unknown
  metadata?: Record<string, unknown>
}

interface HalalRuntimeAiOptions {
  enabled?: boolean
  endpoint?: string
  apiKey?: string
  model?: string
  requireForAds?: boolean
  requireForDynamicContent?: boolean
}

interface HalalRuntimeGuardOptions {
  policy?: ResuxHalalPolicy
  strict?: boolean
  ai?: HalalRuntimeAiOptions
  reviewSecret?: string
  reviewedDecisions?: SignedHalalRuntimeDecision[]
  maxContentCharacters?: number
}
```

### `evaluateHalalRuntimeContent()`

```ts
function evaluateHalalRuntimeContent(
  content: HalalRuntimeContent,
  options?: HalalRuntimeGuardOptions
): Promise<HalalRuntimeDecision>
```

The evaluator:

1. canonically serializes/inspects the runtime content;
2. calculates a SHA-256 content fingerprint;
3. runs local project-style rules over the normalized content/route/domain data;
4. escalates truncated/uninspectable content to review requirements;
5. checks valid signed reviewed-memory decisions;
6. short-circuits local blocked results;
7. optionally uses the runtime AI classifier;
8. finalizes `allowed` according to status and strict mode.

Advertisements require AI unless `requireForAds` is explicitly false; other content requires it only when `requireForDynamicContent` is true. If required verification is unavailable, the current result becomes `review_required` rather than silently allowed.

### `createHalalRuntimeGuard()`

```ts
function createHalalRuntimeGuard(
  options?: HalalRuntimeGuardOptions
): {
  check(content: HalalRuntimeContent): Promise<HalalRuntimeDecision>
  checkDynamicPage(content: Omit<HalalRuntimeContent, 'kind'>): Promise<HalalRuntimeDecision>
  checkAd(content: Omit<HalalRuntimeContent, 'kind'>): Promise<HalalRuntimeDecision>
  assertAllowed(content: HalalRuntimeContent): Promise<HalalRuntimeDecision>
  filterAds<T extends Omit<HalalRuntimeContent, 'kind'>>(
    ads: readonly T[]
  ): Promise<{
    allowed: T[]
    rejected: Array<{ ad: T; decision: HalalRuntimeDecision }>
  }>
}
```

`assertAllowed()` throws `HalalRuntimeBlockedError`, whose `decision` field contains the rejected decision.

## Runtime serialization

```ts
type RuntimeContentInspectionIssue =
  | 'max_depth'
  | 'unreadable_object'
  | 'unreadable_property'

interface PreparedRuntimeContent {
  canonical: string
  localText: string
  aiText: string
  truncated: boolean
  maxCharacters: number
  inspectionIssues: RuntimeContentInspectionIssue[]
}

function serializeRuntimeContent(
  content: HalalRuntimeContent,
  maxCharacters?: number
): string

function prepareRuntimeContent(
  content: HalalRuntimeContent,
  maxCharacters?: number
): PreparedRuntimeContent

function serializeRuntimeContentCanonical(
  content: HalalRuntimeContent
): string
```

The default scan limit is 20,000 characters. AI text is redacted before truncation; local text comes from canonical content before AI redaction. Canonical serialization has bounded depth and records uninspectable content instead of silently pretending every object was fully read.

## Signed reviewed memory

```ts
interface HalalRuntimeReviewInput {
  status: 'allowed' | 'warning' | 'review_required' | 'blocked'
  categories?: string[]
  reason: string
  reviewerId: string
  expiresAt?: string
}

function createRuntimeContentFingerprint(
  content: HalalRuntimeContent,
  maxContentCharacters?: number
): string

function createSignedHalalRuntimeDecision(
  content: HalalRuntimeContent,
  review: HalalRuntimeReviewInput,
  secret?: string
): SignedHalalRuntimeDecision

function verifySignedHalalRuntimeDecision(
  decision: unknown,
  secret?: string
): decision is SignedHalalRuntimeDecision

function findReviewedRuntimeDecision(
  content: HalalRuntimeContent,
  decisions: readonly SignedHalalRuntimeDecision[] | undefined,
  secret?: string,
  maxContentCharacters?: number
): SignedHalalRuntimeDecision | undefined
```

The runtime review secret environment name is `RESUX_HALAL_REVIEW_SECRET`, and it must hold at least 32 characters: a shorter secret is refused when a decision is signed. A review's `expiresAt` must be later than the moment the decision is created, so an expiry in the past is refused rather than signed as already expired. Signed runtime decisions are content-fingerprint-specific; verification also validates schema, timestamps/expiry, and signature. Do not reuse this mechanism as a generic application signing API.

## Runtime AI classifier

```ts
function classifyRuntimeContentWithAi(
  content: HalalRuntimeContent,
  serializedContent: string,
  localResult: HalalCheckResult,
  options?: HalalRuntimeAiOptions
): Promise<HalalCheckResult | null>
```

The classifier uses an explicit/configured endpoint/API key (or the framework's environment variables), validates the endpoint, enforces a timeout, sends redacted/serialized content plus local findings, validates the returned JSON classification, and fails closed to a review requirement when AI is required and the request/configuration fails.

The request goes through the framework's outbound guard ([Outbound fetches](/guide/security-caching#outbound-fetches)): the endpoint's address is resolved and refused if it is private, the connection is pinned to the address that was checked, and every redirect is checked again before it is followed. A classification response is capped at 1 MiB, and a larger one is a refusal rather than a partial read.

Never expose the AI API key in public runtime config or browser bundles.

## Integrity

```ts
function verifyCoreIntegrity(appRoot: string): boolean
```

The current check verifies presence of critical Halal Core source/runtime files in the installed framework tree. A false result is used by dev/build enforcement to stop the protected command.

## CLI and reporting utility exports

The package also explicitly exports command-runner/utility functions used by the framework CLI and developer tooling:

- `runHalalCheck`
- `runHalalReport`
- `runHalalExplain`
- `runHalalSubmitReview`
- `runHalalVerifyReview`
- `formatBrowserOverlayScript`

These are CLI/report integration surfaces. Prefer the documented `resux halal ...` commands unless you are building CLI tooling around Resux; do not call them from page/component/browser code.

## Security notes

- Project scanners and guards can access local project files; run them only against intended application roots.
- Runtime AI configuration can contain an API key; keep it server-side.
- Signed review secrets are authentication material; store them in secret management, never source control/client config.
- A valid signature proves knowledge of the configured secret, not reviewer qualifications.
- Local/AI policy classification can have false positives/negatives and contextual cases still require qualified review.

## Related

- [Halal Core guide](/guide/halal-core)
- [CLI](./cli.md)
- [Security and Caching](/guide/security-caching)
- [Core API](./core.md)
- [Node Handler](./node.md)
