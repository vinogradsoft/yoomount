function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveComponentName(component = null) {
    if (component != null && typeof component.getName === "function") {
        return resolveString(component.getName());
    }
    return component != null && component.constructor != null
        ? resolveString(component.constructor.name)
        : null;
}

function resolveComponentElement(component = null) {
    let html = component != null && typeof component.getHtml === "function"
        ? component.getHtml()
        : null;
    return html != null && typeof html.get === "function"
        ? html.get()
        : null;
}

function isElement(value = null) {
    return typeof Element !== "undefined" && value instanceof Element;
}

function collectMatchingElements(root = null, selector, childRoots = []) {
    if (!isElement(root)) {
        return [];
    }

    let elements = root.matches(selector) ? [root] : [];
    return elements.concat(Array.from(root.querySelectorAll(selector)))
        .filter((element) => !childRoots.some((child) => child.contains(element)));
}

function hasAttribute(element = null, name) {
    return isElement(element) && element.hasAttribute(name);
}

function findClosestOwnedElement(root = null, element = null, selector) {
    if (!isElement(root) || !isElement(element) || typeof element.closest !== "function") {
        return null;
    }

    let closest = element.closest(selector);
    return closest instanceof Element && root.contains(closest)
        ? closest
        : null;
}

function createElementDescriptor(element = null) {
    if (!isElement(element)) {
        return null;
    }
    return {
        tagName: element.tagName.toLowerCase(),
        role: resolveString(element.getAttribute("data-ym-role")),
        dndRole: resolveString(element.getAttribute("data-dnd-role")),
        dropzone: resolveString(element.getAttribute("data-dnd-dropzone")),
        draghandle: resolveString(element.getAttribute("data-dnd-draghandle")),
        draggable: hasAttribute(element, "data-dnd-draggable")
    };
}

function getDropZoneProgramNames(component = null) {
    if (component != null && typeof component.getDropZoneProgramNames === "function") {
        let names = component.getDropZoneProgramNames();
        return Array.isArray(names) ? names.filter((name) => resolveString(name) != null) : [];
    }
    return [];
}

function getDraggableProgramName(component = null) {
    let program = component != null && typeof component.getDraggableProgram === "function"
        ? component.getDraggableProgram()
        : null;
    return program != null && typeof program.getName === "function"
        ? resolveString(program.getName())
        : null;
}

function addIssue(issues, code, message, extra = {}) {
    issues.push({
        code: code,
        message: message,
        ...extra
    });
}

export const DND_TEMPLATE_DIAGNOSTIC_CODES = Object.freeze({
    ROOT_UNAVAILABLE: "DND_TEMPLATE_ROOT_UNAVAILABLE",
    DRAGGABLE_PROGRAM_NOT_FOUND: "DND_DRAGGABLE_PROGRAM_NOT_FOUND",
    DRAGGABLE_PROGRAM_NOT_MARKED: "DND_DRAGGABLE_PROGRAM_NOT_MARKED",
    DRAGHANDLE_NAME_EMPTY: "DND_DRAGHANDLE_NAME_EMPTY",
    DRAGHANDLE_WITHOUT_DRAGGABLE_MARKER: "DND_DRAGHANDLE_WITHOUT_DRAGGABLE_MARKER",
    DROPZONE_NAME_EMPTY: "DND_DROPZONE_NAME_EMPTY",
    DROPZONE_ROLE_MISSING: "DND_DROPZONE_ROLE_MISSING",
    DROPZONE_PROGRAM_NOT_FOUND: "DND_DROPZONE_PROGRAM_NOT_FOUND",
    DROPZONE_PROGRAM_NOT_MARKED: "DND_DROPZONE_PROGRAM_NOT_MARKED"
});

export function createDndTemplateDiagnostics(component = null) {
    let root = resolveComponentElement(component);
    let issues = [];
    let componentName = resolveComponentName(component);

    if (!isElement(root)) {
        addIssue(
            issues,
            DND_TEMPLATE_DIAGNOSTIC_CODES.ROOT_UNAVAILABLE,
            "Component DnD template diagnostics requires a mounted root element."
        );
        return {
            componentName: componentName,
            summary: {
                ok: false,
                issueCount: issues.length,
                draggableMarkerCount: 0,
                draghandleMarkerCount: 0,
                dropzoneMarkerCount: 0,
                dropzoneProgramCount: getDropZoneProgramNames(component).length
            },
            draggable: {
                markerCount: 0,
                handleCount: 0,
                programName: getDraggableProgramName(component),
                ok: false,
                handles: []
            },
            dropzones: [],
            issues: issues
        };
    }

    let children = typeof component.getChildComponents === "function" ? component.getChildComponents() : [];
    let childRoots = children.map(resolveComponentElement)
        .filter((element) => isElement(element) && element !== root && root.contains(element));
    let draggableMarkers = collectMatchingElements(root, "[data-dnd-draggable]", childRoots);
    let draghandleMarkers = collectMatchingElements(root, "[data-dnd-draghandle]", childRoots);
    let dropzoneMarkers = collectMatchingElements(root, "[data-dnd-dropzone]", childRoots);
    let draggableProgramName = getDraggableProgramName(component);
    let dropzoneProgramNames = getDropZoneProgramNames(component);
    let markedDropzoneNames = [];
    let draghandles = [];
    let dropzones = [];

    if (draggableMarkers.length > 0 && draggableProgramName == null) {
        addIssue(
            issues,
            DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_FOUND,
            "Template declares data-dnd-draggable, but component declares no draggable DnD capability."
        );
    }

    if (draggableMarkers.length === 0 && draggableProgramName != null) {
        addIssue(
            issues,
            DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_MARKED,
            "Component declares a draggable DnD capability, but template has no data-dnd-draggable marker."
        );
    }

    for (let i = 0; i < draghandleMarkers.length; i++) {
        let element = draghandleMarkers[i];
        let name = resolveString(element.getAttribute("data-dnd-draghandle"));
        let owner = findClosestOwnedElement(root, element, "[data-dnd-draggable]");
        let descriptor = {
            name: name,
            scopedToDraggable: owner != null,
            element: createElementDescriptor(element)
        };
        draghandles.push(descriptor);

        if (name == null) {
            addIssue(
                issues,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGHANDLE_NAME_EMPTY,
                "Template data-dnd-draghandle marker must contain a non-empty handle marker.",
                {element: descriptor.element}
            );
        }

        if (owner == null) {
            addIssue(
                issues,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGHANDLE_WITHOUT_DRAGGABLE_MARKER,
                "Template data-dnd-draghandle marker must be inside the component's data-dnd-draggable root.",
                {draghandle: name, element: descriptor.element}
            );
        }
    }

    for (let i = 0; i < dropzoneMarkers.length; i++) {
        let element = dropzoneMarkers[i];
        let name = resolveString(element.getAttribute("data-dnd-dropzone"));
        let role = resolveString(element.getAttribute("data-dnd-role"));
        let descriptor = {
            name: name,
            role: role,
            registered: name != null && dropzoneProgramNames.indexOf(name) !== -1,
            element: createElementDescriptor(element)
        };
        dropzones.push(descriptor);

        if (name == null) {
            addIssue(
                issues,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_NAME_EMPTY,
                "Template data-dnd-dropzone marker must contain a non-empty program name.",
                {element: descriptor.element}
            );
            continue;
        }

        markedDropzoneNames.push(name);

        if (role == null) {
            addIssue(
                issues,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_ROLE_MISSING,
                "Template data-dnd-dropzone marker must declare data-dnd-role for stable component indexes.",
                {dropzone: name, element: descriptor.element}
            );
        }

        if (dropzoneProgramNames.indexOf(name) === -1) {
            addIssue(
                issues,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_FOUND,
                "Template data-dnd-dropzone marker does not match a registered drop-zone program.",
                {dropzone: name, element: descriptor.element}
            );
        }
    }

    for (let i = 0; i < dropzoneProgramNames.length; i++) {
        let programName = dropzoneProgramNames[i];
        if (markedDropzoneNames.indexOf(programName) === -1) {
            addIssue(
                issues,
                DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_MARKED,
                "Component declares a drop-zone DnD capability, but template has no matching data-dnd-dropzone marker.",
                {dropzone: programName}
            );
        }
    }

    return {
        componentName: componentName,
        summary: {
            ok: issues.length === 0,
            issueCount: issues.length,
            draggableMarkerCount: draggableMarkers.length,
            draghandleMarkerCount: draghandleMarkers.length,
            dropzoneMarkerCount: dropzoneMarkers.length,
            dropzoneProgramCount: dropzoneProgramNames.length
        },
        draggable: {
            markerCount: draggableMarkers.length,
            handleCount: draghandleMarkers.length,
            programName: draggableProgramName,
            ok: (draggableMarkers.length > 0) === (draggableProgramName != null),
            handles: draghandles
        },
        dropzones: dropzones,
        issues: issues
    };
}
