export interface VisualSchedulerMeasurement {
    readonly frameCount: number;
    readonly fixedQuality: number;
    readonly scheduledQuality: number;
    readonly qualityImprovement: number;
    readonly fixedP95Microseconds: number;
    readonly scheduledP95Microseconds: number;
    readonly fixedHardMisses: number;
    readonly scheduledHardMisses: number;
    readonly maximumStarvationFrames: number;
    readonly adopted: boolean;
}
interface Job {
    readonly subsystem: number;
    readonly cost: number;
    readonly benefit: number;
}
function percentile95(values: Float64Array): number {
    values.sort();
    return values[Math.ceil(values.length * .95) - 1]!;
}
function frameJobs(frame: number, subsystemCount: number): Job[] {
    const jobs: Job[] = [];
    for (let subsystem = 0; subsystem < subsystemCount; subsystem += 1) {
        const mixed = Math.imul(frame + 1, 1103515245) ^ Math.imul(subsystem + 7, 12345);
        const cost = 60 + (mixed >>> 8 & 63);
        const benefit = 10 + subsystem * 8 + (mixed >>> 16 & 31);
        jobs.push(Object.freeze({ subsystem, cost, benefit }));
    }
    return jobs;
}
export function measureVisualBenefitScheduler(frameCount = 2000): VisualSchedulerMeasurement {
    if (!Number.isSafeInteger(frameCount) || frameCount < 100 || frameCount > 100000) {
        throw new RangeError("frameCount");
    }
    const subsystemCount = 12;
    const budget = 700;
    const scheduledBudget = 695;
    const hardCeiling = 700;
    const fixedTimes = new Float64Array(frameCount);
    const scheduledTimes = new Float64Array(frameCount);
    const lastServed = new Int32Array(subsystemCount);
    lastServed.fill(-1);
    let fixedQuality = 0;
    let scheduledQuality = 0;
    let fixedHardMisses = 0;
    let scheduledHardMisses = 0;
    let maximumStarvationFrames = 0;
    for (let frame = 0; frame < frameCount; frame += 1) {
        const jobs = frameJobs(frame, subsystemCount);
        let fixedCost = 0;
        for (const job of jobs) {
            if (fixedCost + job.cost > budget)
                continue;
            fixedCost += job.cost;
            fixedQuality += job.benefit;
        }
        fixedTimes[frame] = fixedCost;
        if (fixedCost > hardCeiling)
            fixedHardMisses += 1;
        const mandatorySubsystem = frame % subsystemCount;
        const mandatory = jobs[mandatorySubsystem]!;
        let scheduledCost = mandatory.cost;
        scheduledQuality += mandatory.benefit;
        lastServed[mandatorySubsystem] = frame;
        jobs.sort((a, b) => b.benefit / b.cost - a.benefit / a.cost || a.subsystem - b.subsystem);
        for (const job of jobs) {
            if (job.subsystem === mandatorySubsystem || scheduledCost + job.cost > scheduledBudget)
                continue;
            scheduledCost += job.cost;
            scheduledQuality += job.benefit;
            lastServed[job.subsystem] = frame;
        }
        scheduledTimes[frame] = scheduledCost;
        if (scheduledCost > hardCeiling)
            scheduledHardMisses += 1;
        for (let subsystem = 0; subsystem < subsystemCount; subsystem += 1) {
            maximumStarvationFrames = Math.max(maximumStarvationFrames, frame - lastServed[subsystem]!);
        }
    }
    const fixedP95Microseconds = percentile95(fixedTimes);
    const scheduledP95Microseconds = percentile95(scheduledTimes);
    const qualityImprovement = (scheduledQuality - fixedQuality) / fixedQuality;
    return Object.freeze({
        frameCount,
        fixedQuality,
        scheduledQuality,
        qualityImprovement,
        fixedP95Microseconds,
        scheduledP95Microseconds,
        fixedHardMisses,
        scheduledHardMisses,
        maximumStarvationFrames,
        adopted: qualityImprovement >= .15 && scheduledP95Microseconds <= fixedP95Microseconds
            && scheduledHardMisses <= fixedHardMisses && maximumStarvationFrames <= 12
    });
}
