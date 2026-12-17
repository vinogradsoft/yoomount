// Components install their UI in the constructor, before they receive a parent or a bus.
// Only the synchronous construction step inherits this scope. Later insertions use the bus.
const scopes = new WeakMap();
let current = null;

export function duringConstruction(scope, create) {
    const previous = current;
    current = scope;
    try {
        return create();
    } finally {
        current = previous;
    }
}

export function scopeOf(owner) {
    return scopes.get(owner);
}

export function bindEditorBus(bus, scope) {
    scopes.set(bus, scope);
}

export function bindComponentScope(component, scope = current) {
    if (!scope || scope === scopes.get(component)) return;
    scopes.get(component)?.components.delete(component);
    scopes.set(component, scope);
    scope.components.add(component);
}

export function releaseScope(owner) {
    scopes.get(owner)?.components.delete(owner);
    scopes.delete(owner);
}
