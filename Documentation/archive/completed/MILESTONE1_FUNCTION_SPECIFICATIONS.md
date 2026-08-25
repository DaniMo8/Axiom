# Milestone 1 function specifications

Specification version: 1.0.0  
Status: APPROVED; retained as the canonical detailed contract  
Date: 2026-08-02

These functions must reach VERIFIED before their entries can be copied to the
approved registry or imported by the application module.

## Math and camera

### AX-VEC-001 `vec3Normalize(output, x, y, z)`

- Inputs: output `Float32Array` length >=3; finite components in the Number
  range. Vector squared length must be finite and greater than `1e-20`.
- Output: same output buffer containing a unit vector within Float32 precision.
- Failure: `RangeError` before mutation for short output, non-finite input, or
  near-zero/overflowing length.
- Allocation/complexity: none; O(1).

### AX-MAT-004 `mat4LookAt(output, eye, target, up)`

- Inputs: output length >=16; three Float32 arrays length >=3 with finite values.
  Eye and target must differ by length >`1e-10`. Up must not be parallel to the
  view direction within the same threshold.
- Output: right-handed column-major world-to-view matrix in the same output.
- Failure: `RangeError` before output mutation.
- Aliasing: output may not alias an input; inputs are not mutated.
- Allocation/complexity: none; O(1).

### AX-MAT-005 `mat4FromYRotation(output, radians)`

- Inputs: output length >=16; finite radians in `[-1e12, 1e12]`.
- Output: column-major Y-axis rotation matrix.
- Failure: `RangeError` before mutation.
- Allocation/complexity: none; O(1).

### AX-CAM-001 `writeOrbitCamera(position, target, yaw, pitch, distance)`

- Inputs: output position and target arrays length >=3; finite yaw in
  `[-1e12,1e12]`, pitch in `[-PI/2+0.001, PI/2-0.001]`, and distance in
  `[0.05,1e7]`. Target initially contains the finite focus point.
- Output: position is written from spherical yaw/pitch/distance; target is
  unchanged. Returns position.
- Failure: `RangeError` before mutation.
- Allocation/complexity: none; O(1).

## Interaction

### AX-RAY-001 `writeCameraRay(origin, direction, cameraPosition, cameraTarget,
up, ndcX, ndcY, verticalFov, aspect)`

- Inputs: output arrays and camera vectors length >=3; NDC values finite in
  `[-1,1]`; FOV `(0,PI)`; aspect `(0,+MAX]`; valid nonparallel camera basis.
- Output: origin equals camera position and direction is normalized world-space.
- Failure: `RangeError` before output mutation.
- Allocation/complexity: none; O(1).

### AX-RAY-002 `intersectRaySphere(origin, direction, center, radius)`

- Inputs: finite arrays length >=3; direction normalized within `1e-4`; radius
  finite in `(0,1e12]`.
- Output: nearest ray distance >=0, or `Infinity` when no forward intersection.
- A ray beginning inside returns the forward exit distance.
- Failure: `RangeError` for invalid inputs.
- Allocation/complexity: none; O(1).

## Platform and WebGL

### AX-PLT-001 `acquireWebGL2Context(canvas)`

- Input: HTML canvas.
- Output: WebGL2 context configured with alpha, depth, antialiasing and no
  preserved drawing buffer; throws `Error` when unavailable.
- Calls capability queries only during initialization.
- Allocation: browser context only.

### AX-PLT-002 `resizeDrawingBuffer(canvas, pixelDensityScale, maximumWidth, maximumHeight)`

- Inputs: canvas with finite positive CSS client dimensions; pixel-density scale
  `[0.25,4]`. Values below one are the approved adaptive-resolution path.
- Output: boolean indicating a drawing-buffer resize. Width/height are clamped
  to `[1, maximumWidth]` and `[1, maximumHeight]`; maxima integers `[1,32768]`.
- Allocation: none after browser internals; O(1).

### AX-GPU-001 `compileShader(gl, type, source)`

- Inputs: live WebGL2 context; type VERTEX_SHADER or FRAGMENT_SHADER; non-empty
  GLSL source <=1 MiB.
- Output: compiled shader handle.
- Failure: deletes created handle and throws with bounded diagnostic text.
- This initialization function may synchronously inspect compile status only
  after compilation is required to complete.

### AX-GPU-002 `linkProgram(gl, vertexShader, fragmentShader)`

- Inputs: live same-context shader handles.
- Output: linked program. Shaders remain caller-owned.
- Failure: deletes created program and throws with bounded diagnostic text.

### AX-GPU-003 `createIndexedMesh(gl, vertices, indices)`

- Inputs: interleaved Float32 vertices, stride 6 floats (position then normal),
  length positive and divisible by 6; Uint16 indices positive and all less than
  vertex count.
- Output: owned VAO, vertex buffer, index buffer, index count, and exact byte
  estimate.
- Failure: cleans every resource created by the call and throws.
- Allocation: GPU resources during initialization; no retained CPU copy.

### AX-GPU-004 `destroyIndexedMesh(gl, mesh)`

- Input: same live context and mesh.
- Output: void; deletes non-null resources and makes repeat calls harmless.
- Allocation: none; O(1).

### AX-GPU-005 `createBasicProgram(gl)`

- Input: live WebGL2 context.
- Output: owned linked program with validated required uniform locations.
- Failure: cleans all shaders/program resources created by the call and throws.
- Allocation: initialization only.

### AX-GPU-006 `destroyBasicProgram(gl, basicProgram)`

- Deletes the program once and is harmless on repeat calls.

## Diagnostics and application lifecycle

### AX-DIA-000 `createFrameHistory(capacity)`

- Input: integer capacity `[8,4096]`.
- Output: history with preallocated sample and sort-scratch buffers.
- Allocation: exactly two typed arrays and one cold state object at initialization.

### AX-DIA-001 `recordFrameSample(history, milliseconds)`

- Inputs: history owning preallocated sample and scratch arrays of equal length
  `[8,4096]`; finite sample in
  `[0,60000]`.
- Output: updated circular history; no allocation. Returns current sample count.

### AX-DIA-002 `calculateFrameStatistics(history, output)`

- Inputs: valid history; output Float32Array length >=4.
- Output: `[median,p95,p99,max]` milliseconds using preallocated scratch owned by
  history; no allocation. Empty history writes zeros.

### AX-APP-001 `createEngine(canvas, diagnosticsElement)`

- Creates all application state and resources using approved dependencies.
- Returns an engine with `start`, `stop`, and `destroy` lifecycle functions.
- Registers context and input listeners exactly once.
- Failure cleans partially created resources.

### AX-APP-002 `startEngine(engine)`

- Idempotently begins animation-frame scheduling.

### AX-APP-003 `stopEngine(engine)`

- Idempotently cancels animation-frame scheduling and releases pointer lock when
  held.

### AX-APP-004 `destroyEngine(engine)`

- Idempotently stops, unregisters listeners, and destroys owned GPU resources.

### AX-APP-005 `runEngineFrame(engine, timestampMs)`

- Called only by the registered animation-frame callback.
- Performs bounded fixed simulation, resize, camera/render update, picking,
  submission, and diagnostic sampling without intentional hot-render allocation.
  A throttled human-readable diagnostic string may allocate at most four times
  per second.
- Does nothing except reschedule while the context is lost.

### AX-APP-006 `testContextRecovery(engine, restoreDelayMs)`

- Development diagnostic using the standardized `WEBGL_lose_context` extension.
- Delay must be an integer `[0,5000]` milliseconds.
- Returns `false` without mutation when the extension is unavailable; otherwise
  requests context loss and asynchronous restoration and returns `true`.
- Must never be called automatically in production rendering.
