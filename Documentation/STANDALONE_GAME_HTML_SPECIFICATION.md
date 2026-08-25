# Standalone game HTML specification

Status: APPROVED FOUNDATION

AX-PRJ-161 turns validated AXGAMEIR1 into deterministic single-file UTF-8 HTML. The file embeds canonical game IR safely, starts offline without Axiom, imports no editor/workspace/store module, performs no network request, declares a restrictive CSP, exposes accessible ready status and entry identity, and publishes a minimal frozen runtime-ready marker.

The receipt binds output SHA-256, IR digest, document count, and portable project-ID filename. Embedded authored text escapes script-breaking characters before insertion. This foundation proves independent packaging and boot; game-specific rendering, input, audio, saves, WebGL recovery, and accessibility behavior remain later standalone acceptance layers.
