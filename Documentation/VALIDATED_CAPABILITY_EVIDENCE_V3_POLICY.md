# Validated capability evidence v3 policy

Status: prospective governance design; phase-one tooling in progress  
Policy: `AXCAP-POLICY-3`  
Date: 2026-08-25

## Purpose

Evidence v3 prevents formatting, indentation and line-ending changes from being
mistaken for semantic source changes without weakening exact release integrity.
It is additive: v1 and v2 evidence retain their exact-byte meaning and are never
reinterpreted, overwritten or silently rehashed.

The 2026-08-24 formatter incident predates semantic baselines. Missing prior
bytes therefore remain `semanticEquality: not-established`. Current affected
code must publish as reviewed semantic patch releases; it cannot be called a
formatter-only refresh merely because current tests pass or current code works.

## Artifact classes

- `source-code`: TypeScript and JavaScript bind raw SHA-256 plus prospective
  structural, directive, public-API, resolved-dependency and test-set digests.
- `canonical-json`: raw-only until a schema-specific canonicalizer and validator
  is independently approved. Arbitrary JSON key reordering is not accepted.
- `normalized-text`: raw-only in phase one. Markdown, fenced code, tables, HTML,
  Unicode and license text are not normalized by implication.
- `opaque-bytes`: binaries, Assets, archives, WASM, packages, standalone output,
  manifests, catalogs, locks, evidence, reviews, authorizations, gates and
  receipts always require exact raw SHA-256.

Git commit, tree and blob identities are provenance, not security digests. Every
artifact retains SHA-256 and publication rehashes workspace bytes.

## Prospective source equivalence

A source raw-hash mismatch is formatter-only eligible only when the prior
approved v3 record already contains the same:

1. structural digest and directive digest under the identical algorithm,
   TypeScript version, ScriptKind, target and configuration;
2. complete public declaration/API digest;
3. resolved value/type dependency graph digest and package-lock identity;
4. focused test-set paths, assertion IDs and semantic digests;
5. capability contract identity, annotations, public facade and import route.

Parse errors, invalid UTF-8, unknown directive-like comments, missing prior
digests, toolchain/configuration drift, API/dependency/test changes or unsupported
file kinds require ordinary semantic patch revalidation.

Formatter-only equivalence still creates an append-only `AXCAPFORMATREFRESH1`
event and new evidence hash. It never edits prior evidence in place.

## Phase-one TypeScript/JavaScript profile

`AXTSSEM1` is bound to TypeScript 5.9.2 and serializes a canonical structural
syntax/token tree. It removes positions, whitespace, line endings, indentation,
ordinary comments, JSDoc prose and an optional semicolon token only where the
parsed tree already preserves the same statement structure. It retains syntax
kinds, identifier text, literal/token text, operators, import/export order,
types, control flow, decorators, JSX, shebangs and ordering.

`AXTSDIR1` separately binds triple-slash references and behavior/tooling comments,
including TypeScript checking and JSX pragmas, pure/no-side-effect annotations,
bundler directives, source URLs and source-map URLs. An unfamiliar directive-like
comment fails closed rather than being discarded as trivia.

Later phases add `AXTSAPI1`, `AXTSDEP1` and `AXTSTEST1` models. Structural equality
alone never authorizes publication.

## Authorization and recovery

The Project owner may authorize policy adoption, recovery initiation and final
publication after evidence is complete. Owner authorization cannot assert
historical semantic equality, grant an accessibility waiver, review its own
gates, or substitute for an authenticated independent compatibility reviewer.

The existing formatter incident, prior raw hashes and search receipts remain
immutable. Patch publication must preserve old releases as non-importable
`evidence-unverifiable` history, run all nine fresh gates, close every shared
consumer, receive distinct reviewed authorizations and publish the complete
release set atomically. Project capability-lock adoption remains separate.

## Required hostile evidence

- LF/CRLF/BOM, indentation, wrapping and ordinary-comment changes preserve the
  structural digest.
- Identifiers, literals, regex/templates, operators, control flow, import/export
  order, types, ASI-sensitive newlines, decorators and JSX change it.
- Triple-slash and supported behavior/tooling directives change the directive
  digest; unknown directive-like comments reject.
- Parser, compiler, algorithm or configuration drift rejects.
- Binary or approval-bearing JSON/text byte changes always reject.
- TOCTOU, symlink/path escape, stale raw bytes, replayed authorization, omitted
  shared consumers, mixed releases and partial publication reject.
- Golden fixtures reproduce across separate processes and Windows LF/CRLF input.
