export function hasStateProperty(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

export function resolveComponentStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

export function pickComponentStatePatch(source = null, fields = []) {
    if (source == null || typeof source !== "object" || Array.isArray(source) || !Array.isArray(fields)) {
        return null;
    }

    let patch = {};
    for (let i = 0; i < fields.length; i++) {
        let field = fields[i];
        if (typeof field !== "string" || field.length < 1) {
            continue;
        }
        if (hasStateProperty(source, field)) {
            patch[field] = source[field];
        }
    }

    return Object.keys(patch).length > 0 ? patch : null;
}

export function normalizeComponentNumber(value, fallback = 0) {
    let number = typeof value === "number" ? value : Number(value);
    return Number.isFinite(number) ? number : fallback;
}

export function normalizeComponentPositiveNumber(value, fallback = 1) {
    let number = normalizeComponentNumber(value, fallback);
    return number > 0 ? number : fallback;
}

export function normalizeComponentString(value, fallback = "") {
    return typeof value === "string" ? value : fallback;
}

export function normalizeComponentBoolean(value, fallback = false) {
    return typeof value === "boolean" ? value : fallback === true;
}

export function normalizeComponentRange(input = {}, defaults = {}) {
    let source = input != null && typeof input === "object" ? input : {};
    let min = normalizeComponentNumber(source.min, hasStateProperty(defaults, "min") ? defaults.min : 0);
    let max = normalizeComponentNumber(source.max, hasStateProperty(defaults, "max") ? defaults.max : 100);
    if (max < min) {
        max = min;
    }

    let range = {
        min: min,
        max: max
    };

    if (hasStateProperty(defaults, "step") || hasStateProperty(source, "step")) {
        range.step = normalizeComponentPositiveNumber(
            source.step,
            hasStateProperty(defaults, "step") ? defaults.step : 1
        );
    }

    return range;
}

export function normalizeComponentRangeValue(value, range = {}, defaults = {}) {
    let normalizedRange = normalizeComponentRange(range, defaults);
    let fallback = hasStateProperty(defaults, "value") ? defaults.value : normalizedRange.min;
    let number = normalizeComponentNumber(value, fallback);
    if (number < normalizedRange.min) {
        return normalizedRange.min;
    }
    if (number > normalizedRange.max) {
        return normalizedRange.max;
    }
    return number;
}

export function createSparseStateConfig(source = null, fields = []) {
    if (source == null || !Array.isArray(fields)) {
        return null;
    }

    let state = {};
    for (let i = 0; i < fields.length; i++) {
        let field = fields[i];
        if (field == null || typeof field.name !== "string" || field.name.length < 1) {
            continue;
        }

        let value = typeof field.get === "function" ? field.get(source) : source[field.name];
        let include = typeof field.include === "function"
            ? field.include(value, source)
            : !Object.is(value, field.defaultValue);

        if (include === true) {
            state[field.name] = value;
        }
    }

    return Object.keys(state).length > 0 ? state : null;
}
