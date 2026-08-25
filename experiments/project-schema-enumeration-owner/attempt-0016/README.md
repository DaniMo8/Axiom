# Attempt 0016

Append-only isolated correction. Resource, reference and blob use-site indexes
retain every matching record in the canonical projection order. Their query
APIs return new deeply frozen arrays, including frozen empty arrays for missing
keys, so callers cannot mutate retained owner state or observe input order.

Immutable fixture-registry policy permits Scene reference, Asset blob and Data
resource multiplicity. Data resource use-sites therefore have an explicit
multi-record query; typed resource-ID lookup remains singular because global
typed identity is unique. Game single-use rejection and all v15 readiness,
digest-purpose and closure behavior remain unchanged.

Typed purposes do not confer nominal platform hash authority. Proxy traps and
external authority/provenance/BlobSet/worker/transaction/performance gaps remain
explicit. No approval, production use or lifecycle claim follows.
