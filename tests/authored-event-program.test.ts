import assert from "node:assert/strict";
import test from "node:test";
import { compileAuthoredEventProgram,
destroyAuthoredEventProgram, readAuthoredEventSuccessors, stageAuthoredEvent } from "../src/gameplay/authored-event-program.ts";
const first = "10000000000000000000000000000000", second = "20000000000000000000000000000000";
test("AX-EVT-001–004 compile, inspect and stage owned causal envelopes", () => {
    const program = compileAuthoredEventProgram(Object.freeze([
        Object.freeze({ id: first, typeId: "input.activate", targetEntityId: null, nextIds: Object.freeze([second]) }),
        Object.freeze({ id: second, typeId: "data.change", targetEntityId: null, nextIds: Object.freeze([]) })
    ]));
    assert.deepEqual(readAuthoredEventSuccessors(program, first), [second]);
    const payload = Object.freeze({ amount: 4 }), envelope = stageAuthoredEvent(program, first, 10, 2, payload);
    assert.deepEqual(envelope, { typeId: "input.activate", sourceNodeId: first, targetEntityId: null, tick: 10, sequence: 2, payload });
    assert.notEqual(envelope.payload, payload);
    destroyAuthoredEventProgram(program);
    destroyAuthoredEventProgram(program);
    assert.equal(program.closed, true);
});
test("AX-EVT-001 rejects dangling and cyclic authored graphs", () => {
    assert.throws(() => compileAuthoredEventProgram(Object.freeze([
        Object.freeze({ id: first, typeId: "input.activate", targetEntityId: null,
            nextIds: Object.freeze(["f0000000000000000000000000000000"]) })
    ])), RangeError);
    assert.throws(() => compileAuthoredEventProgram(Object.freeze([
        Object.freeze({ id: first, typeId: "input.activate", targetEntityId: null, nextIds: Object.freeze([second]) }),
        Object.freeze({ id: second, typeId: "data.change", targetEntityId: null, nextIds: Object.freeze([first]) })
    ])), RangeError);
});
