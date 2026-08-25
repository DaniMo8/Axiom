# standalone default-asset reload research

Status: COMPLETE — ADOPT RETAINED SOURCE BYTES  
Updated: 2026-08-07

The standalone bootstrap previously nulled its embedded base64 after one fetch.
That minimized steady memory but violated the fresh decoded-image ownership required
by New/Open scene synchronization. Reusing a consumed decoded scene is invalid, and
reloading from a network URL would break direct-file delivery.

Selected design: decode base64 once into one private retained `Uint8Array`, null the
larger base64 string, and construct a fresh `Response` from the immutable source for
each request. The Response body owns its copy; the retained source remains reusable.
Steady source cost is exactly the 18,587,688-byte manifest asset, replacing a roughly
24.8-million-code-unit base64 string. New/Open is cold work, so transient response
copy cost is accepted and bounded by the existing 256 MiB asset ceiling.

Rejected: single-use fetch, retaining base64 and decoding repeatedly, retaining a
consumed ImageBitmap graph, external blob/file URLs, and unbounded response caching.
