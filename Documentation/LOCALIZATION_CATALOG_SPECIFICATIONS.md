# Localization catalog and editor specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-LCT-001 compiles 1–64 locale tags, an explicit default locale, and 1–65,536
unique message keys. Messages declare exact named placeholders and one plain-text
template per supported locale. Missing translations fall back to the default locale.
AX-LCT-002 formats one message from exact boolean/finite-number/string arguments,
rejecting missing or extra names. It performs plain substitution only—no HTML,
scripts, plural-expression evaluation, or implicit locale APIs. AX-LCT-003 returns
an owned catalog definition. AX-LCT-004/005 canonically encode/decode. AX-LCT-006
destroys retained indexes. AX-LCT-007 localizes an immutable Data presentation while
preserving progress and visibility.

AX-LCE-001 owns a candidate-first JSON catalog editor plus locale/key/argument
preview controls. AX-LCE-002 replaces from a validated definition. AX-LCE-003 reads
an owned definition. AX-LCE-004 removes exact listeners, callback, and catalog.
Preview uses AX-LCT-002 and textContent; invalid edits retain the prior catalog.

AX-LCT-008 converts explicit message-key uses into typed Localization reference
edges and a known-key target catalog. Missing keys become unresolved AX-REF-004
results, preserving source-domain and source-field deep links.

AX-LOE-001 owns a candidate-first JSON catalog editor and locale preview controls.
AX-LOE-002 replaces a catalog definition. AX-LOE-003 reads an owned definition.
AX-LOE-004 removes exact listeners, publisher, and catalog ownership. Invalid edits
retain the last valid catalog.
