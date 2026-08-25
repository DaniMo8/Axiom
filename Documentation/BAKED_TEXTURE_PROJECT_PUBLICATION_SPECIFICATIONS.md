# Baked texture project publication specifications

## AX-APP-404

`setAssetViewerTexturePublisher` accepts a live Viewer owner and nullable async
publisher. Null keeps projectless viewing isolated and disables publication.
When installed, the visible action passes independently encoded AXTEXT1 bytes and
a bounded display name; it never exposes the live baked owner. UI settlement is
operation-contained and publisher failure preserves the preview and artifact.

The production publisher uses the existing prepared AssetImportManager plus
AX-PRJ-043 workspace journal transaction. Image kind requires
`application/vnd.axiom.texture`; Open rebuild validates AXTEXT1 before catalog
commit. Project entry kind is `texture.axiom`.
