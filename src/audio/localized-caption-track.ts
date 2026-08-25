import { composeLocalizationReferenceEdges, formatCatalogMessage, type LocalizationCatalog } from "../game-data/localization-catalog.ts";
import type { ReferenceTargetCatalog, TypedReferenceEdge } from "../game-data/reference-finder.ts";
import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export interface LocalizedCaptionCue {
    readonly id: string;
    readonly startSeconds: number;
    readonly endSeconds: number;
    readonly messageKey: string;
    readonly arguments: Readonly<Record<string, boolean | number | string>>;
    readonly speaker: string | null;
}
export interface LocalizedCaptionTrack {
    readonly cueCount: number;
    readonly closed: boolean;
}
export interface ResolvedCaption {
    readonly id: string;
    readonly text: string;
    readonly speaker: string | null;
    readonly startSeconds: number;
    readonly endSeconds: number;
}
interface State {
    cues: readonly LocalizedCaptionCue[];
    closed: boolean;
}
const states = new WeakMap<LocalizedCaptionTrack, State>(), idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function requireTrack(owner: LocalizedCaptionTrack): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("caption track is closed or foreign");
    return state;
}
/** AX-CAP-001 */
export function compileLocalizedCaptionTrack(cues: readonly LocalizedCaptionCue[]): LocalizedCaptionTrack {
    if (!Object.isFrozen(cues) || cues.length > 65536)
        throw new RangeError("caption cues are invalid");
    const ids = new Set<string>();
    const owned = cues.map(cue => {
        if (!Object.isFrozen(cue) || !idPattern.test(cue.id) || ids.has(cue.id)
            || !Number.isFinite(cue.startSeconds) || !Number.isFinite(cue.endSeconds) || cue.startSeconds < 0 || cue.endSeconds <= cue.startSeconds
            || !idPattern.test(cue.messageKey) || !Object.isFrozen(cue.arguments)
            || cue.speaker !== null && (typeof cue.speaker !== "string" || cue.speaker.length > 256))
            throw new TypeError("caption cue is invalid");
        ids.add(cue.id);
        return Object.freeze({ ...cue, arguments: Object.freeze({ ...cue.arguments }) });
    })
        .sort((a, b) => a.startSeconds - b.startSeconds || a.id.localeCompare(b.id));
    const state: State = { cues: Object.freeze(owned), closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        cueCount: { enumerable: true, value: owned.length }, closed: { enumerable: true, get: () => state.closed }
    })) as LocalizedCaptionTrack;
    states.set(facade, state);
    return facade;
}
/** AX-CAP-002 */
export function resolveLocalizedCaptions(owner:
LocalizedCaptionTrack, catalog: LocalizationCatalog, locale: string, timeSeconds: number): readonly ResolvedCaption[] {
    if (!Number.isFinite(timeSeconds) || timeSeconds < 0)
        throw new RangeError("caption time is invalid");
    return Object.freeze(requireTrack(owner).cues.filter(cue => cue.startSeconds <= timeSeconds
        && timeSeconds < cue.endSeconds).map(cue => Object.freeze({ id: cue.id, text: formatCatalogMessage(catalog, locale, cue.messageKey, cue.arguments),
        speaker: cue.speaker, startSeconds: cue.startSeconds, endSeconds: cue.endSeconds })));
}
/** AX-CAP-003 */
export function copyLocalizedCaptionCues(owner: LocalizedCaptionTrack): readonly LocalizedCaptionCue[] {
    return Object.freeze(requireTrack(owner).cues.map(cue => Object.freeze({ ...cue, arguments: Object.freeze({ ...cue.arguments }) })));
}
/** AX-CAP-004 */
export function destroyLocalizedCaptionTrack(owner: LocalizedCaptionTrack): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("caption track is foreign");
    if (state.closed)
        return;
    state.closed = true;
}
/** AX-CAP-005 */
export function encodeLocalizedCaptionTrack(owner: LocalizedCaptionTrack): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(copyLocalizedCaptionCues(owner), {
        maximumDepth: 8, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216,
    }));
}
/** AX-CAP-006 */
export function decodeLocalizedCaptionTrack(bytes: Uint8Array): LocalizedCaptionTrack {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 16777216)
        throw new RangeError("caption track bytes are invalid");
    const value = decodeCanonicalProjectValue(bytes.slice(), {
        maximumDepth: 8, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216,
    });
    if (!Array.isArray(value))
        throw new TypeError("caption track payload is invalid");
    const cues = value.map(item => {
        if (typeof item !== "object" || item === null || Array.isArray(item))
            throw new TypeError("caption track payload is invalid");
        const cue = item as unknown as LocalizedCaptionCue;
        if (typeof cue.arguments !== "object" || cue.arguments === null || Array.isArray(cue.arguments))
            throw new TypeError("caption track payload is invalid");
        return Object.freeze({ ...cue, arguments: Object.freeze({ ...cue.arguments }) });
    });
    return compileLocalizedCaptionTrack(Object.freeze(cues));
}
/** AX-CAP-007 */
export function composeLocalizedCaptionReferenceEdges(owner: LocalizedCaptionTrack, catalog: LocalizationCatalog): Readonly<{
    edges: readonly TypedReferenceEdge[];
    catalog: ReferenceTargetCatalog;
}> {
    const uses = Object.freeze(requireTrack(owner).cues.map(cue => Object.freeze({ sourceDomain: "audio" as const,
        sourceId: cue.id, field: "caption.message-key", messageKey: cue.messageKey })));
    return composeLocalizationReferenceEdges(catalog, uses);
}
