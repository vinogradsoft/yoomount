import {normalizeComponentNodeList, normalizeComponentTreeDefinition} from "./ComponentNodeConfig";

const TOP_LEVEL_LAYOUT_FIELD_NAMES = ["runtime", "roleOverrides", "children"];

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

function normalizeLayoutObject(layout, path = "layout") {
    let normalized = cloneConfigValue(layout);
    if (hasOwn(normalized, "children")) {
        normalized.children = normalizeComponentNodeList(normalized.children, path + ".children");
    }
    return normalized;
}

function resolveTopLevelLayoutFieldNames(jsonObject = null) {
    if (!isPlainObject(jsonObject)) {
        return [];
    }

    return TOP_LEVEL_LAYOUT_FIELD_NAMES.filter((fieldName) => hasOwn(jsonObject, fieldName));
}

function assertNoTopLevelLayoutFields(jsonObject = null) {
    let fieldNames = resolveTopLevelLayoutFieldNames(jsonObject);
    if (fieldNames.length > 0) {
        throw new Error(
            "Runtime config layout fields must be declared under layout; found top-level "
            + fieldNames.join(", ")
        );
    }
}

export function normalizeRuntimeLayoutConfig(jsonObject = null) {
    assertNoTopLevelLayoutFields(jsonObject);

    let layout = resolveLayoutSource(jsonObject);
    if (layout != null) {
        return normalizeLayoutObject(layout, "layout");
    }

    return {};
}

export function createFrameEnvironmentDefinition(jsonObject = null) {
    assertNoTopLevelLayoutFields(jsonObject);

    let definition = isPlainObject(jsonObject)
        ? cloneConfigValue(jsonObject)
        : {};
    let layout = resolveLayoutSource(jsonObject);
    if (layout == null) {
        return normalizeComponentTreeDefinition(definition, "definition");
    }

    applyOptionalLayoutField(definition, layout, "runtime");
    applyOptionalLayoutField(definition, layout, "roleOverrides");
    if (hasOwn(layout, "children")) {
        definition.children = normalizeComponentNodeList(layout.children, "layout.children");
    } else {
        delete definition.children;
    }
    return normalizeComponentTreeDefinition(definition, "layout");
}

export function writeFrameLayoutConfig(jsonObject = {}, layoutState = {}) {
    let result = isPlainObject(jsonObject)
        ? cloneConfigValue(jsonObject)
        : {};
    let target = isPlainObject(result.layout)
        ? cloneConfigValue(result.layout)
        : {};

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
        target.children = normalizeComponentNodeList(
            layoutState.children,
            "layout.children"
        );
    } else {
        delete target.children;
    }

    result.layout = target;
    delete result.children;
    delete result.runtime;
    delete result.roleOverrides;

    return result;
}
