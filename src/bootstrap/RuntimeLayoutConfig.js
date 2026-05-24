import {
    normalizeComponentNodeList,
    normalizeComponentRuntimeConfig,
    normalizeComponentTreeDefinition
} from "./ComponentNodeConfig";

const TOP_LEVEL_LAYOUT_FIELD_NAMES = ["runtime", "roleOverrides", "children"];

function createDiagnosticIssue(code, message, details = {}) {
    return {
        code: code,
        severity: "error",
        message: message,
        details: cloneConfigValue(details)
    };
}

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
    return normalizeComponentTreeDefinition(layout, path);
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

function countIssuesBySeverity(issues = [], severity) {
    return issues.filter((issue) => issue.severity === severity).length;
}

function countLayoutChildren(layout = null) {
    return Array.isArray(layout != null ? layout.children : null)
        ? layout.children.length
        : 0;
}

function countRuntimeNodes(layout = null) {
    let count = 0;

    function visit(children = []) {
        if (!Array.isArray(children)) {
            return;
        }

        for (let i = 0; i < children.length; i++) {
            let node = children[i];
            if (node != null && typeof node === "object" && node.runtime != null) {
                count++;
            }
            visit(node != null ? node.children : null);
            let slots = node != null && isPlainObject(node.state) && Array.isArray(node.state.slots)
                ? node.state.slots
                : [];
            for (let j = 0; j < slots.length; j++) {
                visit(slots[j] != null ? slots[j].children : null);
            }
        }
    }

    visit(layout != null ? layout.children : null);
    return count;
}

function resolveLayoutRuntimeInstanceId(runtime = null) {
    return resolveString(runtime != null ? runtime.instanceId : null);
}

function createLayoutRuntimeTargetKey(runtime = null) {
    let pluginId = resolveString(runtime != null ? runtime.pluginId : null);
    if (pluginId == null) {
        return null;
    }

    return pluginId + "::" + (resolveLayoutRuntimeInstanceId(runtime) || "");
}

function appendRuntimeInstanceNameAliasIssue(issues, runtime = null, path = "layout.runtime") {
    if (runtime == null || !isPlainObject(runtime) || !hasOwn(runtime, "instanceName")) {
        return false;
    }

    issues.push(createDiagnosticIssue(
        "layout-runtime-instance-identity-alias",
        "Layout runtime instance identity must use instanceId",
        {
            path: path,
            pluginId: resolveString(runtime.pluginId),
            instanceId: resolveString(runtime.instanceId),
            instanceName: runtime.instanceName
        }
    ));
    return true;
}

function appendRuntimeIdentityDiagnostics(issues, layout = null) {
    let seen = new Map();
    appendRuntimeInstanceNameAliasIssue(
        issues,
        layout != null ? layout.runtime : null,
        "layout.runtime"
    );

    function visit(children = [], path = "layout.children") {
        if (!Array.isArray(children)) {
            return;
        }

        for (let i = 0; i < children.length; i++) {
            let node = children[i];
            let nodePath = path + "[" + i + "]";
            let runtime = node != null && typeof node === "object" && isPlainObject(node.runtime)
                ? node.runtime
                : null;

            if (runtime != null) {
                let pluginId = resolveString(runtime.pluginId);
                let instanceId = resolveString(runtime.instanceId);
                let effectiveInstanceId = resolveLayoutRuntimeInstanceId(runtime);
                let key = createLayoutRuntimeTargetKey(runtime);
                let hasInstanceName = appendRuntimeInstanceNameAliasIssue(
                    issues,
                    runtime,
                    nodePath + ".runtime"
                );

                if (!hasInstanceName && key != null && seen.has(key)) {
                    issues.push(createDiagnosticIssue(
                        "duplicate-layout-runtime-target",
                        "Layout runtime target must be unique inside layout.children",
                        {
                            path: nodePath,
                            firstPath: seen.get(key),
                            target: {
                                pluginId: pluginId,
                                instanceId: effectiveInstanceId
                            }
                        }
                    ));
                } else if (!hasInstanceName && key != null) {
                    seen.set(key, nodePath);
                }
            }

            visit(node != null ? node.children : null, nodePath + ".children");
            let slots = node != null && isPlainObject(node.state) && Array.isArray(node.state.slots)
                ? node.state.slots
                : [];
            for (let j = 0; j < slots.length; j++) {
                visit(
                    slots[j] != null ? slots[j].children : null,
                    nodePath + ".state.slots[" + j + "].children"
                );
            }
        }
    }

    visit(layout != null ? layout.children : null);
}

export function diagnoseRuntimeLayoutConfig(jsonObject = null) {
    let issues = [];
    let normalized = null;
    let topLevelFields = resolveTopLevelLayoutFieldNames(jsonObject);

    if (topLevelFields.length > 0) {
        issues.push(createDiagnosticIssue(
            "top-level-layout-fields",
            "Runtime config layout fields must be declared under layout",
            {
                fields: topLevelFields
            }
        ));
    }

    appendRuntimeIdentityDiagnostics(issues, resolveLayoutSource(jsonObject));

    try {
        normalized = normalizeRuntimeLayoutConfig(jsonObject);
    } catch (error) {
        issues.push(createDiagnosticIssue(
            "layout-normalization-failed",
            error != null && typeof error.message === "string"
                ? error.message
                : String(error),
            {
                errorName: error != null && typeof error.name === "string" ? error.name : null
            }
        ));
    }

    return {
        healthy: issues.length === 0,
        summary: {
            children: countLayoutChildren(normalized),
            runtimeNodes: countRuntimeNodes(normalized),
            issues: issues.length,
            errors: countIssuesBySeverity(issues, "error"),
            warnings: countIssuesBySeverity(issues, "warning")
        },
        issues: issues
    };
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
        target.runtime = normalizeComponentRuntimeConfig(layoutState.runtime, "layout.runtime");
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
