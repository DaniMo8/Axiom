# Play fork review specifications

AX-APP-362 `reviewRuntimeDocumentPlayChanges` compares a live isolated fork with a frozen current authoring Data snapshot by stable owner/definition IDs and returns a deeply frozen sorted list of exact before/after boolean or number changes. Missing schema/value identities reject rather than becoming implicit additions.

AX-APP-363 `composeRuntimeDocumentSelectedChanges` accepts the current frozen snapshot, a frozen review, and frozen sorted selected change IDs. It validates every selection against the review, builds a fully owned candidate snapshot, and never mutates the fork or authoring authority. Publication remains an explicit caller action.

AX-APP-365 `reviewRuntimeDocumentGraphChanges` compares current Event and Narrative nodes with the fork's independently owned sources and returns frozen sorted exact before/after canonical records. AX-APP-366 `composeRuntimeDocumentSelectedGraphChanges` applies frozen sorted selected graph change IDs to owned candidates, validates both candidate graphs against the fork Data schema, and returns frozen Event/Narrative arrays without publication.
