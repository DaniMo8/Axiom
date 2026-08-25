export interface ImpostorProduct { readonly width: number; readonly height: number; readonly pixels: Uint8Array; }
export interface MaterialVariantProduct { readonly variant: string; readonly orderedNodeIds: readonly string[]; readonly source: string; }
export interface RetargetBakeProduct { readonly sampleRate: number; readonly frameCount: number; readonly samples: Float32Array; }
export interface VfxRenderPlan { readonly emitterCount: number; readonly trailCount: number; readonly decalCount: number; readonly drawCount: number; }
export interface DestructionProduct { readonly chunkCount: number; readonly bounds: Float32Array; readonly breakThreshold: number; }
export interface AudioProcessingProduct { readonly waveform: Float32Array; readonly bytes: Uint8Array; readonly format: "pcm16" | "encoded"; }
const ID = /^[a-z][a-z0-9._-]{0,63}$/u;
/** AX-AST-158 */
export function generateImpostorAtlas(views: readonly Uint8Array[], width: number, height: number): ImpostorProduct {
    if (!Array.isArray(views) || !Object.isFrozen(views) || views.length < 4 || views.length > 64
        || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 4194304
        || views.some(view => !(view instanceof Uint8Array) || view.length !== width * height * 4))
        throw new RangeError("Impostor views are invalid");
    const columns = Math.ceil(Math.sqrt(views.length)), rows = Math.ceil(views.length / columns), pixels = new Uint8Array(width * columns * height * rows * 4);
    for (let view = 0; view < views.length; view += 1) {
        const x = view % columns, y = Math.floor(view / columns), source = views[view]!;
        for (let row = 0; row < height; row += 1) pixels.set(source.subarray(row * width * 4, (row + 1) * width * 4),
            ((y * height + row) * width * columns + x * width) * 4);
    }
    return Object.freeze({ width: width * columns, height: height * rows, pixels });
}
/** AX-AST-159 */
export function compileMaterialVariants(nodes: readonly Readonly<{ id: string; expression: string }>[],
edges: readonly Readonly<{ from: string; to: string }>[], variants: readonly string[]): readonly MaterialVariantProduct[] {
    if (!Array.isArray(nodes) || !Object.isFrozen(nodes) || nodes.length < 1 || nodes.length > 4096 || !Array.isArray(edges)
        || !Object.isFrozen(edges) || edges.length > 16384 || !Array.isArray(variants) || !Object.isFrozen(variants)
        || variants.length < 1 || variants.length > 64) throw new RangeError("Material graph is invalid");
    const byId = new Map(nodes.map(node => [node.id, node] as const));
    if (byId.size !== nodes.length || nodes.some(node => !Object.isFrozen(node) || !ID.test(node.id)
        || typeof node.expression !== "string" || node.expression.length < 1 || node.expression.length > 4096))
        throw new RangeError("Material nodes are invalid");
    const outgoing = new Map(nodes.map(node => [node.id, [] as string[]])), degree = new Map(nodes.map(node => [node.id, 0]));
    for (const edge of edges) {
        if (!Object.isFrozen(edge) || !byId.has(edge.from) || !byId.has(edge.to) || edge.from === edge.to) throw new RangeError("Material edge is invalid");
        outgoing.get(edge.from)!.push(edge.to); degree.set(edge.to, degree.get(edge.to)! + 1);
    }
    const ready = [...degree].filter(([, value]) => value === 0).map(([id]) => id).sort(), ordered: string[] = [];
    while (ready.length > 0) { const id = ready.shift()!; ordered.push(id); for (const target of outgoing.get(id)!.sort()) {
        degree.set(target, degree.get(target)! - 1); if (degree.get(target) === 0) { ready.push(target); ready.sort(); }
    } }
    if (ordered.length !== nodes.length) throw new RangeError("Material graph contains a cycle");
    return Object.freeze([...variants].sort().map(variant => {
        if (!ID.test(variant)) throw new RangeError("Material variant is invalid");
        return Object.freeze({ variant, orderedNodeIds: Object.freeze([...ordered]),
            source: ordered.map(id => `let ${id}=${byId.get(id)!.expression};`).join("") + `//variant:${variant}` });
    }));
}
/** AX-AST-160 */
export function bakeRetargetSamples(source: Float32Array, sourceRate: number, targetRate: number, laneCount: number): RetargetBakeProduct {
    if (!(source instanceof Float32Array) || source.length < laneCount || !Number.isInteger(laneCount) || laneCount < 1 || laneCount > 4096
        || source.length % laneCount !== 0 || !Number.isInteger(sourceRate) || !Number.isInteger(targetRate)
        || sourceRate < 1 || sourceRate > 240 || targetRate < 1 || targetRate > 240 || [...source].some(value => !Number.isFinite(value)))
        throw new RangeError("Retarget samples are invalid");
    const sourceFrames = source.length / laneCount,
        frames = Math.max(1, Math.floor((sourceFrames - 1) * targetRate / sourceRate) + 1),
        samples = new Float32Array(frames * laneCount);
    for (let frame = 0; frame < frames; frame += 1) { const position = frame * sourceRate / targetRate, left = Math.min(sourceFrames - 1, Math.floor(position)),
        right = Math.min(sourceFrames - 1, left + 1), alpha = position - left; for (let lane = 0; lane < laneCount; lane += 1)
            samples[frame * laneCount + lane] = source[left * laneCount + lane]! * (1 - alpha) + source[right * laneCount + lane]! * alpha; }
    return Object.freeze({ sampleRate: targetRate, frameCount: frames, samples });
}
/** AX-AST-161 */
export function compileVfxRenderPlan(emitters: number, trails: number, decals: number): VfxRenderPlan {
    if (![emitters, trails, decals].every(value => Number.isInteger(value) && value >= 0 && value <= 256) || emitters + trails + decals < 1)
        throw new RangeError("VFX render plan is invalid");
    return Object.freeze({ emitterCount: emitters, trailCount: trails, decalCount: decals, drawCount: emitters + trails + decals });
}
/** AX-AST-162 */
export function generateDestructionProduct(size: readonly [number, number, number], chunkCount: number, breakThreshold: number): DestructionProduct {
    if (!Object.isFrozen(size) || size.some(value => !Number.isFinite(value) || value <= 0 || value > 100000)
        || !Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > 4096 || !Number.isFinite(breakThreshold) || breakThreshold <= 0)
        throw new RangeError("Destruction product is invalid");
    const bounds = new Float32Array(chunkCount * 6), columns = Math.ceil(Math.cbrt(chunkCount));
    for (let index = 0; index < chunkCount; index += 1) { const x = index % columns, y = Math.floor(index / columns) % columns,
        z = Math.floor(index / (columns * columns)); for (let lane = 0; lane < 3; lane += 1) { const cell = size[lane]! / columns,
            coordinate = lane === 0 ? x : lane === 1 ? y : z; bounds[index * 6 + lane] = coordinate * cell - size[lane]! / 2;
            bounds[index * 6 + 3 + lane] = Math.min(size[lane]! / 2, bounds[index * 6 + lane]! + cell); } }
    return Object.freeze({ chunkCount, bounds, breakThreshold });
}
/** AX-AST-163 */
export async function processAudioSamples(
    samples: Float32Array,
    waveformBins: number,
    encoder: ((pcm16: Uint8Array) => Promise<Uint8Array>) | null
): Promise<AudioProcessingProduct> {
    if (!(samples instanceof Float32Array) || samples.length < 1 || samples.length > 100000000 || !Number.isInteger(waveformBins)
        || waveformBins < 32 || waveformBins > 8192 || [...samples].some(value => !Number.isFinite(value))) throw new RangeError("Audio samples are invalid");
    const waveform = new Float32Array(waveformBins), pcm = new Uint8Array(samples.length * 2),
        view = new DataView(pcm.buffer);
    for (let index = 0; index < samples.length; index += 1) { const value = Math.max(-1, Math.min(1, samples[index]!));
        view.setInt16(index * 2, Math.round(value * 32767), true);
        const bin = Math.min(waveformBins - 1, Math.floor(index * waveformBins / samples.length));
        waveform[bin] = Math.max(waveform[bin]!, Math.abs(value)); }
    const bytes = encoder === null ? pcm : new Uint8Array((await encoder(pcm.slice())).slice());
    return Object.freeze({ waveform, bytes, format: encoder === null ? "pcm16" : "encoded" });
}
export interface PrefabPropagationPreview { readonly baseRevision: number; readonly changedIds: readonly string[]; readonly previewId: string; }
/** AX-AST-164 */
export function previewPrefabPropagation(baseRevision: number, current: Readonly<Record<string, unknown>>,
next: Readonly<Record<string, unknown>>): PrefabPropagationPreview {
    if (!Number.isSafeInteger(baseRevision) || baseRevision < 0 || !Object.isFrozen(current) || !Object.isFrozen(next))
        throw new RangeError("Prefab propagation input is invalid");
    const changedIds = Object.freeze(Object.keys(next).filter(id => current[id] !== next[id]).sort());
    return Object.freeze({ baseRevision, changedIds, previewId: `${baseRevision}:${changedIds.join(",")}` });
}
/** AX-AST-165 */
export function applyPrefabPropagation(preview: PrefabPropagationPreview, currentRevision: number,
current: Readonly<Record<string, unknown>>, next: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
    const replay = previewPrefabPropagation(currentRevision, current, next);
    if (!Object.isFrozen(preview) || preview.baseRevision !== currentRevision || preview.previewId !== replay.previewId)
        throw new RangeError("Prefab propagation review is stale");
    return Object.freeze({ ...current, ...next });
}
