function resolveRootElement(target) {
    if (target == null) {
        return null;
    }
    if (typeof target.get === "function") {
        return target.get();
    }
    if (target instanceof Element) {
        return target;
    }
    return null;
}

function resolveAttributeName(name) {
    return "data-ym-" + name;
}

export function setUiFlag(target, name, enabled) {
    let root = resolveRootElement(target);
    if (!(root instanceof Element)) {
        return false;
    }
    let attrName = resolveAttributeName(name);
    if (enabled) {
        root.setAttribute(attrName, "true");
    } else {
        root.removeAttribute(attrName);
    }
    return true;
}

export function setUiValue(target, name, value) {
    let root = resolveRootElement(target);
    if (!(root instanceof Element)) {
        return false;
    }
    let attrName = resolveAttributeName(name);
    if (value == null || value === "") {
        root.removeAttribute(attrName);
    } else {
        root.setAttribute(attrName, String(value));
    }
    return true;
}

export function setStateFlag(target, stateName, enabled) {
    return setUiFlag(target, "state-" + stateName, enabled);
}
