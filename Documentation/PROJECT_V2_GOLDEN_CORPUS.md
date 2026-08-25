# Project v2 golden corpus

Status: ACTIVE EVIDENCE

`tests/fixtures/projects/v2/corpus.json` declares empty, FPS, strategy, RPG, bowling, terrain, animation, and Blender project families plus distinct corrupt boundaries. `tests/project-v2-golden-corpus.test.ts` materializes each through the real v1 validator and migration pipeline, finalizes a closure-gated v2 package, creates both outer bundle generations where needed, reopens both through the dual reader, compares normalized authored traces, and repeats builds to require byte-identical v1 and v2 output.

The Blender case contains a real content-addressed blob and therefore exercises both bundle implementations. Corrupt-bundle tests cover truncation and changed blob bytes. Typed-ID, illegal-direction, and missing-target corruption are covered by the identity, reference-closure, and Manifest-v2 suites and are named in the corpus manifest so the release gate cannot silently narrow the corrupt matrix.

This corpus proves authored migration parity. Runtime Play traces for each family, standalone compilation, and pinned expected SHA-256 records remain required before writer activation.
