import { loadGlbFile, loadGlbScene, type DecodedGltfScene } from "../assets/glb-scene.ts";
import "../assets/asset-provenance-manifest.ts";
import "../assets/asset-package-rights-evidence.ts";
import "../assets/asset-package-import-plan.ts";
import "../assets/asset-package-import-receipt.ts";
import { decodeProjectManifestV2, encodeProjectManifestV2, validateProjectManifestV2 } from "../project/project-manifest-v2.ts";
import "../project/project-domain-identity.ts";
import "../project/project-domain-command.ts";
import "../project/project-domain-query-adapters.ts";
import "../project/project-domain-mutation-adapters.ts";
import "../project/project-reference-repair-plan.ts";
import "../project/project-reference-closure.ts";
import "../project/project-v1-migration-plan.ts";
import "../project/project-package-v2.ts";
import "../project/project-dual-read.ts";
import "../project/project-bundle-v2.ts";
import "../project/project-runtime-input-trace.ts";
import "../project/project-normalized-play.ts";
import "../project/compiled-game-ir.ts";
import "../project/standalone-game-html.ts";
import { abortAssetProjectReimportTransaction,
commitAssetProjectReimportTransaction, prepareAssetProjectReimportTransaction } from "./asset-project-reimport-transaction.ts";
import { createEdgeCollapsedSceneLod } from "../assets/scene-lod.ts";
import { createReferenceGridScene } from "../scene/scene-graph.ts";
import { writeEnclosingWorldSphere, writePerspectiveSphereFit } from "../scene/showcase-camera.ts";
import { setSceneOrbitCamera } from "./scene-runtime.ts";
import { commitVehiclePlayOwner,
createVehiclePlayOwner, destroyVehiclePlayOwner, driveVehiclePlayOwner, rollbackVehiclePlayOwner } from "../gameplay/vehicle-play-owner.ts";
import type { EditorDocumentMode } from "../editor/editor-document-session.ts";
import { commitSceneFlowEngineReplacement,
commitSceneFlowFlags, createSceneEngine, createSceneFlowState, destroySceneEngine, destroySceneFlowState, readSceneFlowState, seekSceneAnimation,
setSceneAnimationPaused, selectSceneAnimationClip, setSceneAnimationSpeed, setSceneCosmeticParticleField, setSceneCosmeticParticleTranslation,
setSceneNodeTranslation, setScenePresentationScale, setSceneExposure, setSceneAmbientHemisphere, setSceneDistanceFog,
setSceneDirectionalLightIntensity, setSceneLightDirection, setSceneMaterialFactorOverride, setScenePointLightRig, previewSceneNodeLocalMatrix,
startSceneEngine, stopSceneEngine, setSceneSelectedNode, testSceneContextRecovery, transitionSceneAnimationClip } from "./scene-engine.ts";
import { destroyEditorShell, initializeEditorShell, replaceEditorShellScene } from "./editor-shell.ts";
import { bindViewportSelection, destroyViewportSelection, setViewportWorldPointPublisher } from "./viewport-selection.ts";
import { destroyViewportSpatialAuthoringUi, initializeViewportSpatialAuthoringUi } from "./viewport-spatial-authoring-ui.ts";
import { destroyProjectUi, materializeProjectUiProject, persistProjectUiMaterialization,
requestProjectUiNew, requestProjectUiSave, setProjectUiChangePublisher, setProjectUiSavePublisher, setProjectUiExternalBusy } from "./project-ui.ts";
import { destroyAnimationStateGraphUi, initializeAnimationStateGraphUi, replaceAnimationStateGraphUiDraft } from "./animation-state-graph-ui.ts";
import { initializeGameDocumentAuthoringUi } from "./game-document-authoring-ui.ts";
import { destroyCreatorStructuredGameUi, initializeCreatorStructuredGameUi } from "./creator-structured-game-ui.ts";
import { executeAdvancedJointStep } from "../physics/advanced-joint-runtime.ts";
import { createBackgroundSceneCompileQueue, destroyBackgroundSceneCompileQueue,
enqueueBackgroundSceneCompile } from "./background-scene-compile.ts";
import { encodeAnimationStateGraph } from "../animation/state-graph-persistence.ts";
import { commitWorkspaceAnimationStateGraph, copyWorkspaceAnimationStateGraph } from "../project/project-workspace.ts";
import { commitWorkspaceAnimationAsset, copyWorkspaceAnimationAsset, commitWorkspaceAuthoredMediaAssets,
copyWorkspaceAuthoredMediaAssets, commitWorkspaceTerrainDocument, copyWorkspaceTerrainDocument } from "../project/project-workspace.ts";
import { createGameDataCoordinator,
createGameDataEffectAuthority, destroyGameDataCoordinator, readGameDataCoordinatorSnapshot, replaceGameDataCoordinatorProject,
setGameDataCoordinatorMode, persistGameDataCoordinator, type GameDataCoordinator } from "./game-data-coordinator.ts";
import { prepareDataEffectLane } from "../gameplay/data-effect-lane-adapter.ts";
import { prepareWorldSpawnEffectLane } from "../gameplay/world-spawn-effect-lane.ts";
import { prepareTypedActionEffectLane } from "../gameplay/typed-action-effect-lane.ts";
import { createReversibleActionEffectAuthority, destroyReversibleActionEffectAuthority } from "../gameplay/reversible-action-effect-authority.ts";
import { createRoutedActionEffectAuthority, eraseTypedActionEffectAuthority } from "../gameplay/routed-action-effect-authority.ts";
import { publishLiveEventConditionSources } from "../gameplay/live-event-condition-sources.ts";
import { createAuthoredEventPlayOwner,
destroyAuthoredEventPlayOwner, serviceAuthoredEventPlayOwner, type AuthoredEventPlayOwner } from "../gameplay/authored-event-play-owner.ts";
import { createObjectiveEventEffectAuthority } from "./objective-event-effect-authority.ts";
import { preparePresentationEffectLane } from "../gameplay/presentation-effect-lane.ts";
import { prepareSceneRouteEffectLane, type SceneRouteEffect } from "../gameplay/scene-route-effect-lane.ts";
import { createScenePresentationEffectAuthority, createUiPresentationEffectAuthority } from "./presentation-effect-authority.ts";
import { createSceneRouteEffectAuthority } from "./scene-route-effect-authority.ts";
import { destroyGameDataUi, initializeGameDataUi, refreshGameDataUi, setGameDataUiChangePublisher, type GameDataUi } from "./game-data-ui.ts";
import { createGameTriggerCoordinator,
destroyGameTriggerCoordinator, persistGameTriggerCoordinator, publishGameTriggerStatChange, drainGameTriggerCoordinatorIntents,
resetGameTriggerCoordinatorProject, setGameTriggerCoordinatorMode, type GameTriggerCoordinator } from "./game-trigger-coordinator.ts";
import { destroyTriggerObjectiveUi, initializeTriggerObjectiveUi, refreshTriggerObjectiveUi, type TriggerObjectiveUi } from "./trigger-objective-ui.ts";
import { createGameAiCoordinator,
destroyGameAiCoordinator, readGameAiCoordinatorSnapshot, resetGameAiCoordinatorProject, type GameAiCoordinator } from "./game-ai-coordinator.ts";
import { destroyGameAiUi, initializeGameAiUi, refreshGameAiUi, type GameAiUi } from "./game-ai-ui.ts";
import { createGamePhysicsCoordinator, destroyGamePhysicsCoordinator,
readGamePhysicsCoordinatorSnapshot, resetGamePhysicsCoordinatorProject, type GamePhysicsCoordinator } from "./game-physics-coordinator.ts";
import { destroyGamePhysicsUi, initializeGamePhysicsUi, refreshGamePhysicsUi, type GamePhysicsUi } from "./game-physics-ui.ts";
import { destroyAudioUi, initializeAudioUi } from "./audio-ui.ts";
import { destroyAccessibilityUi, initializeAccessibilityUi } from "./accessibility-ui.ts";
import { auditAccessibilitySurface, destroyAccessibilityAuditBridge, installAccessibilityAuditBridge } from "./accessibility-audit.ts";
import { createSemanticPlayControllerFactory, destroySemanticInputUi, initializeSemanticInputUi } from "./semantic-input-ui.ts";
import { destroyInputBindingUi, initializeInputBindingUi } from "./input-binding-ui.ts";
import { createControllerPlayLifecycle,
destroyControllerPlayLifecycle, setControllerPlayLifecycleMode, stepControllerPlayLifecycle } from "./controller-play-lifecycle.ts";
import { destroyWorkerExtensionUi, initializeWorkerExtensionUi } from "./worker-extension-ui.ts";
import { destroyDiagnosticsNetworkUi, initializeDiagnosticsNetworkUi } from "./diagnostics-network-ui.ts";
import { createGameFlowInbox, destroyGameFlowInbox, resetGameFlowInbox, stageGameFlowIntents } from "../scene-flow/game-flow-inbox.ts";
import { destroyGameFlowUi, initializeGameFlowUi, refreshGameFlowUi, type GameFlowUi } from "./game-flow-ui.ts";
import { createGameFlowRouteCatalog,
destroyGameFlowRouteCatalog, replaceGameFlowRouteCatalog, type GameFlowRouteDefinition } from "../scene-flow/game-flow-routes.ts";
import { destroyGameFlowRouteEditorUi, initializeGameFlowRouteEditorUi } from "./game-flow-route-editor-ui.ts";
import { destroyWorldAuthoringUi, initializeWorldAuthoringUi } from "./world-authoring-ui.ts";
import { destroyViewportTransformGizmo, initializeViewportTransformGizmo, setViewportTransformCommitPublisher } from "./viewport-transform-gizmo.ts";
import { copyImportedAssetSource, destroyAssetImportManager, readAssetImportSnapshot, type AssetImportValidator } from "../assets/asset-import-manager.ts";
import { sha256AssetBytes } from "../assets/asset-source-store.ts";
import { createTypedAssetPlacementCapability, type TypedAssetPlacementPreview, type TypedPlacementAssetKind,
type TypedPlacementAssetSnapshot, type TypedPlacementOutcome, type TypedPlacementValidation } from "../assets/typed-asset-placement.ts";
import { createWorldMediaEmitterPlacementDefinition } from "../world/world-media-emitter-placement.ts";
import { destroyAssetLibraryUi, importAssetLibraryFile,
initializeAssetLibraryUi, publishAssetLibraryThumbnail, replaceAssetLibraryImportManager, type AssetLibraryUi } from "./asset-library-ui.ts";
import { copyAssetLibraryMetadata, encodeAssetLibraryDerivedCache, replaceAssetLibraryDerivedCache, copyAssetLibrarySmartCollections,
encodeAssetLibraryOperations, replaceAssetLibraryMetadata, replaceAssetLibraryOperations, replaceAssetLibrarySmartCollections,
copyAssetLibraryValidationEvidence, replaceAssetLibraryValidationEvidence, copyAssetLibrarySourceControl } from "./asset-library-ui.ts";
import { copyAssetLibrarySupplementalMetadata, replaceAssetLibrarySupplementalMetadata } from "./asset-library-ui.ts";
import { setAssetLibrarySelectionPublisher } from "./asset-library-ui.ts";
import { destroyAssetSupplementalMetadataUi,
initializeAssetSupplementalMetadataUi } from "./asset-supplemental-metadata-ui.ts";
import { configureAdvancedAssetRecipesPublisher, copyAdvancedAssetRecipesUi, destroyAdvancedAssetRecipesUi,
initializeAdvancedAssetRecipesUi, replaceAdvancedAssetRecipesUi } from "./advanced-asset-recipes-ui.ts";
import { destroyAssetPackageImportUi, initializeAssetPackageImportUi } from "./asset-package-import-ui.ts";
import { createAssetPackageImportDestinationAdapter } from "./asset-package-import-destination.ts";
import { commitAssetPackageImport, prepareAssetPackageImport } from "./asset-package-import-transaction.ts";
import { destroyBlenderPoolWorkbenchUi, inspectBlenderWorkbenchCompatibility,
initializeBlenderPoolWorkbenchUi, setBlenderPoolRacePublisher, setBlenderPoolWorkbenchPublisher } from "./blender-pool-workbench-ui.ts";
import { initializeCompiledSummitRushUi, type SummitRushUi } from "./summit-rush-compiled-runtime.ts";
import { sampleSummitTerrain } from "../gameplay/summit-rush.ts";
import { coordinateAssetProjectImport, createProjectAssetImportManager } from "./asset-project-import.ts";
import { commitWorkspaceMultiSceneEdit,
commitWorkspacePrefabTemplate, commitWorkspaceWorldScene, copyWorkspaceProjectBlob, copyWorkspaceWorldScene, generateWorkspaceProjectId,
adoptWorkspaceCapabilityV2, resolveWorkspaceProjectAssetId, type ProjectCapabilityAdoptionAuthorization } from "../project/project-workspace.ts";
import { commitWorkspaceAssetDerivedCache, copyWorkspaceAssetDerivedCache } from "../project/project-workspace.ts";
import { commitWorkspaceAssetOperations, copyWorkspaceAssetOperations } from "../project/project-workspace.ts";
import { composeSceneStreamingPlan } from "../project/scene-dependency-analysis.ts";
import { applySceneStreamingPlan, createSceneStreamingRuntime, destroySceneStreamingRuntime } from "./scene-streaming-runtime.ts";
import { commitWorkspaceAssetEditorMetadata, copyWorkspaceAssetEditorMetadata } from "../project/project-workspace.ts";
import { commitWorkspaceAssetSmartCollections, copyWorkspaceAssetSmartCollections } from "../project/project-workspace.ts";
import { commitWorkspaceAssetValidationEvidence, copyWorkspaceAssetValidationEvidence } from "../project/project-workspace.ts";
import { commitWorkspaceAssetSupplementalMetadata, copyWorkspaceAssetSupplementalMetadata } from "../project/project-workspace.ts";
import { commitWorkspaceAdvancedAssetRecipes, copyWorkspaceAdvancedAssetRecipes } from "../project/project-workspace.ts";
import { encodeAssetValidationEvidence } from "../assets/asset-validation-evidence.ts";
import { commitWorkspaceProceduralTerrain,
copyWorkspaceProceduralTerrain, commitWorkspaceTerrainMaterial, copyWorkspaceTerrainMaterial } from "../project/project-workspace.ts";
import { validateGlbAssetBytes } from "../assets/glb-validation.ts";
import { bindAssetOverrideScene, clearAssetOverrideScene, destroyAssetOverrideUi,
initializeAssetOverrideUi, readAssetOverrideSnapshot, setAssetOverridePublisher, setAssetRigProfilePublisher } from "./asset-override-ui.ts";
import { decodeRigProfile, destroyRigProfile } from "../assets/rig-profile.ts";
import { decodePhysicsAsset } from "../assets/physics-asset.ts";
import { destroyPhysicsAssetUi, initializePhysicsAssetUi, setPhysicsAssetPublisher } from "./physics-asset-ui.ts";
import { copySceneSkeletonNodeIndices, createSceneSkeletonBinding, destroySceneSkeletonBinding } from "../assets/scene-skeleton-binding.ts";
import type { RigAnimationOverrideSnapshot } from "../assets/rig-animation-override.ts";
import { configureSceneAnimationOverride } from "./scene-animation-override.ts";
import { createViewportThumbnailReadPlan, installRuntimePageLifecycle } from "./runtime-safety.ts";
import { commitFrontendHubProjectRoute, destroyFrontendHub, setFrontendHubAssetViewerPublisher, setFrontendHubReady } from "./frontend-hub.ts";
import { destroyAssetViewerUi, openAssetViewerUi, setAssetViewerTexturePublisher } from "./asset-viewer-ui.ts";
import { decodeBakedTextureArtifact, destroyBakedTexture } from "../assets/texture-baker.ts";
import { createApplicationSessionGroup, destroyApplicationSessionGroup } from "./application-session-group.ts";
import { createAssetViewerApplicationSession, createHubApplicationSession, createProjectApplicationSession } from "./application-session-factories.ts";
import { destroyWorkbenchRouter, initializeWorkbenchRouter, restoreWorkbenchLayout, saveWorkbenchLayout, selectWorkbenchDomain } from "./workbench-router.ts";
import { destroyWorkbenchQolUi, initializeWorkbenchQolUi,
replaceWorkbenchAuthorityStatuses, setWorkbenchCapabilitySearch, setWorkbenchCheckpointPublisher } from "./workbench-qol-ui.ts";
import { destroyAgentAuthoringFacade, findAgentResources, initializeAgentAuthoringFacade, inspectAgentProject,
invokeAgentAuthoringCommand, queryAgentAuthoringCommands } from "./agent-authoring-facade.ts";
import { compileWorkbenchProblems, destroyWorkbenchProblems, readWorkbenchProblems, replaceWorkbenchProblems } from "./workbench-problems.ts";
import { destroyWorkbenchProblemsUi, initializeWorkbenchProblemsUi, refreshWorkbenchProblemsUi } from "./workbench-problems-ui.ts";
import { destroyCapabilityRequestsUi,
initializeCapabilityRequestsUi, confirmCapabilityLifecycleAction, renderCapabilityEvidenceComparison, renderCapabilityLifecycleStatus,
renderCapabilityLifecycleReceipt, renderCapabilityLifecycleSession, replaceCapabilityRequestsUi, setCapabilityRequestsUiPublisher,
type CapabilityEvidenceComparisonUi, type CapabilityLifecycleSessionUi, type CapabilityRequestUiRecord } from "./capability-requests-ui.ts";
import { composeCapabilityReadinessProblems } from "./readiness-problems.ts";
import { bindBlenderClipChannels, createBlenderAuthoringTask, createBlenderClipContract, createPortableVfxRecipe,
createReviewedHumanoidRigTemplate, diffBlenderCandidateIdentities, negotiateBlenderAuthoringBridge,
preflightBlenderAuthoring } from "../assets/blender-authoring-workflow.ts";
import { copyDurableBlenderQueue, createDurableBlenderQueue, enqueueDurableBlenderTask, leaseDurableBlenderTask,
recoverDurableBlenderQueue, requestDurableBlenderCancellation, retryDurableBlenderTask,
settleDurableBlenderTask } from "../assets/blender-authoring-queue.ts";
import { createBlenderCandidateReview, publishBlenderCandidate,
rejectBlenderCandidate } from "../assets/blender-candidate-review.ts";
import { composeNativePlayReadinessProblems } from "./native-play-readiness.ts";
import { SUMMIT_RUSH_PROJECT_ID } from "./summit-rush-compiled-runtime.ts";
import { destroyFirstUseChecklistUi, initializeFirstUseChecklistUi } from "./first-use-checklist.ts";
import { bindRuntimeDocumentPlayAuthorities, compileRuntimeDocumentLaunch, composeRuntimeDocumentPlayReceipt,
composeRuntimeDocumentSelectedAuthorityChanges, composeRuntimeDocumentSelectedChanges, composeRuntimeDocumentSelectedGraphChanges,
copyRuntimeDocumentEventNodes, createRuntimeDocumentPlayFork, destroyRuntimeDocumentLaunch, destroyRuntimeDocumentPlayFork,
replaceRuntimeDocumentPlayAuthorities, reviewRuntimeDocumentAuthorityChanges, reviewRuntimeDocumentGraphChanges, reviewRuntimeDocumentPlayChanges,
serviceRuntimeDocumentEntry, type RuntimeDocumentLaunch, type RuntimeDocumentPlayFork, type RuntimeDocumentAuthorityChange,
type RuntimeDocumentDataChange, type RuntimeDocumentGraphChange, type RuntimeDocumentPlayReceipt } from "./runtime-document-launch.ts";
import { destroyMultiSceneUi, initializeMultiSceneUi, refreshMultiSceneUi } from "./multi-scene-ui.ts";
import { destroyWorldPartitionUi, initializeWorldPartitionUi } from "./world-partition-ui.ts";
import { destroyTerrainBrushUi,
initializeTerrainBrushUi, setTerrainBrushPublisher, replaceTerrainBrushGraphs, setTerrainGraphPublisher } from "./terrain-brush-ui.ts";
import { destroyTerrainMaterialUi, initializeTerrainMaterialUi, setTerrainMaterialPublisher } from "./terrain-material-ui.ts";
import { destroyTerrainDocumentUi, initializeTerrainDocumentUi, replaceTerrainDocument, setTerrainDocumentPublisher } from "./terrain-document-ui.ts";
import { destroyEnvironmentProfileUi,
initializeEnvironmentProfileUi, readEnvironmentProfileUiDefinition, replaceEnvironmentProfileUiDefinition } from "./environment-profile-ui.ts";
import { destroySceneLightUi, initializeSceneLightUi, readSceneLightUiDefinitions, replaceSceneLightUiDefinitions } from "./scene-light-ui.ts";
import { destroyWorldWorkspace, initializeWorldWorkspace } from "./world-workspace.ts";
import { destroyNavigationGridUi, initializeNavigationGridUi, refreshNavigationGridBakeStatus } from "./navigation-grid-ui.ts";
import { destroyCameraRigUi, initializeCameraRigUi, setCameraRigPublisher, setCameraShotPublisher } from "./camera-rig-ui.ts";
import { destroyPrefabPlacementUi, initializePrefabPlacementUi, requestPrefabPlacement } from "./prefab-placement-ui.ts";
import { destroyComponentAssemblyUi, initializeComponentAssemblyUi } from "./component-assembly-ui.ts";
import { destroyHudBindingUi, initializeHudBindingUi } from "./hud-binding-ui.ts";
import { destroyCinematicSequencerUi, initializeCinematicSequencerUi } from "./cinematic-sequencer-ui.ts";
import { destroyAnimationAssetEditorUi,
initializeAnimationAssetEditorUi, replaceAnimationAssetEditorDefinition, setAnimationAssetEditorPublisher } from "./animation-asset-editor-ui.ts";
import { destroyAuthoredMediaAssetUi,
initializeAuthoredMediaAssetUi, replaceAuthoredMediaAssets, setAuthoredMediaAssetPublisher } from "./authored-media-asset-ui.ts";
import { destroyPhysicsDebugInspectorUi, initializePhysicsDebugInspectorUi } from "./physics-debug-inspector-ui.ts";
import { destroyRenderPipelineUi, initializeRenderPipelineUi } from "./render-pipeline-ui.ts";
import { destroyAiGraphUi, initializeAiGraphUi } from "./ai-graph-ui.ts";
import { destroyEventRuntimeRowUi,
initializeEventRuntimeRowUi, readEventRuntimeRowRecords, replaceEventRuntimeRowNodes, selectEventRuntimeRowNode } from "./event-runtime-row-ui.ts";
import { bindEventDebugUiToAuthoredNodes, destroyEventDebugUi, initializeEventDebugUi } from "./event-debug-ui.ts";
import { destroyWorldSceneAuthorityUi, initializeWorldSceneAuthorityUi, refreshWorldSceneAuthorityUi, restoreWorldSceneAuthoritySelection,
saveWorldSceneAuthoritySelection, revealWorldSceneEntity, setWorldScenePrefabPublisher } from "./world-scene-authority-ui.ts";
import { clearIndoorGeneratorPreview,
destroyIndoorGeneratorIntegration, initializeIndoorGeneratorIntegration, translateIndoorGeneratorRoom } from "./indoor-generator-integration.ts";
import { destroyOutdoorTerrainIntegration, applyOutdoorTerrainStroke, initializeOutdoorTerrainIntegration,
replaceOutdoorTerrainBiomeGraph, resetOutdoorTerrain, type OutdoorTerrainIntegration } from "./outdoor-terrain-integration.ts";
import { createCosmeticParticleField, type CosmeticParticleKind } from "../particles/cosmetic-particle-field.ts";
import { allocateEnvironmentTile, applyEnvironmentCommands,
createEnvironmentAtlas, destroyEnvironmentAtlas, readEnvironmentAtlasSnapshot, type EnvironmentAtlas } from "../environment/environment-atlas.ts";
import { addShallowWater, createShallowWaterTile, destroyShallowWaterTile,
readShallowWaterSnapshot, setShallowWaterActivity, stepShallowWater, type ShallowWaterTile } from "../environment/shallow-water.ts";
import { addSandHeight, createSandHeightfield, destroySandHeightfield,
readSandHeightfieldSnapshot, relaxSandHeightfield, setSandActivity, type SandHeightfield } from "../environment/sand-heightfield.ts";
import { createGrassPopulation,
destroyGrassPopulation, readGrassPopulationSnapshot, setGrassResponse, type GrassPopulation } from "../environment/grass-population.ts";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../world/component-schema-registry.ts";
import { CORE_SCENE_COMPONENT_SCHEMAS } from "../world/core-scene-components.ts";
import { materializeInteractiveOpenStates, setInteractiveOpenState } from "../world/interactive-open-state.ts";
import { createEngineCapabilityRegistry, destroyEngineCapabilityRegistry, replaceEngineCapabilityRegistry } from "../gameplay/engine-capability-registry.ts";
import { destroyProjectTemplateUi, initializeProjectTemplateUi,
refreshProjectTemplateUi, requestProjectTemplateCreate, setProjectTemplateBusyPublisher,
setProjectTemplateReadinessPublisher } from "./project-template-ui.ts";
import { materializeProjectTemplateWorld } from "../project/project-template-composer.ts";
import { materializeTemplateComponents } from "../project/template-component-materializer.ts";
import { createCoreRuntimeComponentFactories } from "../gameplay/core-runtime-component-factories.ts";
import { createComponentPlayOwner, destroyComponentPlayOwner, type ComponentPlayOwner } from "../gameplay/component-play-owner.ts";
import { createNavigationPlayOwner, destroyNavigationPlayOwner, type NavigationPlayOwner } from "../gameplay/navigation-play-owner.ts";
import { createCombatPlayOwner, destroyCombatPlayOwner, type CombatPlayOwner } from "../gameplay/combat-play-owner.ts";
import { createFlowPresentationPlayOwner, destroyFlowPresentationPlayOwner, type FlowPresentationPlayOwner } from "../gameplay/flow-presentation-play-owner.ts";
import { createSceneTransitionPlayOwner, destroySceneTransitionPlayOwner, type SceneTransitionPlayOwner } from "../gameplay/scene-transition-play-owner.ts";
import { createStrategyEconomyVisibilityOwner,
destroyStrategyEconomyVisibilityOwner, type StrategyEconomyVisibilityOwner } from "../gameplay/strategy-economy-visibility-owner.ts";
import { createStrategyCommandPlayOwner, destroyStrategyCommandPlayOwner, type StrategyCommandPlayOwner } from "../gameplay/strategy-command-play-owner.ts";
import { createStrategyTickOwner, destroyStrategyTickOwner, type StrategyTickOwner } from "../gameplay/strategy-tick-owner.ts";
import { createPrefabUnitPlayOwner, destroyPrefabUnitPlayOwner, type PrefabUnitPlayOwner } from "../gameplay/prefab-unit-play-owner.ts";
import { createStrategyOutcomePlayOwner, destroyStrategyOutcomePlayOwner, type StrategyOutcomePlayOwner } from "../gameplay/strategy-outcome-play-owner.ts";
import { createStrategyInteractionPlayOwner,
destroyStrategyInteractionPlayOwner, type StrategyInteractionPlayOwner } from "../gameplay/strategy-interaction-play-owner.ts";
import { createRpgDataPlayOwner, destroyRpgDataPlayOwner, type RpgDataPlayOwner } from "../gameplay/rpg-data-play-owner.ts";
import { createRpgFlowPlayOwner, destroyRpgFlowPlayOwner, type RpgFlowPlayOwner } from "../gameplay/rpg-flow-play-owner.ts";
import { createAnimationStatePlayOwner, destroyAnimationStatePlayOwner, type AnimationStatePlayOwner } from "../gameplay/animation-state-play-owner.ts";
import { createBowlingRoundPlayOwner, destroyBowlingRoundPlayOwner, type BowlingRoundPlayOwner } from "../gameplay/bowling-round-play-owner.ts";
import { validateWorldSceneDocument, type WorldSceneDocument } from "../world/world-scene-document.ts";
import { encodeWorldSceneAuthorityV2, migrateWorldSceneDocumentV1,
validateWorldSceneAuthorityV2 } from "../world/world-scene-authority-v2.ts";
import { decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import {
commitWorldSelectionComponentFields, commitWorldSelectionTransformAxisDelta, createWorldEntities, createWorldSceneSession, destroyWorldSceneSession,
readWorldSceneSessionDocument, replaceWorldSceneSessionDocument, type WorldSceneSession } from "../world/world-scene-session.ts";
import { queryWorldHierarchyWindow, summarizeWorldSelection } from "../world/world-authoring-query.ts";
import { compileWorldRuntimeProjection, destroyWorldRuntimeProjection, replaceWorldRuntimeProjection } from "../world/world-runtime-projection.ts";
import { createVisualQualityGovernor, destroyVisualQualityGovernor,
readVisualQualitySnapshot, setVisualQualityTier, writeVisualQualityProfile, type VisualQualityTier } from "../render/visual-quality-governor.ts";
import { compileAuthoredEventProgram, destroyAuthoredEventProgram } from "../gameplay/authored-event-program.ts";
import { compileEventEffectCatalog, destroyEventEffectCatalog } from "../gameplay/event-effect-catalog.ts";
import { compileHudDataBindings, destroyHudDataBindings } from "../ui/hud-data-binding.ts";
import { destroyEventAuthoringUi,
initializeEventAuthoringUi, publishEventRuntimeTrace, readEventAuthoringNodes, replaceEventAuthoringNodes, selectEventAuthoringNode,
setEventAuthoringNavigator, setEventAuthoringSelectionPublisher, setEventAuthoringUnsupportedEffects } from "./event-authoring-ui.ts";
import { destroyDataAuthoringUi,
initializeDataAuthoringUi, readDataAuthoringSnapshot, replaceDataAuthoringSnapshot, setDataAuthoringChangePublisher } from "./data-authoring-ui.ts";
import { createSaveProfileAuthority, destroySaveProfileAuthority, saveProfileSlot, replaceProfileStorageRecords } from "../game-data/save-profile-authority.ts";
import { destroySaveProfileUi, initializeSaveProfileUi, refreshSaveProfileUi } from "./save-profile-ui.ts";
import { createCampaignFlagAuthority, destroyCampaignFlagAuthority } from "../game-data/campaign-flags.ts";
import { destroyCampaignFlagsUi, initializeCampaignFlagsUi } from "./campaign-flags-ui.ts";
import { destroyEquipmentInspectorUi, initializeEquipmentInspectorUi, refreshEquipmentInspectorUi } from "./equipment-inspector-ui.ts";
import { createEquipmentLoadout, destroyEquipmentLoadout, readEquipmentLoadoutSnapshot, setEquipmentSlot } from "../game-data/equipment-loadout.ts";
import { appendRuntimeWatch, createRuntimeWatch, destroyRuntimeWatch } from "../game-data/data-presentation.ts";
import { destroyDataRuntimeWatchUi, initializeDataRuntimeWatchUi, refreshDataRuntimeWatchUi } from "./data-runtime-watch-ui.ts";
import { destroyTypedDataBindingEditorUi,
initializeTypedDataBindingEditorUi, replaceTypedDataBindingEditorDefinitions } from "./typed-data-binding-editor-ui.ts";
import { createSaveProfileAutosavePolicy, destroySaveProfileAutosavePolicy, serviceSaveProfileAutosave } from "../game-data/save-profile-autosave.ts";
import { persistProfilesToLocalStorage, restoreProfilesFromLocalStorage } from "./save-profile-local-storage.ts";
import { destroyDerivedValueEditorUi,
initializeDerivedValueEditorUi, readDerivedValueEditorDefinitions, replaceDerivedValueEditorDefinitions } from "./derived-value-editor-ui.ts";
import type { DerivedValueDefinition } from "../game-data/derived-value-graph.ts";
import { destroyDataTableEditorUi, initializeDataTableEditorUi } from "./data-table-editor-ui.ts";
import { createDataTable, destroyDataTable, type DataTable } from "../game-data/data-table.ts";
import { destroyGenericSchemaEditorUi,
initializeGenericSchemaEditorUi, readGenericSchemaEditorDefinition, replaceGenericSchemaEditorDefinition } from "./generic-schema-editor-ui.ts";
import type { GenericSchemaDefinition } from "../game-data/generic-schema.ts";
import { destroyDeclaredScopeEditorUi,
initializeDeclaredScopeEditorUi, readDeclaredScopeEditorDefinitions, replaceDeclaredScopeEditorDefinitions } from "./declared-scope-editor-ui.ts";
import type { DeclaredScopeDefinition } from "../game-data/declared-scope.ts";
import { compileDataSafetyPolicy, destroyDataSafetyPolicy } from "../game-data/data-safety-policy.ts";
import { destroyDataSafetyDiagnosticsUi, initializeDataSafetyDiagnosticsUi, refreshDataSafetyDiagnosticsUi } from "./data-safety-diagnostics-ui.ts";
import { destroyLocalizationCatalogEditorUi, initializeLocalizationCatalogEditorUi,
readLocalizationCatalogEditorDefinition, replaceLocalizationCatalogEditorDefinition } from "./localization-catalog-editor-ui.ts";
import type { LocalizationCatalogDefinition } from "../game-data/localization-catalog.ts";
import { destroyLocalizedCaptionEditorUi, initializeLocalizedCaptionEditorUi,
readLocalizedCaptionEditorCues, replaceLocalizedCaptionEditorCatalog, replaceLocalizedCaptionEditorCues } from "./localized-caption-editor-ui.ts";
import type { LocalizedCaptionCue } from "../audio/localized-caption-track.ts";
import { destroyNarrativeAuthoringUi, initializeNarrativeAuthoringUi, readNarrativeAuthoringDetails,
readNarrativeAuthoringNodes, replaceNarrativeAuthoringDetails, replaceNarrativeAuthoringNodes } from "./narrative-authoring-ui.ts";
import { commitWorkspaceAuthoredAuthorities, commitWorkspaceAuthoredNarrative,
commitWorkspaceDerivedValues, copyWorkspaceAuthoredAuthorities, copyWorkspaceAuthoredNarrative, copyWorkspaceDerivedValues,
commitWorkspaceDataTable, copyWorkspaceDataTable, commitWorkspaceGenericSchema, copyWorkspaceGenericSchema, commitWorkspaceDeclaredScopes,
copyWorkspaceDeclaredScopes, commitWorkspaceEnvironmentProfile, copyWorkspaceEnvironmentProfile } from "../project/project-workspace.ts";
import { commitWorkspaceNarrativeDetails, copyWorkspaceNarrativeDetails } from "../project/project-workspace.ts";
import { commitWorkspaceEventNodeRuntime, copyWorkspaceEventNodeRuntime } from "../project/project-workspace.ts";
import { commitWorkspaceSceneLights, copyWorkspaceSceneLights } from "../project/project-workspace.ts";
import { commitWorkspaceLocalizationCatalog, copyWorkspaceLocalizationCatalog } from "../project/project-workspace.ts";
import { commitWorkspaceLocalizedCaptions, copyWorkspaceLocalizedCaptions } from "../project/project-workspace.ts";
const canvas = document.querySelector<HTMLCanvasElement>("#engine-canvas");
const mediaEmitterPlacementDefinition = createWorldMediaEmitterPlacementDefinition(Object
    .freeze(session => readWorldSceneSessionDocument(session as WorldSceneSession)), Object.freeze((session, expectedRevision, entities) => {
    createWorldEntities(session as WorldSceneSession, expectedRevision, entities);
}));
const componentSchemaRegistry = createComponentSchemaRegistry(Object.freeze([
    ...CORE_SCENE_COMPONENT_SCHEMAS,
    Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
            Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
        ]) }),
    Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
            ...["positionX", "positionY", "positionZ"].map(name => Object.freeze({ name, type: "number" as const, required: true,
                defaultValue: 0, minimum: -100000, maximum: 100000, unit: "m" })),
            ...["rotationX", "rotationY", "rotationZ"].map(name => Object.freeze({ name, type: "number" as const, required: true,
                defaultValue: 0, minimum: -360, maximum: 360, unit: "deg" })),
            ...["scaleX", "scaleY", "scaleZ"].map(name => Object.freeze({ name, type: "number" as const, required: true,
                defaultValue: 1, minimum: .000001, maximum: 100000 }))
        ]) }),
    Object.freeze({ kind: "world.prefab-instance", version: 1, displayName: "Prefab instance", fields: Object.freeze([
            Object.freeze({ name: "assetId", type: "string" as const, required: true, defaultValue: "00000000-0000-4000-8000-000000000000" }),
            ...["basePositionX", "basePositionY", "basePositionZ"].map(name => Object.freeze({ name,
                type: "number" as const, required: false, defaultValue: 0, minimum: -100000, maximum: 100000, unit: "m" })),
            ...["hasPositionXOverride", "hasPositionYOverride", "hasPositionZOverride"].map(name => Object.freeze({ name,
                type: "boolean" as const, required: false, defaultValue: false })),
            Object.freeze({ name: "variantName", type: "string" as const, required: false, defaultValue: "Base" })
        ]) }),
    Object.freeze({ kind: "interactive.open", version: 1, displayName: "Open state", fields: Object.freeze([
            Object.freeze({ name: "open", type: "boolean" as const, required: true, defaultValue: false })
        ]) }),
    Object.freeze({ kind: "world.light-instance", version: 1, displayName: "Light instance", fields: Object.freeze([
            Object.freeze({ name: "lightId", type: "string" as const, required: true, defaultValue: "light.editor" }),
            Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
        ]) }),
    Object.freeze({ kind: "world.organization", version: 1, displayName: "Layer & collection", fields: Object.freeze([
            Object.freeze({ name: "layer", type: "string" as const, required: true, defaultValue: "Default" }),
            Object.freeze({ name: "collection", type: "string" as const, required: true, defaultValue: "Scene" })
        ]) }),
    ...["trigger.volume", "navigation.path"].map(kind => Object.freeze({ kind, version: 1,
        displayName: kind === "trigger.volume" ? "Trigger volume" : "Navigation path", fields: Object.freeze([
            Object.freeze({ name: "points", type: "string" as const, required: true, defaultValue: "[]" }),
            Object.freeze({ name: "minimum", type: "string" as const, required: true, defaultValue: "[0,0,0]" }),
            Object.freeze({ name: "maximum", type: "string" as const, required: true, defaultValue: "[0,0,0]" })
        ]) })),
    ...mediaEmitterPlacementDefinition.schemas
]));
const baseCapabilityDescriptors = Object.freeze([
    Object.freeze({ authority: "project.workspace", apiVersion: 1,
        capabilities: Object.freeze([Object.freeze({ id: "data.checkpoint", minimumApiVersion: 1, maximumApiVersion: 1 })]) }),
    Object.freeze({ authority: "runtime.document-launch", apiVersion: 1, capabilities: Object.freeze([
            Object.freeze({ id: "data.authored", minimumApiVersion: 1, maximumApiVersion: 1 }),
            Object.freeze({ id: "event.authored", minimumApiVersion: 1, maximumApiVersion: 1 }),
            Object.freeze({ id: "narrative.authored", minimumApiVersion: 1, maximumApiVersion: 1 }),
        ]) }),
]);
const engineCapabilityRegistry = createEngineCapabilityRegistry(baseCapabilityDescriptors);
let componentPlayOwner: ComponentPlayOwner | null = null;
let navigationPlayOwner: NavigationPlayOwner | null = null;
let combatPlayOwner: CombatPlayOwner | null = null;
let flowPresentationPlayOwner: FlowPresentationPlayOwner | null = null;
let sceneTransitionPlayOwner: SceneTransitionPlayOwner | null = null;
let strategyEconomyVisibilityOwner: StrategyEconomyVisibilityOwner | null = null;
let strategyCommandPlayOwner: StrategyCommandPlayOwner | null = null;
let strategyTickOwner: StrategyTickOwner | null = null;
let prefabUnitPlayOwner: PrefabUnitPlayOwner | null = null;
let strategyOutcomePlayOwner: StrategyOutcomePlayOwner | null = null;
let strategyInteractionPlayOwner: StrategyInteractionPlayOwner | null = null;
let rpgDataPlayOwner: RpgDataPlayOwner | null = null;
let rpgFlowPlayOwner: RpgFlowPlayOwner | null = null;
let animationStatePlayOwner: AnimationStatePlayOwner | null = null;
let authoredEventPlayOwner: AuthoredEventPlayOwner | null = null;
let authoredEventPublisherTimer = 0, authoredEventPlayStartSeconds = 0;
let bowlingRoundPlayOwner: BowlingRoundPlayOwner | null = null;
const initialWorldSceneDocument = validateWorldSceneDocument(componentSchemaRegistry, Object.freeze({
    sceneId: "0198e999-5c00-7000-8000-000000000001", revision: 0, entities: Object.freeze([
        Object.freeze({ id: "bfc07ea4-def2-4582-8160-9c66121eb079", name: "Axiom Title", parentId: null, siblingOrder: 0,
            enabled: true, visible: true, locked: false, components: Object.freeze([
                Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
                Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0, positionY: 0, positionZ: 0,
                        rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 }) })
            ]) })
    ])
}));
void initialWorldSceneDocument;
const worldSceneSession = createWorldSceneSession(componentSchemaRegistry, initialWorldSceneDocument, 512);
const authoredEventProgram = compileAuthoredEventProgram(Object.freeze([
    Object.freeze({ id: "10000000000000000000000000000000", typeId: "scene.start", targetEntityId: null, nextIds: Object.freeze([]) })
]));
const eventEffectCatalog = compileEventEffectCatalog(Object.freeze([
    Object.freeze({ typeId: "ai.command", payloadKind: "ai-command" as const }),
    Object.freeze({ typeId: "checkpoint.capture", payloadKind: "checkpoint" as const }),
    Object.freeze({ typeId: "cinematic.play", payloadKind: "cinematic" as const }),
    Object.freeze({ typeId: "data.number", payloadKind: "number" as const }),
    Object.freeze({ typeId: "despawn.remove", payloadKind: "entity-id" as const }),
    Object.freeze({ typeId: "entity.state", payloadKind: "entity-state" as const }),
    Object.freeze({ typeId: "event.chain", payloadKind: "event" as const }),
    Object.freeze({ typeId: "objective.set", payloadKind: "objective-state" as const }),
    Object.freeze({ typeId: "scene.route", payloadKind: "scene-route" as const }),
    Object.freeze({ typeId: "vfx.emit", payloadKind: "vfx" as const })
]));
const hudDataBindings = compileHudDataBindings(Object.freeze([Object.freeze({ id: "10000000000000000000000000000000",
        ownerId: "20000000000000000000000000000000", definitionId: "30000000000000000000000000000000",
        widgetId: "40000000000000000000000000000000", presentation: "progress" as const, minimum: 0, maximum: 100 })]));
let worldRuntimeProjection = compileWorldRuntimeProjection(initialWorldSceneDocument);
void queryWorldHierarchyWindow(initialWorldSceneDocument, Object.freeze({ filter: "", expandedEntityIds: Object.freeze([]), start: 0, count: 128 }));
void summarizeWorldSelection(componentSchemaRegistry, initialWorldSceneDocument, Object.freeze([initialWorldSceneDocument.entities[0]!.id]));
const diagnostics = document.querySelector<HTMLElement>("#diagnostics");
if (canvas === null || diagnostics === null)
    throw new Error("engine page is missing required elements");
diagnostics.textContent = "Empty scene · reference grid";
const scene = createReferenceGridScene();
const timeline = document.querySelector<HTMLInputElement>("#animation-timeline"), timeOutput = document.querySelector<HTMLOutputElement>("#animation-time");
let engine = createSceneEngine(canvas, diagnostics, scene, timeline, timeOutput, "bfc07ea4def2158201609c66121eb078");
const weatherEnabled = document.querySelector<HTMLInputElement>("#weather-enabled"),
weatherKind = document.querySelector<HTMLSelectElement>("#weather-kind"), weatherStatus = document.querySelector<HTMLOutputElement>("#weather-status");
if (weatherEnabled === null || weatherKind === null || weatherStatus === null)
    throw new Error("engine page is missing weather controls");
const enabledControl = weatherEnabled, kindControl = weatherKind, weatherOutput = weatherStatus;
enabledControl.checked = false;
function applyWeather(target: typeof engine): void {
    try {
        if (!enabledControl.checked) {
            setSceneCosmeticParticleField(target, null, Object.freeze([0, 0, 0, 0]));
            weatherOutput.textContent = "Weather disabled.";
            return;
        }
        const kind = kindControl.value as CosmeticParticleKind,
        field = createCosmeticParticleField(Object.freeze({ kind, seed: 0xa71030, columns: 4, rows: 4, slotsPerCell: 256, cellSize: 2, verticalSpan: 8,
            lifetimeTicks: 240, speed: kind === "rain" ? 6 : kind === "snow" ? 1.2 : kind === "splash" ? 5 : kind === "dust" ? .2 : 1, windX: .3,
            windZ: .1 })), color = kind === "rain" ? [.55, .78, 1, .42] : kind === "snow" ? [.95, .98, 1, .75] : kind === "embers" ? [1, .35, .06, .72]
            : kind === "fire" ? [1, .16, .015, .75] : kind === "smoke" ? [.28, .31, .35, .22] : kind === "splash" ? [.35, .72, 1, .55]
                : kind === "fog" ? [.55, .62, .7, .12] : kind === "grass" ? [.14, .52, .16, .85] : [.72, .58, .38, .25];
        setSceneCosmeticParticleField(target, field, Object.freeze(color));
        weatherOutput.textContent = `${kind} · 4,096 cosmetic particles`;
    }
    catch (error) {
        enabledControl.checked = false;
        weatherOutput.textContent = `Weather failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
applyWeather(engine);
const weatherChanged = () => applyWeather(engine);
enabledControl.addEventListener("change", weatherChanged);
kindControl.addEventListener("change", weatherChanged);
const visualTier
= document.querySelector<HTMLSelectElement>("#visual-quality-tier"), visualExposure = document.querySelector<HTMLInputElement>("#visual-exposure"),
ambientIntensity = document.querySelector<HTMLInputElement>("#ambient-intensity"), distanceFogDensity
= document.querySelector<HTMLInputElement>("#distance-fog-density"), visualStatus = document.querySelector<HTMLOutputElement>("#visual-quality-status");
if (visualTier === null || visualExposure === null || ambientIntensity === null || distanceFogDensity === null || visualStatus === null)
    throw new Error("engine page is missing visual quality controls");
const tierControl = visualTier, exposureControl = visualExposure, ambientControl
= ambientIntensity, qualityOutput = visualStatus, fogDensityControl = distanceFogDensity, reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")
    .matches, qualityGovernor = createVisualQualityGovernor("balanced", reducedMotion), qualityProfile = new Float32Array(10);
function applyVisualQuality(target: typeof engine): void {
    writeVisualQualityProfile(qualityGovernor, qualityProfile);
    const scale = setScenePresentationScale(target, qualityProfile[0]!), snapshot = readVisualQualitySnapshot(qualityGovernor);
    setSceneExposure(target, Number(exposureControl.value));
    const ambient = Number(ambientControl.value);
    setSceneAmbientHemisphere(target, .08 * ambient, .11 * ambient, .18 * ambient, .025 * ambient, .02 * ambient, .015 * ambient);
    const fogDensity = Number(fogDensityControl.value);
    setSceneDistanceFog(target, fogDensity, .12, .16, .24);
    const scaleText = Math.round(scale * 100), fogText = qualityProfile[5];
    const exposureText = Number(exposureControl.value).toFixed(3), ambientText = ambient.toFixed(2), fogDensityText = fogDensity.toFixed(3);
    const shadowText = `${qualityProfile[2]}px sun-shadow budget`;
    const budgetText = `${target.hdrFramebufferSupported ? "HDR-ready" : "LDR"} · ${shadowText} · ${fogText} fog steps`;
    qualityOutput.textContent = `${snapshot.tier} ${scaleText}% · exposure ${exposureText} · sky ${ambientText} · fog ${fogDensityText} · ${budgetText}`;
}
function visualQualityChanged(): void {
    try {
        setVisualQualityTier(qualityGovernor, tierControl.value as VisualQualityTier, reducedMotion);
        applyVisualQuality(engine);
    }
    catch (error) {
        qualityOutput.textContent = `Quality failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
tierControl.addEventListener("change", visualQualityChanged);
exposureControl.addEventListener("input", visualQualityChanged);
ambientControl.addEventListener("input", visualQualityChanged);
applyVisualQuality(engine);
const sceneLightUi = initializeSceneLightUi(document, value => {
    setSceneLightDirection(engine, value.sunDirection[0], value.sunDirection[1], value.sunDirection[2]);
    setSceneDirectionalLightIntensity(engine, value.sunIntensity);
    setScenePointLightRig(engine, value.points, value.pointCount);
    if (value.environmentExposure !== 1)
        setSceneExposure(engine, value.environmentExposure);
    if (value.emissiveIntensity > 0) {
        const ambient = Math.min(1, value.emissiveIntensity / 1000);
        setSceneAmbientHemisphere(engine, ambient, ambient, ambient, ambient * .5, ambient * .5, ambient * .5);
    }
});
fogDensityControl.addEventListener("input", visualQualityChanged);
const environmentProfileUi = initializeEnvironmentProfileUi(document, () => tierControl.value as VisualQualityTier, profile => {
    fogDensityControl.value = String(profile.fogDensity);
    exposureControl.value = String(profile.skyExposure);
    enabledControl.checked = profile.precipitation !== "none" || profile.fireIntensity > 0 || profile.smokeIntensity > 0;
    if (profile.fireIntensity > 0)
        kindControl.value = "fire";
    else if (profile.smokeIntensity > 0)
        kindControl.value = "smoke";
    else if (profile.precipitation !== "none")
        kindControl.value = profile.precipitation;
    setGrassResponse(environmentGrass, profile.wind[0] * profile.windAnimationScale, profile.wind[2] * profile.windAnimationScale, profile.grassCoverage);
    setShallowWaterActivity(environmentWater, profile.waterActivity * profile.simulationScale);
    setSandActivity(environmentSand, profile.sandActivity * profile.simulationScale);
    refreshEnvironmentStatus();
    applyVisualQuality(engine);
    applyWeather(engine);
});
const defaultEnvironmentProfile = readEnvironmentProfileUiDefinition(environmentProfileUi);
const environmentStatus
= document.querySelector<HTMLOutputElement>("#environment-status"), environmentRain = document.querySelector<HTMLButtonElement>("#environment-rain"),
environmentDisturb = document.querySelector<HTMLButtonElement>("#environment-disturb"), environmentStep
= document.querySelector<HTMLButtonElement>("#environment-step"), environmentReset = document.querySelector<HTMLButtonElement>("#environment-reset");
if (environmentStatus === null || environmentRain === null || environmentDisturb === null || environmentStep === null || environmentReset === null)
    throw new Error("engine page is missing reactive environment controls");
const environmentOutput
= environmentStatus, rainButton = environmentRain, disturbButton = environmentDisturb, stepButton = environmentStep, resetButton = environmentReset;
let environmentAtlas: EnvironmentAtlas = createEnvironmentAtlas(1), environmentTile = allocateEnvironmentTile(environmentAtlas,
0, 0), environmentWater: ShallowWaterTile = createShallowWaterTile(1, 100), environmentSand: SandHeightfield = createSandHeightfield(1,
32, 100), environmentGrass: GrassPopulation = createGrassPopulation(Object.freeze({ seed: 0xa71031, bladeCount: 500000, width: 256, depth: 256,
    bladeHeight: 1.2, retentionDenominator: 4 as const }));
function refreshEnvironmentStatus(): void {
    const atlas = readEnvironmentAtlasSnapshot(environmentAtlas), water = readShallowWaterSnapshot(environmentWater), sand
    = readSandHeightfieldSnapshot(environmentSand), grass = readGrassPopulationSnapshot(environmentGrass), waterText = water.totalDepth.toFixed(2),
    sandText = sand.totalHeight.toFixed(2), retainedText = grass.retainedCount.toLocaleString(), bladeText = grass.bladeCount.toLocaleString();
    environmentOutput.textContent = `Wet field ${atlas.generation} · water ${waterText} m · sand ${sandText} m · grass ${retainedText} / ${bladeText}`;
}
function rainEnvironment(): void {
    try {
        addShallowWater(environmentWater, 8, 8, .5);
        applyEnvironmentCommands(environmentAtlas, Object.freeze([
            Object.freeze({ handle: environmentTile, x: 8, z: 8, windX: .2, windZ: .1, wetness: .15, heat: -5, disturbance: .02 })
        ]));
        setGrassResponse(environmentGrass, 2, 1, .02);
        refreshEnvironmentStatus();
    }
    catch (error) {
        environmentOutput.textContent = `Rain failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
function disturbEnvironment(): void {
    try {
        addSandHeight(environmentSand, 8, 8, .25);
        applyEnvironmentCommands(environmentAtlas, Object.freeze([
            Object.freeze({ handle: environmentTile, x: 8, z: 8, windX: 1, windZ: .5, wetness: 0, heat: 2, disturbance: .2 })
        ]));
        setGrassResponse(environmentGrass, 8, 4, .45);
        refreshEnvironmentStatus();
    }
    catch (error) {
        environmentOutput.textContent = `Disturbance failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
function stepEnvironment(): void {
    try {
        stepShallowWater(environmentWater, 1 / 60);
        relaxSandHeightfield(environmentSand, 4);
        refreshEnvironmentStatus();
    }
    catch (error) {
        environmentOutput.textContent = `Environment step failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
function resetEnvironment(): void {
    try {
        const atlas = createEnvironmentAtlas(1), tile = allocateEnvironmentTile(atlas, 0, 0), water = createShallowWaterTile(1, 100), sand
        = createSandHeightfield(1, 32, 100), grass = createGrassPopulation(Object.freeze({ seed: 0xa71031, bladeCount: 500000, width: 256, depth: 256,
            bladeHeight: 1.2, retentionDenominator: 4 as const }));
        destroyEnvironmentAtlas(environmentAtlas);
        destroyShallowWaterTile(environmentWater);
        destroySandHeightfield(environmentSand);
        destroyGrassPopulation(environmentGrass);
        environmentAtlas = atlas;
        environmentTile = tile;
        environmentWater = water;
        environmentSand = sand;
        environmentGrass = grass;
        refreshEnvironmentStatus();
    }
    catch (error) {
        environmentOutput.textContent = `Environment reset failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
rainButton.addEventListener("click", rainEnvironment);
disturbButton.addEventListener("click", disturbEnvironment);
stepButton.addEventListener("click", stepEnvironment);
resetButton.addEventListener("click", resetEnvironment);
refreshEnvironmentStatus();
const audioEnable = document.querySelector<HTMLButtonElement>("#audio-enable"),
audioImport = document.querySelector<HTMLInputElement>("#audio-import"), audioPlay = document.querySelector<HTMLButtonElement>("#audio-play"),
audioVolume = document.querySelector<HTMLInputElement>("#audio-volume"), audioCaptions = document.querySelector<HTMLInputElement>("#audio-captions"),
audioCaption = document.querySelector<HTMLOutputElement>("#audio-caption"), audioStatus = document.querySelector<HTMLOutputElement>("#audio-status");
if (audioEnable === null
    || audioImport === null || audioPlay === null || audioVolume === null || audioCaptions === null || audioCaption === null || audioStatus === null)
    throw new Error("engine page is missing audio controls");
const audioUi = initializeAudioUi(audioEnable, audioImport, audioPlay, audioVolume, audioCaptions, audioCaption, audioStatus);
const accessibilityRoot = document.querySelector<HTMLElement>("main"), accessibilityScale = document
    .querySelector<HTMLInputElement>("#accessibility-scale"),
    accessibilityContrast = document.querySelector<HTMLInputElement>("#accessibility-contrast"),
    accessibilityMotion = document.querySelector<HTMLInputElement>("#accessibility-motion"), accessibilityLocale = document
    .querySelector<HTMLSelectElement>("#accessibility-locale"), accessibilityStatus = document.querySelector<HTMLOutputElement>("#accessibility-status");
if (accessibilityRoot === null || accessibilityScale === null || accessibilityContrast === null || accessibilityMotion === null || accessibilityLocale === null
    || accessibilityStatus === null)
    throw new Error("engine page is missing accessibility controls");
const accessibilityUi = initializeAccessibilityUi(accessibilityRoot,
accessibilityScale, accessibilityContrast, accessibilityMotion, accessibilityLocale, accessibilityStatus);
const semanticJumpKey = document.querySelector<HTMLInputElement>("#semantic-jump-key"), semanticRemap
= document.querySelector<HTMLButtonElement>("#semantic-remap"), semanticStatus = document.querySelector<HTMLOutputElement>("#semantic-input-status");
if (semanticJumpKey === null || semanticRemap === null || semanticStatus === null)
    throw new Error("engine page is missing semantic input controls");
const semanticInputUi = initializeSemanticInputUi(semanticJumpKey, semanticRemap, semanticStatus);
const inputBindingUi = initializeInputBindingUi(document, semanticInputUi);
const controllerPlayLifecycle = createControllerPlayLifecycle(document, createSemanticPlayControllerFactory(semanticInputUi));
let controllerPlayTick = 0;
const controllerPlayObstacles = new Float64Array(0);
const controllerPlayTimer = window.setInterval(() => {
    if (controllerPlayLifecycle.mode === "edit")
        return;
    try {
        stepControllerPlayLifecycle(controllerPlayLifecycle, controllerPlayTick++, 1 / 60, controllerPlayObstacles, 0);
    }
    catch {
        setControllerPlayLifecycleMode(controllerPlayLifecycle, "edit", false);
    }
}, 1000 / 60);
const workerSelfTest = document.querySelector<HTMLButtonElement>("#worker-self-test"), extensionSelfTest = document
    .querySelector<HTMLButtonElement>("#extension-self-test"), workerExtensionStatus = document
    .querySelector<HTMLOutputElement>("#worker-extension-status");
if (workerSelfTest === null || extensionSelfTest === null || workerExtensionStatus === null)
    throw new Error("engine page is missing worker extension controls");
const workerExtensionUi = initializeWorkerExtensionUi(workerSelfTest, extensionSelfTest, workerExtensionStatus);
const diagnosticsSelfTest = document.querySelector<HTMLButtonElement>("#diagnostics-self-test"), diagnosticsSnapshot = document
    .querySelector<HTMLButtonElement>("#diagnostics-snapshot"), diagnosticsPrivacy = document
    .querySelector<HTMLSelectElement>("#diagnostics-privacy"), diagnosticsNetworkStatus = document
    .querySelector<HTMLOutputElement>("#diagnostics-network-status");
if (diagnosticsSelfTest === null || diagnosticsSnapshot === null || diagnosticsPrivacy === null || diagnosticsNetworkStatus === null)
    throw new Error("engine page is missing diagnostics network controls");
const diagnosticsNetworkUi = initializeDiagnosticsNetworkUi(diagnosticsSelfTest, diagnosticsSnapshot, diagnosticsPrivacy, diagnosticsNetworkStatus);
const sceneFlowState = createSceneFlowState("01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", 0, Object.freeze([]));
const gameFlowInbox = createGameFlowInbox(64);
const gameFlowRoutes = createGameFlowRouteCatalog(Object.freeze([Object.freeze({ intentId: "0".repeat(29) + "302", kind: "ending" as const,
        title: "Defeated", message: "The player has been defeated. Continue from the current scene or dismiss this ending.", targetSceneId: null,
        flags: Object.freeze([Object.freeze({ id: "player.defeated", value: true })]), allowDismiss: true })]));
startSceneEngine(engine);
let gameDataCoordinator: GameDataCoordinator | null = null;
let gameDataUi: GameDataUi | null = null;
let gameTriggerCoordinator: GameTriggerCoordinator | null = null;
let triggerObjectiveUi: TriggerObjectiveUi | null = null;
let gameAiCoordinator: GameAiCoordinator | null = null;
let gameAiUi: GameAiUi | null = null;
let gamePhysicsCoordinator: GamePhysicsCoordinator | null = null;
let gamePhysicsUi: GamePhysicsUi | null = null;
let gameFlowUi: GameFlowUi | null = null;
let runtimeDocumentLaunch: RuntimeDocumentLaunch | null = null;
let runtimeDocumentPlayFork: RuntimeDocumentPlayFork | null = null;
let playAuthoringWorldSnapshot: WorldSceneDocument | null = null;
let playAuthoringAssetSnapshot: ReturnType<typeof copyAssetLibraryMetadata> = Object.freeze([]);
let runtimePlayOperation = 0;
let latestRuntimePlayReceipt: RuntimeDocumentPlayReceipt | null = null;
const editorShell = initializeEditorShell(document, scene, Object.freeze({
    modeChanged: (mode: EditorDocumentMode) => {
        setControllerPlayLifecycleMode(controllerPlayLifecycle, mode === "play" ? "playing" : mode, false);
        if (mode === "edit" && runtimeDocumentPlayFork !== null) {
            destroyRuntimeDocumentPlayFork(runtimeDocumentPlayFork);
            runtimeDocumentPlayFork = null;
        }
        if (gameDataCoordinator !== null)
            setGameDataCoordinatorMode(gameDataCoordinator, mode);
        if (gameDataUi !== null)
            refreshGameDataUi(gameDataUi);
        if (gameTriggerCoordinator !== null)
            setGameTriggerCoordinatorMode(gameTriggerCoordinator, mode);
        if (triggerObjectiveUi !== null)
            refreshTriggerObjectiveUi(triggerObjectiveUi);
        if (engine.asset.animations.length === 0)
            return;
        if (mode === "play")
            setSceneAnimationPaused(engine, false);
        else if (mode === "paused")
            setSceneAnimationPaused(engine, true);
        else {
            if (engine.asset.animations.length > 0)
                selectSceneAnimationClip(engine, engine.activeAnimationClip);
            setSceneAnimationPaused(engine, true);
        }
    },
    selectionChanged: (nodeIndex: number) => setSceneSelectedNode(engine, nodeIndex),
    translationChanged: (nodeIndex: number, x: number, y: number, z: number) => setSceneNodeTranslation(engine, nodeIndex, x, y, z),
}));
const viewportSelection = bindViewportSelection(canvas, editorShell, () => engine, 4);
setViewportWorldPointPublisher(viewportSelection, Object.freeze((x: number, _y: number, z: number) => {
    if (strategyCommandPlayOwner === null)
        return;
    const dispatch = strategyCommandPlayOwner.command(x, z), receipt = Object.freeze({
        commandId: dispatch.commandId, targetX: x, targetZ: z, pendingCount: dispatch.pendingCount
    });
    (globalThis as typeof globalThis & {
        axiomTopDownCommandReceipt: typeof receipt | null;
    }).axiomTopDownCommandReceipt = receipt;
    document.querySelector<HTMLOutputElement>("#controller-play-status")!.textContent
        = `Top-down command ${receipt.commandId.slice(0, 8)} · ${receipt.pendingCount} moving`;
}));
const viewportSpatialAuthoringUi
= initializeViewportSpatialAuthoringUi(document, viewportSelection, worldSceneSession, Object.freeze(() => crypto.randomUUID()));
const viewportGizmo = initializeViewportTransformGizmo(document, canvas, editorShell, () => engine);
const worldAuthoringUi = initializeWorldAuthoringUi(document, () => engine);
const projectUi = await createProjectApplicationSession(document);
const decodeWorkspaceSceneDocument = (payload: unknown): WorldSceneDocument => {
    const format = typeof payload === "object" && payload !== null && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)["format"] : null;
    return format === "AXIOM_WORLD_SCENE" ? validateWorldSceneAuthorityV2(componentSchemaRegistry, payload).document
        : validateWorldSceneDocument(componentSchemaRegistry, payload);
};
const sceneStreamingRuntime = createSceneStreamingRuntime(async (entryId) => {
    const entry = projectUi.workspace.project.assets.find(asset => asset.id === entryId);
    if (entry === undefined)
        throw new RangeError("Scene streaming asset is missing");
    const payload = entry.payload, blobSha256 = typeof payload === "object" && payload !== null && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)["blobSha256"] : undefined;
    const bytes = typeof blobSha256 === "string" ? copyWorkspaceProjectBlob(projectUi.workspace, blobSha256)
        : new TextEncoder().encode(JSON.stringify(payload));
    return Object.freeze({ byteLength: bytes.byteLength, release: Object.freeze(() => bytes.fill(0)) });
});
await applySceneStreamingPlan(sceneStreamingRuntime,
composeSceneStreamingPlan(projectUi.workspace.project, projectUi.workspace.project.scenes[0]!.id, Object.freeze([]), 65535));
let activeSceneRoute: SceneRouteEffect = Object.freeze({
    sceneId: projectUi.workspace.project.scenes[0]!.id,
    outcome: "scene.active",
    objectiveId: "0".repeat(32)
});
const activateAuthoredScene = (sceneId: string, route?: SceneRouteEffect): void => {
    if (worldSceneSession.undoCount > 0)
        throw new Error("Save the current scene before switching");
    const candidate = copyWorkspaceWorldScene(projectUi.workspace, sceneId);
    replaceWorldSceneSessionDocument(worldSceneSession, decodeWorkspaceSceneDocument(candidate.payload));
    activeSceneRoute = route ?? Object.freeze({
        sceneId,
        outcome: "scene.active",
        objectiveId: "0".repeat(32)
    });
    refreshWorldSceneAuthorityUi(worldSceneAuthorityUi, Object.freeze([]));
    refreshMultiSceneUi(multiSceneUi, sceneId);
};
const multiSceneUi = initializeMultiSceneUi(document,
projectUi.workspace, projectUi.workspace.project.scenes[0]!.id, () => generateWorkspaceProjectId(projectUi.workspace, Date.now()), async (sceneId) => {
    if (worldSceneSession.undoCount > 0)
        throw new Error("Save the current scene before switching");
    const plan = composeSceneStreamingPlan(projectUi.workspace.project, sceneId, Object.freeze([]), 65535);
    await applySceneStreamingPlan(sceneStreamingRuntime, plan);
    activateAuthoredScene(sceneId);
});
const gameDocumentAuthoringUi = initializeGameDocumentAuthoringUi(document, projectUi.workspace,
    () => generateWorkspaceProjectId(projectUi.workspace, Date.now()),
    async bytes => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer)));
const backgroundSceneCompileQueue = createBackgroundSceneCompileQueue(4), backgroundSceneCompileButton
= document.querySelector<HTMLButtonElement>("#scene-background-compile")!, backgroundSceneCompileStatus
= document.querySelector<HTMLOutputElement>("#scene-background-compile-status")!;
void executeAdvancedJointStep;
const compileActiveScene = () => {
    const scene = projectUi.workspace.project.scenes.find(value => value.id === activeSceneRoute.sceneId);
    if (scene === undefined) { backgroundSceneCompileStatus.value = "Choose an active Scene first."; return; }
    const source = JSON.stringify(scene.payload), policy = source.match(/"workerBudget"\s*:\s*(\d+)[\s\S]*?"memoryBudgetMb"\s*:\s*(\d+)/u);
    const workerBudget = policy === null ? 1 : Number(policy[1]), memoryBudgetMb = policy === null ? 512 : Number(policy[2]);
    backgroundSceneCompileStatus.value = `Compiling ${scene.name} in the background…`;
    void enqueueBackgroundSceneCompile(backgroundSceneCompileQueue, Object.freeze({ id: `compile.${scene.id.replaceAll("-", "")}`,
        sceneId: scene.id, sceneRevision: projectUi.workspace.project.revision, source, workerBudget, memoryBudgetMb }))
        .then(receipt => { backgroundSceneCompileStatus.value
            = `${scene.name} compiled at revision ${receipt.sceneRevision} · ${receipt.sourceBytes} bytes · ${receipt.tokenCount} tokens.`; })
        .catch(error => { backgroundSceneCompileStatus.value = error instanceof Error ? error.message : "Scene compile failed."; });
};
backgroundSceneCompileButton.addEventListener("click", compileActiveScene);
const defaultAnimationGraphBytes = encodeAnimationStateGraph(Object.freeze({ version: 1 as const, initialState: "idle",
    parameters: Object.freeze({}), states: Object.freeze([Object.freeze({ id: "idle",
            clipId: "00000000000000000000000000000000" })]), transitions: Object.freeze([]) }));
const animationGraphUi = initializeAnimationStateGraphUi(document.body, defaultAnimationGraphBytes, async (bytes) => {
    const definition = (await import("../animation/state-graph-persistence.ts")).decodeAnimationStateGraph(bytes), now = Date.now();
    const existing = copyWorkspaceAnimationStateGraph(projectUi.workspace);
    await commitWorkspaceAnimationStateGraph(projectUi.workspace,
    definition, existing?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
});
const creatorStructuredGameUi = initializeCreatorStructuredGameUi(document);
gameDataCoordinator = await createGameDataCoordinator(projectUi.workspace);
const dataEffectAuthority = createGameDataEffectAuthority(gameDataCoordinator);
const dataEffectPreparer = Object.freeze((commands: Parameters<typeof prepareDataEffectLane>[1]) => prepareDataEffectLane(dataEffectAuthority, commands));
void dataEffectPreparer;
const worldSpawnEffectPreparer
= Object.freeze((commands: Parameters<typeof prepareWorldSpawnEffectLane>[1]) => prepareWorldSpawnEffectLane(worldSceneSession, commands));
void worldSpawnEffectPreparer;
gameDataUi = initializeGameDataUi(document, gameDataCoordinator);
gameTriggerCoordinator = createGameTriggerCoordinator(gameDataCoordinator, projectUi.workspace);
const objectiveEventEffectAuthority = createObjectiveEventEffectAuthority(gameTriggerCoordinator), reversibleActionEffectAuthority
= createReversibleActionEffectAuthority(), routedActionEffectAuthority = createRoutedActionEffectAuthority(Object.freeze({
    "objective.set": eraseTypedActionEffectAuthority(objectiveEventEffectAuthority),
    "vfx.emit": eraseTypedActionEffectAuthority(reversibleActionEffectAuthority),
    "ai.command": eraseTypedActionEffectAuthority(reversibleActionEffectAuthority),
    "checkpoint.capture": eraseTypedActionEffectAuthority(reversibleActionEffectAuthority),
    "cinematic.play": eraseTypedActionEffectAuthority(reversibleActionEffectAuthority)
})), objectiveEffectPreparer
= Object.freeze((commands: Parameters<typeof prepareTypedActionEffectLane>[1]) => prepareTypedActionEffectLane(routedActionEffectAuthority, commands));
void objectiveEffectPreparer;
triggerObjectiveUi = initializeTriggerObjectiveUi(document, gameTriggerCoordinator);
gameAiCoordinator = createGameAiCoordinator();
gameAiUi = initializeGameAiUi(document, gameAiCoordinator);
gamePhysicsCoordinator = createGamePhysicsCoordinator();
gamePhysicsUi = initializeGamePhysicsUi(document, gamePhysicsCoordinator);
gameFlowUi = initializeGameFlowUi(document, gameFlowInbox, gameFlowRoutes, (receipt) => {
    if (receipt.action === "scene")
        throw new Error("the requested project scene has no loaded asset resolver");
    const token = readSceneFlowState(sceneFlowState), merged = new Map(token.flags.map(flag => [flag.id, flag.value]));
    for (const flag of receipt.flags)
        merged.set(flag.id, flag.value);
    commitSceneFlowFlags(sceneFlowState, token.generation, Object.freeze([...merged].sort((left, right) => left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0)
        .map(([flagId, value]) => Object.freeze({ id: flagId, value }))));
});
const gameFlowRouteStorageKey = () => `axiom.flow-routes.${projectUi.workspace.project.projectId}`;
const decodeStoredGameFlowRoutes = (text: string | null): readonly Readonly<GameFlowRouteDefinition>[] | null => {
    try {
        const value = JSON.parse(text ?? "null") as unknown;
        if (!Array.isArray(value))
            return null;
        return Object.freeze(value.map(raw => {
            const route = raw as GameFlowRouteDefinition;
            return Object.freeze({ ...route, flags: Object.freeze([...route.flags].map(flag => Object.freeze({ ...flag }))) });
        }));
    }
    catch {
        return null;
    }
};
const storedGameFlowRoutes = decodeStoredGameFlowRoutes(localStorage.getItem(gameFlowRouteStorageKey()));
if (storedGameFlowRoutes !== null)
    replaceGameFlowRouteCatalog(gameFlowRoutes, storedGameFlowRoutes);
const gameFlowRouteEditorUi = initializeGameFlowRouteEditorUi(document.querySelector<HTMLElement>("#game-flow-route-editor-root")!,
gameFlowRoutes, () => Object.freeze(projectUi.workspace.project.scenes.map(scene => scene.id).sort()), async (definitions, saveSlot) => {
    localStorage.setItem(gameFlowRouteStorageKey(), JSON.stringify(definitions));
    if (saveSlot !== null) {
        await saveProfileSlot(saveProfileAuthority, saveSlot, Object.freeze({ schemaVersion: 1,
            data: readDataAuthoringSnapshot(dataAuthoringUi) }), Date.now());
        refreshSaveProfileUi(saveProfileUi);
    }
});
setGameDataUiChangePublisher(gameDataUi, (stat, value) => {
    publishGameTriggerStatChange(gameTriggerCoordinator!, stat, value);
    const drained = drainGameTriggerCoordinatorIntents(gameTriggerCoordinator!);
    if (drained.intents.length > 0)
        stageGameFlowIntents(gameFlowInbox, drained.intents);
    refreshGameFlowUi(gameFlowUi!);
    refreshTriggerObjectiveUi(triggerObjectiveUi!);
});
setProjectUiSavePublisher(projectUi, async () => {
    const now = Date.now();
    const migratedScene = await migrateWorldSceneDocumentV1(projectUi.workspace.projectId, componentSchemaRegistry,
    readWorldSceneSessionDocument(worldSceneSession), async bytes => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer)));
    const sceneBytes
    = encodeWorldSceneAuthorityV2(componentSchemaRegistry, migratedScene.authority), scenePayload = decodeCanonicalProjectValue(sceneBytes,
    { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 });
    await commitWorkspaceWorldScene(projectUi
        .workspace, projectUi.workspace.project.scenes[0]!.id, scenePayload, generateWorkspaceProjectId(projectUi.workspace, now));
    await persistGameDataCoordinator(gameDataCoordinator!, now);
    await persistGameTriggerCoordinator(gameTriggerCoordinator!, now);
    const existingAuthored = copyWorkspaceAuthoredAuthorities(projectUi.workspace);
    await commitWorkspaceAuthoredAuthorities(projectUi
        .workspace, readDataAuthoringSnapshot(dataAuthoringUi), readEventAuthoringNodes(eventAuthoringUi),
        existingAuthored?.dataEntryId ?? generateWorkspaceProjectId(projectUi.workspace, now), existingAuthored?.eventEntryId
        ?? generateWorkspaceProjectId(projectUi.workspace, now + 1), generateWorkspaceProjectId(projectUi.workspace, now + 2));
    const eventRuntime = copyWorkspaceEventNodeRuntime(projectUi.workspace);
    await commitWorkspaceEventNodeRuntime(projectUi.workspace, readEventRuntimeRowRecords(eventRuntimeRowUi),
    eventRuntime?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 40), generateWorkspaceProjectId(projectUi.workspace, now + 41));
    const dataSnapshot = readDataAuthoringSnapshot(dataAuthoringUi), narrative = copyWorkspaceAuthoredNarrative(projectUi.workspace);
    await commitWorkspaceAuthoredNarrative(projectUi.workspace, Object.freeze({ nodes: readNarrativeAuthoringNodes(narrativeAuthoringUi),
        eventNodeIds: Object.freeze(readEventAuthoringNodes(eventAuthoringUi).map(value => value.id).sort()),
        dataDefinitionIds: Object.freeze(dataSnapshot.definitions.map(value => value.id).sort()),
        dataOwnerIds: Object.freeze(dataSnapshot.owners.map(value => value.id).sort()) }),
        narrative?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 3), generateWorkspaceProjectId(projectUi.workspace, now + 4));
    const detailNodes = readNarrativeAuthoringNodes(narrativeAuthoringUi),
    details = copyWorkspaceNarrativeDetails(projectUi.workspace, Object.freeze(detailNodes.map(node => node.id).sort()));
    await commitWorkspaceNarrativeDetails(projectUi
        .workspace, readNarrativeAuthoringDetails(narrativeAuthoringUi), Object.freeze(detailNodes.map(node => node.id)
        .sort()), details?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 42), generateWorkspaceProjectId(projectUi.workspace, now + 43));
    const assetMetadata = copyWorkspaceAssetEditorMetadata(projectUi.workspace);
    await commitWorkspaceAssetEditorMetadata(projectUi.workspace, copyAssetLibraryMetadata(assetLibraryUi),
    assetMetadata?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 30), generateWorkspaceProjectId(projectUi.workspace, now + 31));
    const supplemental = copyWorkspaceAssetSupplementalMetadata(projectUi.workspace);
    await commitWorkspaceAssetSupplementalMetadata(projectUi.workspace, copyAssetLibrarySupplementalMetadata(assetLibraryUi),
    supplemental?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 52), generateWorkspaceProjectId(projectUi.workspace, now + 53));
    const advancedAssets = copyWorkspaceAdvancedAssetRecipes(projectUi.workspace), advancedValues = copyAdvancedAssetRecipesUi(advancedAssetRecipesUi);
    if (advancedValues.length > 0 || advancedAssets !== null) await commitWorkspaceAdvancedAssetRecipes(projectUi.workspace, advancedValues,
    advancedAssets?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 54), generateWorkspaceProjectId(projectUi.workspace, now + 55));
    const smartCollections = copyWorkspaceAssetSmartCollections(projectUi.workspace);
    await commitWorkspaceAssetSmartCollections(projectUi.workspace, copyAssetLibrarySmartCollections(assetLibraryUi),
    smartCollections?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 48), generateWorkspaceProjectId(projectUi.workspace, now + 49));
    const validationEvidence = copyWorkspaceAssetValidationEvidence(projectUi.workspace);
    await commitWorkspaceAssetValidationEvidence(projectUi
        .workspace, copyAssetLibraryValidationEvidence(assetLibraryUi), validationEvidence?.entryId
        ?? generateWorkspaceProjectId(projectUi.workspace, now + 50), generateWorkspaceProjectId(projectUi.workspace, now + 51));
    const cacheEntry = copyWorkspaceAssetDerivedCache(projectUi.workspace);
    await commitWorkspaceAssetDerivedCache(projectUi.workspace, encodeAssetLibraryDerivedCache(assetLibraryUi),
    cacheEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 44), generateWorkspaceProjectId(projectUi.workspace, now + 45));
    const operationEntry = copyWorkspaceAssetOperations(projectUi.workspace);
    await commitWorkspaceAssetOperations(projectUi.workspace, encodeAssetLibraryOperations(assetLibraryUi),
    operationEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 46), generateWorkspaceProjectId(projectUi.workspace, now + 47));
    const derived = copyWorkspaceDerivedValues(projectUi.workspace);
    await commitWorkspaceDerivedValues(projectUi.workspace, readDerivedValueEditorDefinitions(derivedValueEditorUi),
    derived?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 5), generateWorkspaceProjectId(projectUi.workspace, now + 6));
    const tableEntry = copyWorkspaceDataTable(projectUi.workspace);
    if (tableEntry !== null)
        destroyDataTable(tableEntry.table);
    await commitWorkspaceDataTable(projectUi.workspace, dataTable,
    tableEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 7), generateWorkspaceProjectId(projectUi.workspace, now + 8));
    const schemaEntry = copyWorkspaceGenericSchema(projectUi.workspace);
    await commitWorkspaceGenericSchema(projectUi.workspace, readGenericSchemaEditorDefinition(genericSchemaEditorUi),
    schemaEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 9), generateWorkspaceProjectId(projectUi.workspace, now + 10));
    const scopeEntry = copyWorkspaceDeclaredScopes(projectUi.workspace);
    await commitWorkspaceDeclaredScopes(projectUi.workspace, readDeclaredScopeEditorDefinitions(declaredScopeEditorUi),
    scopeEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 11), generateWorkspaceProjectId(projectUi.workspace, now + 12));
    const environmentEntry = copyWorkspaceEnvironmentProfile(projectUi.workspace);
    await commitWorkspaceEnvironmentProfile(projectUi.workspace, readEnvironmentProfileUiDefinition(environmentProfileUi),
    environmentEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 13), generateWorkspaceProjectId(projectUi.workspace, now + 14));
    const lightEntry = copyWorkspaceSceneLights(projectUi.workspace);
    await commitWorkspaceSceneLights(projectUi.workspace, readSceneLightUiDefinitions(sceneLightUi),
    lightEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 15), generateWorkspaceProjectId(projectUi.workspace, now + 16));
    const localizationEntry = copyWorkspaceLocalizationCatalog(projectUi.workspace);
    await commitWorkspaceLocalizationCatalog(projectUi
        .workspace, readLocalizationCatalogEditorDefinition(localizationCatalogEditorUi), localizationEntry?.entryId
        ?? generateWorkspaceProjectId(projectUi.workspace, now + 17), generateWorkspaceProjectId(projectUi.workspace, now + 18));
    const captionEntry = copyWorkspaceLocalizedCaptions(projectUi.workspace);
    await commitWorkspaceLocalizedCaptions(projectUi.workspace, readLocalizedCaptionEditorCues(localizedCaptionEditorUi),
    captionEntry?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now + 19), generateWorkspaceProjectId(projectUi.workspace, now + 20));
});
const assetDigest = Object.freeze(async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
let assetImportManager = await createProjectAssetImportManager(projectUi
    .workspace, 128, 1024, 129, 536870912, assetDigest, async (bytes) => { validateGlbAssetBytes(bytes); });
const assetOverrideUi = initializeAssetOverrideUi(document, assetDigest);
if (scene.skins.length > 0 && scene.animations.length > 0)
    await bindAssetOverrideScene(assetOverrideUi, scene, "bfc07ea4def2158201609c66121eb078", 0);
else
    clearAssetOverrideScene(assetOverrideUi, "Selected asset has no editable animated rig.");
const createOverrideJointNodes = (asset: DecodedGltfScene): Uint32Array<ArrayBufferLike> => {
    if (asset.skins.length === 0 || asset.animations.length === 0)
        return new Uint32Array(0);
    const binding = createSceneSkeletonBinding(asset, 0);
    try {
        return copySceneSkeletonNodeIndices(binding, new Uint32Array(binding.jointCount));
    }
    finally {
        destroySceneSkeletonBinding(binding);
    }
};
let overrideJointNodes: Uint32Array<ArrayBufferLike> = createOverrideJointNodes(scene);
let activeOverrideAssetId = "bfc07ea4def2158201609c66121eb078";
const publishAssetOverrideSnapshot = (snapshot: RigAnimationOverrideSnapshot | null): void => {
    configureSceneAnimationOverride(engine, snapshot, snapshot === null ? undefined : overrideJointNodes);
    if (engine.animationPlayer !== null) {
        const normalized = engine.animationTime % engine.animationPlayer.duration / engine.animationPlayer.duration;
        seekSceneAnimation(engine, normalized);
    }
};
setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
setAssetRigProfilePublisher(assetOverrideUi, async (bytes, displayName) => {
    const identity = new Uint8Array(16);
    crypto.getRandomValues(identity);
    const assetId = Array.from(identity, value => value.toString(16).padStart(2, "0")).join("");
    const recipeBytes = new Uint8Array(await assetDigest(new TextEncoder().encode("AXRIG1-profile-v1")));
    const recipeHash = Array.from(recipeBytes, value => value.toString(16).padStart(2, "0")).join("");
    const nowMs = Date.now(), projectAssetId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    const commandId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    const request = Object.freeze({ assetId, displayName: displayName.slice(0, 128), kind: "animation" as const,
        recipeHash, dependencyIds: Object.freeze([]) });
    await coordinateAssetProjectImport(assetImportManager, projectUi.workspace,
    assetImportManager.generation, request, bytes, "application/vnd.axiom.rig+json", projectAssetId, commandId, assetDigest, async (candidate) => {
        const profile = decodeRigProfile(candidate);
        destroyRigProfile(profile);
    });
});
const physicsAssetUi = initializePhysicsAssetUi(document);
setPhysicsAssetPublisher(physicsAssetUi, async (bytes, displayName) => {
    const identity = new Uint8Array(16);
    crypto.getRandomValues(identity);
    const assetId = Array.from(identity, value => value.toString(16).padStart(2, "0")).join("");
    const recipeBytes = new Uint8Array(await assetDigest(new TextEncoder().encode("AXPHYS1-document-v1")));
    const recipeHash = Array.from(recipeBytes, value => value.toString(16).padStart(2, "0")).join("");
    const nowMs = Date.now(), projectAssetId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    const commandId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    const request = Object.freeze({ assetId, displayName: displayName.slice(0, 128), kind: "scene" as const,
        recipeHash, dependencyIds: Object.freeze([]) });
    await coordinateAssetProjectImport(assetImportManager, projectUi.workspace, assetImportManager.generation, request,
    bytes, "application/vnd.axiom.physics+json", projectAssetId, commandId, assetDigest, async (candidate) => { decodePhysicsAsset(candidate); });
});
const indoorGeneratorIntegration = initializeIndoorGeneratorIntegration(document, projectUi.workspace, async (generated, sceneId) => {
    const transitionToken = readSceneFlowState(sceneFlowState), previousAsset = engine.asset;
    const previousAssetId = activeOverrideAssetId, previousMapping = overrideJointNodes;
    let replacement: typeof engine | null = null, overrideChanged = false, published = false;
    setAssetOverridePublisher(assetOverrideUi, null);
    try {
        replacement = createSceneEngine(canvas, diagnostics, generated, timeline, timeOutput, sceneId.replaceAll("-", ""));
        applyWeather(replacement);
        applyVisualQuality(replacement);
        clearAssetOverrideScene(assetOverrideUi, "Generated scenes have no editable animated rig.");
        overrideChanged = true;
        engine = commitSceneFlowEngineReplacement(sceneFlowState,
        transitionToken.generation, sceneId, transitionToken.flags, engine, replacement, performance.now()).engine;
        replacement = null;
        published = true;
        overrideJointNodes = new Uint32Array(0);
        activeOverrideAssetId = sceneId;
        setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        replaceEditorShellScene(editorShell, generated);
        syncClipUi(generated);
        (globalThis as typeof globalThis & {
            axiomEngine: typeof engine;
        }).axiomEngine = engine;
    }
    catch (error) {
        if (replacement !== null)
            destroySceneEngine(replacement);
        if (!published) {
            if (overrideChanged) {
                if (previousAsset.skins.length > 0 && previousAsset.animations.length > 0)
                    await bindAssetOverrideScene(assetOverrideUi, previousAsset, previousAssetId, 0);
                else
                    clearAssetOverrideScene(assetOverrideUi, "Selected asset has no editable animated rig.");
            }
            overrideJointNodes = previousMapping;
            activeOverrideAssetId = previousAssetId;
            setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        }
        throw error;
    }
}, async () => {
    const assetId = assetLibraryUi.selectedAssetId;
    if (assetId.length === 0)
        return null;
    const record = readAssetImportSnapshot(assetImportManager).records.find(candidate => candidate.assetId === assetId);
    if (record === undefined)
        throw new Error("selected prefab asset is unavailable");
    const bytes = copyImportedAssetSource(assetImportManager, assetId);
    const file = new File([bytes.slice().buffer as ArrayBuffer], `${record.displayName}.glb`, { type: "model/gltf-binary" });
    const selectedScene = await loadGlbFile(file);
    return Object.freeze({ sourceKey: assetId, displayName: record.displayName, scene: selectedScene });
});
const indoorEditApply = document.querySelector<HTMLButtonElement>("#indoor-edit-apply")!;
const indoorEditClicked = (): void => {
    const value = (id: string) => document.querySelector<HTMLInputElement>(id)!.valueAsNumber;
    void translateIndoorGeneratorRoom(indoorGeneratorIntegration,
    value("#indoor-edit-room"), Object.freeze([value("#indoor-edit-x"), value("#indoor-edit-y"), value("#indoor-edit-z")])).catch(error => {
        document.querySelector<HTMLOutputElement>("#indoor-generator-status")!.textContent = error instanceof Error
            ? `Room edit failed: ${error.message}` : "Room edit failed";
    });
};
indoorEditApply.addEventListener("click", indoorEditClicked);
const outdoorTerrainIntegration: OutdoorTerrainIntegration = initializeOutdoorTerrainIntegration(document, async (product) => {
    const generated = product.scene;
    if (generated === null)
        throw new Error("terrain preview product is closed");
    const transitionToken
    = readSceneFlowState(sceneFlowState), previousAsset = engine.asset, previousAssetId = activeOverrideAssetId, previousMapping = overrideJointNodes;
    let replacement: typeof engine | null = null, overrideChanged = false, published = false;
    setAssetOverridePublisher(assetOverrideUi, null);
    try {
        replacement = createSceneEngine(canvas, diagnostics, generated, timeline, timeOutput, transitionToken.sceneId.replaceAll("-", ""));
        applyWeather(replacement);
        applyVisualQuality(replacement);
        clearAssetOverrideScene(assetOverrideUi, "Outdoor terrain has no editable animated rig.");
        overrideChanged = true;
        engine = commitSceneFlowEngineReplacement(sceneFlowState,
        transitionToken.generation, transitionToken.sceneId, transitionToken.flags, engine, replacement, performance.now()).engine;
        replacement = null;
        published = true;
        overrideJointNodes = new Uint32Array(0);
        activeOverrideAssetId = transitionToken.sceneId.replaceAll("-", "");
        setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        replaceEditorShellScene(editorShell, generated);
        syncClipUi(generated);
        (globalThis as typeof globalThis & {
            axiomEngine: typeof engine;
        }).axiomEngine = engine;
    }
    catch (error) {
        if (replacement !== null)
            destroySceneEngine(replacement);
        if (!published) {
            if (overrideChanged) {
                if (previousAsset.skins.length > 0
                    && previousAsset.animations.length > 0)
                    await bindAssetOverrideScene(assetOverrideUi, previousAsset, previousAssetId, 0);
                else
                    clearAssetOverrideScene(assetOverrideUi, "Selected asset has no editable animated rig.");
            }
            overrideJointNodes = previousMapping;
            activeOverrideAssetId = previousAssetId;
            setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        }
        throw error;
    }
});
setProjectUiChangePublisher(projectUi, async () => {
    const transitionToken = readSceneFlowState(sceneFlowState), previousAsset = engine.asset;
    const previousAssetId = activeOverrideAssetId, previousMapping = overrideJointNodes;
    let replacement: typeof engine | null = null;
    let candidateManager: typeof assetImportManager | null = null;
    let candidateWorldDocument: WorldSceneDocument | null = null;
    let candidateWorldProjection: typeof worldRuntimeProjection | null = null;
    let engineAttempted = false, overrideChanged = false, published = false;
    setAssetOverridePublisher(assetOverrideUi, null);
    try {
        const projectScene = projectUi.workspace.project.scenes[0]!, sceneEntry = projectScene.kind === "axiom.scene-document"
            ? copyWorkspaceWorldScene(projectUi.workspace, projectScene.id) : null;
        candidateWorldDocument = sceneEntry !== null ? decodeWorkspaceSceneDocument(sceneEntry.payload)
            : validateWorldSceneDocument(componentSchemaRegistry, Object.freeze({ sceneId: projectScene.id, revision: 0, entities: Object.freeze([]) }));
        candidateWorldProjection = compileWorldRuntimeProjection(candidateWorldDocument);
        const authored = copyWorkspaceAuthoredAuthorities(projectUi.workspace);
        const animationAsset = copyWorkspaceAnimationAsset(projectUi.workspace);
        if (animationAsset !== null)
            replaceAnimationAssetEditorDefinition(animationAssetEditorUi, animationAsset.asset);
        const mediaAssets = copyWorkspaceAuthoredMediaAssets(projectUi.workspace);
        if (mediaAssets !== null)
            replaceAuthoredMediaAssets(authoredMediaAssetUi, mediaAssets.assets);
        replaceDataAuthoringSnapshot(dataAuthoringUi, authored?.data ?? defaultAuthoredData);
        replaceEventAuthoringNodes(eventAuthoringUi, authored?.events ?? defaultAuthoredEvents);
        const runtimeAuthority = copyWorkspaceEventNodeRuntime(projectUi.workspace);
        replaceEventRuntimeRowNodes(eventRuntimeRowUi, authored?.events ?? defaultAuthoredEvents, runtimeAuthority?.records);
        const narrative = copyWorkspaceAuthoredNarrative(projectUi.workspace);
        replaceNarrativeAuthoringNodes(narrativeAuthoringUi, narrative?.narrative.nodes ?? defaultNarrativeNodes);
        const narrativeNodes = readNarrativeAuthoringNodes(narrativeAuthoringUi),
        narrativeDetails = copyWorkspaceNarrativeDetails(projectUi.workspace, Object.freeze(narrativeNodes.map(node => node.id).sort()));
        if (narrativeDetails !== null)
            replaceNarrativeAuthoringDetails(narrativeAuthoringUi, narrativeDetails.records);
        const derived = copyWorkspaceDerivedValues(projectUi.workspace);
        replaceDerivedValueEditorDefinitions(derivedValueEditorUi, derived?.definitions ?? defaultDerivedValues);
        const tableEntry = copyWorkspaceDataTable(projectUi.workspace), nextTable = tableEntry?.table ?? createDefaultDataTable();
        destroyDataTableEditorUi(dataTableEditorUi);
        destroyDataTable(dataTable);
        dataTable = nextTable;
        dataTableEditorUi = initializeDataTableEditorUi(document.querySelector<HTMLElement>("#data-table-editor-root")!, dataTable,
            Object.freeze({ options: (kind: string) => Object.freeze((kind === "asset" ? projectUi.workspace.project.assets
                : kind === "scene" ? projectUi.workspace.project.scenes : kind === "data" ? projectUi.workspace.project.data : [])
                .map(value => Object.freeze({ id: value.id, label: value.name }))) }));
        const schemaEntry = copyWorkspaceGenericSchema(projectUi.workspace);
        replaceGenericSchemaEditorDefinition(genericSchemaEditorUi, schemaEntry?.definition ?? defaultGenericSchema);
        const scopeEntry = copyWorkspaceDeclaredScopes(projectUi.workspace);
        replaceDeclaredScopeEditorDefinitions(declaredScopeEditorUi, scopeEntry?.definitions ?? defaultDeclaredScopes);
        const environmentEntry = copyWorkspaceEnvironmentProfile(projectUi.workspace);
        replaceEnvironmentProfileUiDefinition(environmentProfileUi, environmentEntry?.definition ?? defaultEnvironmentProfile);
        const terrainEntry = copyWorkspaceProceduralTerrain(projectUi.workspace);
        if (terrainEntry !== null) {
            replaceTerrainBrushGraphs(terrainBrushUi, terrainEntry.terrain, terrainEntry.biome);
            replaceOutdoorTerrainBiomeGraph(outdoorTerrainIntegration, terrainEntry.biome);
        }
        const terrainDocument = copyWorkspaceTerrainDocument(projectUi.workspace);
        if (terrainDocument !== null)
            replaceTerrainDocument(terrainDocumentUi, terrainDocument.document);
        const lightEntry = copyWorkspaceSceneLights(projectUi.workspace), definitions = lightEntry?.definitions ?? Object.freeze([]);
        replaceSceneLightUiDefinitions(sceneLightUi, definitions);
        const localizationEntry = copyWorkspaceLocalizationCatalog(projectUi.workspace);
        replaceLocalizationCatalogEditorDefinition(localizationCatalogEditorUi, localizationEntry?.definition ?? defaultLocalizationCatalog);
        const captionEntry = copyWorkspaceLocalizedCaptions(projectUi.workspace);
        replaceLocalizedCaptionEditorCues(localizedCaptionEditorUi, captionEntry?.cues ?? defaultLocalizedCaptions);
        replaceLocalizedCaptionEditorCatalog(localizedCaptionEditorUi, localizationEntry?.definition ?? defaultLocalizationCatalog);
        refreshDataSafetyDiagnosticsUi(dataSafetyDiagnosticsUi);
        const animationGraph = copyWorkspaceAnimationStateGraph(projectUi.workspace);
        replaceAnimationStateGraphUiDraft(animationGraphUi,
        animationGraph === null ? defaultAnimationGraphBytes : encodeAnimationStateGraph(animationGraph.definition));
        await replaceGameDataCoordinatorProject(gameDataCoordinator!, projectUi.workspace);
        resetGameTriggerCoordinatorProject(gameTriggerCoordinator!, projectUi.workspace);
        resetGameAiCoordinatorProject(gameAiCoordinator!);
        resetGamePhysicsCoordinatorProject(gamePhysicsCoordinator!);
        resetGameFlowInbox(gameFlowInbox);
        resetOutdoorTerrain(outdoorTerrainIntegration);
        refreshGameDataUi(gameDataUi!);
        refreshTriggerObjectiveUi(triggerObjectiveUi!);
        refreshGameAiUi(gameAiUi!);
        refreshGamePhysicsUi(gamePhysicsUi!);
        refreshGameFlowUi(gameFlowUi!);
        candidateManager = await createProjectAssetImportManager(projectUi
            .workspace, 128, 1024, 129, 536870912, assetDigest, async (bytes) => { validateGlbAssetBytes(bytes); });
        const defaultScene = createReferenceGridScene();
        engineAttempted = true;
        replacement = createSceneEngine(canvas, diagnostics, defaultScene, timeline, timeOutput, "bfc07ea4def2158201609c66121eb078");
        applyWeather(replacement);
        applyVisualQuality(replacement);
        const candidateMapping = new Uint32Array(0);
        clearAssetOverrideScene(assetOverrideUi, "Empty scene has no loaded model or editable rig.");
        overrideChanged = true;
        const targetSceneId = projectUi.workspace.project.scenes[0]!.id;
        engine = commitSceneFlowEngineReplacement(sceneFlowState,
        transitionToken.generation, targetSceneId, Object.freeze([]), engine, replacement, performance.now()).engine;
        replacement = null;
        published = true;
        replaceWorldSceneSessionDocument(worldSceneSession, candidateWorldDocument);
        const priorWorldProjection = worldRuntimeProjection;
        worldRuntimeProjection = candidateWorldProjection;
        candidateWorldProjection = null;
        destroyWorldRuntimeProjection(priorWorldProjection);
        overrideJointNodes = candidateMapping;
        activeOverrideAssetId = "bfc07ea4def2158201609c66121eb078";
        const priorManager = replaceAssetLibraryImportManager(assetLibraryUi, candidateManager);
        replaceAssetLibraryMetadata(assetLibraryUi, copyWorkspaceAssetEditorMetadata(projectUi.workspace)?.values ?? Object.freeze([]));
        replaceAssetLibrarySupplementalMetadata(assetLibraryUi,
        copyWorkspaceAssetSupplementalMetadata(projectUi.workspace)?.values ?? Object.freeze([]));
        replaceAdvancedAssetRecipesUi(advancedAssetRecipesUi,
        copyWorkspaceAdvancedAssetRecipes(projectUi.workspace)?.values ?? Object.freeze([]));
        replaceAssetLibrarySmartCollections(assetLibraryUi, copyWorkspaceAssetSmartCollections(projectUi.workspace)?.snapshot
            ?? Object.freeze({ revision: 0, collections: Object.freeze([]) }));
        const restoredValidation = copyWorkspaceAssetValidationEvidence(projectUi.workspace);
        if (restoredValidation !== null)
            replaceAssetLibraryValidationEvidence(assetLibraryUi, encodeAssetValidationEvidence(restoredValidation.snapshot));
        const restoredCache = copyWorkspaceAssetDerivedCache(projectUi.workspace);
        if (restoredCache !== null)
            replaceAssetLibraryDerivedCache(assetLibraryUi, restoredCache.bytes);
        const restoredOperations = copyWorkspaceAssetOperations(projectUi.workspace);
        if (restoredOperations !== null)
            replaceAssetLibraryOperations(assetLibraryUi, restoredOperations.bytes);
        assetImportManager = candidateManager;
        candidateManager = null;
        destroyAssetImportManager(priorManager);
        clearIndoorGeneratorPreview(indoorGeneratorIntegration);
        setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        replaceEditorShellScene(editorShell, defaultScene);
        syncClipUi(defaultScene);
        replaceTypedDataBindingEditorDefinitions(typedDataBindingEditorUi, loadTypedDataBindingDefinitions());
        restoreEquipmentLoadout();
        (globalThis as typeof globalThis & {
            axiomEngine: typeof engine;
        }).axiomEngine = engine;
        commitFrontendHubProjectRoute(frontendHub);
    }
    catch (error) {
        if (candidateWorldProjection !== null)
            destroyWorldRuntimeProjection(candidateWorldProjection);
        if (candidateManager !== null)
            destroyAssetImportManager(candidateManager);
        if (replacement !== null)
            destroySceneEngine(replacement);
        if (!published) {
            if (overrideChanged) {
                if (previousAsset.skins.length > 0 && previousAsset.animations.length > 0)
                    await bindAssetOverrideScene(assetOverrideUi, previousAsset, previousAssetId, 0);
                else
                    clearAssetOverrideScene(assetOverrideUi, "Selected asset has no editable animated rig.");
            }
            overrideJointNodes = previousMapping;
            activeOverrideAssetId = previousAssetId;
            setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        }
        throw error;
    }
});
let assetLibraryUi: AssetLibraryUi;
assetLibraryUi = initializeAssetLibraryUi(document, assetImportManager, () => {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}, assetDigest, async (bytes, name, assetId) => {
    const thumbnailStarted = performance.now();
    const transitionToken = readSceneFlowState(sceneFlowState);
    const previousAsset = engine.asset, previousAssetId = activeOverrideAssetId, previousMapping = overrideJointNodes;
    let loaded: DecodedGltfScene | null = null, replacement: typeof engine | null = null;
    let engineAttempted = false, overrideChanged = false, published = false;
    setAssetOverridePublisher(assetOverrideUi, null);
    try {
        const file = new File([bytes.slice().buffer as ArrayBuffer], `${name}.glb`, { type: "model/gltf-binary" });
        loaded = await loadGlbFile(file);
        const imported = createEdgeCollapsedSceneLod(loaded, .6, 4, .98, .08, .015, .25);
        engineAttempted = true;
        replacement = createSceneEngine(canvas, diagnostics, imported, timeline, timeOutput, assetId);
        const sphere = writeEnclosingWorldSphere(new Float64Array(4),
        replacement.centers, replacement.radii, replacement.radii.length), fit = writePerspectiveSphereFit(new Float64Array(6),
        sphere, replacement.verticalFov, Math.max(.1, canvas.clientWidth / Math.max(1, canvas.clientHeight)), 1.15);
        setSceneOrbitCamera(replacement, .55, .14, fit[3]!, fit[0]!, fit[1]!, fit[2]!);
        applyWeather(replacement);
        applyVisualQuality(replacement);
        let candidateMapping: Uint32Array<ArrayBufferLike> = new Uint32Array(0);
        if (imported.skins.length > 0 && imported.animations.length > 0) {
            candidateMapping = createOverrideJointNodes(imported);
            await bindAssetOverrideScene(assetOverrideUi, imported, assetId, 0);
            overrideChanged = true;
            configureSceneAnimationOverride(replacement, readAssetOverrideSnapshot(assetOverrideUi), candidateMapping);
            seekSceneAnimation(replacement, 0);
        }
        else
            clearAssetOverrideScene(assetOverrideUi, "Selected asset has no editable animated rig.");
        overrideChanged = true;
        engine = commitSceneFlowEngineReplacement(sceneFlowState,
        transitionToken.generation, transitionToken.sceneId, transitionToken.flags, engine, replacement, performance.now()).engine;
        replacement = null;
        published = true;
        overrideJointNodes = candidateMapping;
        activeOverrideAssetId = assetId;
        clearIndoorGeneratorPreview(indoorGeneratorIntegration);
        setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        replaceEditorShellScene(editorShell, imported);
        syncClipUi(imported);
        (globalThis as typeof globalThis & {
            axiomEngine: typeof engine;
        }).axiomEngine = engine;
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        try {
            const plan = createViewportThumbnailReadPlan(engine.gl.drawingBufferWidth, engine.gl.drawingBufferHeight, 512);
            const pixels = new Uint8Array(plan.byteLength);
            engine.gl.readPixels(plan.x, plan.y, plan.width, plan.height, engine.gl.RGBA, engine.gl.UNSIGNED_BYTE, pixels);
            if (engine.gl.getError() !== engine.gl.NO_ERROR)
                throw new Error("thumbnail framebuffer read failed");
            publishAssetLibraryThumbnail(assetLibraryUi,
            assetId, pixels, plan.width, plan.height, Math.max(0, Math.round((performance.now() - thumbnailStarted) * 1000)));
        }
        catch (_thumbnailFailure) { /* an optional preview cannot revoke committed scene publication */ }
    }
    catch (error) {
        if (replacement !== null)
            destroySceneEngine(replacement);
        if (!published) {
            if (overrideChanged) {
                if (previousAsset.skins.length > 0 && previousAsset.animations.length > 0)
                    await bindAssetOverrideScene(assetOverrideUi, previousAsset, previousAssetId, 0);
                else
                    clearAssetOverrideScene(assetOverrideUi, "Selected asset has no editable animated rig.");
            }
            overrideJointNodes = previousMapping;
            activeOverrideAssetId = previousAssetId;
            setAssetOverridePublisher(assetOverrideUi, publishAssetOverrideSnapshot);
        }
        if (loaded !== null && !engineAttempted)
            for (const image of loaded.decodedImages)
                image.close?.();
        throw error;
    }
}, async (expectedGeneration, request, bytes, validator) => {
    const nowMs = Date.now(), existing = resolveWorkspaceProjectAssetId(projectUi.workspace, request.assetId);
    const projectAssetId = existing ?? generateWorkspaceProjectId(projectUi.workspace, nowMs);
    const commandId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    return coordinateAssetProjectImport(assetImportManager,
    projectUi.workspace, expectedGeneration, request, bytes, "model/gltf-binary", projectAssetId, commandId, assetDigest, validator);
});
const assetSupplementalMetadataUi = initializeAssetSupplementalMetadataUi(document, assetLibraryUi);
const advancedAssetRecipesUi = initializeAdvancedAssetRecipesUi(document);
configureAdvancedAssetRecipesPublisher(advancedAssetRecipesUi, async recipes => {
    const now = Date.now(), existing = copyWorkspaceAdvancedAssetRecipes(projectUi.workspace);
    await commitWorkspaceAdvancedAssetRecipes(projectUi.workspace, recipes,
    existing?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
});
const assetPackageImportUi
= initializeAssetPackageImportUi(document, () => readAssetImportSnapshot(assetImportManager), assetDigest, async (packageBytes, rightsBytes, plan) => {
    const destination = createAssetPackageImportDestinationAdapter(Object.freeze({ manager: assetImportManager,
        workspace: projectUi.workspace, plan, packageBytes, rightsEvidenceBytes: rightsBytes,
        digest: assetDigest, validator: (async (bytes, record) => {
            if (record.kind === "model") {
                validateGlbAssetBytes(bytes);
                return;
            }
            if (record.kind === "image") {
                const texture = decodeBakedTextureArtifact(bytes);
                destroyBakedTexture(texture);
                return;
            }
            if (record.kind === "animation") {
                const profile = decodeRigProfile(bytes);
                destroyRigProfile(profile);
                return;
            }
            if (record.kind === "scene") {
                decodePhysicsAsset(bytes);
                return;
            }
            throw new RangeError(`Asset package kind is not supported by this project: ${record.kind}`);
        }) as AssetImportValidator,
        generateProjectId: () => generateWorkspaceProjectId(projectUi.workspace, Date.now()) }));
    const prepared = await prepareAssetPackageImport(packageBytes, rightsBytes, plan, destination, assetDigest);
    await commitAssetPackageImport(prepared);
    replaceAssetLibraryImportManager(assetLibraryUi, assetImportManager);
});
const assetViewerUi = createAssetViewerApplicationSession(document);
setAssetViewerTexturePublisher(assetViewerUi, async (bytes, displayName) => {
    const identity = new Uint8Array(16);
    crypto.getRandomValues(identity);
    const assetId = Array.from(identity, value => value.toString(16).padStart(2, "0")).join("");
    const recipeBytes = new Uint8Array(await assetDigest(new TextEncoder().encode("AXTEXT1-raw-v1")));
    const recipeHash = Array.from(recipeBytes, value => value.toString(16).padStart(2, "0")).join("");
    const nowMs = Date.now(), projectAssetId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    const commandId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    const request = Object.freeze({ assetId, displayName: displayName.slice(0, 128), kind: "image" as const,
        recipeHash, dependencyIds: Object.freeze([]) });
    await coordinateAssetProjectImport(assetImportManager, projectUi.workspace,
    assetImportManager.generation, request, bytes, "application/vnd.axiom.texture", projectAssetId, commandId, assetDigest, async (candidate) => {
        const texture = decodeBakedTextureArtifact(candidate);
        destroyBakedTexture(texture);
    });
});
const frontendHub = createHubApplicationSession(document);
const applicationSessions = createApplicationSessionGroup(Object.freeze([
    Object.freeze({ id: "project-session" as const, close: () => destroyProjectUi(projectUi) }),
    Object.freeze({ id: "asset-viewer" as const, close: () => destroyAssetViewerUi(assetViewerUi) }),
    Object.freeze({ id: "hub" as const, close: () => destroyFrontendHub(frontendHub) })
]));
setFrontendHubAssetViewerPublisher(frontendHub, () => openAssetViewerUi(assetViewerUi));
const hubNewProjectButton = document.querySelector<HTMLButtonElement>("#hub-new-project")!;
const hubSummitRushButton = document.querySelector<HTMLButtonElement>("#hub-summit-rush")!;
let summitRushUi: SummitRushUi | null = null;
const launchSummitRush = async (): Promise<void> => {
    hubSummitRushButton.disabled = true;
    try {
        const response = await fetch("assets/workbench/summit_rush.glb?v=0279ff3e");
        if (!response.ok)
            throw new Error("Summit Rush world is unavailable");
        const bytes = await response.arrayBuffer(), view = new DataView(bytes), jsonLength = view.getUint32(12, true);
        const sourceJson = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLength))) as {
            nodes?: readonly {
                name?: string;
                translation?: readonly number[];
            }[];
        };
        const nodeNames = Object.freeze((sourceJson.nodes ?? []).map(node => node.name ?? ""));
        const loaded = await loadGlbFile(new File([bytes], "summit_rush.glb", { type: "model/gltf-binary" }));
        const replacement = createSceneEngine(canvas, diagnostics, loaded, timeline, timeOutput, "59000000000000000000000000000001");
        setSceneExposure(replacement, .9);
        setSceneAmbientHemisphere(replacement, .38, .46, .56, .08, .11, .15);
        setSceneDirectionalLightIntensity(replacement, 1.05);
        setSceneLightDirection(replacement, -.35, -.8, -.45);
        const summitAspect = Math.max(.1, canvas.clientWidth / Math.max(1, canvas.clientHeight));
        const summitCameraRadius = Math.min(5.5, 3.3 * Math.max(1, .9 / summitAspect));
        setSceneDistanceFog(replacement, .0007, .44, .61, .72);
        setSceneOrbitCamera(replacement, Math.PI + .7, .18, summitCameraRadius, 0, 118.78, -3);
        const clip = (name: string): number => loaded.animations.findIndex(animation => animation.name === name);
        const idleClip = Math.max(0, clip("SnowboardIdle"));
        if (loaded.animations.length > 0) {
            selectSceneAnimationClip(replacement, idleClip);
            setSceneAnimationPaused(replacement, true);
        }
        const token = readSceneFlowState(sceneFlowState);
        engine = commitSceneFlowEngineReplacement(sceneFlowState, token.generation, token.sceneId, token.flags, engine, replacement, performance.now()).engine;
        (globalThis as typeof globalThis & {
            axiomEngine: typeof engine;
        }).axiomEngine = engine;
        const rider = nodeNames.findIndex(name => name === "Summit_Rider");
        const riderShadow = nodeNames.findIndex(name => name === "Rider_Shadow");
        const trails = nodeNames.map((name, index) => ({ name, index }))
            .filter(node => node.name.startsWith("Trail_")).sort((a, b) => a.index - b.index), rims = nodeNames.map((name, index) => ({ name, index }))
            .filter(node => node.name.startsWith("Rim_")).sort((a, b) => a.index - b.index);
        const limbNames = ["Rider_Arm", "Rider_Arm.001", "Rider_Leg", "Rider_Leg.001"], limbs = limbNames.map(name => {
            const index = nodeNames.findIndex(candidate => candidate === name), translation = sourceJson.nodes?.[index]?.translation ?? [0, 0, 0];
            return { index, translation };
        });
        const rigidPoseNames = ["Rider_Torso_Pivot", "Rider_Shoulder_L_Pivot", "Rider_Shoulder_R_Pivot"];
        const rigidPose = rigidPoseNames.map(name => {
            const index = nodeNames.findIndex(candidate => candidate === name);
            const translation = sourceJson.nodes?.[index]?.translation ?? [0, 0, 0];
            return { name, index, translation };
        });
        let trailCursor = 0, previousRaceTime = 0, lastLeftTrailZ = -1, lastRightTrailZ = -1, previousPoseKey = "", activeRiderClip = idleClip;
        document.querySelector<HTMLElement>("#axiom-hub")!.hidden = true;
        summitRushUi?.close();
        summitRushUi = initializeCompiledSummitRushUi(document, state => {
            if (rider >= 0 && (Math.abs(state.carve) > .02 || state.brakeAmount > .02
                || state.jumpPhase !== "neutral" || Math.abs(state.trickRotation) > 1)) {
                const roll = state.edgeAngle + state.jumpPitch, spin = state.trickRotation * Math.PI / 180 + state.brakeYaw;
                const cr = Math.cos(roll), sr = Math.sin(roll), cy = Math.cos(spin), sy = Math.sin(spin), scale = 1;
                const jumpCrouch = state.jumpPhase === "anticipation" ? .74 : state.jumpPhase === "takeoff" ? 1.06
                    : state.jumpPhase === "air" ? .82 : 1 - state.landingCompression * .25;
                const crouch = jumpCrouch - state.brakeAmount * .12;
                const groundedContactOffset = 1.05 * (cr * crouch - 1) + .80 * Math.abs(sr);
                const verticalOffset = state.grounded ? groundedContactOffset : -(1 - crouch) * 1.05;
                previewSceneNodeLocalMatrix(engine, rider, new Float32Array([cy * cr * scale, sr * scale, -sy * cr * scale, 0,
                    -cy * sr * scale, cr * scale * crouch, sy * sr * scale, 0, sy * scale, 0, cy * scale, 0,
                    state.x, state.height + verticalOffset, -state.z, 1]));
            }
            else if (rider >= 0)
                setSceneNodeTranslation(engine, rider, state.x, state.height, -state.z);
            const desiredName = state.grab < 0 ? "SnowboardGrabLeft"
                : state.grab > 0 ? "SnowboardGrabRight" : !state.grounded ? "SnowboardAir"
                    : state.grinding ? "SnowboardGrind" : state.tuck ? "SnowboardTuck"
                        : Math.abs(state.carve) > .1 ? "SnowboardCarve" : "SnowboardIdle";
            const desiredRiderClip = Math.max(0, clip(desiredName));
            if (loaded.animations.length > desiredRiderClip && desiredRiderClip !== activeRiderClip) {
                transitionSceneAnimationClip(engine, desiredRiderClip, .18);
                setSceneAnimationPaused(engine, true);
                activeRiderClip = desiredRiderClip;
            }
            const poseKey = `${Math.round(state.carve * 8)}:${Math.round(state.brakeAmount * 8)}`
                + `:${state.jumpPhase}:${Math.round(state.landingCompression * 8)}`;
            if (poseKey !== previousPoseKey) {
                previousPoseKey = poseKey;
                for (const part of rigidPose) {
                    if (part.index < 0)
                        continue;
                    const left = part.name.includes("_L_"), right = part.name.includes("_R_");
                    const arm = part.name.includes("Shoulder"), leg = false;
                    const torso = part.name.includes("Torso"), outside = 0;
                    const airborne = state.jumpPhase === "takeoff" || state.jumpPhase === "air";
                    const x = (part.translation[0] ?? 0) + (torso ? state.comShift * .65
                        : arm ? -state.comShift * .35 + (left ? -1 : 1)
                            * (state.brakeAmount * .08 + (airborne ? .10 : 0)) : 0);
                    const y = (part.translation[1] ?? 0) + (torso
                        ? state.brakeAmount * -.07 - state.landingCompression * .08 : leg ? outside * -.09 : arm
                        ? (left ? state.carve : -state.carve) * .10 : 0);
                    const z = (part.translation[2] ?? 0) + (arm ? Math.abs(state.carve) * .04 : 0);
                    setSceneNodeTranslation(engine, part.index, x, y, z);
                }
                for (let limb = 0; limb < limbs.length; limb++) {
                    const part = limbs[limb]!;
                    if (part.index < 0)
                        continue;
                    const side = limb % 2 === 0 ? -1 : 1, arm = limb < 2;
                    const airborne = !state.grounded;
                    const angle = arm ? side * (.55 + state.carve * .45) + (airborne ? side * .7 : 0)
                        : side * (state.tuck ? .45 : .15) - state.carve * .18, c = Math.cos(angle), s = Math.sin(angle), translation = part.translation;
                    previewSceneNodeLocalMatrix(engine, part.index, new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0,
                        translation[0] ?? 0, (translation[1] ?? 0) - (state.tuck ? .18 : 0),
                        translation[2] ?? 0, 1]));
                }
            }
            const terrainHeight = sampleSummitTerrain(state.x, state.z);
            const boardGap = Math.max(0, state.height - 1.05 - terrainHeight), shadowScale = 1 + boardGap * .22;
            const shadowTrail = .45 + boardGap * .35;
            const shadowTerrainHeight = sampleSummitTerrain(state.x, state.z + shadowTrail);
            if (riderShadow >= 0)
                previewSceneNodeLocalMatrix(engine, riderShadow, new Float32Array([
                    shadowScale, 0, 0, 0, 0, 1, 0, 0, 0, 0, shadowScale * .72, 0,
                    state.x, shadowTerrainHeight + .12, -(state.z + shadowTrail), 1,
                ]));
            const aspect = Math.max(.1, canvas.clientWidth / Math.max(1, canvas.clientHeight));
            const cameraRadius = Math.min(5.5, 3.3 * Math.max(1, .9 / aspect));
            const cameraTargetHeight = terrainHeight + .78 + boardGap * .55;
            const airborneCameraRadius = Math.min(5.5, cameraRadius + boardGap * .35);
            setSceneOrbitCamera(engine, Math.PI + .7, .18, airborneCameraRadius, state.x, cameraTargetHeight, -state.z);
            setSceneCosmeticParticleTranslation(engine, state.x, state.height + 9, -state.z - 5);
            if (state.elapsed < previousRaceTime) {
                for (const node of [...trails, ...rims])
                    setSceneNodeTranslation(engine, node.index, 1000, -1000, 0);
                trailCursor = 0;
                lastLeftTrailZ = -1;
                lastRightTrailZ = -1;
            }
            previousRaceTime = state.elapsed;
            const fresh = [] as typeof state.trail;
            for (const point of fresh) {
                const node
                = trails[trailCursor % trails.length]!, pointIndex = state.trail.indexOf(point), prior = [...state.trail.slice(0, pointIndex)].reverse()
                    .find(candidate => candidate.edge === point.edge), dx = point.x - (prior?.x ?? point.x), dz = -(point.z - (prior?.z ?? point.z));
                const length = Math.max(.6, Math.hypot(dx, dz) * 1.45);
                const angle = Math.atan2(dx,
                dz), c = Math.cos(angle), s = Math.sin(angle), y = sampleSummitTerrain(point.x, point.z) - point.depth - .035, stretch = length / .9;
                previewSceneNodeLocalMatrix(engine, node.index, new Float32Array([
                    c, 0, -s, 0, 0, 1, 0, 0, s * stretch, 0, c * stretch, 0,
                    point.x, y, -point.z, 1,
                ]));
                // Bright raised rims looked like rigid rails. The recessed, overlapping
                // snow-coloured groove alone reads as a cut in the powder at speed.
                if (point.edge < 0)
                    lastLeftTrailZ = point.z;
                else
                    lastRightTrailZ = point.z;
                trailCursor++;
            }
        });
    }
    catch (error) {
        document.querySelector<HTMLOutputElement>("#axiom-hub-status")!.textContent = error instanceof Error
            ? `${error.message} · Retry available` : "Launch failed · Retry available";
    }
    finally {
        hubSummitRushButton.disabled = false;
    }
};
hubSummitRushButton.addEventListener("click", () => void launchSummitRush());
const completeFrontendHubNewRoute = (event: Event): void => {
    event.stopImmediatePropagation();
    document.querySelector<HTMLDialogElement>("#project-create-dialog")!.showModal();
    document.querySelector<HTMLInputElement>("#project-create-name")!.focus();
};
const createFrontendHubProject = (): void => {
    const dialog = document.querySelector<HTMLDialogElement>("#project-create-dialog")!, requested
        = document.querySelector<HTMLInputElement>("#project-create-name")!.value.trim(), status
        = document.querySelector<HTMLOutputElement>("#project-create-status")!, confirm
        = document.querySelector<HTMLButtonElement>("#project-create-confirm")!;
    if (requested.length < 1) { status.value = "Enter a project name."; return; }
    confirm.disabled = true; status.value = "Creating your project…";
    document.querySelector<HTMLInputElement>("#project-name")!.value = requested;
    const templateId = document.querySelector<HTMLSelectElement>("#project-create-template")!.value;
    if (templateId !== "blank") {
        document.querySelector<HTMLButtonElement>(`[data-template-id="${templateId}"]`)!.click();
        document.querySelector<HTMLInputElement>("#project-template-title")!.value = requested;
        void requestProjectTemplateCreate(projectTemplateUi).then(receipt => {
            if (receipt.status === "created") {
                dialog.close(); selectWorkbenchDomain(workbenchRouter, "game"); commitFrontendHubProjectRoute(frontendHub);
            }
            else status.value = receipt.message;
        }).finally(() => { confirm.disabled = false; });
        return;
    }
    void requestProjectUiNew(projectUi, requested).then(receipt => {
        if (receipt?.kind === "new" && receipt.outcome === "complete") {
            document.querySelector<HTMLInputElement>("#game-document-name")!.value = requested;
            document.querySelector<HTMLButtonElement>("#game-document-save")!.click();
            dialog.close(); selectWorkbenchDomain(workbenchRouter, "game");
            commitFrontendHubProjectRoute(frontendHub);
        }
        else status.value = receipt?.message ?? "Project creation failed. Your previous project is unchanged.";
    }).finally(() => { confirm.disabled = false; });
};
hubNewProjectButton.addEventListener("click", completeFrontendHubNewRoute, { capture: true });
document.querySelector<HTMLButtonElement>("#project-create-confirm")!.addEventListener("click", createFrontendHubProject);
const workbenchRouter = initializeWorkbenchRouter(document);
const creatorWorkbench = document.querySelector<HTMLElement>("#creator-workbench")!;
const workbenchProjectName = document.querySelector<HTMLElement>("#workbench-project-name")!,
workbenchProjectSaveState = document.querySelector<HTMLOutputElement>("#workbench-project-save-state")!,
workbenchHeaderSave = document.querySelector<HTMLButtonElement>("#workbench-project-save")!,
workbenchHeaderSaveAs = document.querySelector<HTMLButtonElement>("#workbench-project-save-as")!,
workbenchHeaderPlay = document.querySelector<HTMLButtonElement>("#workbench-project-play")!,
workbenchHeaderStop = document.querySelector<HTMLButtonElement>("#workbench-project-stop")!;
const workbenchHeaderBuild = document.querySelector<HTMLButtonElement>("#workbench-project-build")!, workbenchHeaderBuildStatus
    = document.querySelector<HTMLOutputElement>("#workbench-project-build-status")!;
const workbenchResourceType = document.querySelector<HTMLElement>("#workbench-resource-type")!,
workbenchResourceName = document.querySelector<HTMLElement>("#workbench-resource-name")!,
workbenchResourceId = document.querySelector<HTMLElement>("#workbench-resource-id")!,
workbenchResourceCopyId = document.querySelector<HTMLButtonElement>("#workbench-resource-copy-id")!,
workbenchResourceCopyStatus = document.querySelector<HTMLOutputElement>("#workbench-resource-copy-status")!;
const projectOverviewTitle = document.querySelector<HTMLElement>("#project-overview-title")!, projectOverviewScenes
    = document.querySelector<HTMLElement>("#project-overview-scenes")!, projectOverviewAssets
    = document.querySelector<HTMLElement>("#project-overview-asset-count")!, gameDocumentPanel
    = document.querySelector<HTMLDetailsElement>(".game-document-panel")!;
const projectOverviewBindings: readonly (readonly [HTMLButtonElement, EventListener])[] = Object.freeze([
    Object.freeze([document.querySelector<HTMLButtonElement>("#project-overview-play")!, (() => document
        .querySelector<HTMLButtonElement>("#editor-play")!.click()) as EventListener] as const),
    Object.freeze([document.querySelector<HTMLButtonElement>("#project-overview-game")!, (() => { gameDocumentPanel.open = true;
        gameDocumentPanel.scrollIntoView({ block: "start" }); }) as EventListener] as const),
    Object.freeze([document.querySelector<HTMLButtonElement>("#project-overview-scene")!, (() => selectWorkbenchDomain(workbenchRouter,
        "world")) as EventListener] as const),
    Object.freeze([document.querySelector<HTMLButtonElement>("#project-overview-assets")!, (() => selectWorkbenchDomain(workbenchRouter,
        "assets")) as EventListener] as const),
    Object.freeze([document.querySelector<HTMLButtonElement>("#project-overview-data")!, (() => selectWorkbenchDomain(workbenchRouter,
        "data")) as EventListener] as const)
]);
for (const [button, listener] of projectOverviewBindings) button.addEventListener("click", listener);
const developerToolsToggle = document.querySelector<HTMLButtonElement>("#workbench-developer-toggle")!, developerToolsStorageKey
    = "axiom.creator.developer-tools.v1";
const publishDeveloperToolsVisibility = (visible: boolean): void => {
    document.documentElement.dataset["developerTools"] = String(visible);
    developerToolsToggle.setAttribute("aria-pressed", String(visible));
    developerToolsToggle.textContent = visible ? "Hide Developer Tools" : "Developer Tools";
    localStorage.setItem(developerToolsStorageKey, visible ? "true" : "false");
};
publishDeveloperToolsVisibility(localStorage.getItem(developerToolsStorageKey) === "true");
const toggleDeveloperTools = () => publishDeveloperToolsVisibility(developerToolsToggle.getAttribute("aria-pressed") !== "true");
developerToolsToggle.addEventListener("click", toggleDeveloperTools);
const forwardWorkbenchProjectAction = (targetId: string) => (() => document
    .querySelector<HTMLButtonElement>(`#${targetId}`)!.click()) as EventListener;
const workbenchHeaderActions: readonly (readonly [HTMLButtonElement, EventListener])[] = Object.freeze([
    Object.freeze([workbenchHeaderSave, forwardWorkbenchProjectAction("save-project")] as const),
    Object.freeze([workbenchHeaderSaveAs, forwardWorkbenchProjectAction("save-project-as")] as const),
    Object.freeze([workbenchHeaderPlay, forwardWorkbenchProjectAction("editor-play")] as const),
    Object.freeze([workbenchHeaderStop, forwardWorkbenchProjectAction("editor-stop")] as const),
]);
for (const [button, listener] of workbenchHeaderActions)
    button.addEventListener("click", listener);
const buildNativeProject = (async () => {
    if (projectUi.workspace.projectId !== SUMMIT_RUSH_PROJECT_ID) {
        workbenchHeaderBuildStatus.textContent = "Build unavailable: this native Project has no approved compiled runtime entry yet.";
        return;
    }
    workbenchHeaderBuild.disabled = true;
    workbenchHeaderBuildStatus.textContent = "Building verified standalone…";
    try {
        const response = await fetch("./games/summit-rush/build/summit-rush.html", { cache: "no-store" });
        if (!response.ok) throw new Error("verified Summit release is missing; run npm run standalone:summit");
        const html = await response.text();
        if (!html.includes("AXRUNTIMEBUNDLE1") || !html.includes("__AX_SUMMIT_GRAPHICS_READY__"))
            throw new Error("verified Summit release is incomplete");
        const url = URL.createObjectURL(new Blob([html], { type: "text/html" })), anchor = document.createElement("a");
        anchor.href = url; anchor.download = "summit-rush.html"; anchor.hidden = true; document.body.append(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        workbenchHeaderBuildStatus.textContent = "Build complete · summit-rush.html is standalone and editable from its .axiom2 Project.";
    }
    catch (error) {
        workbenchHeaderBuildStatus.textContent = `Build failed · ${error instanceof Error ? error.message : "unknown error"}`;
    }
    finally { workbenchHeaderBuild.disabled = projectUi.workspace.projectId !== SUMMIT_RUSH_PROJECT_ID; }
}) as EventListener;
workbenchHeaderBuild.addEventListener("click", buildNativeProject);
const refreshWorkbenchResourceHeader = () => {
    const domain = document.querySelector<HTMLElement>("[data-workbench-domain][aria-selected=true]")?.dataset["workbenchDomain"] ?? "world";
    let type = "Scene", id = activeSceneRoute.sceneId, name = projectUi.workspace.project.scenes.find(value => value.id === id)?.name ?? "Scene";
    if (domain === "game") {
        type = "Game";
        id = document.querySelector<HTMLInputElement>("#game-document-id")!.value;
        name = document.querySelector<HTMLInputElement>("#game-document-name")!.value || "Game";
    }
    else if (domain === "assets") {
        type = "Asset";
        id = assetLibraryUi.selectedAssetId;
        name = document.querySelector<HTMLElement>("#asset-library-name")?.textContent?.trim() || "Asset library";
    }
    else if (domain === "data") {
        const entry = projectUi.workspace.project.data[0];
        type = "Data";
        id = entry?.id ?? "";
        name = entry?.name ?? "Data";
    }
    workbenchResourceType.textContent = type;
    workbenchResourceName.textContent = name;
    workbenchResourceId.textContent = id || "No resource selected";
    workbenchResourceId.title = id;
    workbenchResourceCopyId.disabled = id.length === 0;
};
const copyWorkbenchResourceId = (() => {
    const id = workbenchResourceId.title;
    if (!id)
        return;
    void navigator.clipboard.writeText(id).then(() => { workbenchResourceCopyStatus.value = `Copied ${workbenchResourceType.textContent} ID`; })
        .catch(() => { workbenchResourceCopyStatus.value = "Copy failed. Select the ID text and copy it manually."; });
}) as EventListener;
workbenchResourceCopyId.addEventListener("click", copyWorkbenchResourceId);
const accessibilityAuditBridge = installAccessibilityAuditBridge(document, navigator, () => matchMedia("(prefers-reduced-motion: reduce)").matches);
try {
    restoreWorkbenchLayout(workbenchRouter, globalThis.localStorage);
}
catch { /* editor layout persistence is advisory */ }
globalThis.addEventListener("pagehide", () => {
    try {
        saveWorkbenchLayout(workbenchRouter, globalThis.localStorage);
    }
    catch { /* editor layout persistence is advisory */ }
}, { once: true });
const workbenchActions = Object.freeze([
    Object.freeze({ id: "project.new", label: "New Project", category: "Project",
        keywords: Object.freeze(["create", "blank"]), help: "Create a clean project after validating unsaved work.",
        run: () => document.querySelector<HTMLButtonElement>("#new-project")!.click() }),
    Object.freeze({ id: "project.open", label: "Open Project", category: "Project",
        keywords: Object.freeze(["load", "file"]), help: "Choose and validate an Axiom project file.",
        run: () => document.querySelector<HTMLButtonElement>("#open-project")!.click() }),
    Object.freeze({ id: "project.save", label: "Save Project", category: "Project",
        keywords: Object.freeze(["write", "export"]), help: "Validate and save all authored project sections.", shortcut: "Ctrl+S",
        run: () => document.querySelector<HTMLButtonElement>("#save-project")!.click() }),
    Object.freeze({ id: "project.play", label: "Play Project", category: "Project",
        keywords: Object.freeze(["run", "test"]), help: "Start an isolated Play session through the creator command.",
        run: () => document.querySelector<HTMLButtonElement>("#editor-play")!.click() }),
    Object.freeze({ id: "project.stop", label: "Stop Play", category: "Project",
        keywords: Object.freeze(["end", "discard runtime"]), help: "Stop Play and discard unreviewed runtime changes.",
        run: () => document.querySelector<HTMLButtonElement>("#editor-stop")!.click() }),
    Object.freeze({ id: "project.build", label: "Build Standalone", category: "Project",
        keywords: Object.freeze(["export", "ship", "html"]), help: "Run readiness and build the current approved standalone target.",
        run: () => workbenchHeaderBuild.click() }),
    Object.freeze({ id: "game.configure", label: "Configure Game", category: "Game",
        keywords: Object.freeze(["rules", "input", "objective", "hud", "audio"]), help: "Open the focused Game authoring workspace.",
        run: () => selectWorkbenchDomain(workbenchRouter, "game") }),
    Object.freeze({ id: "scene.edit", label: "Edit Scene", category: "Scene",
        keywords: Object.freeze(["entity", "camera", "light", "navigation", "physics"]), help: "Open the Scene viewport and contextual inspector.",
        run: () => selectWorkbenchDomain(workbenchRouter, "world") }),
    Object.freeze({ id: "asset.import", label: "Import Asset", category: "Asset",
        keywords: Object.freeze(["model", "texture", "audio", "glb"]), help: "Open Assets and invoke the governed import picker.",
        run: () => { selectWorkbenchDomain(workbenchRouter, "assets"); document.querySelector<HTMLButtonElement>("#asset-import")!.click(); } }),
    Object.freeze({ id: "asset.place", label: "Place Asset in Scene", category: "Asset",
        keywords: Object.freeze(["scene", "instantiate", "prefab"]), help: "Place the selected placeable Asset into the active Scene.",
        run: () => document.querySelector<HTMLButtonElement>("#asset-place-active-scene")!.click() }),
    Object.freeze({ id: "asset.blender.preflight", label: "Check Blender", category: "Asset",
        keywords: Object.freeze(["dcc", "model", "rig", "animation", "compatibility"]),
        help: "Open Blender compatibility, fallbacks and governed Asset task controls.", run: () => {
            selectWorkbenchDomain(workbenchRouter, "assets"); const panel = document.querySelector<HTMLDetailsElement>("#blender-workbench")!;
            panel.open = true; panel.scrollIntoView({ block: "start" });
        } }),
    Object.freeze({ id: "asset.blender.author", label: "Author Asset in Blender", category: "Asset",
        keywords: Object.freeze(["send", "model", "rig", "skin", "animate", "collision", "lod", "bake"]),
        help: "Queue a bounded Blender task for an existing Asset ID; output remains a review candidate.",
        run: () => { selectWorkbenchDomain(workbenchRouter, "assets");
            document.querySelector<HTMLDetailsElement>("#blender-workbench")!.open = true;
            document.querySelector<HTMLButtonElement>("#blender-queue-tasks")!.focus(); } }),
    Object.freeze({ id: "asset.blender.review", label: "Review Blender Candidate", category: "Asset",
        keywords: Object.freeze(["inspect", "diff", "problems"]), help: "Inspect candidate output before publication.",
        run: () => document.querySelector<HTMLButtonElement>("#blender-inspect-candidate")!.click() }),
    Object.freeze({ id: "asset.blender.publish", label: "Publish Blender Candidate", category: "Asset",
        keywords: Object.freeze(["approve", "generation"]), help: "Publish only the reviewed candidate through the Asset transaction.",
        run: () => document.querySelector<HTMLButtonElement>("#blender-publish-candidate")!.click() }),
    Object.freeze({ id: "asset.blender.reject", label: "Reject Blender Candidate", category: "Asset",
        keywords: Object.freeze(["discard", "quarantine"]), help: "Reject candidate output without changing the published Asset.",
        run: () => document.querySelector<HTMLButtonElement>("#blender-reject-candidate")!.click() }),
    Object.freeze({ id: "data.edit", label: "Edit Game Data", category: "Data",
        keywords: Object.freeze(["schema", "table", "record", "localization"]), help: "Open the focused Data authoring workspace.",
        run: () => selectWorkbenchDomain(workbenchRouter, "data") }),
    ...(["world", "assets", "game", "data"] as const).map(domain => Object.freeze({ id: `workspace.${domain}`,
        label: `Open ${domain[0]!.toUpperCase()}${domain.slice(1)} workspace`, category: "Workspace",
        keywords: Object.freeze(["domain", "editor"]), help: `Switch to the ${domain} authoring workspace.`,
        run: () => selectWorkbenchDomain(workbenchRouter, domain) }))
]);
const workbenchQolUi = initializeWorkbenchQolUi(document, projectUi.workspace, worldSceneSession, workbenchActions);
setWorkbenchCapabilitySearch(workbenchQolUi, async (query, domain, limit) => {
    const response = await fetch(`/__axiom/capabilities/search?q=${encodeURIComponent(query)}&domain=${domain}&limit=${limit}`);
    if (!response.ok)
        throw new Error("Axiom capability search service is unavailable");
    return await response.json() as import("./workbench-qol-ui.ts").WorkbenchCapabilitySearchReceipt;
}, (identity, action) => {
    if (action === "open" && globalThis.navigator?.clipboard !== undefined)
        void globalThis.navigator.clipboard.writeText(identity);
    const requests = document.getElementById("capability-requests");
    if (requests instanceof HTMLDetailsElement)
        requests.open = true;
});
const publishWorkbenchAuthorityStatuses = () => {
    const checkpoint = projectUi.workspace.lastCheckpoint, projectDirty = checkpoint === null
        || checkpoint.revision !== projectUi.workspace.project.revision, recovery = checkpoint === null ? null : `checkpoint.${checkpoint.generation}`;
    workbenchProjectName.textContent = projectUi.workspace.projectName;
    projectOverviewTitle.textContent = projectUi.workspace.projectName;
    projectOverviewScenes.textContent = `${projectUi.workspace.project.scenes.length} ${projectUi.workspace.project.scenes.length === 1 ? "Scene" : "Scenes"}`;
    const assetCount = readAssetImportSnapshot(assetImportManager).records.length;
    projectOverviewAssets.textContent = assetCount === 0 ? "No Assets yet" : `${assetCount} ${assetCount === 1 ? "Asset" : "Assets"}`;
    workbenchProjectSaveState.textContent = projectDirty ? "Unsaved changes" : "Saved";
    workbenchProjectSaveState.dataset["state"] = projectDirty ? "dirty" : "saved";
    const saveUnavailable = document.querySelector<HTMLButtonElement>("#save-project")!.disabled;
    workbenchHeaderSave.disabled = saveUnavailable;
    workbenchHeaderSaveAs.disabled = saveUnavailable;
    const playActive = !document.querySelector<HTMLButtonElement>("#editor-stop")!.disabled;
    creatorWorkbench.dataset["playing"] = String(playActive);
    workbenchHeaderPlay.disabled = playActive;
    workbenchHeaderStop.disabled = !playActive;
    workbenchHeaderBuild.disabled = projectUi.workspace.projectId !== SUMMIT_RUSH_PROJECT_ID;
    refreshWorkbenchResourceHeader();
    replaceWorkbenchAuthorityStatuses(workbenchQolUi, Object.freeze([
        Object.freeze({ domain: "assets", dirty: projectDirty, undoCount: 0, redoCount: 0, recovery }),
        Object.freeze({ domain: "data", dirty: projectDirty, undoCount: 0, redoCount: 0, recovery }),
        Object.freeze({ domain: "game", dirty: projectDirty, undoCount: 0, redoCount: 0, recovery }),
        Object.freeze({ domain: "world", dirty: projectDirty || worldSceneSession.undoCount > 0,
            undoCount: worldSceneSession.undoCount, redoCount: worldSceneSession.redoCount, recovery })
    ]));
};
publishWorkbenchAuthorityStatuses();
const workbenchAuthorityStatusTimer = globalThis.setInterval(publishWorkbenchAuthorityStatuses, 250);
setWorkbenchCheckpointPublisher(workbenchQolUi, async () => {
    const receipt = await requestProjectUiSave(projectUi);
    if (receipt.outcome === "failed")
        throw new Error(receipt.message ?? "project Save failed");
});
const workbenchProblems = compileWorkbenchProblems(Object.freeze([]));
const agentAuthoringFacade = initializeAgentAuthoringFacade(workbenchActions, () => {
    const domain = workbenchRouter.domain === "world" ? "scene" : workbenchRouter.domain, problemCount = readWorkbenchProblems(workbenchProblems).total;
    return Object.freeze({ projectId: projectUi.workspace.projectId, projectName: projectUi.workspace.projectName, workspace: domain,
        resourceType: workbenchResourceType.textContent ?? "Resource", resourceName: workbenchResourceName.textContent ?? "Resource",
        resourceId: workbenchResourceId.textContent === "No resource selected" ? null : workbenchResourceId.textContent,
        problemCount, nextActions: Object.freeze(problemCount > 0 ? ["problems.review", "project.play"] : ["project.play", "project.save"]) });
}, () => {
    const assets = readAssetImportSnapshot(assetImportManager).records;
    return Object.freeze([
        ...projectUi.workspace.project.gameplay.map(value => Object.freeze({ type: "game" as const, id: value.id, name: value.name })),
        ...projectUi.workspace.project.scenes.map(value => Object.freeze({ type: "scene" as const, id: value.id, name: value.name })),
        ...assets.map(value => Object.freeze({ type: "asset" as const, id: value.assetId, name: value.displayName })),
        ...projectUi.workspace.project.data.map(value => Object.freeze({ type: "data" as const, id: value.id, name: value.name }))
    ]);
});
const capabilityRequestsUi = initializeCapabilityRequestsUi(document);
renderCapabilityLifecycleSession(capabilityRequestsUi, null);
let capabilityCsrfToken: string | null = null, capabilityRequestRecords: readonly CapabilityRequestUiRecord[] = Object.freeze([]);
const refreshCapabilityRequests = async () => {
    const response = await fetch("/__axiom/capabilities/requests", { headers: capabilityCsrfToken === null
            ? {} : { "X-Axiom-CSRF": capabilityCsrfToken } });
    if (!response.ok)
        throw new Error("Capability Request service is unavailable");
    capabilityRequestRecords = Object.freeze((await response.json() as CapabilityRequestUiRecord[])
        .map(record => Object.freeze({ ...record, permissions: Object.freeze({ ...record.permissions }),
        permissionReasons: Object.freeze({ ...record.permissionReasons }) })));
    replaceCapabilityRequestsUi(capabilityRequestsUi, capabilityRequestRecords);
};
setCapabilityRequestsUiPublisher(capabilityRequestsUi, (requestId, action) => {
    if (action === "compare")
        void fetch(`/__axiom/capabilities/requests/${requestId}/compare`, { headers: capabilityCsrfToken === null
                ? {} : { "X-Axiom-CSRF": capabilityCsrfToken } }).then(async (response) => {
            if (!response.ok)
                throw new Error("Capability evidence comparison is unavailable");
            renderCapabilityEvidenceComparison(capabilityRequestsUi, requestId, await response.json() as CapabilityEvidenceComparisonUi);
        }).catch(error =>
        renderCapabilityLifecycleStatus(capabilityRequestsUi, requestId, error instanceof Error ? error.message : "Evidence comparison failed", true));
    else if (action === "approve" || action === "reject" || action === "publish" || action === "recover" || action === "adopt")
        void confirmCapabilityLifecycleAction(capabilityRequestsUi, requestId, action).then(async (confirmation) => {
            if (confirmation === null)
                return;
            const record = capabilityRequestRecords.find(value => value.requestId === requestId);
            if (record === undefined || capabilityCsrfToken === null)
                throw new Error("Sign in before changing engine capabilities");
            renderCapabilityLifecycleStatus(capabilityRequestsUi,
            requestId, action === "approve" ? "Approving engine update…" : action === "reject" ? "Declining request…"
                : action === "publish" ? "Publishing approved engine update…" : action === "recover"
                    ? "Recovering interrupted publication…" : "Adopting exact update into this game…");
            const operationId = globalThis.crypto.randomUUID();
            const command = JSON.stringify({ operationId, action, rationale: confirmation.rationale, expectedState: record.state,
                expectedSequence: record.transitionSequence, expectedEvidenceHash: record.actionFenceHash,
                ...(action
                    === "adopt" ? { projectId: projectUi.workspace.projectId } : {}) }), endpoint = `/__axiom/capabilities/requests/${requestId}/actions`;
            let response: Response;
            try {
                response = await fetch(endpoint, { method: "POST",
                    headers: { "Content-Type": "application/json", "X-Axiom-CSRF": capabilityCsrfToken }, body: command });
            }
            catch (transportError) {
                renderCapabilityLifecycleStatus(capabilityRequestsUi, requestId, "Outcome unknown — checking operation status…");
                const status = await fetch(`/__axiom/capabilities/requests/${requestId}/operations/${operationId}`, { headers: { "X-Axiom-CSRF": capabilityCsrfToken } });
                if (status.status === 200)
                    response = status;
                else
                    throw new Error(`Outcome unknown for operation ${operationId}. It was not repeated; check its status before retrying.`, { cause: transportError });
            }
            if (response.status === 202)
                throw new Error(`Operation ${operationId} is still pending and was not repeated.`);
            if (!response.ok) {
                const failure = await response.json().catch(() => null) as {
                    message?: string;
                } | null;
                throw new Error(failure?.message ?? "Capability lifecycle action failed");
            }
            const outcome = await response.json() as {
                result?: unknown;
            };
            let receipt = outcome.result;
            if (action === "adopt") {
                const handoff = outcome.result as ProjectCapabilityAdoptionAuthorization | undefined;
                if (handoff?.format !== "AXPROJECTCAPADOPT1")
                    throw new Error("Project adoption evidence is unavailable");
                receipt = await adoptWorkspaceCapabilityV2(projectUi
                    .workspace, Object.freeze({ ...handoff }), generateWorkspaceProjectId(projectUi.workspace, Date.now()));
            }
            await refreshCapabilityRequests();
            if (receipt !== undefined)
                renderCapabilityLifecycleReceipt(capabilityRequestsUi, requestId, receipt);
            renderCapabilityLifecycleStatus(capabilityRequestsUi,
            requestId, action === "approve" ? "Engine update approved. Publishing remains a separate reviewed step."
                : action === "reject" ? "Request declined. The current fallback remains active."
                    : action === "publish" ? "Engine update published. Projects may now adopt its exact approved version."
                        : action === "recover" ? "Publication recovery completed with its prior or published files verified."
                            : "Exact approved capability evidence is now pinned in this portable Project.");
        }).catch(error => renderCapabilityLifecycleStatus(capabilityRequestsUi,
        requestId, error instanceof Error ? error.message : "Capability lifecycle action failed", true));
});
const bootstrapToken = new URLSearchParams(globalThis.location.hash.slice(1)).get("bootstrap");
void (bootstrapToken === null ? Promise.resolve() : fetch("/__axiom/session/exchange", { method: "POST",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bootstrapToken }) }).then(async (response) => {
    if (!response.ok)
        throw new Error("Local authorization exchange failed");
    const exchange = await response.json() as {
        csrfToken: string;
        session: CapabilityLifecycleSessionUi;
    };
    capabilityCsrfToken = exchange.csrfToken;
    renderCapabilityLifecycleSession(capabilityRequestsUi, Object.freeze({ ...exchange.session,
        roles: Object.freeze([...exchange.session.roles]) }));
    globalThis.history.replaceState(null, "", `${globalThis.location.pathname}${globalThis.location.search}`);
})).then(refreshCapabilityRequests).catch(error => {
    const message = error instanceof Error ? error.message : "Capability Request service is unavailable";
    document.getElementById("capability-requests-summary")!.textContent = `Requests unavailable · ${message}`;
});
const workbenchProblemsUi = initializeWorkbenchProblemsUi(document, workbenchProblems, workbenchActions, (domain) => {
    if (domain === "world" || domain === "assets" || domain === "game" || domain === "data")
        selectWorkbenchDomain(workbenchRouter, domain);
});
const editorPlayButton = document.querySelector<HTMLButtonElement>("#editor-play")!;
const nativePlayPreflight = ((event: Event) => {
    const problems = composeNativePlayReadinessProblems(projectUi.workspace.project);
    replaceWorkbenchProblems(workbenchProblems, problems);
    refreshWorkbenchProblemsUi(workbenchProblemsUi);
    if (problems.length > 0) {
        event.preventDefault();
        event.stopImmediatePropagation();
        document.querySelector<HTMLOutputElement>("#editor-play-review-status")!.textContent
            = `Play blocked · ${problems.length} structural problem${problems.length === 1 ? "" : "s"}. Open Problems to repair them.`;
    }
}) as EventListener;
editorPlayButton.addEventListener("click", nativePlayPreflight, { capture: true });
const worldWorkspace = initializeWorldWorkspace(document);
const worldPartitionUi = initializeWorldPartitionUi(document);
const terrainBrushUi = initializeTerrainBrushUi(document);
const terrainMaterialUi = initializeTerrainMaterialUi(document), restoredTerrainMaterial = copyWorkspaceTerrainMaterial(projectUi.workspace);
if (restoredTerrainMaterial !== null) {
    const roughness = document.querySelector<HTMLInputElement>("#terrain-material-roughness")!,
    metallic = document.querySelector<HTMLInputElement>("#terrain-material-metallic")!,
    normalStrength = document.querySelector<HTMLInputElement>("#terrain-material-normal")!;
    roughness.value = String(restoredTerrainMaterial.material.roughness);
    metallic.value = String(restoredTerrainMaterial.material.metallic);
    normalStrength.value = String(restoredTerrainMaterial.material.normalStrength);
    document.querySelector<HTMLInputElement>("#terrain-material-tint")!.value = restoredTerrainMaterial.material.tint.join(" ");
}
setTerrainMaterialPublisher(terrainMaterialUi, async (definition, receipt) => {
    const now = Date.now(), existing = copyWorkspaceTerrainMaterial(projectUi.workspace);
    await commitWorkspaceTerrainMaterial(projectUi.workspace,
    definition, existing?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
    if (engine.asset.materials.length > 0)
        setSceneMaterialFactorOverride(engine, 0, Object.freeze([...definition.tint.map(value => value / 255), 1]) as readonly [
            number,
            number,
            number,
            number
        ], receipt.metallic, receipt.roughness, Object.freeze([0, 0, 0]));
});
if (restoredTerrainMaterial !== null && engine.asset.materials.length > 0)
    setSceneMaterialFactorOverride(engine, 0, Object.freeze([...restoredTerrainMaterial.material.tint.map(value => value / 255), 1]) as readonly [
        number,
        number,
        number,
        number
    ], restoredTerrainMaterial.material.metallic, restoredTerrainMaterial.material.roughness, Object.freeze([0, 0, 0]));
const initialTerrainEntry = copyWorkspaceProceduralTerrain(projectUi.workspace);
if (initialTerrainEntry !== null) {
    replaceTerrainBrushGraphs(terrainBrushUi, initialTerrainEntry.terrain, initialTerrainEntry.biome);
    replaceOutdoorTerrainBiomeGraph(outdoorTerrainIntegration, initialTerrainEntry.biome);
}
setTerrainBrushPublisher(terrainBrushUi, edits => applyOutdoorTerrainStroke(outdoorTerrainIntegration, edits));
setTerrainGraphPublisher(terrainBrushUi, async (terrain, biome) => {
    const now = Date.now(), existing = copyWorkspaceProceduralTerrain(projectUi.workspace);
    await commitWorkspaceProceduralTerrain(projectUi.workspace, terrain,
    biome, existing?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
    replaceOutdoorTerrainBiomeGraph(outdoorTerrainIntegration, biome);
});
const navigationGridUi = initializeNavigationGridUi(document, Object.freeze({ projectId: () => projectUi.workspace.projectId,
    sceneId: () => activeSceneRoute.sceneId, sceneRevision: () => projectUi.workspace.project.revision, storage: globalThis.localStorage }));
const navigationBakeStatusTimer = globalThis.setInterval(() => refreshNavigationGridBakeStatus(navigationGridUi), 250);
const cameraRigUi = initializeCameraRigUi(document);
setCameraRigPublisher(cameraRigUi,
(yaw, pitch, distance, targetX, targetY, targetZ) => setSceneOrbitCamera(engine, yaw, pitch, distance, targetX, targetY, targetZ));
setCameraShotPublisher(cameraRigUi, async (shots) => {
    const now = Date.now(), current = copyWorkspaceAuthoredMediaAssets(projectUi
        .workspace), camera = Object.freeze({ id: "10000000000000000000000000000000", kind: "cinematic" as const, name: "Camera Shots",
        payload: Object.freeze({ tracks: shots }) }), assets = Object.freeze([...(current?.assets ?? [])
            .filter(value => value.id !== camera.id), camera].sort((a, b) => a.id.localeCompare(b.id)));
    await commitWorkspaceAuthoredMediaAssets(projectUi.workspace,
    assets, current?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
});
const vehiclePlayOwner = createVehiclePlayOwner(), vehicleThrottle = document.querySelector<HTMLInputElement>("#vehicle-throttle")!,
vehicleSteering = document.querySelector<HTMLInputElement>("#vehicle-steering")!, vehicleDrive = document
    .querySelector<HTMLButtonElement>("#vehicle-drive")!, vehicleCommit = document.querySelector<HTMLButtonElement>("#vehicle-commit")!,
    vehicleRollback = document.querySelector<HTMLButtonElement>("#vehicle-rollback")!, vehicleStatus = document
    .querySelector<HTMLOutputElement>("#vehicle-status")!;
const driveVehicle = () => {
    try {
        const receipt = driveVehiclePlayOwner(vehiclePlayOwner, vehicleThrottle.valueAsNumber, vehicleSteering.valueAsNumber);
        (globalThis as typeof globalThis & {
            axiomVehicleReceipt: typeof receipt | null;
        }).axiomVehicleReceipt
            = receipt;
        vehicleRollback.disabled = false;
        vehicleStatus.textContent = `Vehicle step ${receipt.operation} · speed ${Math.hypot(...receipt.after.linearVelocity).toFixed(2)}`;
    }
    catch (error) {
        vehicleStatus.textContent
            = `Vehicle drive failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}, commitVehicle = () => {
    commitVehiclePlayOwner(vehiclePlayOwner);
    vehicleRollback.disabled = true;
    vehicleStatus.textContent = "Vehicle committed";
}, rollbackVehicle = () => {
    const receipt = rollbackVehiclePlayOwner(vehiclePlayOwner);
    vehicleRollback.disabled = true;
    vehicleStatus.textContent = `Vehicle rolled back · tick ${receipt.tick}`;
};
vehicleDrive.addEventListener("click", driveVehicle);
vehicleCommit.addEventListener("click", commitVehicle);
vehicleRollback.addEventListener("click", rollbackVehicle);
const prefabPlacementUi
= initializePrefabPlacementUi(document, worldSceneSession, Object.freeze(() => generateWorkspaceProjectId(projectUi.workspace, Date.now())));
const blenderPoolWorkbenchUi = initializeBlenderPoolWorkbenchUi(document);
const durableBlenderAuthoringQueue = createDurableBlenderQueue();
setBlenderPoolWorkbenchPublisher(blenderPoolWorkbenchUi, null);
setBlenderPoolRacePublisher(blenderPoolWorkbenchUi, value => {
    const suffix = `.${String(value.actor).padStart(3, "0")}`, name = `Quaternius_${value.clip}${suffix}`, index = engine.asset.animations.findIndex(clip => clip.name === name);
    if (index < 0)
        throw new Error(`Pool animation is unavailable: ${name}`);
    transitionSceneAnimationClip(engine, index, .2);
    const camera = value.camera === "underwater" ? Object.freeze([.25, -.08, 20] as const)
        : value.camera === "dive" ? Object.freeze([.9, .18, 16] as const)
            : value.camera === "edge" ? Object.freeze([2.2, .2, 14] as const) : Object.freeze([.72, .32, 34] as const);
    setSceneOrbitCamera(engine, camera[0], camera[1], camera[2], 0, 0, -.35);
});
const componentAssemblyUi = initializeComponentAssemblyUi(document, componentSchemaRegistry, worldSceneSession);
const hudBindingUi = initializeHudBindingUi(document);
const aiGraphUi = initializeAiGraphUi(document, gameAiCoordinator);
const cinematicSequencerUi = initializeCinematicSequencerUi(document);
const animationAssetEditorUi = initializeAnimationAssetEditorUi(document);
setAnimationAssetEditorPublisher(animationAssetEditorUi, async (asset) => {
    const now = Date.now(), existing = copyWorkspaceAnimationAsset(projectUi.workspace);
    await commitWorkspaceAnimationAsset(projectUi.workspace,
    asset, existing?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
});
const authoredMediaAssetUi = initializeAuthoredMediaAssetUi(document);
setAuthoredMediaAssetPublisher(authoredMediaAssetUi, async (assets) => {
    const now = Date.now(), existing = copyWorkspaceAuthoredMediaAssets(projectUi.workspace);
    await commitWorkspaceAuthoredMediaAssets(projectUi.workspace,
    assets, existing?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
});
const physicsInspectorRoot = document.getElementById("physics-runtime-inspector");
if (!(physicsInspectorRoot instanceof HTMLElement))
    throw new TypeError("Physics runtime inspector root is invalid");
const physicsDebugInspectorUi = initializePhysicsDebugInspectorUi(physicsInspectorRoot, null);
const renderPipelineUi = initializeRenderPipelineUi(document);
const terrainDocumentUi = initializeTerrainDocumentUi(document);
setTerrainDocumentPublisher(terrainDocumentUi, async (document) => {
    const now = Date.now(), existing = copyWorkspaceTerrainDocument(projectUi.workspace), command = document.commands.at(-1);
    if (command !== undefined && ["erosion", "hole", "water"].includes(command.operation)) {
        const scale = command.operation === "hole" ? -1000000 : command.operation === "erosion" ? -command.strength : command.strength;
        await applyOutdoorTerrainStroke(outdoorTerrainIntegration, Object.freeze([Object.freeze({ globalX: command.x, globalZ: command.z,
                deltaMillimetres: Math.trunc(scale) })]));
    }
    await commitWorkspaceTerrainDocument(projectUi.workspace,
    document, existing?.entryId ?? generateWorkspaceProjectId(projectUi.workspace, now), generateWorkspaceProjectId(projectUi.workspace, now + 1));
});
const eventRuntimeRowUi = initializeEventRuntimeRowUi(document);
const eventDebugUi = initializeEventDebugUi(document);
const worldSceneAuthorityUi
= initializeWorldSceneAuthorityUi(document, componentSchemaRegistry, worldSceneSession, Object.freeze([initialWorldSceneDocument.entities[0]!.id]));
const typedAssetPlacementUi = (() => {
    const button = document.getElementById("asset-place-active-scene"), status = document.getElementById("asset-place-active-scene-status");
    if (!(button instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new TypeError("Typed Asset placement UI ports are invalid");
    const region = button.parentElement;
    if (!(region instanceof HTMLDivElement))
        throw new TypeError("Typed Asset placement action region is invalid");
    const outcomes = new Map<string, TypedPlacementOutcome>(), kind = (value: string): TypedPlacementAssetKind => value === "scene" ? "prefab" : value as TypedPlacementAssetKind;
    let selectedAssetId = "", preview: TypedAssetPlacementPreview | null = null, epoch = 0, busy = false;
    const snapshot = (): TypedPlacementAssetSnapshot => {
        const catalog = readAssetImportSnapshot(assetImportManager), evidence = copyAssetLibraryValidationEvidence(assetLibraryUi),
        source = new Map(copyAssetLibrarySourceControl(assetLibraryUi).map(value => [value.assetId, value.sourceStatus] as const));
        return Object.freeze({ generation: catalog.generation, records: Object.freeze(catalog.records.map(record => {
                const sourceState = source.get(record.assetId) ?? "clean", current = evidence.records.filter(value => value.assetId === record.assetId
                    && value.sourceHash === record.sourceHash && value.artifactKey === record.artifactKey).at(-1), validation: TypedPlacementValidation
                    = sourceState === "modified" ? "modified" : sourceState === "conflict" ? "invalid" : current?.outcome ?? "pending";
                return Object.freeze({ assetId: record.assetId, displayName: record.displayName, kind: kind(record.kind),
                    sourceHash: record.sourceHash, artifactKey: record.artifactKey, validation, thumbnailRef: null });
            })) });
    };
    const capability = createTypedAssetPlacementCapability(Object
        .freeze(bytes => sha256AssetBytes(bytes, assetDigest)), Object.freeze((intentDigest, assetId, draft, sceneId, expectedRevision) => {
        const scene = readWorldSceneSessionDocument(worldSceneSession);
        if (scene.sceneId !== sceneId || scene.revision !== expectedRevision)
            throw new RangeError("Scene revision is stale");
        const receipt = requestPrefabPlacement(prefabPlacementUi, Object.freeze({ assetId, ...draft }));
        outcomes.set(intentDigest, Object.freeze({ status: "outcome", receipt }));
    }), Object.freeze(intentDigest => outcomes.get(intentDigest) ?? Object.freeze({ status: "no-outcome" as const })));
    const present = (value: TypedAssetPlacementPreview): void => {
        preview = value;
        const sceneLabel = value.sceneId === null ? "no active Scene" : `Scene ${value.sceneId.slice(0, 8)}`, record = snapshot().records.find(candidate => candidate.assetId === value.assetId), adapterAvailable = record?.kind === "model"
            || record?.kind === "prefab", mediaRuntimePending = record?.kind === "audio" || record?.kind === "vfx", reason = value.blockers[0] ?? (mediaRuntimePending
            ? `${record.kind === "audio" ? "Audio Source" : "VFX Emitter"} authoring is ready, but Scene playback is not connected yet.`
            : !adapterAvailable ? `${record?.kind ?? "This Asset type"} placement needs its Scene component adapter before it can be placed.` : null);
        button.setAttribute("aria-disabled", String(reason !== null));
        status.textContent = reason ?? `Ready to place ${value.displayName} in ${sceneLabel} at 0, 0, 0.${value.notices[0] === undefined
            ? "" : ` ${value.notices[0]}`}`;
    };
    setAssetLibrarySelectionPublisher(assetLibraryUi, (assetId, displayName) => {
        selectedAssetId = assetId;
        preview = null;
        button.setAttribute("aria-disabled", "true");
        status.textContent = `Checking ${displayName} for the active Scene…`;
        const requestEpoch = ++epoch, scene = readWorldSceneSessionDocument(worldSceneSession);
        void capability.prepare(snapshot(), assetId, scene.sceneId, scene.revision, Object.freeze({ name: displayName, count: 1,
            x: 0, y: 0, z: 0, stepX: 0, stepY: 0, stepZ: 0 })).then(value => {
            if (requestEpoch === epoch)
                present(value);
        })
            .catch(error => {
            if (requestEpoch === epoch)
                status.textContent = `Placement unavailable: ${error instanceof Error
                    ? error.message : "review the selected Asset"}`;
        });
    });
    button.addEventListener("click", () => {
        if (busy || button.getAttribute("aria-disabled") === "true" || preview === null)
            return;
        busy = true;
        region.setAttribute("aria-busy", "true");
        button.setAttribute("aria-disabled", "true");
        status.textContent = "Placing Asset in the active Scene…";
        const selected = selectedAssetId;
        void (async () => {
            const scene = readWorldSceneSessionDocument(worldSceneSession), record = snapshot().records
                .find(value => value.assetId === selected), current = await capability.prepare(snapshot(), selected, scene.sceneId, scene.revision, Object.freeze({ name: record?.displayName ?? "Placed Asset", count: 1, x: 0, y: 0, z: 0,
                stepX: 0, stepY: 0, stepZ: 0 }));
            if (!current.canPlace)
                throw new RangeError(current.blockers[0]);
            const receipt = capability.commit(current, snapshot(), scene.sceneId, scene.revision);
            status.textContent = `Placed ${receipt.entityCount.toLocaleString()} ${current.displayName} in Scene ${scene.sceneId.slice(0, 8)}.`;
            selectWorkbenchDomain(workbenchRouter, "world"); revealWorldSceneEntity(worldSceneAuthorityUi, receipt.firstEntityId, true);
        })().catch(error => { status.textContent = `Placement needs review: ${error instanceof Error ? error.message : "unknown error"}`; })
            .finally(() => {
            busy = false;
            region.setAttribute("aria-busy", "false");
            const record = preview === null ? undefined
                : snapshot().records.find(value => value.assetId === preview!.assetId);
            button.setAttribute("aria-disabled", String(preview === null || !preview.canPlace
                || record?.kind !== "model" && record?.kind !== "prefab"));
        });
    });
    return Object.freeze({ close: () => { epoch++; setAssetLibrarySelectionPublisher(assetLibraryUi, null); outcomes.clear(); } });
})();
setWorldScenePrefabPublisher(worldSceneAuthorityUi, async (template, name) => {
    const nowMs
    = Date.now(), entryId = generateWorkspaceProjectId(projectUi.workspace, nowMs), commandId = generateWorkspaceProjectId(projectUi.workspace, nowMs);
    await commitWorkspacePrefabTemplate(projectUi.workspace, template, entryId, name, commandId);
});
setViewportTransformCommitPublisher(viewportGizmo, request => {
    const selection = worldSceneAuthorityUi.selectedEntityIds;
    if (selection.length === 0)
        throw new RangeError("Select a World entity before editing with the viewport gizmo");
    if (request.mode === "translate")
        commitWorldSelectionComponentFields(worldSceneSession, worldSceneSession.revision,
        selection, "world.transform", Object.freeze({ positionX: request.values[0], positionY: request.values[1], positionZ: request.values[2] }));
    else
        commitWorldSelectionTransformAxisDelta(worldSceneSession, worldSceneSession.revision, selection, request.mode, request.axis!, request.values[0]!);
    refreshWorldSceneAuthorityUi(worldSceneAuthorityUi, selection);
    return Object.freeze({ request, entityIds: Object.freeze([...selection]), revision: worldSceneSession.revision });
});
restoreWorldSceneAuthoritySelection(worldSceneAuthorityUi, globalThis.localStorage);
const eventAuthoringUi = initializeEventAuthoringUi(document, eventEffectCatalog);
replaceEventRuntimeRowNodes(eventRuntimeRowUi, readEventAuthoringNodes(eventAuthoringUi));
setEventAuthoringSelectionPublisher(eventAuthoringUi, nodeId => selectEventRuntimeRowNode(eventRuntimeRowUi, nodeId));
const firstUseChecklistUi = initializeFirstUseChecklistUi(document, workbenchActions, () => Object.freeze({
    projectName: projectUi.workspace.projectName,
    worldEntityCount: readWorldSceneSessionDocument(worldSceneSession).entities.length,
    hasImportedAsset: assetLibraryUi.selectedAssetId.length > 0,
    eventNodeCount: eventAuthoringUi.nodeCount,
}), globalThis.localStorage);
setEventAuthoringUnsupportedEffects(eventAuthoringUi, Object.freeze([]));
const eventRuntimeStatus = document.querySelector<HTMLOutputElement>("#event-runtime-row-status");
if (eventRuntimeStatus === null)
    throw new Error("engine page is missing Event runtime status");
const scenePresentationEffectAuthority = createScenePresentationEffectAuthority(Object
    .freeze(() => engine)), uiPresentationEffectAuthority = createUiPresentationEffectAuthority(eventRuntimeStatus), sceneRouteEffectAuthority
    = createSceneRouteEffectAuthority(Object.freeze(() => activeSceneRoute), Object.freeze((route: SceneRouteEffect | null) => {
    if (route === null)
        throw new RangeError("Active Scene route cannot be empty");
    activateAuthoredScene(route.sceneId, route);
})), sceneEffectPreparer = Object.freeze((commands: Parameters<typeof preparePresentationEffectLane>[2]) => preparePresentationEffectLane("scene",
scenePresentationEffectAuthority, commands)), sceneRouteEffectPreparer = Object.freeze((commands: Parameters<typeof prepareSceneRouteEffectLane>[1]) =>
prepareSceneRouteEffectLane(sceneRouteEffectAuthority, commands)), uiEffectPreparer = Object.freeze((commands:
Parameters<typeof preparePresentationEffectLane>[2]) => preparePresentationEffectLane("ui", uiPresentationEffectAuthority, commands));
void sceneEffectPreparer;
void sceneRouteEffectPreparer;
void uiEffectPreparer;
setEventAuthoringNavigator(eventAuthoringUi, (domain, sourceId) => {
    selectWorkbenchDomain(workbenchRouter, domain);
    if (domain === "world" && sourceId !== null)
        revealWorldSceneEntity(worldSceneAuthorityUi, sourceId, true);
});
const dataAuthoringUi = initializeDataAuthoringUi(document);
const campaignFlagAuthority = createCampaignFlagAuthority(Object.freeze([Object.freeze({ id: "campaign.started",
        type: "boolean" as const, lifetime: "campaign" as const, reset: "campaign" as const, initial: false }), Object.freeze({
        id: "global.accessibility-seen", type: "boolean" as const, lifetime: "global" as const, reset: "manual" as const, initial: false
    })]), 1024);
const campaignFlagsUi = initializeCampaignFlagsUi(document.querySelector<HTMLElement>("#campaign-flags-root")!, campaignFlagAuthority, () => Date.now());
const dataRuntimeWatch = createRuntimeWatch(1024), dataRuntimeWatchUi = initializeDataRuntimeWatchUi(document
    .querySelector<HTMLElement>("#data-runtime-watch-root")!, Object.freeze([]), () => Object.freeze({}), dataRuntimeWatch);
let dataRuntimeWatchPrior = readDataAuthoringSnapshot(dataAuthoringUi), dataRuntimeWatchTick = 0;
setDataAuthoringChangePublisher(dataAuthoringUi, current => {
    for (const owner of current.owners)
        for (const definition of current.definitions) {
            const oldValue = dataRuntimeWatchPrior.values[owner.id]?.[definition.id] ?? null, newValue = current.values[owner.id]?.[definition.id] ?? null;
            if (!Object.is(oldValue, newValue))
                appendRuntimeWatch(dataRuntimeWatch,
                Object.freeze({ tick: ++dataRuntimeWatchTick, source: `owner.${owner.id}`, key: `value.${definition.id}`, oldValue, newValue,
                    causalId: "data.authoring", replayFrame: dataRuntimeWatchTick }));
        }
    dataRuntimeWatchPrior = current;
    refreshDataRuntimeWatchUi(dataRuntimeWatchUi);
});
const defaultTypedDataBindings = Object.freeze([Object.freeze({ id: "binding.health-hud", sourceId: "player.health", target: "ui-hud" as const,
        targetId: "hud.health", valueType: "number" as const })]), typedDataBindingStorageKey = () => `axiom.bindings.${projectUi.workspace.project.projectId}`;
const loadTypedDataBindingDefinitions = () => {
    try {
        const value = JSON.parse(localStorage.getItem(typedDataBindingStorageKey()) ?? "null") as unknown;
        if (!Array.isArray(value))
            return defaultTypedDataBindings;
        return Object.freeze(value.map(definition => Object.freeze({ ...definition })));
    }
    catch {
        return defaultTypedDataBindings;
    }
};
const typedDataBindingEditorUi = initializeTypedDataBindingEditorUi(document.querySelector<HTMLElement>("#typed-data-binding-editor-root")!,
loadTypedDataBindingDefinitions(), definitions => localStorage.setItem(typedDataBindingStorageKey(), JSON.stringify(definitions)));
const starterItemId = "00000000000000000000000000000010", equipmentDefinitions = Object.freeze([Object.freeze({ id: "hand",
        accepts: Object.freeze([starterItemId]), conflicts: Object.freeze([]) })]), equipmentInventory = Object.freeze({ [starterItemId]: 1 });
const equipmentLoadout = createEquipmentLoadout(equipmentDefinitions), equipmentStorageKey = () => `axiom.equipment.${projectUi.workspace.project.projectId}`;
const restoreEquipmentLoadout = () => {
    let item: string | null = null;
    try {
        const value = JSON.parse(localStorage.getItem(equipmentStorageKey()) ?? "null") as unknown;
        item = value === starterItemId ? starterItemId : null;
    }
    catch {
        item = null;
    }
    setEquipmentSlot(equipmentLoadout, "hand", item, item === null ? 0 : equipmentInventory[starterItemId]);
    refreshEquipmentInspectorUi(equipmentInspectorUi);
};
const equipmentInspectorUi
= initializeEquipmentInspectorUi(document.querySelector<HTMLElement>("#equipment-inspector-root")!, equipmentLoadout, equipmentDefinitions,
() => equipmentInventory, snapshot => localStorage.setItem(equipmentStorageKey(), JSON.stringify(snapshot.slots["hand"] ?? null)));
restoreEquipmentLoadout();
const saveProfileAuthority = createSaveProfileAuthority(8, 1, (value, version) => {
    if (version !== 1 || typeof value !== "object" || value === null || Array.isArray(value)
        || (value as Record<string, unknown>)["schemaVersion"] !== 1
        || typeof (value as Record<string, unknown>)["data"] !== "object")
        throw new TypeError("Save profile payload is invalid");
    return value;
}, async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
const saveProfileUi = initializeSaveProfileUi(document.querySelector<HTMLElement>("#save-profile-root")!,
saveProfileAuthority, () => Object.freeze({ schemaVersion: 1, data: readDataAuthoringSnapshot(dataAuthoringUi) }), () => Object.freeze([]), value => {
    const record = value as Readonly<{
        schemaVersion: number;
        data: ReturnType<typeof readDataAuthoringSnapshot>;
    }>;
    if (record.schemaVersion !== 1)
        throw new RangeError("Save profile version is unsupported");
    replaceDataAuthoringSnapshot(dataAuthoringUi, record.data);
}, () => Date.now());
const saveProfileAutosavePolicy
= createSaveProfileAutosavePolicy(60000, 4), saveProfileStorageKey = () => `axiom.save.${projectUi.workspace.project.projectId}`;
let saveProfileProjectId = projectUi.workspace.project.projectId;
void restoreProfilesFromLocalStorage(saveProfileAuthority, localStorage, saveProfileStorageKey())
    .then(() => refreshSaveProfileUi(saveProfileUi)).catch(() => undefined);
const saveProfileAutosaveTimer = window.setInterval(() => {
    void (async () => {
        const activeProjectId = projectUi.workspace.project.projectId;
        if (activeProjectId !== saveProfileProjectId) {
            await replaceProfileStorageRecords(saveProfileAuthority, Object.freeze([]));
            saveProfileProjectId = activeProjectId;
            await restoreProfilesFromLocalStorage(saveProfileAuthority, localStorage, saveProfileStorageKey());
            refreshSaveProfileUi(saveProfileUi);
        }
        const value = Object.freeze({ schemaVersion: 1, data: readDataAuthoringSnapshot(dataAuthoringUi) }),
        receipt = await serviceSaveProfileAutosave(saveProfileAutosavePolicy, saveProfileAuthority, value, Date.now());
        if (receipt.status === "saved") {
            persistProfilesToLocalStorage(saveProfileAuthority, localStorage, saveProfileStorageKey());
            refreshSaveProfileUi(saveProfileUi);
        }
    })().catch(() => undefined);
}, 60000);
const defaultDerivedValues: readonly DerivedValueDefinition[] = Object.freeze([Object.freeze({ id: "score.total",
        expression: Object.freeze({ kind: "constant" as const, value: 0 }) })]);
const derivedValueEditorUi = initializeDerivedValueEditorUi(document.querySelector<HTMLElement>("#derived-value-editor-root")!, defaultDerivedValues);
const createDefaultDataTable = (): DataTable => createDataTable(Object.freeze([
    Object.freeze({ id: "record.name", label: "Name", type: "string" as const, required: true }),
    Object.freeze({ id: "record.value", label: "Value", type: "number" as const, required: true }),
    Object.freeze({ id: "record.enabled", label: "Enabled", type: "boolean" as const, required: true }),
    Object.freeze({ id: "record.rarity", label: "Rarity", type: "enum" as const, required: true,
        enumValues: Object.freeze(["common", "uncommon", "rare", "legendary"]) }),
    Object.freeze({ id: "record.asset", label: "Asset", type: "reference" as const, required: false, referenceKind: "asset" }),
]), 100000, Object.freeze({ schemaId: "game.custom", tableId: "records.main" }));
let dataTable = createDefaultDataTable();
let dataTableEditorUi = initializeDataTableEditorUi(document.querySelector<HTMLElement>("#data-table-editor-root")!, dataTable,
    Object.freeze({ options: (kind: string) => Object.freeze((kind === "asset" ? projectUi.workspace.project.assets
        : kind === "scene" ? projectUi.workspace.project.scenes : kind === "data" ? projectUi.workspace.project.data : [])
        .map(value => Object.freeze({ id: value.id, label: value.name }))) }));
const defaultGenericSchema: GenericSchemaDefinition = Object.freeze({ id: "game.custom", version: 1, migrations: Object.freeze([]),
    root: Object.freeze({ kind: "record" as const, docs: "Project custom data", fields: Object.freeze([]) }) });
const genericSchemaEditorUi = initializeGenericSchemaEditorUi(document.querySelector<HTMLElement>("#generic-schema-editor-root")!, defaultGenericSchema);
const defaultDeclaredScopes: readonly DeclaredScopeDefinition[] = Object.freeze([Object.freeze({ id: "game.custom",
        schemaId: "game.custom", scope: "scene" as const, reset: "scene" as const, version: 1, migrations: Object.freeze([]) })]);
const declaredScopeEditorUi = initializeDeclaredScopeEditorUi(document.querySelector<HTMLElement>("#declared-scope-editor-root")!, defaultDeclaredScopes);
const dataSafetyPolicy = compileDataSafetyPolicy(Object.freeze([Object.freeze({ id: "game.custom", schemaId: "game.custom",
        privacy: "public" as const, export: "include" as const, maximumSerializedBytes: 16777216, maximumNodes: 1000000,
        maximumStringCodeUnits: 1048576, maximumArrayLength: 100000, maximumRecordKeys: 65536, maximumResidentBytes: 67108864 })]));
const dataSafetyDiagnosticsUi = initializeDataSafetyDiagnosticsUi(document.querySelector<HTMLElement>("#data-safety-diagnostics-root")!,
dataSafetyPolicy, () => Object.freeze({ "game.custom": readGenericSchemaEditorDefinition(genericSchemaEditorUi) }));
const defaultLocalizationCatalog: LocalizationCatalogDefinition = Object.freeze({ defaultLocale: "en-AU",
    locales: Object.freeze(["en-AU"]), messages: Object.freeze([Object.freeze({ key: "ui.ready",
            placeholders: Object.freeze([]), translations: Object.freeze({ "en-AU": "Ready" }) })]) });
const localizationCatalogEditorUi = initializeLocalizationCatalogEditorUi(document.querySelector<HTMLElement>("#localization-catalog-editor-root")!,
defaultLocalizationCatalog, definition => replaceLocalizedCaptionEditorCatalog(localizedCaptionEditorUi, definition));
const defaultLocalizedCaptions: readonly LocalizedCaptionCue[] = Object.freeze([Object.freeze({ id: "cue.ready", startSeconds: 0,
        endSeconds: 1.2, messageKey: "ui.ready", arguments: Object.freeze({}), speaker: null })]);
const localizedCaptionEditorUi = initializeLocalizedCaptionEditorUi(document
    .querySelector<HTMLElement>("#localized-caption-editor-root")!, defaultLocalizedCaptions, defaultLocalizationCatalog);
const narrativeAuthoringUi = initializeNarrativeAuthoringUi(document, eventAuthoringUi, dataAuthoringUi);
const defaultNarrativeNodes = readNarrativeAuthoringNodes(narrativeAuthoringUi);
const projectTemplateUi = initializeProjectTemplateUi(document, engineCapabilityRegistry, async template => {
    const manifest = template.manifest;
    await materializeProjectUiProject(projectUi, template.title, async () => {
        materializeProjectTemplateWorld(worldSceneSession, template, Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({
                enabled: true
            }) }), Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0, positionY: 0, positionZ: 0,
                rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 }) }));
        const projectedWorldDocument = materializeInteractiveOpenStates(worldSceneSession);
        if (projectUi.workspace.project.scenes.length < 2) {
            const now = Date.now(), targetId = generateWorkspaceProjectId(projectUi.workspace, now);
            await commitWorkspaceMultiSceneEdit(projectUi.workspace, Object.freeze({ kind: "create", sceneId: targetId,
                name: `${template.title} Outcome` }), generateWorkspaceProjectId(projectUi.workspace, now + 1));
        }
        let transitionPrior = projectedWorldDocument, priorResidencyPlan = composeSceneStreamingPlan(projectUi
            .workspace.project, projectUi.workspace.project.scenes[0]!.id, Object.freeze([]), 65535), rollbackResidencyPlan = priorResidencyPlan;
        const nextSceneTransitionPlayOwner = createSceneTransitionPlayOwner(Object
            .freeze(projectUi.workspace.project.scenes.map(scene => scene.id)), projectUi.workspace.project.scenes[0]!.id, Object.freeze({
            prepareWorld: Object.freeze(async (sceneId: string) => {
                transitionPrior = readWorldSceneSessionDocument(worldSceneSession);
                return decodeWorkspaceSceneDocument(copyWorkspaceWorldScene(projectUi.workspace, sceneId).payload);
            }),
            prepareRenderer: Object.freeze(async (sceneId: string) => sceneId),
            prepareResidency: Object.freeze(async (sceneId: string) => Object.freeze({ prior: priorResidencyPlan,
                next: composeSceneStreamingPlan(projectUi.workspace.project, sceneId, Object.freeze([]), 65535) })),
            publishResidency: Object.freeze(async (candidate: {
                readonly prior: typeof priorResidencyPlan;
                readonly next: typeof priorResidencyPlan;
            }) => {
                rollbackResidencyPlan = candidate.prior;
                await applySceneStreamingPlan(sceneStreamingRuntime, candidate.next);
                priorResidencyPlan = candidate.next;
            }),
            rollbackResidency: Object.freeze(async () => {
                await applySceneStreamingPlan(sceneStreamingRuntime, rollbackResidencyPlan);
                priorResidencyPlan = rollbackResidencyPlan;
            }),
            publishWorld: Object.freeze((candidate: WorldSceneDocument) => { replaceWorldSceneSessionDocument(worldSceneSession, candidate); }),
            publishRenderer: Object.freeze((sceneId: string) => {
                activeSceneRoute = Object.freeze({ sceneId, outcome: "scene.active",
                    objectiveId: "0".repeat(32) });
                refreshMultiSceneUi(multiSceneUi, sceneId);
            }),
            rollbackWorld: Object.freeze(() => { replaceWorldSceneSessionDocument(worldSceneSession, transitionPrior); })
        }));
        const previousSceneTransitionPlayOwner = sceneTransitionPlayOwner;
        sceneTransitionPlayOwner = nextSceneTransitionPlayOwner;
        const strategyTypes = Object.freeze([...new Set(manifest.entities.flatMap(entity => entity.componentTypes))]);
        let nextStrategyEconomyVisibilityOwner: StrategyEconomyVisibilityOwner | null = null;
        try {
            nextStrategyEconomyVisibilityOwner = createStrategyEconomyVisibilityOwner(strategyTypes);
        }
        catch (error) {
            if (!(error instanceof RangeError))
                throw error;
        }
        const previousStrategyEconomyVisibilityOwner = strategyEconomyVisibilityOwner;
        if (strategyTickOwner !== null) {
            destroyStrategyTickOwner(strategyTickOwner);
            strategyTickOwner = null;
        }
        strategyEconomyVisibilityOwner = nextStrategyEconomyVisibilityOwner;
        let nextStrategyCommandPlayOwner: StrategyCommandPlayOwner | null = null;
        const strategyUnit = manifest.entities.find(entity => entity.componentTypes.includes("ai.formation-member"));
        if (strategyUnit !== undefined) {
            try {
                nextStrategyCommandPlayOwner = createStrategyCommandPlayOwner(strategyTypes, strategyUnit.id);
            }
            catch (error) {
                if (!(error instanceof RangeError))
                    throw error;
            }
        }
        const previousStrategyCommandPlayOwner = strategyCommandPlayOwner;
        strategyCommandPlayOwner = nextStrategyCommandPlayOwner;
        let nextPrefabUnitPlayOwner: PrefabUnitPlayOwner | null = null;
        try {
            nextPrefabUnitPlayOwner = createPrefabUnitPlayOwner(strategyTypes);
        }
        catch (error) {
            if (!(error instanceof RangeError))
                throw error;
        }
        const previousPrefabUnitPlayOwner = prefabUnitPlayOwner;
        prefabUnitPlayOwner = nextPrefabUnitPlayOwner;
        let nextStrategyOutcomePlayOwner: StrategyOutcomePlayOwner | null = null;
        if (strategyCommandPlayOwner !== null)
            nextStrategyOutcomePlayOwner = createStrategyOutcomePlayOwner(manifest.flowNodes);
        const previousStrategyOutcomePlayOwner = strategyOutcomePlayOwner;
        strategyOutcomePlayOwner = nextStrategyOutcomePlayOwner;
        let nextStrategyInteractionPlayOwner: StrategyInteractionPlayOwner | null = null;
        if (strategyUnit !== undefined)
            nextStrategyInteractionPlayOwner = createStrategyInteractionPlayOwner(Object
                .freeze([strategyUnit.id]), manifest.entities.find(entity => entity.componentTypes.includes("strategy.selection"))?.id ?? strategyUnit.id);
        const previousStrategyInteractionPlayOwner = strategyInteractionPlayOwner;
        strategyInteractionPlayOwner = nextStrategyInteractionPlayOwner;
        let nextRpgDataPlayOwner: RpgDataPlayOwner | null = null;
        try {
            nextRpgDataPlayOwner = createRpgDataPlayOwner(strategyTypes);
        }
        catch (error) {
            if (!(error instanceof RangeError))
                throw error;
        }
        const previousRpgDataPlayOwner = rpgDataPlayOwner;
        rpgDataPlayOwner = nextRpgDataPlayOwner;
        let nextRpgFlowPlayOwner: RpgFlowPlayOwner | null = null;
        try {
            nextRpgFlowPlayOwner = createRpgFlowPlayOwner(strategyTypes, manifest.flowNodes);
        }
        catch (error) {
            if (!(error instanceof RangeError))
                throw error;
        }
        const previousRpgFlowPlayOwner = rpgFlowPlayOwner;
        rpgFlowPlayOwner = nextRpgFlowPlayOwner;
        let nextAnimationStatePlayOwner: AnimationStatePlayOwner | null = null;
        try {
            nextAnimationStatePlayOwner = createAnimationStatePlayOwner(strategyTypes);
        }
        catch (error) {
            if (!(error instanceof RangeError))
                throw error;
        }
        const previousAnimationStatePlayOwner = animationStatePlayOwner;
        animationStatePlayOwner = nextAnimationStatePlayOwner;
        let nextBowlingRoundPlayOwner: BowlingRoundPlayOwner | null = null;
        try {
            nextBowlingRoundPlayOwner = createBowlingRoundPlayOwner(strategyTypes);
        }
        catch (error) {
            if (!(error instanceof RangeError))
                throw error;
        }
        const previousBowlingRoundPlayOwner = bowlingRoundPlayOwner;
        bowlingRoundPlayOwner = nextBowlingRoundPlayOwner;
        const controllerSource = manifest.entities.find(entity => ["input.semantic-controller", "physics.character-controller"]
            .every(kind => entity.componentTypes.includes(kind)));
        let nextComponentPlayOwner: ComponentPlayOwner | null = null;
        if (controllerSource !== undefined) {
            const materialized = materializeTemplateComponents(controllerSource
                .id, Object.freeze(controllerSource.componentTypes.filter(kind => ["camera.first-person", "input.semantic-controller",
                "physics.character-controller"].includes(kind))), createCoreRuntimeComponentFactories());
            if (materialized.ready)
                nextComponentPlayOwner = createComponentPlayOwner(materialized.components);
        }
        const previousComponentPlayOwner = componentPlayOwner;
        componentPlayOwner = nextComponentPlayOwner;
        const navigationTypes = Object.freeze(manifest.entities.flatMap(entity => entity.componentTypes)
            .filter(kind => kind === "ai.navigation-agent" || kind === "navigation.surface"));
        let nextNavigationPlayOwner: NavigationPlayOwner | null = null;
        if (navigationTypes.includes("ai.navigation-agent") && navigationTypes.includes("navigation.surface")) {
            const navigationRecords = materializeTemplateComponents(manifest.id, navigationTypes, createCoreRuntimeComponentFactories());
            if (navigationRecords.ready)
                nextNavigationPlayOwner = createNavigationPlayOwner(navigationRecords.components);
        }
        const previousNavigationPlayOwner = navigationPlayOwner;
        navigationPlayOwner = nextNavigationPlayOwner;
        const combatEntities = manifest.entities.map(entity => {
            const types = Object.freeze(entity.componentTypes
                .filter(kind => kind === "combat.damageable" || kind === "combat.weapon"));
            return types.length === 0 ? null : Object.freeze({ entityId: entity.id,
                components: materializeTemplateComponents(entity.id, types, createCoreRuntimeComponentFactories()).components });
        }).filter(entity => entity !== null);
        let nextCombatPlayOwner: CombatPlayOwner | null = null;
        if (combatEntities.length >= 2)
            nextCombatPlayOwner = createCombatPlayOwner(Object.freeze(combatEntities));
        const previousCombatPlayOwner = combatPlayOwner;
        combatPlayOwner = nextCombatPlayOwner;
        const flowKinds = ["event.area-trigger", "event.objective-gate", "ui.data-binding", "ui.hud"];
        const flowEntities = Object.freeze(manifest.entities.flatMap(entity => {
            const kinds = Object.freeze(entity.componentTypes
                .filter(kind => flowKinds.includes(kind)));
            return kinds.length === 0 ? [] : [Object.freeze({ entityId: entity.id,
                    components: materializeTemplateComponents(entity.id, kinds, createCoreRuntimeComponentFactories()).components })];
        }));
        let nextFlowPresentationPlayOwner: FlowPresentationPlayOwner | null = null;
        try {
            nextFlowPresentationPlayOwner = createFlowPresentationPlayOwner(flowEntities, manifest.flowNodes, Object.freeze({
                setDoorOpen: Object.freeze((sourceEntityId: string, open: boolean) => {
                    const live = readWorldSceneSessionDocument(worldSceneSession), entity = live.entities.find(value => {
                        const metadata = value.components
                            .find(component => component.kind === "template.metadata");
                        const payload = metadata?.payload as Record<string, unknown> | undefined;
                        return payload?.["sourceEntityId"] === sourceEntityId;
                    });
                    if (entity === undefined)
                        throw new RangeError("World door source is missing");
                    return setInteractiveOpenState(worldSceneSession, entity.id, open);
                })
            }));
        }
        catch (error) {
            if (!(error instanceof RangeError))
                throw error;
        }
        const previousFlowPresentationPlayOwner = flowPresentationPlayOwner;
        flowPresentationPlayOwner = nextFlowPresentationPlayOwner;
        if (componentPlayOwner !== null) {
            replaceEngineCapabilityRegistry(engineCapabilityRegistry, Object.freeze([
                ...(navigationPlayOwner === null ? [] : [Object.freeze({ authority: "ai.navigation-mesh", apiVersion: 1,
                        capabilities: Object.freeze(navigationPlayOwner.capabilities.map(id => Object.freeze({ id,
                            minimumApiVersion: 1, maximumApiVersion: 1 }))) })]),
                ...(combatPlayOwner === null ? [] : [
                    Object.freeze({ authority: "game-data.store", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                                id: "combat.damage", minimumApiVersion: 1, maximumApiVersion: 1
                            })]) }),
                ]),
                ...(flowPresentationPlayOwner === null ? [] : [
                    ...(sceneTransitionPlayOwner === null ? [] : [Object.freeze({ authority: "scene-flow.routes", apiVersion: 1,
                            capabilities: Object.freeze([Object.freeze({ id: "flow.scene-transition",
                                    minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                    Object.freeze({ authority: "gameplay.trigger-runtime", apiVersion: 1,
                        capabilities: Object.freeze(["event.door", "event.objective"].map(id => Object.freeze({ id,
                            minimumApiVersion: 1, maximumApiVersion: 1 }))) })
                ]),
                Object.freeze({ authority: "input.semantic-resolver", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "input.player", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) }),
                ...(combatPlayOwner === null ? [] : [Object.freeze({ authority: "interaction.raycast", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "combat.weapon", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                Object.freeze({ authority: "physics.character-controller", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "physics.character", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) }),
                ...baseCapabilityDescriptors,
                ...(flowPresentationPlayOwner === null ? [] : [
                    Object.freeze({ authority: "scene-flow.state", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                                id: "flow.ending", minimumApiVersion: 1, maximumApiVersion: 1
                            })]) })
                ]),
                ...(componentPlayOwner.capabilities.includes("camera.first-person") ? [Object.freeze({ authority: "scene.camera", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "camera.first-person",
                                minimumApiVersion: 1, maximumApiVersion: 1 })]) })] : []),
                ...(flowPresentationPlayOwner === null ? [] : [Object.freeze({ authority: "ui.data-binding", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "ui.hud", minimumApiVersion: 1, maximumApiVersion: 1 })]) })])
            ]));
        }
        else replaceEngineCapabilityRegistry(engineCapabilityRegistry, Object.freeze([
                ...(navigationPlayOwner === null ? [] : [Object.freeze({ authority: "ai.navigation-mesh", apiVersion: 1,
                        capabilities: Object.freeze([...navigationPlayOwner.capabilities.map(id => Object.freeze({ id,
                                minimumApiVersion: 1, maximumApiVersion: 1 })), ...(strategyCommandPlayOwner === null ? [] : [Object.freeze({
                                    id: "navigation.formation", minimumApiVersion: 1, maximumApiVersion: 1
                                })])]) })]),
                ...(prefabUnitPlayOwner === null ? [] : [Object.freeze({ authority: "entity.prefab-template", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "prefab.units", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                ...(strategyInteractionPlayOwner === null ? [] : [Object.freeze({ authority: "game-data.store", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "strategy.ownership", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                ...(strategyEconomyVisibilityOwner === null ? [] : [
                    Object.freeze({ authority: "gameplay.resource-production-queue", apiVersion: 1, capabilities: Object.freeze([
                            Object.freeze({ id: "strategy.production", minimumApiVersion: 1, maximumApiVersion: 1 }),
                            Object.freeze({ id: "strategy.resources", minimumApiVersion: 1, maximumApiVersion: 1 })
                        ]) })
                ]),
                ...(strategyOutcomePlayOwner === null ? [] : [Object.freeze({ authority: "gameplay.trigger-runtime", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "flow.win-lose", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                ...(strategyCommandPlayOwner === null ? [] : [Object.freeze({ authority: "input.semantic-resolver", apiVersion: 1,
                        capabilities: Object.freeze([...(strategyInteractionPlayOwner === null ? [] : [Object.freeze({
                                    id: "input.strategy", minimumApiVersion: 1, maximumApiVersion: 1
                                })]), Object.freeze({ id: "strategy.commands",
                                minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                ...(strategyInteractionPlayOwner === null ? [] : [Object.freeze({ authority: "interaction.scene-picking", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "strategy.selection", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                ...baseCapabilityDescriptors,
                ...(strategyEconomyVisibilityOwner === null ? [] : [
                    Object.freeze({ authority: "render.fog-minimap-projection", apiVersion: 1, capabilities: Object.freeze([
                            Object.freeze({ id: "ui.fog-of-war", minimumApiVersion: 1, maximumApiVersion: 1 }),
                            Object.freeze({ id: "ui.minimap", minimumApiVersion: 1, maximumApiVersion: 1 })
                        ]) })
                ]),
                ...(strategyInteractionPlayOwner === null ? [] : [Object.freeze({ authority: "scene.camera", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "camera.strategy", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                ...(strategyEconomyVisibilityOwner === null ? [] : [Object.freeze({ authority: "ui.data-binding", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "ui.hud", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
            ]));
        if (rpgDataPlayOwner !== null) replaceEngineCapabilityRegistry(engineCapabilityRegistry, Object.freeze([
                ...(animationStatePlayOwner === null ? [] : [Object.freeze({ authority: "animation.player", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "animation.state-graph",
                                minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                Object.freeze({ authority: "game-data.store", apiVersion: 1, capabilities: Object.freeze([
                        Object.freeze({ id: "data.equipment", minimumApiVersion: 1, maximumApiVersion: 1 }),
                        Object.freeze({ id: "data.stats", minimumApiVersion: 1, maximumApiVersion: 1 })
                    ]) }),
                ...(rpgFlowPlayOwner === null ? [] : [Object.freeze({ authority: "gameplay.trigger-runtime", apiVersion: 1,
                        capabilities: Object.freeze(["event.cinematic", "event.dialogue", "event.encounter", "event.quest"].map(id => Object.freeze({ id,
                            minimumApiVersion: 1, maximumApiVersion: 1 }))) })]),
                ...(componentPlayOwner === null ? [] : [
                    Object.freeze({ authority: "input.semantic-resolver", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                                id: "input.player", minimumApiVersion: 1, maximumApiVersion: 1
                            })]) }),
                    Object.freeze({ authority: "physics.character-controller", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                                id: "physics.character", minimumApiVersion: 1, maximumApiVersion: 1
                            })]) })
                ]),
                ...baseCapabilityDescriptors,
                ...(sceneTransitionPlayOwner === null ? [] : [Object.freeze({ authority: "scene-flow.routes", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "flow.scene-transition",
                                minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                ...(rpgFlowPlayOwner === null ? [] : [Object.freeze({ authority: "scene-flow.state", apiVersion: 1,
                        capabilities: Object.freeze([Object.freeze({ id: "data.campaign-flags", minimumApiVersion: 1, maximumApiVersion: 1 }),
                            Object.freeze({ id: "flow.ending", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]),
                Object.freeze({ authority: "ui.data-binding", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "ui.hud", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) })
            ]));
        if (bowlingRoundPlayOwner !== null)
            replaceEngineCapabilityRegistry(engineCapabilityRegistry, Object.freeze([
                Object.freeze({ authority: "game-data.store", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "data.derived-scoring", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) }),
                Object.freeze({ authority: "gameplay.trigger-runtime", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "event.round-flow", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) }),
                Object.freeze({ authority: "input.semantic-resolver", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "input.ball", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) }),
                Object.freeze({ authority: "physics.world", apiVersion: 1, capabilities: Object.freeze([
                        Object.freeze({ id: "physics.angular-body", minimumApiVersion: 1, maximumApiVersion: 1 }),
                        Object.freeze({ id: "physics.compound-collider", minimumApiVersion: 1, maximumApiVersion: 1 }),
                        Object.freeze({ id: "physics.contact-events", minimumApiVersion: 1, maximumApiVersion: 1 }),
                        Object.freeze({ id: "physics.settle-events", minimumApiVersion: 1, maximumApiVersion: 1 })
                    ]) }),
                Object.freeze({ authority: "physics.replay", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "physics.replay", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) }),
                Object.freeze({ authority: "entity.prefab-template", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "prefab.rack", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) }),
                ...baseCapabilityDescriptors, Object.freeze({ authority: "ui.data-binding", apiVersion: 1, capabilities: Object.freeze([Object.freeze({
                            id: "ui.scorecard", minimumApiVersion: 1, maximumApiVersion: 1
                        })]) })
            ]));
        if (previousComponentPlayOwner !== null)
            destroyComponentPlayOwner(previousComponentPlayOwner);
        if (previousNavigationPlayOwner !== null)
            destroyNavigationPlayOwner(previousNavigationPlayOwner);
        if (previousCombatPlayOwner !== null)
            destroyCombatPlayOwner(previousCombatPlayOwner);
        if (previousFlowPresentationPlayOwner !== null)
            destroyFlowPresentationPlayOwner(previousFlowPresentationPlayOwner);
        if (previousSceneTransitionPlayOwner !== null)
            destroySceneTransitionPlayOwner(previousSceneTransitionPlayOwner);
        if (previousStrategyEconomyVisibilityOwner !== null)
            destroyStrategyEconomyVisibilityOwner(previousStrategyEconomyVisibilityOwner);
        if (previousStrategyCommandPlayOwner !== null)
            destroyStrategyCommandPlayOwner(previousStrategyCommandPlayOwner);
        if (previousPrefabUnitPlayOwner !== null)
            destroyPrefabUnitPlayOwner(previousPrefabUnitPlayOwner);
        if (previousStrategyOutcomePlayOwner !== null)
            destroyStrategyOutcomePlayOwner(previousStrategyOutcomePlayOwner);
        if (previousStrategyInteractionPlayOwner !== null)
            destroyStrategyInteractionPlayOwner(previousStrategyInteractionPlayOwner);
        if (previousRpgDataPlayOwner !== null)
            destroyRpgDataPlayOwner(previousRpgDataPlayOwner);
        if (previousRpgFlowPlayOwner !== null)
            destroyRpgFlowPlayOwner(previousRpgFlowPlayOwner);
        if (previousAnimationStatePlayOwner !== null)
            destroyAnimationStatePlayOwner(previousAnimationStatePlayOwner);
        if (previousBowlingRoundPlayOwner !== null)
            destroyBowlingRoundPlayOwner(previousBowlingRoundPlayOwner);
        worldRuntimeProjection = replaceWorldRuntimeProjection(worldRuntimeProjection, projectedWorldDocument);
        const componentTypes = [...new Set(manifest.entities.flatMap(entity => entity.componentTypes))].sort();
        const definitions = Object.freeze(componentTypes.map((label, index) => Object.freeze({ id: (index + 1).toString(16).padStart(32, "0"),
            label: label.slice(0, 64), kind: "number" as const, scope: "entity" as const, minimum: 0, maximum: 1000000, defaultValue: 0 })));
        const owners = Object.freeze(manifest.entities.map(entity => Object.freeze({ id: entity.id, label: entity.id.slice(0, 8) })));
        const values = Object.freeze(Object.fromEntries(owners.map(owner => [owner.id,
            Object.freeze(Object.fromEntries(definitions.map(definition => [definition.id, 0])))])));
        replaceDataAuthoringSnapshot(dataAuthoringUi, Object.freeze({ definitions, owners, values }));
        const events = Object.freeze(manifest.flowNodes.map(node => Object.freeze({ id: node.id, typeId: `flow.${node.kind}`,
            targetEntityId: null, nextIds: Object.freeze([...node.next]) })));
        replaceEventAuthoringNodes(eventAuthoringUi, events);
        replaceEventRuntimeRowNodes(eventRuntimeRowUi, events);
        const narrative = Object.freeze(manifest.flowNodes.map(node => Object.freeze({ id: node.id,
            kind: node.kind === "action" ? "objective" as const : node.kind === "entry" ? "dialogue" as const : "outcome" as const,
            text: `${manifest.title}: ${node.kind}`, nextIds: Object.freeze([...node.next]), eventNodeId: node.id,
            dataDefinitionId: null, dataOwnerId: null })));
        replaceNarrativeAuthoringNodes(narrativeAuthoringUi, narrative);
        await persistProjectUiMaterialization(projectUi);
        refreshProjectTemplateUi(projectTemplateUi);
    });
}, async (template) => {
    const eventNodes = readEventAuthoringNodes(eventAuthoringUi), entry = eventNodes.find(node => node.id === template.play.startFlowNodeId);
    if (entry === undefined)
        throw new RangeError("Template Play entry is not materialized in the active Event authority");
    const candidate = compileRuntimeDocumentLaunch(eventNodes,
    readNarrativeAuthoringNodes(narrativeAuthoringUi), readDataAuthoringSnapshot(dataAuthoringUi), template.play.startFlowNodeId);
    let eventOwnerCandidate: AuthoredEventPlayOwner;
    try {
        eventOwnerCandidate = createAuthoredEventPlayOwner(eventNodes, readEventRuntimeRowRecords(eventRuntimeRowUi), 1024, Object.freeze({
            data: dataEffectPreparer, spawn: worldSpawnEffectPreparer, scene: sceneEffectPreparer, ui: uiEffectPreparer
        }), objectiveEffectPreparer);
    }
    catch (error) {
        destroyRuntimeDocumentLaunch(candidate);
        throw error;
    }
    let eventReceipts;
    try {
        const data = readGameDataCoordinatorSnapshot(gameDataCoordinator!), ai = readGameAiCoordinatorSnapshot(gameAiCoordinator!),
        physics = readGamePhysicsCoordinatorSnapshot(gamePhysicsCoordinator!), nowSeconds = performance.now() / 1000;
        publishLiveEventConditionSources(eventOwnerCandidate, 0, Object.freeze({ inventory: Object.freeze({
                starter: equipmentInventory[starterItemId]
            }), animation: Object.freeze({ available: engine !== null }),
            aiState: ai.state.toLowerCase(), sceneState: readSceneFlowState(sceneFlowState).sceneId,
            contactKeys: Object.freeze(physics.contacts > 0 ? ["physics.contact"] : []), inputKeys: Object.freeze([]),
            sceneSeconds: physics.tick / 60, gameSeconds: Math.max(0, data.generation / 60), realSeconds: nowSeconds }));
        eventReceipts = serviceAuthoredEventPlayOwner(eventOwnerCandidate, 0, 4096);
    }
    catch (error) {
        destroyAuthoredEventPlayOwner(eventOwnerCandidate);
        destroyRuntimeDocumentLaunch(candidate);
        throw error;
    }
    let forkCandidate;
    try {
        forkCandidate = createRuntimeDocumentPlayFork(candidate);
    }
    catch (error) {
        destroyAuthoredEventPlayOwner(eventOwnerCandidate);
        destroyRuntimeDocumentLaunch(candidate);
        throw error;
    }
    const worldAtPlayStart = readWorldSceneSessionDocument(worldSceneSession), assetsAtPlayStart = copyAssetLibraryMetadata(assetLibraryUi);
    let worldAtPlayEnd = worldAtPlayStart;
    bindRuntimeDocumentPlayAuthorities(forkCandidate, worldAtPlayStart, assetsAtPlayStart);
    let entryReceipt;
    try {
        entryReceipt = serviceRuntimeDocumentEntry(forkCandidate);
    }
    catch (error) {
        destroyRuntimeDocumentPlayFork(forkCandidate);
        destroyRuntimeDocumentLaunch(candidate);
        destroyAuthoredEventPlayOwner(eventOwnerCandidate);
        throw error;
    }
    const previousFork = runtimeDocumentPlayFork, previous = runtimeDocumentLaunch;
    runtimeDocumentPlayFork = forkCandidate;
    runtimeDocumentLaunch = candidate;
    const previousEventOwner = authoredEventPlayOwner;
    authoredEventPlayOwner = eventOwnerCandidate;
    if (authoredEventPublisherTimer !== 0)
        clearInterval(authoredEventPublisherTimer);
    authoredEventPlayStartSeconds = performance.now() / 1000;
    authoredEventPublisherTimer = window.setInterval(() => {
        if (authoredEventPlayOwner === null)
            return;
        try {
            const ai
            = readGameAiCoordinatorSnapshot(gameAiCoordinator!), physics = readGamePhysicsCoordinatorSnapshot(gamePhysicsCoordinator!),
            realSeconds = performance.now() / 1000, playSeconds = realSeconds - authoredEventPlayStartSeconds;
            publishLiveEventConditionSources(authoredEventPlayOwner, authoredEventPlayOwner.generation, Object.freeze({
                inventory: Object.freeze({ starter: equipmentInventory[starterItemId] }),
                animation: Object.freeze({ available: engine !== null }), aiState: ai.state.toLowerCase(),
                sceneState: readSceneFlowState(sceneFlowState).sceneId,
                contactKeys: Object.freeze(physics.contacts > 0 ? ["physics.contact"] : []), inputKeys: Object.freeze([]),
                sceneSeconds: physics.tick / 60, gameSeconds: playSeconds, realSeconds
            }));
            const receipts = serviceAuthoredEventPlayOwner(authoredEventPlayOwner, Math.floor(playSeconds * 60), 4096);
            if (receipts.length > 0)
                publishEventRuntimeTrace(eventAuthoringUi, receipts);
        }
        catch (error) {
            eventRuntimeStatus.textContent = `Event publisher paused · ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, 100);
    if (previousEventOwner !== null)
        destroyAuthoredEventPlayOwner(previousEventOwner);
    publishEventRuntimeTrace(eventAuthoringUi, eventReceipts);
    playAuthoringWorldSnapshot = worldAtPlayStart;
    playAuthoringAssetSnapshot = assetsAtPlayStart;
    if (previousFork !== null)
        destroyRuntimeDocumentPlayFork(previousFork);
    if (previous !== null)
        destroyRuntimeDocumentLaunch(previous);
    bindEventDebugUiToAuthoredNodes(eventDebugUi, copyRuntimeDocumentEventNodes(candidate), entry.id);
    selectEventAuthoringNode(eventAuthoringUi, entry.id);
    const behavior: Record<string, boolean | number | string | null> = {};
    if (flowPresentationPlayOwner !== null) {
        const trigger = template.manifest.entities
            .find(entity => entity.componentTypes.includes("event.area-trigger"));
        if (trigger !== undefined) {
            const receipt = flowPresentationPlayOwner.activate(trigger.id, true);
            behavior["doorOpen"] = true;
            behavior["objectiveComplete"] = receipt.objectiveComplete;
            worldAtPlayEnd = readWorldSceneSessionDocument(worldSceneSession);
        }
    }
    if (sceneTransitionPlayOwner !== null) {
        const target = projectUi.workspace.project.scenes
            .find(scene => scene.id !== sceneTransitionPlayOwner!.activeSceneId);
        if (target !== undefined) {
            const receipt = await sceneTransitionPlayOwner.transition(target.id);
            behavior["activeSceneId"] = receipt.activeSceneId;
        }
    }
    if (strategyCommandPlayOwner !== null) {
        const dispatch = strategyCommandPlayOwner.command(10, 10);
        behavior["strategyPendingUnits"] = dispatch.pendingCount;
    }
    if (strategyEconomyVisibilityOwner !== null) {
        const accepted = strategyEconomyVisibilityOwner.enqueue(Object.freeze({
            id: "83000000000000000000000000000001", outputAssetId: "83000000000000000000000000000002", durationTicks: 2,
            costs: Object.freeze([Object.freeze({ resourceId: "81000000000000000000000000000001", amount: 100 })])
        }), "83000000000000000000000000000003", "83000000000000000000000000000004", 0), frame = strategyEconomyVisibilityOwner.frame(1);
        const snapshot = strategyEconomyVisibilityOwner.snapshot();
        behavior["productionAccepted"] = accepted;
        behavior["fogVisibleCells"] = frame.fog.visibleCount;
        behavior["resourceAmount"] = snapshot.resourceAmount;
        behavior["minimapContacts"] = snapshot.minimap.length;
        behavior["hudQueuedJobs"] = snapshot.queuedJobs;
        strategyTickOwner = createStrategyTickOwner(strategyEconomyVisibilityOwner, 100);
    }
    if (prefabUnitPlayOwner !== null) {
        const prefab = prefabUnitPlayOwner.instantiate("019b86c7-4100-7000-8000-000000000004");
        behavior["prefabEntityCount"] = prefab.entityCount;
    }
    if (strategyOutcomePlayOwner !== null) {
        const outcome = strategyOutcomePlayOwner.resolve(true);
        behavior["strategyOutcome"] = outcome.outcome;
        behavior["strategyOutcomeNodeId"] = outcome.nodeId;
    }
    if (strategyInteractionPlayOwner !== null) {
        const entity = template.manifest.entities
            .find(value => value.componentTypes.includes("ai.formation-member"))!, receipt = strategyInteractionPlayOwner.interact(entity.id);
        behavior["strategyCameraZoom"] = receipt.zoom;
        behavior["strategyInputAction"] = receipt.actionId;
        behavior["strategySelectedEntityId"] = receipt.selectedEntityId;
        behavior["strategyOwnerId"] = receipt.ownerId;
    }
    if (rpgDataPlayOwner !== null) {
        const receipt = rpgDataPlayOwner.equipAndRead();
        behavior["equippedItemId"] = receipt.equippedItemId;
        behavior["health"] = receipt.health;
        behavior["mana"] = receipt.mana;
        behavior["hudText"] = receipt.hudText;
    }
    if (componentPlayOwner !== null) {
        const receipt = componentPlayOwner.step(0, 1 / 60);
        behavior["playerInputTick"] = receipt.tick;
        behavior["characterGeneration"] = receipt.generation;
    }
    if (rpgFlowPlayOwner !== null) {
        const receipt = rpgFlowPlayOwner.advance();
        behavior["dialogue"] = receipt.dialogue;
        behavior["questActive"] = receipt.questActive;
        behavior["encounterActive"] = receipt.encounterActive;
        behavior["cinematic"] = receipt.cinematic;
        behavior["campaignFlag"] = receipt.campaignFlag;
        behavior["endingNodeId"] = receipt.endingNodeId;
    }
    if (animationStatePlayOwner !== null) {
        const receipt = animationStatePlayOwner.play();
        behavior["animationState"] = receipt.state;
        behavior["animationClipId"] = receipt.clipId;
    }
    if (bowlingRoundPlayOwner !== null) {
        const receipt = bowlingRoundPlayOwner.roll();
        behavior["ballReleased"] = receipt.inputReleased;
        behavior["angularSpeed"] = receipt.angularSpeed;
        behavior["settled"] = receipt.settled;
        behavior["score"] = receipt.score;
        behavior["bowlingRollCount"] = receipt.rollCount;
        behavior["bowlingComplete"] = receipt.complete;
        behavior["roundStatus"] = receipt.roundStatus;
        behavior["scorecard"] = receipt.scorecard;
        behavior["rackPrefabId"] = receipt.rackPrefabId;
        behavior["pinInstanceIds"] = receipt.pinInstanceIds;
        behavior["compoundBodyIds"] = receipt.compoundBodyIds;
        behavior["contactingPairs"] = receipt.contactingPairs;
        behavior["replayId"] = receipt.replayId;
        behavior["replayFrame"] = receipt.replayFrame;
        behavior["replayBytes"] = receipt.replayBytes;
    }
    replaceRuntimeDocumentPlayAuthorities(forkCandidate, worldAtPlayEnd, copyAssetLibraryMetadata(assetLibraryUi));
    latestRuntimePlayReceipt = composeRuntimeDocumentPlayReceipt(++runtimePlayOperation,
    projectUi.workspace.projectId, projectUi.workspace.project.revision, forkCandidate, entryReceipt, Object.freeze(behavior));
    document.querySelector<HTMLButtonElement>("#editor-play")!.click();
    return latestRuntimePlayReceipt;
});
void latestRuntimePlayReceipt;
const playReview = document.querySelector<HTMLButtonElement>("#editor-review-play")!,
playApply = document.querySelector<HTMLButtonElement>("#editor-apply-play")!, playReviewStatus = document
    .querySelector<HTMLOutputElement>("#editor-play-review-status")!, playChangeList = document.querySelector<HTMLDivElement>("#editor-play-change-list")!;
let reviewedPlayChanges: readonly RuntimeDocumentDataChange[] = Object.freeze([]);
let reviewedPlayGraphChanges: readonly RuntimeDocumentGraphChange[] = Object.freeze([]);
let reviewedPlayAuthorityChanges: readonly RuntimeDocumentAuthorityChange[] = Object.freeze([]);
const reviewPlayChanges = () => {
    if (runtimeDocumentPlayFork === null) {
        playReviewStatus.textContent = "Start Play before reviewing changes";
        playApply.disabled = true;
        return;
    }
    try {
        reviewedPlayChanges = reviewRuntimeDocumentPlayChanges(runtimeDocumentPlayFork, readDataAuthoringSnapshot(dataAuthoringUi));
        reviewedPlayGraphChanges = reviewRuntimeDocumentGraphChanges(runtimeDocumentPlayFork,
        readEventAuthoringNodes(eventAuthoringUi), readNarrativeAuthoringNodes(narrativeAuthoringUi));
        if (playAuthoringWorldSnapshot === null)
            throw new RangeError("Play authority baseline is missing");
        reviewedPlayAuthorityChanges = reviewRuntimeDocumentAuthorityChanges(runtimeDocumentPlayFork, playAuthoringWorldSnapshot, playAuthoringAssetSnapshot);
        const count = reviewedPlayChanges.length + reviewedPlayGraphChanges.length + reviewedPlayAuthorityChanges.length;
        playApply.disabled = count === 0;
        playChangeList.replaceChildren(...[...reviewedPlayChanges.map(change => Object.freeze({ id: change.id,
                label: `Data · ${change.ownerId} · ${change.definitionId}` })), ...reviewedPlayGraphChanges.map(change => Object.freeze({
                id: change.id, label: `${change.domain === "event" ? "Event" : "Narrative"} · ${change.nodeId}`
            })),
            ...reviewedPlayAuthorityChanges.map(change => Object.freeze({ id: change.id,
                label: `${change.domain === "world" ? "World" : "Asset"} · ${change.recordId}` }))].map(change => {
            const label = document.createElement("label"), input = document.createElement("input");
            input.type = "checkbox";
            input.checked = true;
            input.dataset["playChangeId"] = change.id;
            label.append(input, document.createTextNode(change.label));
            return label;
        }));
        playReviewStatus.textContent = count === 0 ? "No isolated authoring changes"
            : `${count} Data/Event/Narrative change${count === 1 ? "" : "s"} ready to apply`;
    }
    catch (error) {
        playApply.disabled = true;
        playReviewStatus.textContent
            = `Review failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
};
const applyPlayChanges = () => {
    try {
        const count = reviewedPlayChanges.length + reviewedPlayGraphChanges.length
            + reviewedPlayAuthorityChanges.length;
        if (count === 0 || runtimeDocumentPlayFork === null)
            throw new RangeError("Review Play changes first");
        const selected = new Set([...playChangeList.querySelectorAll<HTMLInputElement>("input[data-play-change-id]:checked")]
            .map(input => input.dataset["playChangeId"]!)), ids = Object.freeze(reviewedPlayChanges.map(change => change.id)
            .filter(id => selected.has(id)).sort()), graphIds = Object.freeze(reviewedPlayGraphChanges.map(change => change.id)
            .filter(id => selected.has(id)).sort()), selectedCount = ids.length + graphIds.length;
        const authorityIds = Object.freeze(reviewedPlayAuthorityChanges.map(change => change.id).filter(id => selected.has(id)).sort());
        const totalSelectedCount = selectedCount + authorityIds.length;
        if (totalSelectedCount === 0 || playAuthoringWorldSnapshot === null)
            throw new RangeError("Select at least one reviewed Play change");
        const dataCandidate = composeRuntimeDocumentSelectedChanges(readDataAuthoringSnapshot(dataAuthoringUi),
        reviewedPlayChanges, ids), graphCandidate = composeRuntimeDocumentSelectedGraphChanges(runtimeDocumentPlayFork,
        readEventAuthoringNodes(eventAuthoringUi), readNarrativeAuthoringNodes(narrativeAuthoringUi), reviewedPlayGraphChanges, graphIds);
        const authorityCandidate = composeRuntimeDocumentSelectedAuthorityChanges(runtimeDocumentPlayFork,
        playAuthoringWorldSnapshot, playAuthoringAssetSnapshot, reviewedPlayAuthorityChanges, authorityIds);
        replaceDataAuthoringSnapshot(dataAuthoringUi, dataCandidate);
        replaceEventAuthoringNodes(eventAuthoringUi, graphCandidate.events);
        replaceNarrativeAuthoringNodes(narrativeAuthoringUi, graphCandidate.narrative);
        replaceWorldSceneSessionDocument(worldSceneSession, authorityCandidate.world);
        replaceAssetLibraryMetadata(assetLibraryUi, authorityCandidate.assets);
        playReviewStatus.textContent = `${totalSelectedCount} selected authoring change${totalSelectedCount === 1 ? "" : "s"} applied`;
        reviewedPlayChanges = Object.freeze([]);
        reviewedPlayGraphChanges = Object.freeze([]);
        reviewedPlayAuthorityChanges = Object.freeze([]);
        playChangeList.replaceChildren();
        playApply.disabled = true;
    }
    catch (error) {
        playReviewStatus.textContent = `Apply failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
};
playReview.addEventListener("click", reviewPlayChanges);
playApply.addEventListener("click", applyPlayChanges);
setProjectTemplateBusyPublisher(projectTemplateUi, busy => setProjectUiExternalBusy(projectUi, busy));
setProjectTemplateReadinessPublisher(projectTemplateUi, (report, templateId) => {
    replaceWorkbenchProblems(workbenchProblems, composeCapabilityReadinessProblems(report, templateId));
    refreshWorkbenchProblemsUi(workbenchProblemsUi);
});
const defaultAuthoredEvents = readEventAuthoringNodes(eventAuthoringUi), defaultAuthoredData = readDataAuthoringSnapshot(dataAuthoringUi);
const destroyRuntime = () => {
    destroyAccessibilityAuditBridge(accessibilityAuditBridge);
    playReview.removeEventListener("click", reviewPlayChanges);
    playApply.removeEventListener("click", applyPlayChanges);
    if (runtimeDocumentPlayFork !== null) {
        destroyRuntimeDocumentPlayFork(runtimeDocumentPlayFork);
        runtimeDocumentPlayFork = null;
    }
    if (runtimeDocumentLaunch !== null) {
        destroyRuntimeDocumentLaunch(runtimeDocumentLaunch);
        runtimeDocumentLaunch = null;
    }
    if (authoredEventPlayOwner !== null) {
        destroyAuthoredEventPlayOwner(authoredEventPlayOwner);
        authoredEventPlayOwner = null;
    }
    if (authoredEventPublisherTimer !== 0) {
        clearInterval(authoredEventPublisherTimer);
        authoredEventPublisherTimer = 0;
    }
    setFrontendHubAssetViewerPublisher(frontendHub, null);
    setAssetViewerTexturePublisher(assetViewerUi, null);
    setAssetRigProfilePublisher(assetOverrideUi, null);
    setPhysicsAssetPublisher(physicsAssetUi, null);
    destroyPhysicsAssetUi(physicsAssetUi);
    hubNewProjectButton.removeEventListener("click", completeFrontendHubNewRoute, { capture: true });
    document.querySelector<HTMLButtonElement>("#project-create-confirm")!.removeEventListener("click", createFrontendHubProject);
    try {
        saveWorldSceneAuthoritySelection(worldSceneAuthorityUi, globalThis.localStorage);
    }
    catch { /* editor-only selection persistence is advisory */ }
    setWorldScenePrefabPublisher(worldSceneAuthorityUi, null);
    destroyWorldSceneAuthorityUi(worldSceneAuthorityUi);
    destroyFirstUseChecklistUi(firstUseChecklistUi);
    destroyEventAuthoringUi(eventAuthoringUi);
    destroyReversibleActionEffectAuthority(reversibleActionEffectAuthority);
    setDataAuthoringChangePublisher(dataAuthoringUi, null);
    destroyDataAuthoringUi(dataAuthoringUi);
    destroySaveProfileUi(saveProfileUi);
    clearInterval(saveProfileAutosaveTimer);
    destroySaveProfileAutosavePolicy(saveProfileAutosavePolicy);
    destroySaveProfileAuthority(saveProfileAuthority);
    destroyCampaignFlagsUi(campaignFlagsUi);
    destroyEquipmentInspectorUi(equipmentInspectorUi);
    destroyEquipmentLoadout(equipmentLoadout);
    destroyCampaignFlagAuthority(campaignFlagAuthority);
    destroyDataRuntimeWatchUi(dataRuntimeWatchUi);
    destroyRuntimeWatch(dataRuntimeWatch);
    destroyTypedDataBindingEditorUi(typedDataBindingEditorUi);
    destroyDerivedValueEditorUi(derivedValueEditorUi);
    destroyDataTableEditorUi(dataTableEditorUi);
    destroyDataTable(dataTable);
    destroyGenericSchemaEditorUi(genericSchemaEditorUi);
    destroyDeclaredScopeEditorUi(declaredScopeEditorUi);
    destroyDataSafetyDiagnosticsUi(dataSafetyDiagnosticsUi);
    destroyDataSafetyPolicy(dataSafetyPolicy);
    destroyLocalizationCatalogEditorUi(localizationCatalogEditorUi);
    destroyLocalizedCaptionEditorUi(localizedCaptionEditorUi);
    destroyNarrativeAuthoringUi(narrativeAuthoringUi);
    if (componentPlayOwner !== null) {
        destroyComponentPlayOwner(componentPlayOwner);
        componentPlayOwner = null;
    }
    if (navigationPlayOwner !== null) {
        destroyNavigationPlayOwner(navigationPlayOwner);
        navigationPlayOwner = null;
    }
    if (combatPlayOwner !== null) {
        destroyCombatPlayOwner(combatPlayOwner);
        combatPlayOwner = null;
    }
    if (flowPresentationPlayOwner !== null) {
        destroyFlowPresentationPlayOwner(flowPresentationPlayOwner);
        flowPresentationPlayOwner = null;
    }
    if (sceneTransitionPlayOwner !== null) {
        destroySceneTransitionPlayOwner(sceneTransitionPlayOwner);
        sceneTransitionPlayOwner = null;
    }
    if (strategyTickOwner !== null) {
        destroyStrategyTickOwner(strategyTickOwner);
        strategyTickOwner = null;
    }
    if (strategyEconomyVisibilityOwner !== null) {
        destroyStrategyEconomyVisibilityOwner(strategyEconomyVisibilityOwner);
        strategyEconomyVisibilityOwner = null;
    }
    if (strategyCommandPlayOwner !== null) {
        destroyStrategyCommandPlayOwner(strategyCommandPlayOwner);
        strategyCommandPlayOwner = null;
    }
    if (prefabUnitPlayOwner !== null) {
        destroyPrefabUnitPlayOwner(prefabUnitPlayOwner);
        prefabUnitPlayOwner = null;
    }
    if (strategyOutcomePlayOwner !== null) {
        destroyStrategyOutcomePlayOwner(strategyOutcomePlayOwner);
        strategyOutcomePlayOwner = null;
    }
    if (strategyInteractionPlayOwner !== null) {
        destroyStrategyInteractionPlayOwner(strategyInteractionPlayOwner);
        strategyInteractionPlayOwner = null;
    }
    if (rpgDataPlayOwner !== null) {
        destroyRpgDataPlayOwner(rpgDataPlayOwner);
        rpgDataPlayOwner = null;
    }
    if (rpgFlowPlayOwner !== null) {
        destroyRpgFlowPlayOwner(rpgFlowPlayOwner);
        rpgFlowPlayOwner = null;
    }
    if (animationStatePlayOwner !== null) {
        destroyAnimationStatePlayOwner(animationStatePlayOwner);
        animationStatePlayOwner = null;
    }
    if (bowlingRoundPlayOwner !== null) {
        destroyBowlingRoundPlayOwner(bowlingRoundPlayOwner);
        bowlingRoundPlayOwner = null;
    }
    setProjectTemplateBusyPublisher(projectTemplateUi, null);
    setProjectTemplateReadinessPublisher(projectTemplateUi, null);
    destroyProjectTemplateUi(projectTemplateUi);
    destroyEngineCapabilityRegistry(engineCapabilityRegistry);
    destroyWorldSceneSession(worldSceneSession);
    destroyAuthoredEventProgram(authoredEventProgram);
    destroyEventEffectCatalog(eventEffectCatalog);
    destroyHudDataBindings(hudDataBindings);
    destroyWorldRuntimeProjection(worldRuntimeProjection);
    destroyComponentSchemaRegistry(componentSchemaRegistry);
    destroyWorldWorkspace(worldWorkspace);
    destroyWorldPartitionUi(worldPartitionUi);
    setTerrainBrushPublisher(terrainBrushUi, null);
    setTerrainGraphPublisher(terrainBrushUi, null);
    destroyTerrainBrushUi(terrainBrushUi);
    setTerrainMaterialPublisher(terrainMaterialUi, null);
    destroyTerrainMaterialUi(terrainMaterialUi);
    destroyEnvironmentProfileUi(environmentProfileUi);
    destroySceneLightUi(sceneLightUi);
    destroyNavigationGridUi(navigationGridUi);
    setCameraRigPublisher(cameraRigUi, null);
    setCameraShotPublisher(cameraRigUi, null);
    destroyCameraRigUi(cameraRigUi);
    vehicleDrive.removeEventListener("click", driveVehicle);
    vehicleCommit.removeEventListener("click", commitVehicle);
    vehicleRollback.removeEventListener("click", rollbackVehicle);
    destroyVehiclePlayOwner(vehiclePlayOwner);
    typedAssetPlacementUi.close();
    destroyPrefabPlacementUi(prefabPlacementUi);
    destroyComponentAssemblyUi(componentAssemblyUi);
    destroyHudBindingUi(hudBindingUi);
    destroyCinematicSequencerUi(cinematicSequencerUi);
    destroyAnimationAssetEditorUi(animationAssetEditorUi);
    destroyAuthoredMediaAssetUi(authoredMediaAssetUi);
    destroyPhysicsDebugInspectorUi(physicsDebugInspectorUi);
    destroyRenderPipelineUi(renderPipelineUi);
    destroyTerrainDocumentUi(terrainDocumentUi);
    destroyAiGraphUi(aiGraphUi);
    destroyEventRuntimeRowUi(eventRuntimeRowUi);
    destroyEventDebugUi(eventDebugUi);
    destroyWorkbenchRouter(workbenchRouter);
    destroyWorkbenchProblemsUi(workbenchProblemsUi);
    workbenchHeaderBuild.removeEventListener("click", buildNativeProject);
    editorPlayButton.removeEventListener("click", nativePlayPreflight, { capture: true });
    destroyWorkbenchProblems(workbenchProblems);
    destroyAgentAuthoringFacade(agentAuthoringFacade);
    destroyCapabilityRequestsUi(capabilityRequestsUi);
    destroyWorkbenchQolUi(workbenchQolUi);
    globalThis.clearInterval(workbenchAuthorityStatusTimer);
    globalThis.clearInterval(navigationBakeStatusTimer);
    destroyMultiSceneUi(multiSceneUi);
    destroySceneStreamingRuntime(sceneStreamingRuntime);
    enabledControl.removeEventListener("change", weatherChanged);
    kindControl.removeEventListener("change", weatherChanged);
    tierControl.removeEventListener("change", visualQualityChanged);
    exposureControl.removeEventListener("input", visualQualityChanged);
    ambientControl.removeEventListener("input", visualQualityChanged);
    fogDensityControl.removeEventListener("input", visualQualityChanged);
    destroyVisualQualityGovernor(qualityGovernor);
    rainButton.removeEventListener("click", rainEnvironment);
    disturbButton.removeEventListener("click", disturbEnvironment);
    stepButton.removeEventListener("click", stepEnvironment);
    resetButton.removeEventListener("click", resetEnvironment);
    destroyEnvironmentAtlas(environmentAtlas);
    destroyShallowWaterTile(environmentWater);
    destroySandHeightfield(environmentSand);
    destroyGrassPopulation(environmentGrass);
    destroyAudioUi(audioUi);
    destroyAccessibilityUi(accessibilityUi);
    clearInterval(controllerPlayTimer);
    destroyControllerPlayLifecycle(controllerPlayLifecycle);
    destroyInputBindingUi(inputBindingUi);
    destroySemanticInputUi(semanticInputUi);
    destroyWorkerExtensionUi(workerExtensionUi);
    destroyDiagnosticsNetworkUi(diagnosticsNetworkUi);
    setViewportTransformCommitPublisher(viewportGizmo, null);
    destroyViewportTransformGizmo(viewportGizmo);
    destroyWorldAuthoringUi(worldAuthoringUi);
    destroyViewportSpatialAuthoringUi(viewportSpatialAuthoringUi);
    setViewportWorldPointPublisher(viewportSelection, null);
    destroyViewportSelection(viewportSelection);
    setAssetOverridePublisher(assetOverrideUi, null);
    destroySceneEngine(engine);
    indoorEditApply.removeEventListener("click", indoorEditClicked);
    destroyIndoorGeneratorIntegration(indoorGeneratorIntegration);
    destroyOutdoorTerrainIntegration(outdoorTerrainIntegration);
    destroyAssetOverrideUi(assetOverrideUi);
    setBlenderPoolWorkbenchPublisher(blenderPoolWorkbenchUi, null);
    setBlenderPoolRacePublisher(blenderPoolWorkbenchUi, null);
    destroyBlenderPoolWorkbenchUi(blenderPoolWorkbenchUi);
    destroyAssetPackageImportUi(assetPackageImportUi);
    destroyAssetSupplementalMetadataUi(assetSupplementalMetadataUi);
    configureAdvancedAssetRecipesPublisher(advancedAssetRecipesUi, null);
    destroyAdvancedAssetRecipesUi(advancedAssetRecipesUi);
    destroyAssetLibraryUi(assetLibraryUi);
    destroyAssetImportManager(assetImportManager);
    destroyEditorShell(editorShell);
    setGameDataUiChangePublisher(gameDataUi!, null);
    destroyTriggerObjectiveUi(triggerObjectiveUi!);
    destroyCreatorStructuredGameUi(creatorStructuredGameUi);
    gameDocumentAuthoringUi.destroy();
    backgroundSceneCompileButton.removeEventListener("click", compileActiveScene);
    if (backgroundSceneCompileQueue.pending === 0) destroyBackgroundSceneCompileQueue(backgroundSceneCompileQueue);
    destroyGameTriggerCoordinator(gameTriggerCoordinator!);
    destroyGameAiUi(gameAiUi!);
    destroyGameAiCoordinator(gameAiCoordinator!);
    destroyGamePhysicsUi(gamePhysicsUi!);
    destroyGamePhysicsCoordinator(gamePhysicsCoordinator!);
    destroyGameFlowUi(gameFlowUi!);
    destroyGameFlowRouteEditorUi(gameFlowRouteEditorUi);
    destroyGameFlowInbox(gameFlowInbox);
    destroyGameFlowRouteCatalog(gameFlowRoutes);
    destroyGameDataUi(gameDataUi!);
    destroyGameDataCoordinator(gameDataCoordinator!);
    destroyAnimationStateGraphUi(animationGraphUi);
    destroyApplicationSessionGroup(applicationSessions);
    destroySceneFlowState(sceneFlowState);
};
const clipSelect = document.querySelector<HTMLSelectElement>("#animation-clip"), clipTitle = document.querySelector<HTMLElement>("#active-animation");
const syncClipUi = (asset: DecodedGltfScene) => {
    if (clipSelect !== null) {
        clipSelect.replaceChildren();
        for (let index = 0; index < asset.animations.length; index += 1) {
            const option = document.createElement("option");
            option.value = String(index);
            option.textContent = asset.animations[index]!.name;
            clipSelect.append(option);
        }
        clipSelect.disabled = asset.animations.length === 0;
    }
    if (clipTitle !== null)
        clipTitle.textContent = asset.animations[0]?.name ?? "Static scene";
};
syncClipUi(scene);
const clipChanged = (event: Event) => {
    const index = Number((event.currentTarget as HTMLSelectElement).value);
    transitionSceneAnimationClip(engine, index, .2);
    if (clipTitle !== null)
        clipTitle.textContent = engine.asset.animations[index]!.name;
}, playButton = document.querySelector<HTMLButtonElement>("#play-animation"), pauseButton = document
    .querySelector<HTMLButtonElement>("#pause-animation"), speedSelect = document.querySelector<HTMLSelectElement>("#animation-speed"), startButton
    = document.querySelector<HTMLButtonElement>("#start-engine"), stopButton = document.querySelector<HTMLButtonElement>("#stop-engine"), destroyButton
    = document.querySelector<HTMLButtonElement>("#destroy-engine"), contextButton = document.querySelector<HTMLButtonElement>("#test-context");
const playAnimation = () => setSceneAnimationPaused(engine, false), pauseAnimation = () => setSceneAnimationPaused(engine, true);
const speedChanged = (event: Event) => setSceneAnimationSpeed(engine, Number((event.currentTarget as HTMLSelectElement).value));
const timelineChanged = (event: Event) => seekSceneAnimation(engine, Number((event.currentTarget as HTMLInputElement).value));
const startEngine = () => startSceneEngine(engine), stopEngine = () => stopSceneEngine(engine), destroyEngine = () => destroySceneEngine(engine);
const testContext = () => { void testSceneContextRecovery(engine, 250); };
clipSelect?.addEventListener("change", clipChanged);
playButton?.addEventListener("click", playAnimation);
pauseButton?.addEventListener("click", pauseAnimation);
speedSelect?.addEventListener("change", speedChanged);
timeline?.addEventListener("input", timelineChanged);
startButton?.addEventListener("click", startEngine);
stopButton?.addEventListener("click", stopEngine);
destroyButton?.addEventListener("click", destroyEngine);
contextButton?.addEventListener("click", testContext);
setFrontendHubReady(frontendHub);
installRuntimePageLifecycle(globalThis, () => {
    for (const [button, listener] of projectOverviewBindings) button.removeEventListener("click", listener);
    developerToolsToggle.removeEventListener("click", toggleDeveloperTools);
    workbenchResourceCopyId.removeEventListener("click", copyWorkbenchResourceId);
    for (const [button, listener] of workbenchHeaderActions)
        button.removeEventListener("click", listener);
    clipSelect?.removeEventListener("change", clipChanged);
    playButton?.removeEventListener("click", playAnimation);
    pauseButton?.removeEventListener("click", pauseAnimation);
    speedSelect?.removeEventListener("change", speedChanged);
    timeline?.removeEventListener("input", timelineChanged);
    startButton?.removeEventListener("click", startEngine);
    stopButton?.removeEventListener("click", stopEngine);
    destroyButton?.removeEventListener("click", destroyEngine);
    contextButton?.removeEventListener("click", testContext);
    destroyRuntime();
});
(globalThis as typeof globalThis & {
    axiomEngine: typeof engine;
    axiomProjectUi: typeof projectUi;
    axiomEditorShell: typeof editorShell;
}).axiomEngine = engine;
(globalThis as typeof globalThis & {
    axiomProjectUi: typeof projectUi;
}).axiomProjectUi = projectUi;
(globalThis as typeof globalThis & {
    axiomEditorShell: typeof editorShell;
}).axiomEditorShell = editorShell;
(globalThis as typeof globalThis & {
    axiomAccessibilityAudit: () => ReturnType<typeof auditAccessibilitySurface>;
})
    .axiomAccessibilityAudit = () => auditAccessibilitySurface(document, navigator, matchMedia("(prefers-reduced-motion: reduce)").matches);
(globalThis as typeof globalThis & { axiomAgent: Readonly<Record<string, unknown>> }).axiomAgent = Object.freeze({
    summary: () => inspectAgentProject(agentAuthoringFacade),
    nextActions: () => inspectAgentProject(agentAuthoringFacade).nextActions,
    find: (query: string, limit = 16) => findAgentResources(agentAuthoringFacade, query, limit),
    search: (query: string, limit = 8) => queryAgentAuthoringCommands(agentAuthoringFacade, query, limit),
    blender: () => inspectBlenderWorkbenchCompatibility(blenderPoolWorkbenchUi),
    blenderPreflight: preflightBlenderAuthoring,
    blenderTask: createBlenderAuthoringTask,
    blenderVfx: createPortableVfxRecipe,
    blenderClip: createBlenderClipContract,
    blenderClipChannels: bindBlenderClipChannels,
    blenderRigTemplate: createReviewedHumanoidRigTemplate,
    blenderNegotiate: negotiateBlenderAuthoringBridge,
    blenderDiff: diffBlenderCandidateIdentities,
    blenderReview: createBlenderCandidateReview,
    blenderPublish: publishBlenderCandidate,
    blenderReject: rejectBlenderCandidate,
    blenderQueue: Object.freeze({
        copy: () => copyDurableBlenderQueue(durableBlenderAuthoringQueue),
        enqueue: (revision: number, task: Readonly<{ taskId: string; assetId: string; generation: number }>) =>
            enqueueDurableBlenderTask(durableBlenderAuthoringQueue, revision, task),
        lease: (revision: number, workerId: string, now: number, duration: number) =>
            leaseDurableBlenderTask(durableBlenderAuthoringQueue, revision, workerId, now, duration),
        cancel: (revision: number, taskId: string) =>
            requestDurableBlenderCancellation(durableBlenderAuthoringQueue, revision, taskId),
        settle: (revision: number, taskId: string, workerId: string, outcome: "succeeded" | "failed", message: string) =>
            settleDurableBlenderTask(durableBlenderAuthoringQueue, revision, taskId, workerId, outcome, message),
        recover: (revision: number, now: number) => recoverDurableBlenderQueue(durableBlenderAuthoringQueue, revision, now),
        retry: (revision: number, taskId: string) => retryDurableBlenderTask(durableBlenderAuthoringQueue, revision, taskId, true)
    }),
    invoke: (id: string) => invokeAgentAuthoringCommand(agentAuthoringFacade, id)
});
