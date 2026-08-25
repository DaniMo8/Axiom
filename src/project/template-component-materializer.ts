import type { SceneComponentRecord } from "../world/component-schema-registry.ts";
export type TemplateComponentFactory = (sourceEntityId: string) => SceneComponentRecord;
export interface TemplateComponentFactoryDefinition {
    readonly componentType: string;
    readonly factory: TemplateComponentFactory;
}
export interface TemplateComponentMaterialization {
    readonly ready: boolean;
    readonly components: readonly SceneComponentRecord[];
    readonly missingComponentTypes: readonly string[];
}
const name = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u, stableId = /^[0-9a-f]{32}$/u;
/** AX-TPL-003 */
export function materializeTemplateComponents(sourceEntityId:
string, componentTypes: readonly string[], factories: readonly TemplateComponentFactoryDefinition[]): TemplateComponentMaterialization {
    if (!stableId.test(sourceEntityId) || !Object.isFrozen(componentTypes) || componentTypes.length < 1 || componentTypes.length > 256
        || !Object.isFrozen(factories) || factories.length > 4096)
        throw new RangeError("Template component materialization input is invalid");
    const map = new Map<string, TemplateComponentFactory>();
    let prior = "";
    for (const definition of factories) {
        if (!Object.isFrozen(definition) || !name.test(definition.componentType)
            || definition.componentType <= prior || !Object.isFrozen(definition.factory))
            throw new RangeError("Template component factory catalog is noncanonical");
        prior = definition.componentType;
        map.set(definition.componentType, definition.factory);
    }
    const components: SceneComponentRecord[] = [], missing: string[] = [];
    for (const type of componentTypes) {
        const factory = map.get(type);
        if (factory === undefined)
            missing.push(type);
        else {
            const component = factory(sourceEntityId);
            if (!Object.isFrozen(component))
                throw new TypeError("Template component factory returned mutable data");
            components.push(component);
        }
    }
    return Object.freeze({ ready: missing.length === 0, components: Object.freeze(components), missingComponentTypes: Object.freeze(missing) });
}
