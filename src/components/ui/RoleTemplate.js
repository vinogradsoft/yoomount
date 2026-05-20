import {assertRequiredRoles} from "./RoleContract";

export function createRoleTemplate({html = null, roles = {}, defaultRole = null, requiredRoles = []} = {}) {
    return Object.freeze({
        html:          html,
        roles:         Object.freeze(Object.assign({}, roles)),
        defaultRole:   defaultRole || null,
        requiredRoles: Array.isArray(requiredRoles) ? Object.freeze([...requiredRoles]) : []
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
