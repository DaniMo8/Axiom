# Project bundle v2 specification

Status: APPROVED

AX-PRJ-150–152 bind a canonical v2 manifest package to its exact content-addressed source blob bytes. The binary header has distinct v2 magic, explicit version, package length, blob count, flags, and total length. Package and blobs are eight-byte aligned with zero-only padding.

Encoding requires the live blob-store generation to match and every sorted descriptor's SHA-256, byte length, and MIME type to equal the migration plan and Manifest-v2 blob authority. It rereads the generation after copying to reject concurrent mutation. Decoding owns input bytes, validates the canonical package first, publishes each blob through the governed SHA-256 store, rejects truncation, corruption, nonzero padding, trailing bytes, count mismatches, unsupported flags/version, and abort, and destroys every partially constructed store on failure.

This closes the blobful source-reopen gap. The dual reader recognizes the v2 magic and normalizes the embedded package while releasing its temporary blob owner after validation.
