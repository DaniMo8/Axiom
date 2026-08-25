# Asset derived-cache specifications

AX-ADB-081 through AX-ADB-088 define explicit WebGL2 safe/balanced/showcase
variant recipes, deterministic none/RLE derivation, bounded cache ownership,
independent read receipts and canonical AXDDC1 project persistence. Cache keys are
the exact source SHA-256 plus recipe tuple. Candidates derive before replacement;
budget failure preserves the live cache. Decoding rejects unknown, malformed,
duplicate, over-budget and noncanonical records.

AX-APP-444 through AX-APP-446 expose visible Asset Library cache receipts and
candidate-first replacement. Platform/compression selectors derive after import
or reimport and publish byte counts. AX-PRJ-107/108 journal AXDDC1 in the project
Asset section; Save commits it and Open/New replaces or clears the cache.
