import assert from "node:assert/strict";
import test from "node:test";
import { compileLocalizationCatalog, decodeLocalizationCatalog, destroyLocalizationCatalog, encodeLocalizationCatalog,
composeLocalizationReferenceEdges, formatCatalogMessage, localizeDataPresentation } from "../src/game-data/localization-catalog.ts";
import { compileReferenceFinder, destroyReferenceFinder, queryUnresolvedReferences } from "../src/game-data/reference-finder.ts";
import { compileLocalizedCaptionTrack, composeLocalizedCaptionReferenceEdges, decodeLocalizedCaptionTrack,
destroyLocalizedCaptionTrack, encodeLocalizedCaptionTrack, resolveLocalizedCaptions } from "../src/audio/localized-caption-track.ts";
const definition = Object.freeze({ defaultLocale: "en-AU", locales: Object.freeze(["en-AU", "fr-FR"]), messages: Object.freeze([
        Object.freeze({ key: "hud.health", placeholders: Object.freeze(["value"]), translations: Object.freeze({ "en-AU": "Health {value}",
                "fr-FR": "Santé {value}" }) }), Object.freeze({ key: "hud.ready", placeholders: Object.freeze([]),
            translations: Object.freeze({ "en-AU": "Ready" }) })
    ]) });
test("AX-LCT-001–007 format, fall back, roundtrip and bridge presentations", () => {
    const catalog = compileLocalizationCatalog(definition);
    assert.equal(formatCatalogMessage(catalog, "fr-FR", "hud.health", Object.freeze({ value: 50 })), "Santé 50");
    assert.equal(formatCatalogMessage(catalog, "fr-FR", "hud.ready", Object.freeze({})), "Ready");
    const presentation
    = localizeDataPresentation(catalog, "en-AU", "hud.health", Object.freeze({ value: 10 }), Object.freeze({ text: "", progress: .1, visible: true }));
    assert.deepEqual(presentation, { text: "Health 10", progress: .1, visible: true });
    const copy = decodeLocalizationCatalog(encodeLocalizationCatalog(catalog));
    assert.equal(copy.messageCount, 2);
    destroyLocalizationCatalog(copy);
    destroyLocalizationCatalog(catalog);
});
test("localization rejects placeholder and argument mismatch", () => {
    const catalog = compileLocalizationCatalog(definition);
    assert.throws(() => formatCatalogMessage(catalog, "en-AU", "hud.health", Object.freeze({})));
    assert.throws(() => compileLocalizationCatalog(Object.freeze({ ...definition, messages: Object.freeze([Object.freeze({
                key: "bad.message", placeholders: Object.freeze(["name"]), translations: Object.freeze({ "en-AU": "Hello" })
            })]) })));
});
test("localization references report missing keys and captions resolve by time", () => {
    const catalog = compileLocalizationCatalog(definition),
    refs = composeLocalizationReferenceEdges(catalog, Object.freeze([Object.freeze({ sourceDomain: "audio" as const, sourceId: "voice.intro",
            field: "caption.key", messageKey: "hud.missing" })])), finder = compileReferenceFinder(refs.edges, Object.freeze([refs.catalog]));
    assert.equal(queryUnresolvedReferences(finder).length, 1);
    const track = compileLocalizedCaptionTrack(Object.freeze([Object.freeze({ id: "cue.one",
            startSeconds: 0, endSeconds: 2, messageKey: "hud.health", arguments: Object.freeze({ value: 80 }), speaker: "Guide" })]));
    assert.equal(resolveLocalizedCaptions(track, catalog, "en-AU", 1)[0]!.text, "Health 80");
    assert.equal(composeLocalizedCaptionReferenceEdges(track, catalog).edges[0]!.sourceId, "cue.one");
    const copy = decodeLocalizedCaptionTrack(encodeLocalizedCaptionTrack(track));
    assert.equal(copy.cueCount, 1);
    destroyLocalizedCaptionTrack(copy);
    destroyLocalizedCaptionTrack(track);
    destroyReferenceFinder(finder);
    destroyLocalizationCatalog(catalog);
});
