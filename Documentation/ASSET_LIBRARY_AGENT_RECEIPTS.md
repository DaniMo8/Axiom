# Asset Library agent receipts

Existing public commands now return complete frozen success evidence without adding
parallel mutation paths. AX-APP-050 single-file Import/Reimport returns operation,
asset ID, display name, source byte length and reimport flag after activation succeeds.
AX-APP-333 tag publication and AX-APP-387 folder/favorite/trash publication return
the complete current metadata tuple. Visible controls use these commands; rejected
candidates retain prior metadata and failed imports return no success receipt.

AX-APP-347 deletion commit returns the exact deleted stable identity and resulting
catalogue generation. AX-APP-350 dependency repair returns its operation number,
owning asset, replaced and replacement dependency identities, and resulting
generation. Preview remains mandatory before delete and both commands retain their
existing candidate/busy fences.
