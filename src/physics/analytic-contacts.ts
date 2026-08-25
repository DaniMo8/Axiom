const LIMIT = 10000;
function validCoordinate(value: number): boolean { return Number.isFinite(value) && Math.abs(value) <= LIMIT; }
function validRadius(value: number): boolean { return Number.isFinite(value) && value >= 1e-4 && value <= LIMIT; }
function validOutput(output: Float64Array): boolean { return output instanceof Float64Array && output.length >= 4; }
function writeDelta(dx: number, dy: number, dz: number, radius: number, output: Float64Array): number {
    const distance = Math.hypot(dx, dy, dz), separation = distance - radius;
    if (distance === 0) {
        output[0] = separation;
        output[1] = 1;
        output[2] = 0;
        output[3] = 0;
    }
    else {
        output[0] = separation;
        output[1] = dx / distance;
        output[2] = dy / distance;
        output[3] = dz / distance;
    }
    return separation <= 0 ? 1 : 0;
}
function validateOutput(output: Float64Array): void {
    if (!validOutput(output))
        throw new RangeError("analytic contact output is invalid");
}
/** AX-PHY-015 */
export function testSphereSphereContact(ax:
number, ay: number, az: number, radiusA: number, bx: number, by: number, bz: number, radiusB: number, output: Float64Array): number {
    validateOutput(output);
    if (!validCoordinate(ax) || !validCoordinate(ay) || !validCoordinate(az) || !validCoordinate(bx) || !validCoordinate(by)
        || !validCoordinate(bz) || !validRadius(radiusA) || !validRadius(radiusB))
        throw new RangeError("sphere radius or coordinate is invalid");
    return writeDelta(bx - ax, by - ay, bz - az, radiusA + radiusB, output);
}
/** AX-PHY-016 */
export function testSphereCapsuleContact(sx: number, sy: number, sz: number,
sphereRadius: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, capsuleRadius: number, output: Float64Array): number {
    validateOutput(output);
    if (!validCoordinate(sx) || !validCoordinate(sy) || !validCoordinate(sz) || !validCoordinate(ax) || !validCoordinate(ay)
        || !validCoordinate(az) || !validCoordinate(bx) || !validCoordinate(by) || !validCoordinate(bz) || !validRadius(sphereRadius)
        || !validRadius(capsuleRadius))
        throw new RangeError("capsule radius or coordinate is invalid");
    const dx = bx - ax, dy = by - ay, dz = bz - az,
    length = dx * dx + dy * dy + dz * dz, t = length === 0 ? 0 : Math.min(1, Math.max(0, ((sx - ax) * dx + (sy - ay) * dy + (sz - az) * dz) / length));
    return writeDelta(ax + dx * t - sx, ay + dy * t - sy, az + dz * t - sz, sphereRadius + capsuleRadius, output);
}
/** AX-PHY-017 */
export function testSphereAabbContact(sx: number, sy:
number, sz: number, radius: number, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, output: Float64Array): number {
    validateOutput(output);
    if (!validCoordinate(sx) || !validCoordinate(sy) || !validCoordinate(sz) || !validCoordinate(minX) || !validCoordinate(minY)
        || !validCoordinate(minZ) || !validCoordinate(maxX) || !validCoordinate(maxY) || !validCoordinate(maxZ) || !validRadius(radius)
        || minX > maxX || minY > maxY || minZ > maxZ)
        throw new RangeError("sphere AABB input is invalid");
    const x = Math.min(maxX,
    Math.max(minX, sx)), y = Math.min(maxY, Math.max(minY, sy)), z = Math.min(maxZ, Math.max(minZ, sz)), dx = x - sx, dy = y - sy, dz = z - sz;
    if (dx !== 0 || dy !== 0 || dz !== 0)
        return writeDelta(dx, dy, dz, radius, output);
    let distance = sx - minX, nx = -1, ny = 0, nz = 0;
    const candidates = [maxX - sx, sy - minY, maxY - sy, sz - minZ, maxZ - sz];
    for (let index = 0; index < 5; index += 1)
        if (candidates[index]! < distance) {
            distance = candidates[index]!;
            nx = index === 0 ? 1 : 0;
            ny = index === 1 ? -1 : index === 2 ? 1 : 0;
            nz = index === 3 ? -1 : index === 4 ? 1 : 0;
        }
    output[0] = -(radius + distance);
    output[1] = nx;
    output[2] = ny;
    output[3] = nz;
    return 1;
}
/** AX-PHY-018 */
export function testAabbContact(aMinX: number, aMinY: number, aMinZ: number, aMaxX: number,
aMaxY: number, aMaxZ: number, bMinX: number, bMinY: number, bMinZ: number, bMaxX: number, bMaxY: number, bMaxZ: number, output: Float64Array): number {
    validateOutput(output);
    if (!validCoordinate(aMinX) || !validCoordinate(aMinY) || !validCoordinate(aMinZ) || !validCoordinate(aMaxX)
        || !validCoordinate(aMaxY) || !validCoordinate(aMaxZ) || !validCoordinate(bMinX) || !validCoordinate(bMinY) || !validCoordinate(bMinZ)
        || !validCoordinate(bMaxX) || !validCoordinate(bMaxY) || !validCoordinate(bMaxZ) || aMinX > aMaxX || aMinY > aMaxY || aMinZ > aMaxZ
        || bMinX > bMaxX || bMinY > bMaxY || bMinZ > bMaxZ)
        throw new RangeError("AABB input is invalid");
    const gx = Math.max(aMinX - bMaxX, bMinX - aMaxX), gy = Math.max(aMinY - bMaxY, bMinY - aMaxY), gz = Math.max(aMinZ - bMaxZ, bMinZ - aMaxZ);
    if (gx > 0 || gy > 0 || gz > 0) {
        let gap = gx, axis = 0;
        if (gy > gap) {
            gap = gy;
            axis = 1;
        }
        if (gz > gap) {
            gap = gz;
            axis = 2;
        }
        output[0] = gap;
        output[1] = axis === 0 ? (bMinX + bMaxX >= aMinX + aMaxX ? 1 : -1) : 0;
        output[2] = axis === 1 ? (bMinY + bMaxY >= aMinY + aMaxY ? 1 : -1) : 0;
        output[3] = axis === 2 ? (bMinZ + bMaxZ >= aMinZ + aMaxZ ? 1 : -1) : 0;
        return 0;
    }
    const ox = Math.min(aMaxX,
    bMaxX) - Math.max(aMinX, bMinX), oy = Math.min(aMaxY, bMaxY) - Math.max(aMinY, bMinY), oz = Math.min(aMaxZ, bMaxZ) - Math.max(aMinZ, bMinZ);
    let overlap = ox, axis = 0;
    if (oy < overlap) {
        overlap = oy;
        axis = 1;
    }
    if (oz < overlap) {
        overlap = oz;
        axis = 2;
    }
    output[0] = overlap === 0 ? 0 : -overlap;
    output[1] = axis === 0 ? (bMinX + bMaxX >= aMinX + aMaxX ? 1 : -1) : 0;
    output[2] = axis === 1 ? (bMinY + bMaxY >= aMinY + aMaxY ? 1 : -1) : 0;
    output[3] = axis === 2 ? (bMinZ + bMaxZ >= aMinZ + aMaxZ ? 1 : -1) : 0;
    return 1;
}
function closestSegments(ax: number, ay: number,
az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, output: Float64Array): void {
    const ux = bx - ax, uy = by - ay,
    uz = bz - az, vx = dx - cx, vy = dy - cy, vz = dz - cz, wx = ax - cx, wy = ay - cy, wz = az - cz, aa = ux * ux + uy * uy + uz * uz, bb = ux * vx
        + uy * vy + uz * vz, cc = vx * vx + vy * vy + vz * vz, dd = ux * wx + uy * wy + uz * wz, ee = vx * wx + vy * wy + vz * wz, det = aa * cc - bb * bb;
    let sn = det, sd = det, tn = det, td = det;
    if (det < 1e-24) {
        sn = 0;
        sd = 1;
        tn = ee;
        td = cc;
    }
    else {
        sn = bb * ee - cc * dd;
        tn = aa * ee - bb * dd;
        if (sn < 0) {
            sn = 0;
            tn = ee;
            td = cc;
        }
        else if (sn > sd) {
            sn = sd;
            tn = ee + bb;
            td = cc;
        }
    }
    if (tn < 0) {
        tn = 0;
        if (-dd < 0)
            sn = 0;
        else if (-dd > aa)
            sn = sd;
        else {
            sn = -dd;
            sd = aa;
        }
    }
    else if (tn > td) {
        tn = td;
        if (-dd + bb < 0)
            sn = 0;
        else if (-dd + bb > aa)
            sn = sd;
        else {
            sn = -dd + bb;
            sd = aa;
        }
    }
    output[0] = Math.abs(sn) < 1e-24 ? 0 : sn / sd;
    output[1] = Math.abs(tn) < 1e-24 ? 0 : tn / td;
}
/** AX-PHY-019 */
export function testCapsuleCapsuleContact(ax: number, ay: number, az: number, bx: number, by: number,
bz: number, radiusA: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, radiusB: number, output: Float64Array): number {
    validateOutput(output);
    if (!validCoordinate(ax) || !validCoordinate(ay) || !validCoordinate(az) || !validCoordinate(bx) || !validCoordinate(by)
        || !validCoordinate(bz) || !validCoordinate(cx) || !validCoordinate(cy) || !validCoordinate(cz) || !validCoordinate(dx) || !validCoordinate(dy)
        || !validCoordinate(dz) || !validRadius(radiusA) || !validRadius(radiusB))
        throw new RangeError("capsule radius or coordinate is invalid");
    closestSegments(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, output);
    const s = output[0]!, t = output[1]!;
    return writeDelta(cx
        + (dx - cx) * t - ax - (bx - ax) * s, cy + (dy - cy) * t - ay - (by - ay) * s, cz + (dz - cz) * t - az - (bz - az) * s, radiusA + radiusB, output);
}
/** AX-PHY-033 */
export function testPhysicsSphereObb(sx: number, sy: number, sz: number, radius: number, bx: number,
by: number, bz: number, halfX: number, halfY: number, halfZ: number, qx: number, qy: number, qz: number, qw: number, output: Float64Array): number {
    validateOutput(output);
    if (![sx, sy, sz, bx, by, bz].every(validCoordinate) || !validRadius(radius) || !validRadius(halfX) || !validRadius(halfY)
        || !validRadius(halfZ) || ![qx, qy, qz, qw].every(Number.isFinite))
        throw new RangeError("sphere OBB input is invalid");
    const quaternionLength = qx * qx + qy * qy + qz * qz + qw * qw;
    if (Math.abs(quaternionLength - 1) > 1e-6)
        throw new RangeError("sphere OBB quaternion is invalid");
    const dx = sx - bx, dy = sy - by, dz = sz - bz;
    const tx = 2 * (qy * dz - qz * dy), ty = 2 * (qz * dx - qx * dz), tz = 2 * (qx * dy - qy * dx);
    const lx = dx - qw * tx + (qy * tz - qz * ty), ly = dy - qw * ty + (qz * tx - qx * tz), lz = dz - qw * tz + (qx * ty - qy * tx);
    const closestX = Math.min(halfX, Math.max(-halfX, lx)), closestY = Math.min(halfY, Math.max(-halfY, ly)), closestZ = Math.min(halfZ, Math.max(-halfZ, lz));
    let nx = closestX - lx, ny = closestY - ly, nz = closestZ - lz, separation: number;
    const distance = Math.hypot(nx, ny, nz);
    if (distance > 0) {
        separation = distance - radius;
        nx /= distance;
        ny /= distance;
        nz /= distance;
    }
    else {
        let face = halfX - Math.abs(lx), axis = 0;
        if (halfY - Math.abs(ly) < face) {
            face = halfY - Math.abs(ly);
            axis = 1;
        }
        if (halfZ - Math.abs(lz) < face) {
            face = halfZ - Math.abs(lz);
            axis = 2;
        }
        separation = -(radius + face);
        nx = axis === 0 ? (lx >= 0 ? 1 : -1) : 0;
        ny = axis === 1 ? (ly >= 0 ? 1 : -1) : 0;
        nz = axis === 2 ? (lz >= 0 ? 1 : -1) : 0;
    }
    const ux = 2 * (qy * nz - qz * ny), uy = 2 * (qz * nx - qx * nz), uz = 2 * (qx * ny - qy * nx);
    output[0] = separation;
    output[1] = nx + qw * ux + (qy * uz - qz * uy);
    output[2] = ny + qw * uy + (qz * ux - qx * uz);
    output[3] = nz + qw * uz + (qx * uy - qy * ux);
    return separation <= 0 ? 1 : 0;
}
function evaluateSegmentAabb(t: number, ax: number, ay: number, az: number,
dx: number, dy: number, dz: number, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, output: Float64Array): number {
    const x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
    output[4] = Math.min(maxX, Math.max(minX, x));
    output[5] = Math.min(maxY, Math.max(minY, y));
    output[6] = Math.min(maxZ, Math.max(minZ, z));
    const qx = output[4]! - x, qy = output[5]! - y, qz = output[6]! - z;
    return qx * qx + qy * qy + qz * qz;
}
/** AX-PHY-034 */
export function testPhysicsCapsuleAabb(ax: number, ay: number, az: number, bx: number, by:
number, bz: number, radius: number, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, output: Float64Array): number {
    if (!(output instanceof Float64Array) || output.length < 7 || ![ax, ay, az, bx, by, bz, minX, minY, minZ, maxX, maxY, maxZ]
        .every(validCoordinate) || !validRadius(radius) || minX > maxX || minY > maxY || minZ > maxZ)
        throw new RangeError("capsule AABB input is invalid");
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    let enter = 0, exit = 1, enterAxis = 0, enterSign = 1;
    for (let axis = 0; axis < 3; axis += 1) {
        const start = axis === 0 ? ax : axis === 1 ? ay : az, delta = axis === 0 ? dx : axis === 1 ? dy : dz;
        const minimum = axis === 0 ? minX : axis === 1 ? minY : minZ, maximum = axis === 0 ? maxX : axis === 1 ? maxY : maxZ;
        if (Math.abs(delta) < 1e-30) {
            if (start < minimum || start > maximum) {
                enter = 2;
                break;
            }
            continue;
        }
        let first = (minimum - start) / delta, second = (maximum - start) / delta, sign = -Math.sign(delta);
        if (first > second) {
            const swap = first;
            first = second;
            second = swap;
            sign = -sign;
        }
        if (first > enter) {
            enter = first;
            enterAxis = axis;
            enterSign = sign;
        }
        exit = Math.min(exit, second);
    }
    if (enter <= exit && exit >= 0 && enter <= 1) {
        if (enter === 0) {
            let face = ax - minX;
            enterAxis = 0;
            enterSign = -1;
            if (maxX - ax < face) {
                face = maxX - ax;
                enterSign = 1;
            }
            if (ay - minY < face) {
                face = ay - minY;
                enterAxis = 1;
                enterSign = -1;
            }
            if (maxY - ay < face) {
                face = maxY - ay;
                enterAxis = 1;
                enterSign = 1;
            }
            if (az - minZ < face) {
                face = az - minZ;
                enterAxis = 2;
                enterSign = -1;
            }
            if (maxZ - az < face) {
                enterAxis = 2;
                enterSign = 1;
            }
        }
        output[0] = -radius;
        output[1] = enterAxis === 0 ? enterSign : 0;
        output[2] = enterAxis === 1 ? enterSign : 0;
        output[3] = enterAxis === 2 ? enterSign : 0;
        evaluateSegmentAabb(Math.max(0, enter), ax, ay, az, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ, output);
        return 1;
    }
    let current = 0, best = Infinity, bestX = 0, bestY = 0, bestZ = 0;
    while (current < 1) {
        let next = 1;
        for (let axis = 0; axis < 3; axis += 1) {
            const start = axis === 0 ? ax : axis === 1 ? ay : az, delta = axis === 0 ? dx : axis === 1 ? dy : dz;
            const minimum = axis === 0 ? minX : axis === 1 ? minY : minZ, maximum = axis === 0 ? maxX : axis === 1 ? maxY : maxZ;
            if (delta !== 0)
                for (const boundary of [minimum, maximum]) {
                    const t = (boundary - start) / delta;
                    if (t > current + 1e-15 && t < next)
                        next = t;
                }
        }
        next = Math.min(1, next);
        const middle = (current + next) / 2;
        let aa = 0, bb = 0;
        for (let axis = 0; axis < 3; axis += 1) {
            const start = axis === 0 ? ax : axis === 1 ? ay : az, delta = axis === 0 ? dx : axis === 1 ? dy : dz;
            const value
            = start + delta * middle, minimum = axis === 0 ? minX : axis === 1 ? minY : minZ, maximum = axis === 0 ? maxX : axis === 1 ? maxY : maxZ;
            const boundary = value < minimum ? minimum : value > maximum ? maximum : value;
            if (boundary !== value) {
                aa += delta * delta;
                bb += 2 * delta * (start - boundary);
            }
        }
        const candidate = aa === 0 ? current : Math.min(next, Math.max(current, -bb / (2 * aa)));
        for (const t of [current, candidate, next]) {
            const squared = evaluateSegmentAabb(t, ax, ay, az, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ, output);
            if (squared < best) {
                best = squared;
                bestX = output[4]!;
                bestY = output[5]!;
                bestZ = output[6]!;
                output[1] = t;
            }
        }
        if (next === 1)
            break;
        current = next;
    }
    const t = output[1]!, px = ax + dx * t, py = ay + dy * t, pz = az + dz * t, distance = Math.sqrt(best);
    output[0] = distance - radius;
    output[1] = (bestX - px) / distance;
    output[2] = (bestY - py) / distance;
    output[3] = (bestZ - pz) / distance;
    output[4] = bestX;
    output[5] = bestY;
    output[6] = bestZ;
    return output[0]! <= 0 ? 1 : 0;
}
function testObbAxis(x: number, y: number, z: number, output: Float64Array): void {
    const length = Math.hypot(x, y, z);
    if (length < 1e-12)
        return;
    x /= length;
    y /= length;
    z /= length;
    const centre = output[4]! * x + output[5]! * y + output[6]! * z;
    const aRadius = output[16]! * Math.abs(output[7]! * x + output[10]! * y + output[13]! * z)
        + output[17]! * Math.abs(output[8]! * x + output[11]! * y + output[14]! * z)
        + output[18]! * Math.abs(output[9]! * x + output[12]! * y + output[15]! * z);
    const bRadius = output[28]! * Math.abs(output[19]! * x + output[22]! * y + output[25]! * z)
        + output[29]! * Math.abs(output[20]! * x + output[23]! * y + output[26]! * z)
        + output[30]! * Math.abs(output[21]! * x + output[24]! * y + output[27]! * z);
    const gap = Math.abs(centre) - aRadius - bRadius;
    let canonicalSign = Math.abs(x) > 1e-12 ? Math.sign(x) : Math.abs(y) > 1e-12 ? Math.sign(y) : Math.sign(z);
    if (canonicalSign === 0)
        canonicalSign = 1;
    const cx = x * canonicalSign, cy = y * canonicalSign, cz = z * canonicalSign;
    let oldSign = Math.abs(output[1]!) > 1e-12 ? Math.sign(output[1]!)
        : Math.abs(output[2]!) > 1e-12 ? Math.sign(output[2]!) : Math.sign(output[3]!);
    if (oldSign === 0)
        oldSign = 1;
    const ox = output[1]! * oldSign, oy = output[2]! * oldSign, oz = output[3]! * oldSign;
    if (gap > output[0]! + 1e-12 || Math.abs(gap - output[0]!) <= 1e-12 && (cx < ox - 1e-12
        || Math.abs(cx - ox) <= 1e-12 && (cy < oy - 1e-12 || Math.abs(cy - oy) <= 1e-12 && cz < oz - 1e-12))) {
        const sign = centre >= 0 ? 1 : -1;
        output[0] = gap;
        output[1] = x * sign;
        output[2] = y * sign;
        output[3] = z * sign;
    }
}
/** AX-PHY-035 */
export function testPhysicsObbObb(a: Float64Array, b: Float64Array, output: Float64Array): number {
    if (!(a instanceof Float64Array) || a.length < 10 || !(b instanceof Float64Array) || b.length < 10
        || !(output instanceof Float64Array) || output.length < 31)
        throw new RangeError("OBB SAT storage is invalid");
    for (let index = 0; index < 10; index += 1)
        if (!Number.isFinite(a[index]) || !Number.isFinite(b[index]) || (index < 3 && (!validCoordinate(a[index]!)
            || !validCoordinate(b[index]!))) || (index >= 3 && index < 6 && (!validRadius(a[index]!) || !validRadius(b[index]!))))
            throw new RangeError("OBB SAT descriptor is invalid");
    const aqx = a[6]!, aqy = a[7]!, aqz = a[8]!, aqw = a[9]!, bqx = b[6]!, bqy = b[7]!, bqz = b[8]!, bqw = b[9]!;
    if (Math.abs(aqx * aqx + aqy * aqy + aqz * aqz + aqw * aqw - 1) > 1e-6
        || Math.abs(bqx * bqx + bqy * bqy + bqz * bqz + bqw * bqw - 1) > 1e-6)
        throw new RangeError("OBB SAT quaternion is invalid");
    const a00 = 1 - 2 * (aqy * aqy + aqz * aqz), a01 = 2 * (aqx * aqy - aqz * aqw), a02 = 2 * (aqx * aqz + aqy * aqw);
    const a10 = 2 * (aqx * aqy + aqz * aqw), a11 = 1 - 2 * (aqx * aqx + aqz * aqz), a12 = 2 * (aqy * aqz - aqx * aqw);
    const a20 = 2 * (aqx * aqz - aqy * aqw), a21 = 2 * (aqy * aqz + aqx * aqw), a22 = 1 - 2 * (aqx * aqx + aqy * aqy);
    const b00 = 1 - 2 * (bqy * bqy + bqz * bqz), b01 = 2 * (bqx * bqy - bqz * bqw), b02 = 2 * (bqx * bqz + bqy * bqw);
    const b10 = 2 * (bqx * bqy + bqz * bqw), b11 = 1 - 2 * (bqx * bqx + bqz * bqz), b12 = 2 * (bqy * bqz - bqx * bqw);
    const b20 = 2 * (bqx * bqz - bqy * bqw), b21 = 2 * (bqy * bqz + bqx * bqw), b22 = 1 - 2 * (bqx * bqx + bqy * bqy);
    const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!;
    output[0] = -Infinity;
    output[1] = 1;
    output[2] = 0;
    output[3] = 0;
    output[4] = dx;
    output[5] = dy;
    output[6] = dz;
    output[7] = a00;
    output[8] = a01;
    output[9] = a02;
    output[10] = a10;
    output[11] = a11;
    output[12] = a12;
    output[13] = a20;
    output[14] = a21;
    output[15] = a22;
    output[16] = a[3]!;
    output[17] = a[4]!;
    output[18] = a[5]!;
    output[19] = b00;
    output[20] = b01;
    output[21] = b02;
    output[22] = b10;
    output[23] = b11;
    output[24] = b12;
    output[25] = b20;
    output[26] = b21;
    output[27] = b22;
    output[28] = b[3]!;
    output[29] = b[4]!;
    output[30] = b[5]!;
    testObbAxis(a00, a10, a20, output);
    testObbAxis(a01, a11, a21, output);
    testObbAxis(a02, a12, a22, output);
    testObbAxis(b00, b10, b20, output);
    testObbAxis(b01, b11, b21, output);
    testObbAxis(b02, b12, b22, output);
    testObbAxis(a10 * b20 - a20 * b10, a20 * b00 - a00 * b20, a00 * b10 - a10 * b00, output);
    testObbAxis(a10 * b21 - a20 * b11, a20 * b01 - a00 * b21, a00 * b11 - a10 * b01, output);
    testObbAxis(a10 * b22 - a20 * b12, a20 * b02 - a00 * b22, a00 * b12 - a10 * b02, output);
    testObbAxis(a11 * b20 - a21 * b10, a21 * b00 - a01 * b20, a01 * b10 - a11 * b00, output);
    testObbAxis(a11 * b21 - a21 * b11, a21 * b01 - a01 * b21, a01 * b11 - a11 * b01, output);
    testObbAxis(a11 * b22 - a21 * b12, a21 * b02 - a01 * b22, a01 * b12 - a11 * b02, output);
    testObbAxis(a12 * b20 - a22 * b10, a22 * b00 - a02 * b20, a02 * b10 - a12 * b00, output);
    testObbAxis(a12 * b21 - a22 * b11, a22 * b01 - a02 * b21, a02 * b11 - a12 * b01, output);
    testObbAxis(a12 * b22 - a22 * b12, a22 * b02 - a02 * b22, a02 * b12 - a12 * b02, output);
    return output[0]! <= 1e-12 ? 1 : 0;
}
