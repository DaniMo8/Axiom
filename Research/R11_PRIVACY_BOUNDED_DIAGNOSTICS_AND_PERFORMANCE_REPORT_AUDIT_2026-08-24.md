# R11 privacy-bounded diagnostics and creator performance report audit

Status: recovery-safe programmer/security architecture; no production or approval claim  
Date: 2026-08-24

## Decision

Axiom needs one small, renderer-neutral diagnostic packaging capability, not a new
telemetry system. It should compose approved Problems, telemetry, frame history,
GPU timing, Data-safety policy, and subsystem budget reports into a deterministic
**preview -> explicit copy/export -> receipt** boundary. The package is a cold,
immutable support artifact. It is never an authority, never enables telemetry
upload, and never contains authored values, source bytes, absolute paths, device
fingerprints, user names, secrets, or arbitrary exception text.

The creator-facing Performance report is a separate projection over the same
already-sanitized measurements. UI and agents invoke the same preview/copy
commands and receive byte-identical content and the same receipt. There is no
background transmission and no implied consent.

## Current approved composition and gaps

| Existing capability | Safe reuse | Gap that this package must close |
|---|---|---|
| AX-DIA-000--002 frame history | bounded CPU-frame samples and percentile calculation | mutable owner; insertion-sort cold cost; no semantic metric identity, sampling context, report or export contract |
| AX-DIA-003--009 telemetry store | sorted definitions, fixed aggregation, bounded causal ring, privacy omission before snapshot allocation | `public/local/project` is a collection ceiling rather than an export consent model; typed arrays remain mutable; numeric traces can disclose project behavior; no deterministic encoding/redaction receipt |
| AX-GPU-017--021 GPU timers | bounded optional device timing with disjoint rejection | device-dependent and asynchronous; unsupported/disjoint must be `not-available`, never zero or pass |
| AX-DIA-010--015 state hash tree | divergence localization without copying whole state | hashes/pages are debugging authorities and must not enter a support package; root digests can fingerprint private state |
| AX-APP-276--283/390 Problems | retained stable codes, severity, target and explicit actions; shared UI/agent invocation | messages/help/object/property fields are not export-sanitized; legacy `world/assets` domain vocabulary remains; duplicate code prohibition prevents treating code as occurrence identity |
| AX-DSF-001--005 | hostile-value audit plus include/redact/omit policy | designed for declared Data values, not ambient logs or exception strings; `[REDACTED]` is not evidence of which diagnostic field was omitted |
| AX-DPS-001--003 | value-free policy/audit display | DOM-only, reads live values by callback, no copy receipt or cross-domain package |
| subsystem budget analyzers | truthful domain-specific counts/limits | no common result schema, sample provenance or editor journey aggregation |

The current diagnostics-network UI is a self-test island. Its statement that no
network is opened is correct, but its selectable `project` snapshot must not be
repurposed as Copy Diagnostic. A project-private numeric trace is still private.

## Smallest shared package

Request one capability family only after catalog recovery:

1. `compileDiagnosticDisclosurePolicy(definitions)` owns a closed registry of
   allowed fields and metric IDs.
2. `previewDiagnosticPackage(policy, input, request)` validates and sanitizes the
   complete candidate, deterministically encodes it, and returns a reviewed token.
3. `commitDiagnosticPackageCopy(policy, preview, token, currentRevisions)` performs
   no collection; it only revalidates the exact preview and returns its owned bytes
   plus receipt. A platform clipboard/file adapter performs the external effect.
4. `projectCreatorPerformanceReport(preview, view)` returns a renderer-neutral,
   value-safe report from the exact preview.
5. `destroyDiagnosticDisclosurePolicy(owner)` releases retained definitions.

Do not add a logger, network client, clipboard API, filesystem API, sampling loop,
global singleton, or access to Project documents to this family. Producers must
submit typed, predeclared observations. Unknown fields are rejected, not copied.

## Exact disclosure policy schema

```ts
type DiagnosticDisclosure = "include" | "bucket" | "omit";
type DiagnosticValueKind = "boolean" | "count" | "duration-ms" |
    "bytes" | "ratio" | "enum" | "stable-id";

interface DiagnosticFieldDefinition {
  readonly id: string;                 // ^[a-z][a-z0-9]*(?:[.][a-z0-9]+)*$, <=64
  readonly kind: DiagnosticValueKind;
  readonly disclosure: DiagnosticDisclosure;
  readonly allowedEnums: readonly string[]; // nonempty only for enum, sorted/unique
  readonly stableIdKinds: readonly ("game"|"scene"|"asset"|"data")[];
  readonly bucketEdges: readonly number[];  // finite, ascending; bucket only
  readonly unit: "none"|"count"|"ms"|"bytes"|"ratio";
}
```

Definitions are a frozen dense array of 1--512 own frozen ordinary/null-prototype
records with data descriptors only. IDs are strictly ascending and unique. No
accessor, symbol, foreign prototype or Proxy trap is invoked. Numeric values must
be finite, nonnegative and within the definition's closed ceiling. Bucket output
contains only a stable bucket label such as `le-16-ms` or `gt-512-mib`, never the
source number.

Stable IDs are permitted only when the creator explicitly selects **Project
context** and only for typed Game/Scene/Asset/Data IDs already safe to show in the
editor. Runtime handles, hashes, revisions, row contents and user/device IDs are
never stable-ID fields. Public support packages omit stable IDs. Names are never a
substitute for identity and are omitted at every disclosure level.

## Exact preview input and output

```ts
interface DiagnosticObservation {
  readonly fieldId: string;
  readonly value: boolean | number | string;
  readonly status: "measured" | "not-available" | "not-run" | "invalid";
  readonly sampleCount: number;        // 0 for every status except measured
}

interface DiagnosticProblemProjection {
  readonly diagnosticId: string;       // package occurrence identity
  readonly code: string;               // existing stable Problems code
  readonly severity: "error" | "warning" | "info";
  readonly domain: "project" | "game" | "scene" | "asset" | "data" | "runtime";
  readonly targetId: string | null;     // policy-controlled typed ID only
  readonly actionKinds: readonly ("locate" | "fix" | "docs")[];
}

interface DiagnosticPackageRequest {
  readonly disclosure: "public-support" | "project-context";
  readonly includeProblems: boolean;
  readonly includePerformance: boolean;
  readonly selectedDiagnosticIds: readonly string[];
  readonly projectRevision: string;
  readonly measurementRevision: string;
}

interface DiagnosticPackagePreview {
  readonly schema: "axiom.diagnostic-package/1";
  readonly packageId: string;
  readonly disclosure: "public-support" | "project-context";
  readonly sections: readonly DiagnosticSection[];
  readonly omissions: readonly DiagnosticOmission[];
  readonly byteLength: number;
  readonly sha256: string;
  readonly reviewToken: string;
  readonly summary: DiagnosticPreviewSummary;
}
```

`diagnosticId` is deterministic occurrence identity:
`AXD:<domain>:<producer-code>:<ordinal>`, with ordinals assigned after canonical
`domain, code, typed target, field` sorting. It is not durable Project identity and
must not be stored in authored documents. `packageId` is
`AXDP1:<first-24-lowercase-hex-of-sha256>` and therefore identifies exact sanitized
bytes, not the private input.

Messages, help and stack traces are not input fields. The package projects stable
codes and action kinds only. Human descriptions come from the installed Axiom
version's local diagnostic dictionary. This prevents a filename, source snippet or
record value embedded in an exception from escaping through apparently harmless
text.

Each omission is `{fieldId, reason}` where reason is exactly `policy-omit`,
`disclosure-ceiling`, `invalid`, `not-available`, `not-selected`, or `budget`.
Omissions disclose neither the omitted value nor its length/hash. Counts are
saturating policy buckets; the package never reveals how many secret records were
removed with exact cardinality.

## Deterministic encoding

The encoded artifact is UTF-8 canonical JSON with:

- schema-fixed keys in documented order; observations sorted by field ID and
  Problems by diagnostic ID;
- NFC strings, LF only, no BOM/trailing whitespace, lowercase hexadecimal;
- integers written in shortest decimal form, no exponent, `-0`, NaN or infinity;
- measured durations quantized to policy buckets for public support; exact values
  allowed only for explicitly declared non-identifying local measurements in a
  project-context package;
- no timestamp, locale-formatted number, random nonce, host order, memory address,
  stack, build path or filesystem separator;
- exact package bytes hashed only after sanitization. Private input is never hashed
  into the package.

Repeated preview of equal sanctioned inputs must yield byte-identical bytes,
package ID, hash, summary and review token on Windows, macOS and Linux.

## Redaction and source/path/device protection

Reject entire candidates containing any undeclared field or text-bearing value.
In addition, defense-in-depth scanners reject strings resembling:

- absolute/UNC/device paths, URI credentials, home/profile/temp directories,
  Windows drive roots or reserved device names;
- email addresses, bearer/API tokens, cookies, environment assignments, IPv4/IPv6
  addresses, MAC addresses and host names;
- source code, source maps, stack frames, command lines, repository/branch names,
  import URLs, asset source filenames and Blender file paths;
- GPU/CPU/OS/browser model strings, screen dimensions, locale/time zone, machine
  memory, extension lists and combinations usable as a device fingerprint;
- Project/resource names, Data keys/values, localization text, save contents,
  imported bytes, shaders, prompts and agent conversation text.

Do not transform these into hashes or partial strings: omit them. Hashing a secret
or path is pseudonymization, not removal. Device capability is represented only by
coarse declared enums (`gpu-timing: available|unavailable`, quality tier) and never
by vendor/renderer. A diagnostic package cannot contain source bytes even when the
creator chooses project context.

## Creator performance report boundary

The Performance drawer presents creator questions rather than raw telemetry:

1. **Editor responsiveness**: workspace open, search, selection, Inspector, drag
   preview and Problems refresh.
2. **Content work**: import, asset derivation, scene compilation, Data query and
   build stages.
3. **Play performance**: CPU frame, GPU frame when valid, simulation, render and
   audio; unsupported values say `Not available`.
4. **Memory and budgets**: authored/derived/runtime/cache categories with current,
   target, status and largest *typed-ID-only* contributors in project context.

```ts
interface CreatorPerformanceRow {
  readonly metricId: string;
  readonly labelKey: string;
  readonly status: "within" | "near" | "over" | "not-available" | "not-run";
  readonly p50: number | null;
  readonly p95: number | null;
  readonly p99: number | null;
  readonly maximum: number | null;
  readonly sampleCount: number;
  readonly budget: number | null;
  readonly unit: "ms" | "bytes" | "count" | "ratio";
  readonly scope: "editor" | "import" | "play" | "build";
  readonly targetId: string | null;
}
```

Status thresholds are contract data: `within <= 0.8 * budget`, `near <= budget`,
and `over > budget`; no color-only meaning. Fewer than 30 valid samples reports
`not-run` for percentile claims. Paused/background/hidden-tab frames, warmup,
device loss, GPU disjoint and clock discontinuity are excluded with bounded reason
counts. A missing value is never coerced to zero. The report cannot update budgets
or performance baselines.

Initial editor budgets are acceptance targets requiring independent calibration,
not approval evidence: cached workspace visible <=1,000 ms P95; incremental search
<=50 ms P95; selection <=16 ms P95; Inspector projection <=50 ms P95; drag preview
<=16 ms P95 per input; Problems refresh <=50 ms P95 for 1,024 records; visible
report refresh <=50 ms P95. Import/build are staged operations and publish progress
plus operation-specific budgets rather than blocking the editor.

## UI and agent parity

The bottom drawer unifies Problems, Console, Runtime Watch, Imports, Tasks and
Performance as views over distinct authorities. Performance defaults to a plain
summary and provides metric details, sample confidence, budget, Locate and Copy
Diagnostic. Raw telemetry is Advanced and remains local.

Both UI and agents call:

```text
diagnostics.preview-package(request) -> preview + reviewToken
diagnostics.copy-package(reviewToken, currentRevisions) -> bytes + receipt
```

The preview visibly lists included sections, disclosure level, stable IDs included,
omission reasons, exact byte size and the promise **Nothing is sent**. Copy requires
an explicit creator activation. Agents may request and preview, but may not raise
the disclosure level, select additional diagnostics, copy/export, or transmit the
result without the same reviewed creator command. There is no automatic retry
after revision change or capability approval.

The commit receipt is deeply frozen:

```ts
interface DiagnosticCopyReceipt {
  readonly commandId: "diagnostics.copy-package";
  readonly packageId: string;
  readonly sha256: string;
  readonly byteLength: number;
  readonly disclosure: "public-support" | "project-context";
  readonly projectRevision: string;
  readonly measurementRevision: string;
  readonly includedFieldIds: readonly string[];
  readonly omissionReasonCounts: readonly { readonly reason: string; readonly bucket: string }[];
}
```

It contains no clipboard content, destination path, timestamp, actor/device ID or
private-value hash. Stale revisions, expired/foreign/replayed token, changed policy,
budget failure or adapter failure publish no success receipt. A clipboard adapter
receipt may state `copied: true`; a file adapter may expose only a creator-chosen
display label locally and must not add it to package bytes.

## Budgets and failure policy

- input: <=512 definitions, <=8,192 observations, <=1,024 Problems, <=65,536
  samples summarized upstream; no raw sample vectors in a package;
- package: <=1 MiB public-support, <=4 MiB project-context, <=16,384 total nodes,
  <=8,192 output observations, <=1,024 omissions;
- preview: <=50 ms P95 and <=8 MiB peak owned allocation at maximum public corpus;
- project-context preview: <=100 ms P95 and <=24 MiB peak at maximum corpus;
- performance projection: <=16 ms P95 for 512 rows and <=2 MiB owned allocation;
- warm recording remains governed by AX-DIA-005 and must construct no typed arrays;
  packaging never runs on a frame/input/audio callback.

Validation is candidate-first and atomic. Over budget fails closed unless a
policy-defined deterministic priority truncation can omit whole optional fields and
record `budget`; required identity/schema/revision fields are never truncated.
Callback, clipboard, file and UI failures cannot change diagnostic owners, Project
state, telemetry, Problems, budgets or the last successful receipt.

## Required verification before approval

### Correctness and adversarial tests

- exact schema, sorted uniqueness, bounds, numeric statuses and deep ownership;
- ordinary/null-prototype inputs accepted; accessors, symbols, foreign prototypes,
  sparse arrays and Proxies rejected without invoking traps;
- every disclosure combination proves secret/project-only fields are omitted before
  output allocation and never influence package ID, byte size buckets or hashes;
- path/UNC/device/URI/token/email/IP/stack/source/name/Data-value corpus, including
  Unicode confusables, mixed separators, percent encoding and nested text;
- no hash-or-length side channel for omitted values; equal public projections from
  different private inputs are byte-identical;
- telemetry typed-array mutation after input cannot alter preview/receipt;
- GPU unavailable/disjoint, hidden tab, clock reset, insufficient samples and
  saturated counters remain honest;
- deterministic bytes across runtimes/OS, locale/time-zone changes and input order;
- stale/foreign/replayed tokens, revision changes, policy changes, cancellation and
  clipboard/file failure are atomic and do not retry;
- Problems code-to-diagnostic occurrence mapping, typed-ID grammar and old
  `world/assets` normalization only through an explicit compatibility adapter;
- public support, project context, standalone game and reopened `.axiom2` confirm
  no editor diagnostic package becomes authored or runtime truth.

### Performance evidence

Use fresh-process P50/P95/P99/max and owned-allocation evidence for empty, typical,
maximum and rejection corpora. Cover 100,000-entity summaries, large asset catalogs,
100,000 Data rows, large graphs, deep dependency summaries, trace loss, and a
constrained-device profile without inserting raw content. Compare packaging off/on
for frame, input, audio and editor interactions; no statistically material hot-path
regression is acceptable. Calibrate the proposed editor targets independently
before publishing them as governed baselines.

### UI/accessibility/security evidence

Browser evidence must prove keyboard-only preview/copy, logical focus restoration,
screen-reader section/status/omission announcements, 200% reflow, contrast,
reduced-motion, touch, RTL and localization expansion. Copy ID and Copy Diagnostic
must be distinct named controls. Security review must inspect the final bytes, not
only the visible preview, and independently confirm that no networking dependency
or implicit upload path exists.

## Adoption rule

Until this family completes discover -> research -> contract -> experiment ->
verify -> validate -> adopt, Axiom may show approved local telemetry, Problems and
Data-safety diagnostics, but must not claim a privacy-safe support package. The
honest fallback is a creator-visible checklist of stable problem codes and coarse
performance statuses, copied manually without raw messages. Approval later does
not authorize an automatic copy or retry; the creator must re-preview against
current revisions and explicitly activate Copy Diagnostic.
