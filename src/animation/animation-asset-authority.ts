import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export interface AnimationAssetKey {
    readonly time: number;
    readonly value: number;
    readonly curve: "step" | "linear" | "smooth";
}
export interface AnimationAssetTrack {
    readonly binding: string;
    readonly keys: readonly AnimationAssetKey[];
}
export interface AnimationAssetClip {
    readonly id: string;
    readonly name: string;
    readonly duration: number;
    readonly trimStart: number;
    readonly trimEnd: number;
    readonly loop: boolean;
    readonly additive: boolean;
    readonly referenceClipId: string | null;
    readonly blendSeconds: number;
    readonly rootMotionAxes: number;
    readonly mask: Readonly<Record<string, number>>;
    readonly events: readonly Readonly<{
        time: number;
        name: string;
    }>[];
    readonly tracks: readonly AnimationAssetTrack[];
}
export interface AnimationAssetDefinition {
    readonly clips: readonly AnimationAssetClip[];
    readonly retargetProfileId: string | null;
    readonly stateGraphId: string | null;
}
const id = /^[0-9a-f]{32}$/u, name = /^[A-Za-z][A-Za-z0-9 _.-]{0,63}$/u,
limits = { maximumDepth: 32, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 } as const;
function freezeAnimationAssetValue(value: unknown): unknown {
    if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index += 1)
            value[index] = freezeAnimationAssetValue(value[index]);
        return Object.freeze(value);
    }
    if (typeof value === "object" && value !== null) {
        const record = value as Record<string, unknown>;
        for (const key of Object.keys(record))
            record[key] = freezeAnimationAssetValue(record[key]);
        return Object.freeze(record);
    }
    return value;
}
/** AX-ANI-039 */
export function compileAnimationAsset(source: AnimationAssetDefinition): AnimationAssetDefinition {
    if (!Object.isFrozen(source) || !Object.isFrozen(source.clips) || source.clips.length < 1 || source.clips.length > 256
        || source.retargetProfileId !== null && !id.test(source.retargetProfileId) || source.stateGraphId !== null && !id.test(source.stateGraphId))
        throw new RangeError("Animation asset is invalid");
    let prior = "";
    const clips = source.clips.map(clip => {
        if (!Object.isFrozen(clip) || !id.test(clip.id) || clip.id <= prior || !name.test(clip.name)
            || !Number.isFinite(clip.duration) || clip.duration <= 0 || clip.duration > 86400 || !Number.isFinite(clip.trimStart)
            || !Number.isFinite(clip.trimEnd) || clip.trimStart < 0 || clip.trimStart >= clip.trimEnd || clip.trimEnd > clip.duration
            || typeof clip.loop !== "boolean" || typeof clip.additive !== "boolean" || clip.referenceClipId !== null && !id.test(clip.referenceClipId)
            || !Number.isFinite(clip.blendSeconds) || clip.blendSeconds < 0 || clip.blendSeconds > 60 || !Number.isInteger(clip.rootMotionAxes)
            || clip.rootMotionAxes < 0 || clip.rootMotionAxes > 7 || !Object.isFrozen(clip.mask) || !Object.isFrozen(clip.events)
            || !Object.isFrozen(clip.tracks))
            throw new RangeError("Animation clip is invalid");
        prior = clip.id;
        const mask = Object.freeze(Object.fromEntries(Object.entries(clip.mask)
            .sort(([left], [right]) => left.localeCompare(right)).map(([joint, weight]) => {
            if (!name.test(joint) || !Number.isFinite(weight) || weight < 0 || weight > 1)
                throw new RangeError("Animation mask is invalid");
            return [joint, weight];
        })));
        const events = Object.freeze(clip.events.map(event => {
            if (!Object.isFrozen(event) || !Number.isFinite(event.time)
                || event.time < clip.trimStart || event.time > clip.trimEnd || !name.test(event.name))
                throw new RangeError("Animation event is invalid");
            return Object.freeze({ ...event });
        }).sort((left, right) => left.time - right.time || left.name.localeCompare(right.name)));
        const tracks = Object.freeze(clip.tracks.map(track => {
            if (!Object.isFrozen(track) || !name.test(track.binding) || !Object.isFrozen(track.keys)
                || track.keys.length < 1 || track.keys.length > 65536)
                throw new RangeError("Animation track is invalid");
            let time = -1;
            return Object.freeze({ binding: track.binding, keys: Object.freeze(track.keys.map(keyframe => {
                    if (!Object.isFrozen(keyframe)
                        || !Number.isFinite(keyframe.time) || keyframe.time <= time || keyframe.time < clip.trimStart || keyframe.time > clip.trimEnd
                        || !Number.isFinite(keyframe.value) || !["step", "linear", "smooth"].includes(keyframe.curve))
                        throw new RangeError("Animation key is invalid");
                    time = keyframe.time;
                    return Object.freeze({ ...keyframe });
                })) });
        }));
        return Object.freeze({ ...clip, mask, events, tracks });
    });
    const ids = new Set(clips.map(clip => clip.id));
    for (const clip of clips)
        if (clip.referenceClipId !== null && !ids.has(clip.referenceClipId))
            throw new RangeError("Additive reference clip is unavailable");
    return Object.freeze({ ...source, clips: Object.freeze(clips) });
}
/** AX-ANI-040 */
export function sampleAnimationAssetTrack(asset: AnimationAssetDefinition, clipId: string, binding: string, time: number): number {
    const compiled = compileAnimationAsset(asset),
    clip = compiled.clips.find(value => value.id === clipId), track = clip?.tracks.find(value => value.binding === binding);
    if (track === undefined || !Number.isFinite(time))
        throw new RangeError("Animation track sample is invalid");
    const keys = track.keys;
    if (time <= keys[0]!.time)
        return keys[0]!.value;
    if (time >= keys[keys.length - 1]!.time)
        return keys[keys.length - 1]!.value;
    const right = keys
        .findIndex(keyframe => keyframe.time >= time), left = keys[right - 1]!, next = keys[right]!, alpha = (time - left.time) / (next.time - left.time);
    if (left.curve === "step")
        return left.value;
    const weight = left.curve === "smooth" ? alpha * alpha * (3 - 2 * alpha) : alpha;
    return left.value + (next.value - left.value) * weight;
}
/** AX-ANI-041 */
export function encodeAnimationAssetArtifact(asset: AnimationAssetDefinition): Uint8Array {
    const value = compileAnimationAsset(asset);
    return new TextEncoder().encode(canonicalizeProjectValue(Object.freeze({ format: "AXANIMASSET1", value }), limits));
}
/** AX-ANI-042 */
export function decodeAnimationAssetArtifact(bytes: Uint8Array): AnimationAssetDefinition {
    const envelope = decodeCanonicalProjectValue(bytes, limits) as Readonly<{
        format?: unknown;
        value?: unknown;
    }>;
    if (envelope.format !== "AXANIMASSET1")
        throw new TypeError("Animation asset envelope is invalid");
    return compileAnimationAsset(freezeAnimationAssetValue(envelope.value) as AnimationAssetDefinition);
}
