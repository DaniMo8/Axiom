export interface HudLayoutWidget {
    readonly id: string;
    readonly anchorX: number;
    readonly anchorY: number;
    readonly width: number;
    readonly height: number;
    readonly focusOrder: number;
    readonly localizationKey: string;
    readonly localizedLabel: string;
    readonly role?: "status" | "menu" | "inventory" | "prompt";
}
export interface HudLayout {
    readonly widgetCount: number;
    readonly closed: boolean;
}
interface State {
    widgets: HudLayoutWidget[];
    closed: boolean;
}
const states = new WeakMap<HudLayout, State>(), stable = /^[0-9a-f]{32}$/u, key = /^[a-z][a-z0-9]*(?:\.[a-z0-9]+)*$/u;
/** AX-UI-004 */
export function compileHudLayout(widgets: readonly HudLayoutWidget[]): HudLayout {
    if (!Array.isArray(widgets) || !Object.isFrozen(widgets) || widgets.length < 1 || widgets.length > 4096)
        throw new RangeError("HUD layout widgets are invalid");
    const ids = new Set<string>(), orders = new Set<number>(), keys = new Set<string>(), owned = widgets.map(widget => {
        if (!Object.isFrozen(widget) || !stable.test(widget.id) || ids.has(widget.id) || !key.test(widget.localizationKey)
            || keys.has(widget.localizationKey) || ![widget.anchorX, widget.anchorY, widget.width, widget.height].every(Number.isFinite)
            || widget.anchorX < 0 || widget.anchorX > 1 || widget.anchorY < 0 || widget.anchorY > 1 || widget.width <= 0
            || widget.width > 1 || widget.height <= 0 || widget.height > 1 || !Number.isInteger(widget.focusOrder)
            || widget.focusOrder < 0 || widget.focusOrder > 65535 || orders.has(widget.focusOrder)
            || widget.localizedLabel.length < 1 || widget.localizedLabel.length > 256
            || widget.localizedLabel !== widget.localizedLabel.normalize("NFC")
            || widget.role !== undefined && !["status", "menu", "inventory", "prompt"].includes(widget.role))
            throw new RangeError("HUD layout widget is invalid");
        ids.add(widget.id);
        orders.add(widget.focusOrder);
        keys.add(widget.localizationKey);
        return Object.freeze({ ...widget, role: widget.role ?? "status" });
    });
    const state: State = { widgets: owned, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        widgetCount: { enumerable: true, get: () => state.closed ? 0 : state.widgets.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as HudLayout;
    states.set(owner, state);
    return owner;
}
/** AX-UI-005 */
export function copyHudLayout(owner: HudLayout): readonly HudLayoutWidget[] {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("HUD layout is closed or foreign");
    return Object.freeze(state.widgets.map(widget => Object.freeze({ ...widget })));
}
/** AX-UI-006 */
export function destroyHudLayout(owner: HudLayout): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("HUD layout is foreign");
    if (!state.closed) {
        state.widgets = [];
        state.closed = true;
    }
}
/** AX-UI-007 */
export function resolveHudDirectionalFocus(owner: HudLayout, currentWidgetId: string, direction: "left" | "right" | "up" | "down"): string | null {
    const widgets = copyHudLayout(owner), current = widgets
        .find(widget => widget.id === currentWidgetId);
    if (current === undefined || !["left", "right", "up", "down"].includes(direction))
        throw new RangeError("HUD directional focus input is invalid");
    const cx = current.anchorX + current
        .width / 2, cy = current.anchorY + current.height / 2, horizontal = direction === "left" || direction === "right", sign = direction === "left"
        || direction === "up" ? -1 : 1;
    return widgets.filter(widget => widget.id !== currentWidgetId).map(widget => {
        const dx = widget.anchorX
            + widget.width / 2 - cx, dy = widget.anchorY + widget.height / 2 - cy, primary = (horizontal ? dx : dy) * sign;
        return { id: widget.id, primary, secondary: Math.abs(horizontal ? dy : dx), focusOrder: widget.focusOrder };
    })
        .filter(value => value.primary > 0).sort((a, b) => a.primary - b.primary || a.secondary - b.secondary
        || a.focusOrder - b.focusOrder || a.id.localeCompare(b.id))[0]?.id ?? null;
}
