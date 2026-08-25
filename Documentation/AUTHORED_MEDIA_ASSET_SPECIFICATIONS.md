# Authored Media Asset Specifications

AX-AST-105 through AX-AST-108 define one immutable, canonical authority for audio,
font, localization, UI, shader, particle, and cinematic assets. Every asset has a stable
32-character identifier, a display name, an explicit kind, and a bounded canonical payload.
The same compiled value drives validation, previews, artifact export, project persistence,
and agent automation; demo-only formats are not accepted.

## How to use

Open **Rig & animation overrides**, then **Audio, font, localization, UI, shader, particle &
cinematic assets**. Enter a JSON array, ordered by identifier. Each object needs `id`, `kind`,
`name`, and a non-empty `payload`. Choose **Validate, preview & add to project**. The status
lists each authoritative preview and confirms publication. **Export artifact** downloads the
same `AXMEDIA1` authority used by the project.

AX-APP-434 through AX-APP-437 own the visible editor and exact listener lifecycle.
AX-PRJ-105/106 journal candidate-first replacement and return an independently decoded copy.
Project Open restores the published authority into the editor. Agents call the compile,
preview, encode/decode, commit, and copy functions directly and receive frozen values or
checkpoint receipts.
