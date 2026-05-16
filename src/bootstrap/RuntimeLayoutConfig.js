function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(value, propertyName) {
    return Object.prototype.hasOwnProperty.call(value, propertyName);
}

function resolveLayoutSource(jsonObject = null) {
    return isPlainObject(jsonObject) && isPlainObject(jsonObject.layout)
        ? jsonObject.layout
        : null;
}

function applyOptionalLayoutField(target, layout, fieldName) {
    if (hasOwn(layout, fieldName)) {
        let value = layout[fieldName];
        if (value == null) {
            delete target[fieldName];
        } else {
            target[fieldName] = cloneConfigValue(value);
        }
    }
}

export function hasRuntimeLayoutSection(jsonObject = null) {
    return resolveLayoutSource(jsonObject) != null;
}

export function normalizeRuntimeLayoutConfig(jsonObject = null) {
    let layout = resolveLayoutSource(jsonObject);
    if (layout != null) {
        return cloneConfigValue(layout);
    }

    let result = {};
    if (isPlainObject(jsonObject)) {
        if (hasOwn(jsonObject, "runtime")) {
            result.runtime = cloneConfigValue(jsonObject.runtime);
        }
        if (hasOwn(jsonObject, "roleOverrides")) {
            result.roleOverrides = cloneConfigValue(jsonObject.roleOverrides);
        }
        if (hasOwn(jsonObject, "children")) {
            result.children = Array.isArray(jsonObject.children)
                ? cloneConfigValue(jsonObject.children)
                : [];
        }
    }
    return result;
}

export function createFrameEnvironmentDefinition(jsonObject = null) {
    let definition = isPlainObject(jsonObject)
        ? cloneConfigValue(jsonObject)
        : {};
    let layout = resolveLayoutSource(jsonObject);
    if (layout == null) {
        return definition;
    }

    applyOptionalLayoutField(definition, layout, "runtime");
    applyOptionalLayoutField(definition, layout, "roleOverrides");
    if (hasOwn(layout, "children")) {
        definition.children = Array.isArray(layout.children)
            ? cloneConfigValue(layout.children)
            : [];
    } else {
        delete definition.children;
    }
    return definition;
}

export function writeFrameLayoutConfig(jsonObject = {}, layoutState = {}) {
    let result = isPlainObject(jsonObject)
        ? cloneConfigValue(jsonObject)
        : {};
    let useLayoutSection = hasRuntimeLayoutSection(jsonObject);
    let target = useLayoutSection
        ? cloneConfigValue(result.layout)
        : result;

    if (layoutState.runtime != null) {
        target.runtime = cloneConfigValue(layoutState.runtime);
    } else {
        delete target.runtime;
    }

    if (layoutState.roleOverrides != null) {
        target.roleOverrides = cloneConfigValue(layoutState.roleOverrides);
    } else {
        delete target.roleOverrides;
    }

    if (Array.isArray(layoutState.children) && layoutState.children.length > 0) {
        target.children = cloneConfigValue(layoutState.children);
    } else {
        delete target.children;
    }

    if (useLayoutSection) {
        result.layout = target;
        delete result.children;
        delete result.runtime;
        delete result.roleOverrides;
    }

    return result;
}
