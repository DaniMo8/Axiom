# Project v1 to v2 migration research

The active v1 authority stores five arrays (`worlds`, `assets`, `scenes`, `gameplay`, `data`), arbitrary governed extensions, and content-addressed blob descriptors. Save/Open and project bundles are v1-only. A lossless migration therefore cannot be proven by renaming arrays or creating four root lists: payloads, extension values, source section provenance, blob descriptors, and stable IDs all need explicit accounting.

The selected approach follows compatibility lessons shared by mature engines and data formats: migrate into an immutable candidate, retain unknown authored data, hash both source and candidate, expose ambiguity instead of guessing, and delay writer activation until normalized runtime parity is measured. A simpler direct in-place rewrite was rejected because it could silently classify `worlds`, lose extension data, invent a Game entry, or publish v2 bytes before reference closure exists.
