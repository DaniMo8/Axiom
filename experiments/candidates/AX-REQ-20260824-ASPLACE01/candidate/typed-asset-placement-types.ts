import type { TypedAssetPlacementCapability, TypedPlacementAssetSnapshot, TypedPlacementDraft } from "./typed-asset-placement.ts";
declare const capability: TypedAssetPlacementCapability, snapshot: TypedPlacementAssetSnapshot, draft: TypedPlacementDraft;
const assetId = "0123456789abcdef0123456789abcdef", sceneId = "019b86c7-4100-7000-8000-000000000001";
void capability.prepare(snapshot, assetId, sceneId, 0, draft);
// @ts-expect-error The digest adapter is bound by AX-AST-143 and cannot be replaced by a caller.
void capability.prepare(snapshot, assetId, sceneId, 0, draft, async () => "0".repeat(64));
