import {assertRequiredRoles} from "./RoleContract";

function normalizeDataRoleName(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function createDataRoleSelector(roleName) {
    return '[data-ym-role="' + roleName.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"]';
}

function normalizeDataRoleMap(roles = {}) {
    if (Array.isArray(roles)) {
        let result = {};
        for (let i = 0; i < roles.length; i++) {
            let roleName = normalizeDataRoleName(roles[i]);
            if (roleName != null) {
                result[roleName] = roleName;
            }
        }
        return result;
    }

    if (roles == null || typeof roles !== "object") {
        return {};
    }

    let result = {};
    let entries = Object.entries(roles);
    for (let i = 0; i < entries.length; i++) {
        let key = normalizeDataRoleName(entries[i][0]);
        let roleName = normalizeDataRoleName(entries[i][1]);
        if (key != null && roleName != null) {
            result[key] = roleName;
        }
    }
    return result;
}

function normalizeRequiredDataRoles(requiredRoles, roleMap) {
    if (!Array.isArray(requiredRoles)) {
        return Object.values(roleMap);
    }

    let result = [];
    for (let i = 0; i < requiredRoles.length; i++) {
        let roleName = normalizeDataRoleName(requiredRoles[i]);
        if (roleName == null) {
            continue;
        }
        result.push(Object.prototype.hasOwnProperty.call(roleMap, roleName)
            ? roleMap[roleName]
            : roleName);
    }
    return result;
}

export function createRoleTemplate({html = null, roles = {}, defaultRole = null, requiredRoles = []} = {}) {
    return Object.freeze({
        html:          html,
        roles:         Object.freeze(Object.assign({}, roles)),
        defaultRole:   defaultRole || null,
        requiredRoles: Array.isArray(requiredRoles) ? Object.freeze([...requiredRoles]) : []
    });
}

export function createDataRoleTemplate({
    html = null,
    roles = {},
    defaultRole = null,
    requiredRoles = undefined
} = {}) {
    let roleMap = normalizeDataRoleMap(roles);
    let selectors = {};
    for (let [role, roleName] of Object.entries(roleMap)) {
        selectors[role] = createDataRoleSelector(roleName);
    }

    return createRoleTemplate({
        html: html,
        roles: selectors,
        defaultRole: defaultRole,
        requiredRoles: normalizeRequiredDataRoles(requiredRoles, roleMap)
    });
}

export function getTemplateRoleSelector(roleTemplate, role) {
    if (roleTemplate == null || roleTemplate.roles == null) {
        return null;
    }
    return Object.prototype.hasOwnProperty.call(roleTemplate.roles, role)
        ? roleTemplate.roles[role]
        : null;
}

export function validateRoleTemplate(roleTemplate, html, componentName) {
    if (roleTemplate == null || !Array.isArray(roleTemplate.requiredRoles) || roleTemplate.requiredRoles.length === 0) {
        return;
    }
    assertRequiredRoles(componentName, html, roleTemplate.requiredRoles);
}
