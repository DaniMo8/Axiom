import assert from "node:assert/strict";
import test from "node:test";
import { parseGltfNodeData } from "../src/assets/gltf-node.ts";
import type { JsonObject } from "../src/assets/gltf-types.ts";
test("AX-AST-018 owns parent topology, selected roots, references, and finite TRS", () => {
    const document: JsonObject = { nodes: [{ children: [1], translation: [1, 2, 3], mesh: 0 },
            { rotation: [0, 0, 0, 1], scale: [-1, 2, 3], mesh: 1, skin: 0 }], scenes: [{ nodes: [0] }], scene: 0 };
    const data = parseGltfNodeData(document, 2, 1);
    assert.deepEqual([...data.roots], [0]);
    assert.equal(data.nodes[0]!.parent, -1);
    assert.equal(data.nodes[1]!.parent, 0);
    assert.deepEqual([...data.nodes[0]!.translation], [1, 2, 3]);
    assert.deepEqual([...data.nodes[1]!.scale], [-1, 2, 3]);
});
test("AX-AST-018 preserves explicit matrices and neutral animation components", () => {
    const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 4, 5, 6, 1];
    const data = parseGltfNodeData({ nodes: [{ matrix, mesh: 0 }], scenes: [{ nodes: [0] }] }, 1, 0);
    assert.deepEqual([...data.nodes[0]!.localMatrix], matrix);
    assert.deepEqual([...data.nodes[0]!.translation], [0, 0, 0]);
    assert.deepEqual([...data.nodes[0]!.rotation], [0, 0, 0, 1]);
});
test("AX-AST-018 rejects cycles, multiple parents, parented roots, invalid transforms and references", () => {
    const cases: JsonObject[] = [
        { nodes: [{ children: [1], mesh: 0 }, { children: [0], mesh: 0 }], scenes: [{ nodes: [0] }] },
        { nodes: [{ children: [2], mesh: 0 }, { children: [2], mesh: 0 }, { mesh: 0 }], scenes: [{ nodes: [0, 1] }] },
        { nodes: [{ children: [1], mesh: 0 }, { mesh: 0 }], scenes: [{ nodes: [1] }] },
        { nodes: [{ matrix: new Array(16).fill(1), translation: [0, 0, 0], mesh: 0 }], scenes: [{ nodes: [0] }] },
        { nodes: [{ rotation: [0, 0, 0, 2], mesh: 0 }], scenes: [{ nodes: [0] }] },
        { nodes: [{ mesh: 2 }], scenes: [{ nodes: [0] }] },
        { nodes: [{ skin: 0 }], scenes: [{ nodes: [0] }] },
        { nodes: [{ weights: [], mesh: 0 }], scenes: [{ nodes: [0] }] },
    ];
    for (const document of cases)
        assert.throws(() => parseGltfNodeData(document, 1, 1));
    assert.throws(() => parseGltfNodeData({ nodes: [{}], scenes: [{ nodes: [0] }] }, 0, 0));
});
test("AX-AST-018 owns bounded finite node morph weights", () => {
    const result = parseGltfNodeData({ nodes: [{ weights: [.25, .75], mesh: 0 }],
        scenes: [{ nodes: [0] }] }, 1, 0);
    assert.deepEqual(Array.from(result.nodes[0]!.morphWeights!), [.25, .75]);
});
