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

function collectMatchingElements(root = null, selector) {
    if (!isElement(root)) {
        return [];
    }

    let elements = root.matches(selector) ? [root] : [];
    return elements.concat(Array.from(root.querySelectorAll(selector)));
}

function createElementDescriptor(element = null) {
    if (!isElement(element)) {
        return null;
    }
    return {
        tagName: element.tagName.toLowerCase(),
        role: resolveString(element.getAttribute("data-ym-role")),
        dndRole: resolveString(element.getAttribute("data-dnd-role")),
        dropzone: resolveString(element.getAttribute("data-dnd-dropzone"))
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
                dropzoneMarkerCount: 0,
                dropzoneProgramCount: getDropZoneProgramNames(component).length
            },
            draggable: {
                markerCount: 0,
                programName: getDraggableProgramName(component),
                ok: false
            },
            dropzones: [],
            issues: issues
        };
    }

    let draggableMarkers = collectMatchingElements(root, "[data-dnd-draggable]");
    let dropzoneMarkers = collectMatchingElements(root, "[data-dnd-dropzone]");
    let draggableProgramName = getDraggableProgramName(component);
    let dropzoneProgramNames = getDropZoneProgramNames(component);
    let markedDropzoneNames = [];
    let dropzones = [];

    if (draggableMarkers.length > 0 && draggableProgramName == null) {
        addIssue(
            issues,
            DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_FOUND,
            "Template declares data-dnd-draggable, but component has no draggable program."
        );
    }

    if (draggableMarkers.length === 0 && draggableProgramName != null) {
        addIssue(
            issues,
            DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_MARKED,
            "Component has a draggable program, but template has no data-dnd-draggable marker."
        );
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
                "Component has a drop-zone program, but template has no matching data-dnd-dropzone marker.",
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
            dropzoneMarkerCount: dropzoneMarkers.length,
            dropzoneProgramCount: dropzoneProgramNames.length
        },
        draggable: {
            markerCount: draggableMarkers.length,
            programName: draggableProgramName,
            ok: (draggableMarkers.length > 0) === (draggableProgramName != null)
        },
        dropzones: dropzones,
        issues: issues
    };
}
