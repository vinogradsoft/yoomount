import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/split-pane-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag, setUiValue} from "./StateContract";
import {
    normalizeSplitPanePrimarySizePx,
    SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX,
    SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX,
    SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX,
    SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX,
    SPLIT_PANE_MIN_PRIMARY_SIZE_PX
} from "../SplitPaneModel";

const SPLIT_PANE_RESIZE_INTERACTION = Symbol("split-pane-resize-interaction");
const SPLIT_PANE_DEFAULT_DIVIDER_SIZE_PX = 6;

const SPLIT_PANE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        start: '[data-ym-role="split-pane-start"]',
        end:   '[data-ym-role="split-pane-end"]'
    },
    defaultRole: "start",
    requiredRoles: [
        "split-pane-root",
        "split-pane-start",
        "split-pane-divider",
        "split-pane-end"
    ]
});

var ui = null;

function resolveEventClientCoordinate(event, orientation) {
    if (orientation === "vertical") {
        if (event != null && typeof event.clientY === "number") {
            return event.clientY;
        }
        let touches = event != null && event.touches != null ? event.touches : null;
        return touches != null && touches.length > 0 && typeof touches[0].clientY === "number"
            ? touches[0].clientY
            : 0;
    }

    if (event != null && typeof event.clientX === "number") {
        return event.clientX;
    }
    let touches = event != null && event.touches != null ? event.touches : null;
    return touches != null && touches.length > 0 && typeof touches[0].clientX === "number"
        ? touches[0].clientX
        : 0;
}

function resolveRectPrimarySize(element, orientation) {
    if (!(element instanceof Element) || typeof element.getBoundingClientRect !== "function") {
        return null;
    }
    let rect = element.getBoundingClientRect();
    let size = orientation === "vertical"
        ? rect != null ? rect.height : null
        : rect != null ? rect.width : null;
    return Number.isFinite(size) && size > 0 ? size : null;
}

function clampNumber(value, min, max = null) {
    if (!Number.isFinite(value)) {
        return value;
    }
    let lowerBounded = Math.max(min, value);
    return Number.isFinite(max)
        ? Math.min(max, lowerBounded)
        : lowerBounded;
}

export default class SplitPaneUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new SplitPaneUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return SPLIT_PANE_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        this.applyOrientationState(component);
        this.applySizeConstraintState(component);
        this.applyPrimarySizeState(component);
        this.transform(component);
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    installDomListeners(component) {
        this.installResizeInteraction(component);
    }

    uninstallDomListeners(component) {
        this.uninstallResizeInteraction(component);
    }

    installResizeInteraction(component) {
        this.uninstallResizeInteraction(component);

        let root = component.getHtml() != null && typeof component.getHtml().get === "function"
            ? component.getHtml().get()
            : null;
        let handle = root instanceof Element
            ? root.querySelector('[data-ym-role="split-pane-divider"]')
            : null;
        if (!(handle instanceof Element)) {
            return false;
        }

        let interaction = {
            active: null,
            handle: handle,
            pointerDown: (event) => this.startResize(component, event),
            mouseDown: (event) => this.startResize(component, event)
        };
        handle.addEventListener("pointerdown", interaction.pointerDown);
        handle.addEventListener("mousedown", interaction.mouseDown);
        handle.addEventListener("dragstart", this.preventResizeHandleDrag);
        component[SPLIT_PANE_RESIZE_INTERACTION] = interaction;
        return true;
    }

    uninstallResizeInteraction(component) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        if (interaction == null) {
            return false;
        }

        if (interaction.handle instanceof Element) {
            interaction.handle.removeEventListener("pointerdown", interaction.pointerDown);
            interaction.handle.removeEventListener("mousedown", interaction.mouseDown);
            interaction.handle.removeEventListener("dragstart", this.preventResizeHandleDrag);
        }
        this.finishResize(component);
        delete component[SPLIT_PANE_RESIZE_INTERACTION];
        return true;
    }

    preventResizeHandleDrag(event) {
        event.preventDefault();
        event.stopPropagation();
    }

    resolveStartSize(component) {
        let root = component.getHtml() != null && typeof component.getHtml().get === "function"
            ? component.getHtml().get()
            : null;
        let startPane = root instanceof Element
            ? root.querySelector('[data-ym-role="split-pane-start"]')
            : null;
        let orientation = typeof component.getOrientation === "function"
            ? component.getOrientation()
            : "horizontal";
        let measuredSize = resolveRectPrimarySize(startPane, orientation);
        if (Number.isFinite(measuredSize)) {
            return measuredSize;
        }

        let configuredSize = typeof component.getPrimarySizePx === "function"
            ? component.getPrimarySizePx()
            : null;
        return Number.isFinite(configuredSize)
            ? configuredSize
            : SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX;
    }

    resolveResizeBounds(component, orientation) {
        let minStartSize = typeof component.getMinStartSizePx === "function"
            ? component.getMinStartSizePx()
            : SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX;
        let minEndSize = typeof component.getMinEndSizePx === "function"
            ? component.getMinEndSizePx()
            : SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX;
        let maxStartSize = typeof component.getMaxStartSizePx === "function"
            ? component.getMaxStartSizePx()
            : SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX;
        let root = component.getHtml() != null && typeof component.getHtml().get === "function"
            ? component.getHtml().get()
            : null;
        let rootSize = resolveRectPrimarySize(root, orientation);
        if (!Number.isFinite(rootSize)) {
            return {
                minSize: minStartSize,
                maxSize: maxStartSize
            };
        }

        let divider = root instanceof Element
            ? root.querySelector('[data-ym-role="split-pane-divider"]')
            : null;
        let dividerSize = resolveRectPrimarySize(divider, orientation);
        if (!Number.isFinite(dividerSize)) {
            dividerSize = SPLIT_PANE_DEFAULT_DIVIDER_SIZE_PX;
        }

        let maxSize = Math.round(rootSize - dividerSize - minEndSize);
        if (Number.isFinite(maxStartSize)) {
            maxSize = Math.min(maxStartSize, maxSize);
        }
        return {
            minSize: minStartSize,
            maxSize: Math.max(minStartSize, maxSize)
        };
    }

    startResize(component, event) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        if (interaction == null || interaction.active != null) {
            if (event != null) {
                event.preventDefault();
                event.stopPropagation();
            }
            return false;
        }

        if (event != null && typeof event.button === "number" && event.button !== 0) {
            return false;
        }

        let doc = event != null && event.currentTarget != null && event.currentTarget.ownerDocument != null
            ? event.currentTarget.ownerDocument
            : typeof document !== "undefined"
                ? document
                : null;
        if (doc == null) {
            return false;
        }

        let orientation = typeof component.getOrientation === "function"
            ? component.getOrientation()
            : "horizontal";
        interaction.active = {
            document: doc,
            orientation: orientation,
            startCoordinate: resolveEventClientCoordinate(event, orientation),
            startSize: this.resolveStartSize(component),
            bounds: this.resolveResizeBounds(component, orientation),
            move: (moveEvent) => this.moveResize(component, moveEvent),
            stop: (stopEvent) => this.stopResize(component, stopEvent)
        };

        doc.addEventListener("pointermove", interaction.active.move);
        doc.addEventListener("pointerup", interaction.active.stop);
        doc.addEventListener("pointercancel", interaction.active.stop);
        doc.addEventListener("mousemove", interaction.active.move);
        doc.addEventListener("mouseup", interaction.active.stop);

        let handle = event != null ? event.currentTarget : null;
        if (handle instanceof Element
            && typeof handle.setPointerCapture === "function"
            && event != null
            && typeof event.pointerId === "number") {
            try {
                handle.setPointerCapture(event.pointerId);
            } catch (error) {
            }
        }

        setStateFlag(component.getHtml(), "resizing", true);
        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    resolveResizeSize(component, event) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        let active = interaction != null ? interaction.active : null;
        if (active == null) {
            return null;
        }

        let minSize = Number.isFinite(active.bounds != null ? active.bounds.minSize : null)
            ? active.bounds.minSize
            : (typeof component.getMinStartSizePx === "function"
                ? component.getMinStartSizePx()
                : SPLIT_PANE_MIN_PRIMARY_SIZE_PX);
        let maxSize = Number.isFinite(active.bounds != null ? active.bounds.maxSize : null)
            ? active.bounds.maxSize
            : (typeof component.getMaxStartSizePx === "function"
                ? component.getMaxStartSizePx()
                : SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX);
        let delta = resolveEventClientCoordinate(event, active.orientation) - active.startCoordinate;
        let normalizedSize = normalizeSplitPanePrimarySizePx(active.startSize + delta, {
            minSizePx: minSize,
            maxSizePx: maxSize
        });
        if (typeof normalizedSize === "undefined" || normalizedSize == null) {
            return normalizedSize;
        }

        return clampNumber(normalizedSize, minSize, maxSize);
    }

    moveResize(component, event) {
        let nextSize = this.resolveResizeSize(component, event);
        if (typeof nextSize === "undefined" || nextSize == null) {
            return false;
        }

        if (typeof component.setPrimarySizePx === "function") {
            component.setPrimarySizePx(nextSize);
        }

        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    stopResize(component, event) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        let wasActive = interaction != null && interaction.active != null;
        this.moveResize(component, event);
        this.finishResize(component);
        if (wasActive) {
            this.commitResize(component);
        }
        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    finishResize(component) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        let active = interaction != null ? interaction.active : null;
        if (active == null) {
            setStateFlag(component.getHtml(), "resizing", false);
            return false;
        }

        let doc = active.document;
        doc.removeEventListener("pointermove", active.move);
        doc.removeEventListener("pointerup", active.stop);
        doc.removeEventListener("pointercancel", active.stop);
        doc.removeEventListener("mousemove", active.move);
        doc.removeEventListener("mouseup", active.stop);
        interaction.active = null;
        setStateFlag(component.getHtml(), "resizing", false);
        return true;
    }

    commitResize(component) {
        let sizePx = typeof component.getPrimarySizePx === "function"
            ? component.getPrimarySizePx()
            : null;
        return Number.isFinite(sizePx) && typeof component.requestSetPrimarySizePx === "function"
            ? component.requestSetPrimarySizePx(sizePx)
            : false;
    }

    transform(component) {
        this.applyOrientationState(component);
        this.applySizeConstraintState(component);
        this.applyPrimarySizeState(component);
        this.renderRoleChildren(component, "start");
        this.renderRoleChildren(component, "end");
    }

    renderRoleChildren(component, role) {
        let html = component.getHtml();
        let rootElement = html != null && typeof html.get === "function" ? html.get() : null;
        if (!(rootElement instanceof Element) || typeof component.getChildrenInRole !== "function") {
            return false;
        }

        let selector = this.getRoleSelector(component, role);
        let container = rootElement.matches(selector)
            ? rootElement
            : rootElement.querySelector(selector);
        if (!(container instanceof Element)) {
            return false;
        }

        let children = component.getChildrenInRole(role);
        for (let i = 0; i < children.length; i++) {
            let childHtml = children[i] != null && children[i].html != null
                ? children[i].html
                : children[i] != null && typeof children[i].getHtml === "function"
                    ? children[i].getHtml()
                    : null;
            let childElement = childHtml != null && typeof childHtml.get === "function" ? childHtml.get() : null;
            if (childElement instanceof Element) {
                container.appendChild(childElement);
            }
        }
        return true;
    }

    applyOrientationState(component) {
        let orientation = typeof component.getOrientation === "function"
            ? component.getOrientation()
            : "horizontal";
        return setUiValue(component.getHtml(), "orientation", orientation);
    }

    applyPrimarySizeState(component) {
        let html = component.getHtml();
        let root = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (!(root instanceof Element)) {
            return false;
        }

        let sizePx = typeof component.getPrimarySizePx === "function"
            ? component.getPrimarySizePx()
            : null;
        if (Number.isFinite(sizePx)) {
            root.style.setProperty("--studio-split-pane-primary-size", sizePx + "px");
            setStateFlag(html, "resized", true);
        } else {
            root.style.removeProperty("--studio-split-pane-primary-size");
            setStateFlag(html, "resized", false);
        }
        return true;
    }

    applySizeConstraintState(component) {
        let html = component.getHtml();
        let root = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (!(root instanceof Element)) {
            return false;
        }

        let minStartSizePx = typeof component.getMinStartSizePx === "function"
            ? component.getMinStartSizePx()
            : SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX;
        let minEndSizePx = typeof component.getMinEndSizePx === "function"
            ? component.getMinEndSizePx()
            : SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX;
        let maxStartSizePx = typeof component.getMaxStartSizePx === "function"
            ? component.getMaxStartSizePx()
            : SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX;

        root.style.setProperty("--studio-split-pane-min-start-size", minStartSizePx + "px");
        root.style.setProperty("--studio-split-pane-min-end-size", minEndSizePx + "px");
        root.style.setProperty(
            "--studio-split-pane-max-start-size",
            Number.isFinite(maxStartSizePx) ? maxStartSizePx + "px" : "100%"
        );
        return true;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "SPLIT_PANE_ORIENTATION_CHANGED") {
            this.applyOrientationState(propertyEvent.getSource());
        } else if (name === "SPLIT_PANE_PRIMARY_SIZE_CHANGED") {
            this.applyPrimarySizeState(propertyEvent.getSource());
        } else if (name === "SPLIT_PANE_MIN_START_SIZE_CHANGED"
            || name === "SPLIT_PANE_MIN_END_SIZE_CHANGED"
            || name === "SPLIT_PANE_MAX_START_SIZE_CHANGED") {
            this.applySizeConstraintState(propertyEvent.getSource());
            this.applyPrimarySizeState(propertyEvent.getSource());
        }
    }

}
