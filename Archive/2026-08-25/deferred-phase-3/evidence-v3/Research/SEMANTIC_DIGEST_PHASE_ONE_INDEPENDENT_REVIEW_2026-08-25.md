# Phase-one semantic digest independent adversarial review

Date: 2026-08-25  
Reviewer role: independent adversarial test design and implementation review  
Disposition: conditionally acceptable as an isolated prospective experiment; not sufficient to authorize evidence equivalence or formatter-incident recovery

## Frozen inputs reviewed

- `tools/capability-content-digest.mjs` — SHA-256 `f629708a4256fe7cb5736da0166b88f727710340e230cc6d1b09716e23cb78aa`
- `tests/capability-content-digest.test.mjs` — SHA-256 `8d8c5398ace7abfa86f65cc8b0322290b0ffe8316191be2b6aace6252e2f56fd`
- `Documentation/VALIDATED_CAPABILITY_EVIDENCE_V3_POLICY.md` — SHA-256 `409826cedda28fab3a5c77e32d72ca3c88ff914d359f11c887c7aa79b7b7fa5d`

## Reproduction

- `npm run capability:content-digest:verify`: 6/6 tests passed.
- `npm run typecheck:tools`: passed.
- `npm run governance`: passed with 1,902 contracted exports and approved production imports.
- The digest remains a standalone tool and is not an approved production or publication boundary.

## P1 defects found during review and corrected before freeze

1. The original token-only encoding removed semicolons and collided on `const x = foo;\n(bar()).baz` versus `const x = foo\n(bar()).baz`. The frozen implementation conservatively retains semicolons and the regression differs.
2. The original token-only encoding ignored grammar-significant line terminators and collided on `function f(){return\nx}` versus `function f(){return x}`. The frozen implementation encodes the parsed syntax tree and the regression differs.
3. The original directive scanner discarded `/*#__PURE__*/`, JSX pragmas, Vite directives and Webpack directives, and accepted unknown directive-shaped block comments. The frozen scanner records the known forms and rejects the tested unknown line, block, triple-slash and tagged-JSDoc forms.
4. The first JSDoc correction discarded check-JS type changes such as `@type {number}` versus `@type {string}`. The frozen implementation records every tagged, allowlisted JSDoc body, while ignoring only tag-free prose.

No unresolved P1 semantic collision was found in the frozen implementation among the executed hostile cases. This statement is bounded to the phase-one structural/directive tool; it is not an equivalence approval.

## Adversarial corpus required for validation

The complete validation corpus should use two expectations: `equal` only for proven trivia changes, and `different-or-reject` for every potentially meaningful change.

| Family | Exact cases | Required result | Current status |
| --- | --- | --- | --- |
| Formatting | spaces, tabs, indentation, wrapping, LF/CRLF, UTF-8 BOM, and tag-free prose comments | structural and directive digests equal; raw digest differs | LF/CRLF, whitespace and prose covered; BOM needs a committed regression |
| Semicolons | safe trailing semicolon present/absent | equal only after a grammar-safe canonicalizer exists | deliberately conservative: currently different |
| ASI | semicolon before `(` or `[`, `return` newline, postfix `++`/`--`, `async` newline | different-or-reject | first two covered; postfix and async need regressions |
| Lexical meaning | identifiers, numeric/string/bigint literals, operators, regex flags/body, template raw/cooked text | different-or-reject | implementation is structurally conservative; committed matrix missing |
| Module/type order | import/export specifier and declaration order, `import type`, type annotations, generic constraints | different-or-reject | implementation is structurally conservative; committed matrix missing |
| Modern syntax | legacy/standard decorators, JSX elements/attributes/text, computed keys, class fields | different-or-reject | implementation is structurally conservative; committed matrix missing |
| TypeScript directives | `@ts-check`, `@ts-nocheck`, `@ts-ignore`, `@ts-expect-error` | directive digest differs | representative `@ts-ignore` covered; full matrix missing |
| JSX/tool directives | `@jsx`, `@jsxFrag`, `@jsxImportSource`, `@jsxRuntime`, PURE/no-side-effects | directive digest differs or unsupported form rejects | JSX and PURE representative covered; no-side-effects needs an explicit case |
| Bundlers | Vite ignore; Webpack ignore/chunk-name/mode/prefetch/preload/include/exclude; Istanbul; ESLint; Prettier | directive digest differs or unrecognized form rejects | Vite/Webpack-ignore covered; broader reject/record matrix missing |
| Source directives | sourceURL and sourceMappingURL value/order changes | directive digest differs | committed regressions missing |
| Triple slash | reference path/types/lib, amd-module and amd-dependency; value and order changes | directive digest differs; unknown forms reject | one reference and one unknown form covered |
| JSDoc | tag-free prose edits; tagged `@type`, `@param`, `@returns`, access, readonly, override, overload and import | prose equal; tagged content differs or unsupported tag rejects | type and param representative covered; broader matrix missing |
| Invalid input | malformed syntax, invalid UTF-8, unsupported extension | reject | syntax/extension covered; invalid UTF-8 needs a committed regression |
| Toolchain binding | TypeScript version, algorithm, target, ScriptKind and compiler-configuration changes | reject equivalence | version/kind/target emitted; compiler configuration is not yet an input |
| Reproducibility | same fixture in separate processes and path roots | identical semantic result | tests invoke separate processes; golden cross-root fixture absent |

## Remaining findings

### P1 integration blocker: compiler configuration is not bound

The policy requires identical parser/compiler configuration, but `AXTSSEM1` accepts only bytes and a filename and emits TypeScript version, ScriptKind and ES2024 target. It does not accept or digest the effective `tsconfig`, including JSX mode/import source, module/module-resolution, decorators, `checkJs`, strictness, path/package resolution or relevant plugin configuration. Therefore these digests must not be used by themselves to issue `AXCAPFORMATREFRESH1`, approve evidence equivalence, or recover the formatter incident. A later configuration, API, dependency and test closure can resolve this; until then the tool is experimental evidence only.

### P2: the checked-in hostile suite is too narrow

The six tests cover the defects discovered during review but do not yet instantiate the full matrix above. Add table-driven golden cases before validating the algorithm contract. Include invalid UTF-8 as raw bytes, BOM equivalence, ASI postfix/async cases, literal/operator/import/type/decorator/JSX/regex/template changes, every supported directive family, source directives and separate-process golden reproduction.

### P2: semicolon formatting equivalence is not implemented

The frozen implementation correctly chooses safety and retains all semicolon tokens. Consequently a safe trailing-semicolon-only formatter change still changes `AXTSSEM1`, despite the policy describing optional-semicolon normalization where parsed structure is preserved. Either amend phase one to state that semicolons remain conservative, or add an independently tested AST-position-aware normalization that retains `for` separators and empty statements and proves ASI-sensitive trees remain distinct.

### P2: directive support must remain fail-closed and versioned

The directive allowlists are necessarily ecosystem-specific. New TypeScript, JSX, bundler and JSDoc directives must produce rejection until the versioned directive profile recognizes and tests them. A rejection is safe; silently treating an unfamiliar directive as ordinary prose is not.

## Recommendation

Retain this tool and policy as prospective experimental groundwork. Do not connect it to approval, catalog regeneration, evidence replacement or recovery eligibility yet. First close the configuration/API/dependency/test bindings, add the full hostile golden corpus, independently review that aggregate contract, and only then use prospective v3 records. The 2026-08-24 formatter incident still requires fresh patch revalidation because no prior semantic baseline exists.

## Frozen configuration-binding correction review

Correction review date: 2026-08-25  
Corrected tool SHA-256: `837682c4994c60da30c5cc8a47886a6436a151fe6d4a5d847df49479aae96558`  
Corrected tests SHA-256: `71504523cb21ad8314b73c934f60945acec943e40512fcc9e1141301ec6493d8`

The correction adds `AXTSCFG1`, requires an explicit `--tsconfig`, records the local raw extends chain, digests effective compiler options, binds the root `package-lock.json` and its TypeScript package entry, confines lexical paths to the current workspace, and expands the hostile syntax suite.

Independent reproduction against those frozen hashes:

- `npm run capability:content-digest:verify`: 8/8 passed.
- `npm run typecheck:tools`: passed.
- `npm run governance`: passed with 1,902 contracted exports.
- BOM, semicolon/parenthesis ASI, return-newline, postfix increment, async newline, literal, regex, template, operator, import/export, type, decorator, JSX, tagged JSDoc and representative directive cases now have committed coverage.

The earlier finding that compiler configuration was entirely absent is partially corrected: exact raw child/parent configuration bytes and canonical effective options now affect both semantic digests. It is still not safe to connect this tool to publication because the following P1s remain.

### P1: lexical root checks do not confine resolved filesystem objects

`withinRoot` checks `path.relative` over resolved path strings, but neither the workspace root nor source/config/extends targets are resolved with filesystem realpath semantics. A junction or symbolic link lexically beneath the workspace can therefore resolve to a source or configuration outside it while passing `AXTSSEM1_SOURCE_OUTSIDE_ROOT`, `AXTSCFG1_CONFIG_OUTSIDE_ROOT`, and option-path checks. Before this becomes an evidence boundary, open/realpath every existing component, reject links or prove the final object remains beneath the real workspace root, and re-check immediately before hashing to limit TOCTOU.

### P1: lockfile identity does not authenticate the compiler that executed

`AXTSCFG1` verifies the runtime-reported `ts.version` and records the expected lockfile version/integrity, but it never verifies installed TypeScript bytes against that integrity. A modified local compiler that preserves `ts.version` passes and emits the same package identity fields. Hash and bind the actual loaded compiler/package tree through a separately trusted verifier, or verify the installed package against the lock integrity before allowing an equivalence decision. The full raw lock hash is useful provenance but is not proof that the loaded runtime matches it.

### P1: some unfamiliar directive-shaped comments are silently discarded

Fail-closed detection covers `@`, known tool prefixes and source-map forms, but does not reject every directive-shaped marker. For example, `//#if DEBUG` or `// #pragma ...` begins with `#` yet is neither recorded nor rejected; an unrecognized `/*#__SOME_TOOL_DIRECTIVE__*/` outside the two named annotations can likewise be discarded. These forms can drive preprocessors or future build tools. Reject all unrecognized `#`/pragma-like forms, and keep an explicit, versioned allowlist for ordinary comments that might otherwise resemble them.

### P2: local extends and canonical-option hostile coverage is incomplete

The implementation records a single relative local extends chain and rejects cycles, missing files, non-relative extends, invalid options and lexical escapes in code, but the committed suite does not positively verify inherited-option changes, multi-level chain order, cycle rejection, equivalent key-order canonicalization, arrays, `${configDir}` path expansion, absolute option-path rewriting, or unsupported package/array extends. Add golden cases before validating `AXTSCFG1`. Rejecting unsupported TypeScript configuration forms is a safe phase-one limitation, but it must be explicit in the contract and error surface.

### P2: interrupted test cleanup can leave workspace artifacts

The tests create their temporary directory beneath the repository and remove it only in the normal `test.after` path. An interrupted run left an untracked `.axiom-content-digest-*` directory during this review. Use an OS temporary location plus a read-only/copy of the required lock identity, or make startup and interruption cleanup deterministic without broad deletion. Such leftovers must never be included in evidence discovery or publication inputs.

### Corrected disposition

`AXTSCFG1` is meaningful progress and closes ordinary configuration-drift collisions, but the phase-one aggregate remains experimental. The three P1s above must be corrected and independently re-reviewed before the tool can participate in a prospective formatting-equivalence decision. None of these changes establish historical equivalence for the formatter incident.

## Final P1-correction re-review

Final review date: 2026-08-25  
Tool SHA-256: `8e566566de797f16545e844f1ea20fb9655919c5fce9b684897c331376a03be8`  
Tests SHA-256: `2d5dc409c218d3a05f40fb2c3a46eac271a6d21f5f0f0932db314a858fb4e808`

Independent reproduction:

- `npm run capability:content-digest:verify`: 8/8 passed.
- `npm run typecheck:tools`: passed.
- `npm run governance`: passed with 1,902 contracted exports.
- The completed test run left no `.axiom-content-digest-*` directory.

The frozen correction now rejects source/config aliases after physical `realpath`,
records the actual loaded TypeScript runtime entry and package JSON hashes in the
prospective digest binding, and rejects the reviewed unknown `#if`, `#pragma`
and `#__UNKNOWN__` directive forms. Those three exact earlier defects are
corrected.

### Remaining P1: compiler-option paths do not receive physical confinement

`physicalPath` protects the source and each configuration-chain file, but
`canonicalize` still handles absolute compiler-option strings using only
`withinRoot(value, root)`. Options such as `baseUrl`, `rootDir`, `typeRoots`,
output paths, and other resolved path-bearing settings may therefore name a
junction/symlink lexically inside the workspace whose physical target is
outside it. Retargeting such an alias can alter compilation or resolution
without changing source bytes, config-chain bytes, canonical option text, or
the TypeScript identity binding. Before `AXTSCFG1` is authoritative, classify
path-bearing options and physically resolve/reject aliases for existing inputs;
nonexistent output paths need a separately specified nearest-existing-parent
rule rather than a blanket `realpath` call.

### Remaining P1: check-then-read races remain

Source and configuration paths are `realpath`-checked and later opened by path.
For the source, compiler binding work occurs between the check and `readFile`;
configuration files similarly have a check followed by a separate read. A file
or parent link can be replaced during that interval, causing the bytes hashed to
come from an object that was not the object confined. An evidence boundary must
open a handle first, validate the opened object/ancestor policy, hash from that
handle, and revalidate stable identity before accepting the result. The current
implementation is adequate against static aliases but not TOCTOU.

### Final disposition

The reviewed directive rejection, prospective loaded-compiler byte binding and
normal cleanup behavior are satisfactory. The two filesystem P1s above keep the
aggregate experimental. No other remaining P1 was identified in the frozen
correction during this review.

