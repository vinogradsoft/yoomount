export function cloneContextValue(value, seen = new WeakMap()) {
    if (Array.isArray(value)) {
        if (seen.has(value)) {
            return seen.get(value);
        }

        let result = [];
        seen.set(value, result);
        value.forEach((item) => {
            result.push(cloneContextValue(item, seen));
        });
        return result;
    }

    if (value != null && typeof value === "object") {
        let prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== null) {
            return value;
        }
        if (seen.has(value)) {
            return seen.get(value);
        }

        let result = {};
        seen.set(value, result);
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneContextValue(value[key], seen);
        }
        return result;
    }

    return value;
}

export function normalizeContextSnapshot(context = null) {
    return context != null && typeof context === "object"
        ? cloneContextValue(context)
        : null;
}
