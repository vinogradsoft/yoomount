function resolveRootElement(html) {
    if (html == null) {
        return null;
    }
    if (typeof html.get === "function") {
        return html.get();
    }
    if (html instanceof Element) {
        return html;
    }
    return null;
}

function hasRole(root, roleName) {
    let selector = "[data-ym-role=\"" + roleName + "\"]";
    if (typeof root.matches === "function" && root.matches(selector)) {
        return true;
    }
    return root.querySelector(selector) != null;
}

export function assertRequiredRoles(componentName, html, roleNames) {
    let root = resolveRootElement(html);
    if (!(root instanceof Element)) {
        throw new Error(componentName + " role contract failed: root element is not available");
    }

    let missing = [];
    for (let i = 0; i < roleNames.length; i++) {
        let roleName = roleNames[i];
        if (!hasRole(root, roleName)) {
            missing.push(roleName);
        }
    }

    if (missing.length > 0) {
        throw new Error(componentName + " role contract failed: missing roles " + missing.join(", "));
    }

    return true;
}

