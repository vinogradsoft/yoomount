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

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function normalizeOptionalObject(value, path) {
    if (value == null) {
        return null;
    }
    if (!isPlainObject(value)) {
        throw new Error(path + " must be an object");
    }
    return cloneConfigValue(value);
}

export function normalizeComponentRuntimeConfig(runtime, path = "runtime") {
    let normalized = normalizeOptionalObject(runtime, path);
    if (normalized == null) {
        return null;
    }

    if (resolveString(normalized.pluginId) == null) {
        throw new Error(path + ".pluginId must be a non-empty string");
    }

    if (hasOwn(normalized, "instanceName")) {
        throw new Error(path + " instance identity must use instanceId");
    }

    let instanceId = resolveString(normalized.instanceId);
    if (instanceId != null) {
        normalized.instanceId = instanceId;
    } else {
        delete normalized.instanceId;
    }

    return normalized;
}

export function normalizeComponentNodeConfig(node, path = "component node") {
    if (!isPlainObject(node)) {
        throw new Error(path + " must be an object");
    }

    let componentName = resolveString(node.component);
    if (componentName == null) {
        throw new Error(path + ".component must be a non-empty string");
    }

    let role = resolveString(node.role);
    if (role == null) {
        throw new Error(path + ".role must be a non-empty string");
    }

    let normalized = {
        component: componentName,
        role: role
    };

    if (hasOwn(node, "runtime")) {
        let runtime = normalizeComponentRuntimeConfig(node.runtime, path + ".runtime");
        if (runtime != null) {
            normalized.runtime = runtime;
        }
    }

    if (hasOwn(node, "roleOverrides")) {
        let roleOverrides = normalizeOptionalObject(node.roleOverrides, path + ".roleOverrides");
        if (roleOverrides != null) {
            normalized.roleOverrides = roleOverrides;
        }
    }

    if (hasOwn(node, "state")) {
        let state = normalizeOptionalObject(node.state, path + ".state");
        if (state != null) {
            normalized.state = state;
        }
    }

    if (hasOwn(node, "children")) {
        if (!Array.isArray(node.children)) {
            throw new Error(path + ".children must be an array");
        }
        normalized.children = normalizeComponentNodeList(node.children, path + ".children");
    }

    return normalized;
}

export function normalizeComponentNodeList(children, path = "children") {
    if (!Array.isArray(children)) {
        throw new Error(path + " must be an array");
    }

    return children.map((child, index) => normalizeComponentNodeConfig(child, path + "[" + index + "]"));
}

export function normalizeComponentTreeDefinition(definition = {}, path = "definition") {
    let normalized = isPlainObject(definition)
        ? cloneConfigValue(definition)
        : {};

    if (hasOwn(normalized, "runtime")) {
        let runtime = normalizeComponentRuntimeConfig(normalized.runtime, path + ".runtime");
        if (runtime != null) {
            normalized.runtime = runtime;
        } else {
            delete normalized.runtime;
        }
    }

    if (hasOwn(normalized, "children")) {
        normalized.children = normalizeComponentNodeList(normalized.children, path + ".children");
    }

    return normalized;
}
