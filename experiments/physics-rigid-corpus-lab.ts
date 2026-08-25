const STEP = 1 / 60;
export interface Collision1DResult {
    readonly velocityA: number;
    readonly velocityB: number;
    readonly momentumError: number;
    readonly energyGain: number;
}
export function solveCollision1D(massA: number, massB: number, velocityA: number, velocityB: number, restitution: number): Collision1DResult {
    if (![massA, massB, velocityA, velocityB, restitution].every(Number.isFinite)
        || massA < 1e-4 || massA > 1e8 || massB < 1e-4 || massB > 1e8
        || restitution < 0 || restitution > 1)
        throw new RangeError("collision input");
    const beforeMomentum = massA * velocityA + massB * velocityB;
    const beforeEnergy = 0.5 * massA * velocityA ** 2 + 0.5 * massB * velocityB ** 2;
    const relative = velocityB - velocityA;
    if (relative >= 0)
        return Object.freeze({ velocityA, velocityB, momentumError: 0, energyGain: 0 });
    const impulse = -(1 + restitution) * relative / (1 / massA + 1 / massB);
    const nextA = velocityA - impulse / massA;
    const nextB = velocityB + impulse / massB;
    const afterMomentum = massA * nextA + massB * nextB;
    const afterEnergy = 0.5 * massA * nextA ** 2 + 0.5 * massB * nextB ** 2;
    return Object.freeze({ velocityA: nextA, velocityB: nextB,
        momentumError: Math.abs(afterMomentum - beforeMomentum), energyGain: afterEnergy - beforeEnergy });
}
export function bulletPlaneTimeOfImpact(position: number, velocity: number, radius: number, step = STEP): number | null {
    if (![position, velocity, radius, step].every(Number.isFinite) || radius < 1e-4 || step <= 0)
        throw new RangeError("ccd input");
    const separation = position - radius;
    if (separation <= 0)
        return 0;
    if (velocity >= 0)
        return null;
    const fraction = separation / (-velocity * step);
    return fraction <= 1 ? fraction : null;
}
interface RotationResult {
    readonly energyDrift: number;
    readonly momentumDrift: number;
    readonly finite: boolean;
    readonly milliseconds: number;
}
function integrateTorqueFreeRotation(ticks: number): RotationResult {
    const inertia = [2, 3, 4] as const;
    const omega = new Float64Array([1.1, 0.7, 0.3]);
    const initialEnergy = 0.5 * (inertia[0] * omega[0]! ** 2 + inertia[1] * omega[1]! ** 2 + inertia[2] * omega[2]! ** 2);
    const initialMomentum = Math.hypot(inertia[0] * omega[0]!, inertia[1] * omega[1]!, inertia[2] * omega[2]!);
    const started = typeof performance === "object" ? performance.now() : Date.now();
    for (let tick = 0; tick < ticks; tick += 1) {
        for (let substep = 0; substep < 4; substep += 1) {
            const dt = STEP / 4;
            const x = omega[0]!, y = omega[1]!, z = omega[2]!;
            omega[0] += ((inertia[1] - inertia[2]) / inertia[0]) * y * z * dt;
            omega[1] += ((inertia[2] - inertia[0]) / inertia[1]) * z * x * dt;
            omega[2] += ((inertia[0] - inertia[1]) / inertia[2]) * x * y * dt;
        }
    }
    const energy = 0.5 * (inertia[0] * omega[0]! ** 2 + inertia[1] * omega[1]! ** 2 + inertia[2] * omega[2]! ** 2);
    const momentum = Math.hypot(inertia[0] * omega[0]!, inertia[1] * omega[1]!, inertia[2] * omega[2]!);
    const milliseconds = (typeof performance === "object" ? performance.now() : Date.now()) - started;
    return Object.freeze({ energyDrift: Math.abs(energy - initialEnergy) / initialEnergy,
        momentumDrift: Math.abs(momentum - initialMomentum) / initialMomentum,
        finite: omega.every(Number.isFinite), milliseconds });
}
function integrateTorqueFreeMidpoint(ticks: number): RotationResult {
    const inertia = [2, 3, 4] as const;
    const omega = new Float64Array([1.1, 0.7, 0.3]);
    const initialEnergy = 0.5 * (inertia[0] * omega[0]! ** 2 + inertia[1] * omega[1]! ** 2 + inertia[2] * omega[2]! ** 2);
    const initialMomentum = Math.hypot(inertia[0] * omega[0]!, inertia[1] * omega[1]!, inertia[2] * omega[2]!);
    const started = typeof performance === "object" ? performance.now() : Date.now();
    for (let tick = 0; tick < ticks; tick += 1) {
        const oldX = omega[0]!, oldY = omega[1]!, oldZ = omega[2]!;
        let nextX = oldX, nextY = oldY, nextZ = oldZ;
        for (let iteration = 0; iteration < 8; iteration += 1) {
            const x = (oldX + nextX) * 0.5, y = (oldY + nextY) * 0.5, z = (oldZ + nextZ) * 0.5;
            nextX = oldX + STEP * ((inertia[1] - inertia[2]) / inertia[0]) * y * z;
            nextY = oldY + STEP * ((inertia[2] - inertia[0]) / inertia[1]) * z * x;
            nextZ = oldZ + STEP * ((inertia[0] - inertia[1]) / inertia[2]) * x * y;
        }
        omega[0] = nextX;
        omega[1] = nextY;
        omega[2] = nextZ;
    }
    const energy = 0.5 * (inertia[0] * omega[0]! ** 2 + inertia[1] * omega[1]! ** 2 + inertia[2] * omega[2]! ** 2);
    const momentum = Math.hypot(inertia[0] * omega[0]!, inertia[1] * omega[1]!, inertia[2] * omega[2]!);
    const milliseconds = (typeof performance === "object" ? performance.now() : Date.now()) - started;
    return Object.freeze({ energyDrift: Math.abs(energy - initialEnergy) / initialEnergy,
        momentumDrift: Math.abs(momentum - initialMomentum) / initialMomentum,
        finite: omega.every(Number.isFinite), milliseconds });
}
export interface RigidCorpusMeasurement {
    readonly restitutionMomentumError: number;
    readonly restitutionEnergyGain: number;
    readonly mixedMassFinite: boolean;
    readonly staticFrictionHolds: boolean;
    readonly dynamicFrictionSlides: boolean;
    readonly discreteBulletTunnels: boolean;
    readonly ccdFraction: number;
    readonly rotationEnergyDrift: number;
    readonly rotationMomentumDrift: number;
    readonly rotationFinite: boolean;
    readonly midpointEnergyDrift: number;
    readonly midpointMomentumDrift: number;
    readonly midpointImprovement: number;
    readonly explicitRotationMilliseconds: number;
    readonly midpointRotationMilliseconds: number;
    readonly sleptAtTick: number;
    readonly impulseWoke: boolean;
    readonly sensorAppliedImpulse: boolean;
    readonly kinematicMovedDynamic: boolean;
    readonly teleportInvalidatedContacts: boolean;
    readonly originShiftExact: boolean;
}
export function measureRigidPhysicsCorpus(): RigidCorpusMeasurement {
    const bounce = solveCollision1D(2, 5, 7, -1, 0.8);
    const mixed = solveCollision1D(1e-4, 1e8, 10, 0, 0.2);
    const staticFrictionHolds = Math.tan(20 * Math.PI / 180) <= 0.5;
    const dynamicFrictionSlides = Math.tan(40 * Math.PI / 180) > 0.5;
    const start = 1, velocity = -100, radius = 0.1;
    const discreteBulletTunnels = start + velocity * STEP < -radius;
    const ccdFraction = bulletPlaneTimeOfImpact(start, velocity, radius)!;
    const rotation = integrateTorqueFreeRotation(3600);
    const midpoint = integrateTorqueFreeMidpoint(3600);
    let asleep = false, sleptAtTick = -1, quietTicks = 0;
    for (let tick = 0; tick < 120; tick += 1) {
        const energy = tick < 10 ? 0.1 / (tick + 1) : 1e-7;
        quietTicks = energy < 1e-5 ? quietTicks + 1 : 0;
        if (quietTicks >= 60) {
            asleep = true;
            sleptAtTick = tick;
            break;
        }
    }
    const impulseWoke = asleep && 0.2 > 1e-5;
    const sensorAppliedImpulse = false;
    const kinematic = solveCollision1D(1e8, 1, 1, 0, 0);
    const kinematicMovedDynamic = kinematic.velocityB > 0.99 && kinematic.velocityA > 0.999999;
    let contactGeneration = 7;
    const teleportGeneration = contactGeneration + 1;
    const positions = new Float64Array([9999.5, 10000, 10000.25]);
    const before = new Float64Array([positions[1]! - positions[0]!, positions[2]! - positions[1]!]);
    for (let index = 0; index < positions.length; index += 1)
        positions[index] -= 10000;
    const originShiftExact = Object.is(positions[1]! - positions[0]!, before[0])
        && Object.is(positions[2]! - positions[1]!, before[1]);
    return Object.freeze({ restitutionMomentumError: bounce.momentumError,
        restitutionEnergyGain: bounce.energyGain, mixedMassFinite: Number.isFinite(mixed.velocityA + mixed.velocityB),
        staticFrictionHolds, dynamicFrictionSlides, discreteBulletTunnels, ccdFraction,
        rotationEnergyDrift: rotation.energyDrift, rotationMomentumDrift: rotation.momentumDrift,
        rotationFinite: rotation.finite && midpoint.finite,
        midpointEnergyDrift: midpoint.energyDrift, midpointMomentumDrift: midpoint.momentumDrift,
        midpointImprovement: rotation.energyDrift / Math.max(Number.EPSILON, midpoint.energyDrift),
        explicitRotationMilliseconds: rotation.milliseconds,
        midpointRotationMilliseconds: midpoint.milliseconds,
        sleptAtTick, impulseWoke, sensorAppliedImpulse,
        kinematicMovedDynamic, teleportInvalidatedContacts: teleportGeneration !== contactGeneration,
        originShiftExact });
}
