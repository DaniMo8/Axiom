# Prefab lifecycle specifications

AX-WLD-055 validates the complete selected instance set before replacing its
stable asset identity and normalized named variant in one World revision. Existing
position override flags and transformed values remain unchanged, so propagation
cannot erase authored sparse overrides. The returned frozen World document is the
human/agent receipt and ordinary scene persistence owns the result.

AX-WLD-056 validates the complete selected set before atomically removing only
`world.prefab-instance`; identity, hierarchy, components and transforms become
ordinary detached scene data. Any locked, missing or non-prefab target rejects
the candidate without partial unpacking. Visible Inspector buttons call these
same functions and Save/Open uses existing World document persistence.
