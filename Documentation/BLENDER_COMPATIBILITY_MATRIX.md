# Blender compatibility matrix

Status: Phase 5 discovery baseline

| Lane | Qualification | Axiom task protocol | Policy |
|---|---|---|---|
| Blender 4.5 LTS | Supported | `axiom.blender/2` | Enable governed Asset tasks after exact build and Extension negotiation. |
| Blender 5.2 LTS | Supported | `axiom.blender/2` | Enable governed Asset tasks after exact build and Extension negotiation. |
| Blender 4.2–4.4 | Degraded | None | Offer upgrade, offline handoff and Axiom fallbacks. |
| Blender 5.0–5.1 | Untested | None | Detect and report, but do not claim production compatibility. |
| Development or future lane | Untested | None | Requires a completed compatibility matrix before adoption. |
| Missing/malformed build identity | Blocked | None | Keep the prior Asset and explain the probe failure. |

`npm run blender:discover` checks explicitly supplied candidates and shallow standard installation directories. It launches a candidate directly without a shell, with factory startup, a 15-second timeout and bounded output. The probe records exact Blender version, build hash, platform and bundled Python version. It does not recursively search the host or execute a path supplied by a Project.

On the Phase 5 discovery implementation host, Blender 5.1.1 build `b70da489d7f4` was found. It is correctly reported as **Untested**, not silently promoted to a supported lane. No 4.5 LTS or 5.2 LTS installation was present for a real compatibility run.

Support means Axiom has separately tested the Blender lane, Extension digest, exporter recipe and task protocol. Discovery alone never means connected, compatible, authenticated or authorized to publish.
