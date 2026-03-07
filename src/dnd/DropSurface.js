function normalizeString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

let surfaceCounter = 0;

function createSurfaceId() {
    surfaceCounter += 1;
    return "drop-surface:" + surfaceCounter;
}

export default class DropSurface {

    constructor({
                    id = null,
                    ownerComponent = null,
                    role = null,
                    groupId = null,
                    selector = null,
                    element = null,
                    feedbackLabel = null,
                    accept = null,
                    drop = null
                } = {}) {
        this.id = normalizeString(id) || createSurfaceId();
        this.ownerComponent = ownerComponent || null;
        this.role = normalizeString(role);
        this.groupId = normalizeString(groupId);
        this.selector = normalizeString(selector);
        this.element = element instanceof Element ? element : null;
        this.feedbackLabel = feedbackLabel;
        this.accept = typeof accept === "function" ? accept : null;
        this.drop = typeof drop === "function" ? drop : null;
    }

    getId() {
        return this.id;
    }

    getOwnerComponent() {
        return this.ownerComponent;
    }

    getRole() {
        return this.role;
    }

    getGroupId() {
        return this.groupId;
    }

    getSelector() {
        return this.selector;
    }

    getElement() {
        return this.element;
    }

    resolveElement(root = null) {
        if (this.element instanceof Element) {
            return this.element;
        }

        let selector = this.getSelector();
        if (selector == null) {
            return root instanceof Element ? root : null;
        }

        let searchRoot = root instanceof Element ? root : null;
        if (searchRoot != null) {
            if (searchRoot.matches(selector)) {
                return searchRoot;
            }
            return searchRoot.querySelector(selector);
        }

        if (typeof document === "undefined") {
            return null;
        }
        return document.querySelector(selector);
    }

    toTargetSpec() {
        let surface = this;
        let id = surface.getId();
        return {
            id: id,
            role: surface.getRole(),
            groupId: surface.getGroupId(),
            feedbackLabel: surface.feedbackLabel,
            accept(input = {}) {
                if (surface.accept == null) {
                    return {
                        accepted: false,
                        reason: "unsupported-target"
                    };
                }
                return surface.accept(Object.assign({}, input, {
                    surface: surface
                }));
            },
            drop(input = {}) {
                if (surface.drop == null) {
                    return {
                        accepted: false,
                        reason: "unsupported-target"
                    };
                }
                return surface.drop(Object.assign({}, input, {
                    surface: surface
                }));
            }
        };
    }

}
