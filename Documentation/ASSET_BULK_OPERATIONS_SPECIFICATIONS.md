# Asset bulk-operation specifications

AX-APP-452 validates the complete frozen filtered asset set, normalized prefix,
folder and explicit clean/modified/conflict status before atomically replacing
editor aliases, locations and source-control records. Names are deterministic by
stable sorted asset ID. The frozen receipt correlates operation and exact targets.

AX-APP-453/454 encode and candidate-restore AXASSETOPS1; unknown assets, duplicate
IDs, invalid aliases/folders/statuses and malformed UTF-8 reject without mutation.
AX-APP-455 returns sorted independent human/agent records. AX-PRJ-109/110 journal
the exact artifact through Save/Open/New. Visible controls apply to the current
filtered Asset Library set, so search is the bounded multi-selection workflow.
