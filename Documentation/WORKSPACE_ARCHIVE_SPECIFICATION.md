# Workspace archive authority

Status: Approved rewrite infrastructure contract  
Version: 1.0.0

`AXWORKSPACEARCHIVE1` is the machine-readable authority for recoverable cleanup. It records stable entry identity, exact workspace-relative original and archive paths, file count, byte total, aggregate SHA-256, and a plain-language reason. Paths are normalized forward-slash paths and cannot be absolute, traverse upward, or alias another entry.

AX-PRJ-130–132 create and canonically round-trip bounded owned manifests. AX-PRJ-133 compares independently collected observations and distinguishes archived, original, missing, conflicting, corrupt, and evidence-only states. AX-PRJ-134 prepares a transfer only when the source exactly matches the manifest and the destination does not exist. No overwrite or partial merge is permitted.

The executable `tools/workspace-archive.mjs` independently walks entries without following symbolic links. To preserve the executed Windows inventory, its aggregate digest is SHA-256 over ordinal file records in the exact form `backslash-relative-path<TAB>byte-length<TAB>file-sha256`, joined by newline; the tool normalizes to that representation on every host. A single-file entry uses the file SHA-256 directly. `verify` is read-only. `archive` and `restore` produce a dry-run plan unless `--apply` is explicitly supplied; immediately before movement they require the exact safe state, and after movement they recompute the complete digest.

The executed 2026-08-23 inventory is `Archive/2026-08-23/archive.manifest.json`. Three empty test-residue shells lack recorded original names. They are truthfully classified `evidence-only`, verified in place, and cannot be restored by the authority. This is safer than inventing a destination.

## Failure policy

- Unknown IDs, noncanonical manifests, path traversal, links, unsupported filesystem entries, digest drift, missing sources, or occupied destinations fail closed.
- The tool never deletes content and never overwrites a destination.
- Cross-device copying is not attempted: a failed atomic rename leaves the source authoritative.
- Archive manifests describe workspace maintenance only. They are not authored Project documents and never enter standalone games.
