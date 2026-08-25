export interface TenPinScoringRuleAsset {
    readonly id: "rules.ten-pin.standard";
    readonly frames: 10;
    readonly pins: 10;
    readonly strikeBonusRolls: 2;
    readonly spareBonusRolls: 1;
    readonly maximumScore: 300;
}
export interface TenPinScore {
    readonly frameTotals: readonly number[];
    readonly total: number;
}
/** AX-RUL-001 */
export function createTenPinScoringRuleAsset(): TenPinScoringRuleAsset {
    return Object.freeze({ id: "rules.ten-pin.standard", frames: 10, pins: 10, strikeBonusRolls: 2, spareBonusRolls: 1, maximumScore: 300 });
}
/** AX-RUL-002 */
export function scoreTenPinGame(rule: TenPinScoringRuleAsset, rolls: readonly number[]): TenPinScore {
    if (!Object.isFrozen(rule) || rule.id !== "rules.ten-pin.standard" || rule.frames !== 10 || rule.pins !== 10
        || rule.strikeBonusRolls !== 2 || rule.spareBonusRolls !== 1 || rule.maximumScore !== 300)
        throw new TypeError("ten-pin rule asset is invalid");
    if (!Array.isArray(rolls) || !Object.isFrozen(rolls) || rolls.length < 12 || rolls.length > 21
        || Reflect.ownKeys(rolls).length !== rolls.length + 1 || rolls.some(value => !Number.isInteger(value) || value < 0 || value > 10))
        throw new RangeError("ten-pin rolls are invalid");
    let cursor = 0, cumulative = 0;
    const totals: number[] = [];
    for (let frame = 0; frame < 9; frame += 1) {
        const first = rolls[cursor]!;
        if (first === 10) {
            if (cursor + 2 >= rolls.length)
                throw new RangeError("strike bonus is incomplete");
            cumulative += 10 + rolls[cursor + 1]! + rolls[cursor + 2]!;
            cursor += 1;
        }
        else {
            const second = rolls[cursor + 1];
            if (second === undefined || first + second > 10)
                throw new RangeError("frame pinfall is invalid");
            if (first + second === 10) {
                if (cursor + 2 >= rolls.length)
                    throw new RangeError("spare bonus is incomplete");
                cumulative += 10 + rolls[cursor + 2]!;
            }
            else
                cumulative += first + second;
            cursor += 2;
        }
        totals.push(cumulative);
    }
    const first = rolls[cursor], second = rolls[cursor + 1];
    if (first === undefined || second === undefined || first < 10 && first + second > 10)
        throw new RangeError("tenth frame is invalid");
    let consumed = 2, frameScore = first + second;
    if (first === 10 || first + second === 10) {
        const third = rolls[cursor + 2];
        if (third === undefined)
            throw new RangeError("tenth bonus is incomplete");
        if (first === 10 && second < 10 && second + third > 10)
            throw new RangeError("tenth bonus pinfall is invalid");
        frameScore += third;
        consumed = 3;
    }
    if (cursor + consumed !== rolls.length)
        throw new RangeError("rolls remain after complete game");
    cumulative += frameScore;
    totals.push(cumulative);
    return Object.freeze({ frameTotals: Object.freeze(totals), total: cumulative });
}
