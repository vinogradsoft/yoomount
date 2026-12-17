import {createRoleTemplate} from "../components/ui/RoleTemplate";
import ThemeManager from "../components/ui/ThemeManager";
import {
    getRuntimeThemePackNames,
    resolveRuntimeThemePackTemplateDescriptors
} from "../themes/RuntimeThemePacks";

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

function createTemplateRootElement(html) {
    if (typeof document === "undefined" || typeof document.createElement !== "function") {
        return null;
    }

    let template = document.createElement("template");
    template.innerHTML = html.trim();
    return template.content.firstElementChild || null;
}

function createRoleMarkerSelector(role) {
    return '[data-ym-role="' + String(role).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"]';
}

function elementMatchesSelector(root, selector) {
    return root.matches(selector) || root.querySelector(selector) != null;
}

function assertTemplateHtmlContract({html, roles, requiredRoles}, path) {
    let root = createTemplateRootElement(html);
    if (root == null) {
        return;
    }

    let missingRequiredRoles = [];
    for (let i = 0; i < requiredRoles.length; i++) {
        let role = requiredRoles[i];
        if (!elementMatchesSelector(root, createRoleMarkerSelector(role))) {
            missingRequiredRoles.push(role);
        }
    }
    if (missingRequiredRoles.length > 0) {
        throw new Error(path + ".requiredRoles missing template roles: " + missingRequiredRoles.join(", "));
    }

    let roleEntries = Object.entries(roles);
    for (let i = 0; i < roleEntries.length; i++) {
        let role = roleEntries[i][0];
        let selector = roleEntries[i][1];
        try {
            if (!elementMatchesSelector(root, selector)) {
                throw new Error(path + ".roles." + role + " selector did not match template html: " + selector);
            }
        } catch (error) {
            if (error != null && typeof error.message === "string" && error.message.indexOf(path + ".roles.") === 0) {
                throw error;
            }
            throw new Error(path + ".roles." + role + " selector is invalid: " + selector, {cause: error});
        }
    }
}

function normalizeRoleSelectorMap(value = null, path = "roles") {
    if (value == null) {
        return {};
    }
    if (!isPlainObject(value)) {
        throw new Error(path + " must be an object");
    }

    let result = {};
    let entries = Object.entries(value);
    for (let i = 0; i < entries.length; i++) {
        let role = resolveString(entries[i][0]);
        let selector = resolveString(entries[i][1]);
        if (role == null) {
            throw new Error(path + " role names must be non-empty strings");
        }
        if (selector == null) {
            throw new Error(path + "." + role + " must be a non-empty string");
        }
        result[role] = selector;
    }
    return result;
}

function normalizeRequiredRoles(value = null, path = "requiredRoles") {
    if (value == null) {
        return [];
    }
    if (!Array.isArray(value)) {
        throw new Error(path + " must be an array");
    }

    let result = [];
    for (let i = 0; i < value.length; i++) {
        let role = resolveString(value[i]);
        if (role == null) {
            throw new Error(path + "[" + i + "] must be a non-empty string");
        }
        result.push(role);
    }
    return result;
}

function normalizeTemplatePackRefs(value = null, path = "theme.templatePacks") {
    if (value == null) {
        return [];
    }

    let values = Array.isArray(value)
        ? value
        : [value];
    let result = [];
    for (let i = 0; i < values.length; i++) {
        let packName = resolveString(values[i]);
        if (packName == null) {
            throw new Error(path + "[" + i + "] must be a non-empty string");
        }
        result.push(packName);
    }
    return result;
}

function applyTemplateDescriptorMap(target, descriptors, path = "theme.templates") {
    if (!isPlainObject(descriptors)) {
        throw new Error(path + " must be an object");
    }

    let entries = Object.entries(descriptors);
    for (let i = 0; i < entries.length; i++) {
        let componentTypeName = resolveString(entries[i][0]);
        if (componentTypeName == null) {
            throw new Error(path + " component type names must be non-empty strings");
        }
        target[componentTypeName] = normalizeRuntimeThemeTemplateDescriptor(
            entries[i][1],
            path + "." + componentTypeName
        );
    }
}

function applyTemplatePack(target, packName, path = "theme.templatePack") {
    let descriptors = resolveRuntimeThemePackTemplateDescriptors(packName);
    if (descriptors == null) {
        throw new Error(
            path + " references unknown theme template pack \"" + packName
            + "\". Available packs: " + getRuntimeThemePackNames().join(", ")
        );
    }
    applyTemplateDescriptorMap(target, descriptors, path + "." + packName);
}

export function normalizeRuntimeThemeTemplateDescriptor(descriptor, path = "theme.templates.*") {
    if (!isPlainObject(descriptor)) {
        throw new Error(path + " must be an object");
    }

    let html = resolveString(descriptor.html);
    if (html == null) {
        throw new Error(path + ".html must be a non-empty string");
    }

    let roles = normalizeRoleSelectorMap(descriptor.roles, path + ".roles");
    let requiredRoles = normalizeRequiredRoles(descriptor.requiredRoles, path + ".requiredRoles");
    assertTemplateHtmlContract({
        html: html,
        roles: roles,
        requiredRoles: requiredRoles
    }, path);

    return createRoleTemplate({
        html: html,
        roles: roles,
        defaultRole: resolveString(descriptor.defaultRole),
        requiredRoles: requiredRoles
    });
}

export function normalizeRuntimeThemeConfig(jsonObject = null) {
    let theme = isPlainObject(jsonObject) && isPlainObject(jsonObject.theme)
        ? jsonObject.theme
        : null;
    let result = {
        declared: false,
        templates: {}
    };

    if (theme == null) {
        return result;
    }

    let templatePacks = [];
    if (hasOwn(theme, "templatePack")) {
        templatePacks = templatePacks.concat(normalizeTemplatePackRefs(theme.templatePack, "theme.templatePack"));
    }
    if (hasOwn(theme, "templatePacks")) {
        templatePacks = templatePacks.concat(normalizeTemplatePackRefs(theme.templatePacks, "theme.templatePacks"));
    }

    if (!hasOwn(theme, "templates") && templatePacks.length === 0) {
        return result;
    }

    result.declared = true;

    for (let i = 0; i < templatePacks.length; i++) {
        applyTemplatePack(result.templates, templatePacks[i], "theme.templatePacks[" + i + "]");
    }

    if (hasOwn(theme, "templates")) {
        applyTemplateDescriptorMap(result.templates, theme.templates, "theme.templates");
    }

    return result;
}

function resolveRuntimeThemeConfigInput(config = null) {
    if (config != null && typeof config.getThemeConfig === "function") {
        return config.getThemeConfig();
    }
    if (isPlainObject(config) && hasOwn(config, "declared") && hasOwn(config, "templates")) {
        return config;
    }
    if (config != null && typeof config.getJsonObject === "function") {
        return normalizeRuntimeThemeConfig(config.getJsonObject());
    }
    return normalizeRuntimeThemeConfig(config);
}

export function applyRuntimeThemeConfig(config = null, themeManager = ThemeManager.getInstance()) {
    let themeConfig = resolveRuntimeThemeConfigInput(config);
    if (themeConfig == null || themeConfig.declared !== true) {
        return false;
    }

    let templates = themeConfig != null && themeConfig.templates != null
        ? themeConfig.templates
        : {};
    return themeManager.setTheme({
        templates: Object.assign({}, templates)
    });
}

export function diagnoseRuntimeThemeConfig(jsonObject = null) {
    let issues = [];
    let normalized = null;

    try {
        normalized = normalizeRuntimeThemeConfig(jsonObject);
    } catch (error) {
        issues.push(createDiagnosticIssue(
            "invalid-runtime-theme-config",
            error != null && typeof error.message === "string" ? error.message : "Invalid runtime theme config"
        ));
    }

    let templateCount = normalized != null && normalized.templates != null
        ? Object.keys(normalized.templates).length
        : 0;
    let errors = issues.filter((issue) => issue.severity === "error").length;

    return {
        healthy: errors === 0,
        summary: {
            templates: templateCount,
            issues: issues.length,
            errors: errors,
            warnings: 0
        },
        issues: issues
    };
}
