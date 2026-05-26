import ComponentUI from "./ComponentUI";
import container from '../../themes/studio/html/slot-container.html';
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import SlotDraggableProgram from "../../dnd2/SlotDraggableProgram";
import {SLOT_MIN_HEIGHT_PX, SLOT_MAX_HEIGHT_PX} from "../SlotModel";

var ui = null;
const SLOT_RESIZE_INTERACTION = Symbol("slot-resize-interaction");
const SLOT_SIZE_HEIGHT_ATTRIBUTE = "data-ym-size-height";
const SLOT_SIZE_HEIGHT_COMPACT_LIMIT_PX = 150;
const SLOT_SIZE_HEIGHT_TALL_LIMIT_PX = 240;

const SLOT_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        head:    '[data-ym-role="slot-head"]',
        control: '[data-ym-role="slot-content"]'
    },
    defaultRole: 'control',
    requiredRoles: ['slot-root', 'slot-content', 'slot-head', 'slot-title', 'slot-icon', 'slot-resize-handle']
});

function normalizeHtmlContent(content) {
    if (content == null) {
        return "";
    }

    if (typeof content === "string") {
        let value = content.trim();
        if (value === "null" || value === "undefined") {
            return "";
        }
    }

    return content;
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("\"", "&quot;")
        .replaceAll("'", "&#39;");
}

function clampHeightPx(value) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return SLOT_MIN_HEIGHT_PX;
    }
    return Math.max(SLOT_MIN_HEIGHT_PX, Math.min(SLOT_MAX_HEIGHT_PX, Math.round(value)));
}

function resolveEventClientY(event) {
    if (event != null && typeof event.clientY === "number") {
        return event.clientY;
    }
    let touches = event != null && event.touches != null ? event.touches : null;
    if (touches != null && touches.length > 0 && typeof touches[0].clientY === "number") {
        return touches[0].clientY;
    }
    return 0;
}

function resolveSlotSizeHeight(heightPx) {
    if (!Number.isFinite(heightPx)) {
        return null;
    }
    if (heightPx < SLOT_SIZE_HEIGHT_COMPACT_LIMIT_PX) {
        return "compact";
    }
    if (heightPx < SLOT_SIZE_HEIGHT_TALL_LIMIT_PX) {
        return "regular";
    }
    return "tall";
}

function resolveRectHeight(element) {
    if (!(element instanceof Element) || typeof element.getBoundingClientRect !== "function") {
        return null;
    }
    let rect = element.getBoundingClientRect();
    return rect != null && Number.isFinite(rect.height) && rect.height > 0
        ? rect.height
        : null;
}

function resolveCommonAncestor(elements, boundary) {
    let items = elements.filter((element) => element instanceof Element);
    if (items.length < 1) {
        return boundary instanceof Element ? boundary : null;
    }

    let current = items[0];
    while (current instanceof Element) {
        if (items.every((element) => current.contains(element))) {
            return current;
        }
        if (current === boundary) {
            break;
        }
        current = current.parentElement;
    }
    return boundary instanceof Element ? boundary : null;
}

export default class SlotUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new SlotUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return SLOT_ROLE_TEMPLATE;
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    installModels(component) {
        let model = component.getModel();
        if (model == null) {
            throw new Error("Slot requires model before UI install");
        }
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDraggableProgram(new SlotDraggableProgram());
        this.installResizeInteraction(component);
        this.transform(component);
    }

    transform(component) {
        let model = component.getModel();
        if (!model) {
            return;
        }
        if (model.isSelected()) {
            setStateFlag(component.getHtml(), "selected", true);
        } else {
            setStateFlag(component.getHtml(), "selected", false);
        }
        this.applyHeightState(component);
    }

    installResizeInteraction(component) {
        this.uninstallResizeInteraction(component);

        let root = component.getHtml() != null && typeof component.getHtml().get === "function"
            ? component.getHtml().get()
            : null;
        let handle = root instanceof Element
            ? root.querySelector('[data-ym-role="slot-resize-handle"]')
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
        component[SLOT_RESIZE_INTERACTION] = interaction;
        return true;
    }

    uninstallResizeInteraction(component) {
        let interaction = component[SLOT_RESIZE_INTERACTION];
        if (interaction == null) {
            return false;
        }

        if (interaction.handle instanceof Element) {
            interaction.handle.removeEventListener("pointerdown", interaction.pointerDown);
            interaction.handle.removeEventListener("mousedown", interaction.mouseDown);
            interaction.handle.removeEventListener("dragstart", this.preventResizeHandleDrag);
        }
        this.finishResize(component);
        delete component[SLOT_RESIZE_INTERACTION];
        return true;
    }

    preventResizeHandleDrag(event) {
        event.preventDefault();
        event.stopPropagation();
    }

    resolveMeasuredHeight(component) {
        let root = component.getHtml() != null && typeof component.getHtml().get === "function"
            ? component.getHtml().get()
            : null;
        if (!(root instanceof Element)) {
            return null;
        }

        let head = root.querySelector('[data-ym-role="slot-head"]');
        let content = root.querySelector('[data-ym-role="slot-content"]');
        let handle = root.querySelector('[data-ym-role="slot-resize-handle"]');
        let resizeBox = resolveCommonAncestor([head, content, handle], root);
        let candidates = [resizeBox, content, root];
        for (let i = 0; i < candidates.length; i++) {
            let height = resolveRectHeight(candidates[i]);
            if (Number.isFinite(height)) {
                return height;
            }
        }
        return null;
    }

    resolveStartHeight(component) {
        let configuredHeight = typeof component.getHeightPx === "function"
            ? component.getHeightPx()
            : null;
        if (Number.isFinite(configuredHeight)) {
            return configuredHeight;
        }

        let measuredHeight = this.resolveMeasuredHeight(component);
        return Number.isFinite(measuredHeight)
            ? measuredHeight
            : SLOT_MIN_HEIGHT_PX;
    }

    startResize(component, event) {
        let interaction = component[SLOT_RESIZE_INTERACTION];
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
        let startY = resolveEventClientY(event);
        interaction.active = {
            document: doc,
            startY: startY,
            startHeight: this.resolveStartHeight(component),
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

    moveResize(component, event) {
        let interaction = component[SLOT_RESIZE_INTERACTION];
        let active = interaction != null ? interaction.active : null;
        if (active == null) {
            return false;
        }

        let nextHeight = clampHeightPx(active.startHeight + resolveEventClientY(event) - active.startY);
        if (typeof component.setHeightPx === "function") {
            component.setHeightPx(nextHeight);
        }

        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    stopResize(component, event) {
        let interaction = component[SLOT_RESIZE_INTERACTION];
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
        let interaction = component[SLOT_RESIZE_INTERACTION];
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
        let parent = component != null && typeof component.getParent === "function"
            ? component.getParent()
            : null;
        let slotId = component != null && typeof component.getId === "function"
            ? component.getId()
            : null;
        let heightPx = component != null && typeof component.getHeightPx === "function"
            ? component.getHeightPx()
            : null;
        return parent != null
            && typeof parent.requestSetSlotHeightPx === "function"
            && typeof slotId === "string"
            && slotId.length > 0
            && Number.isFinite(heightPx)
            ? parent.requestSetSlotHeightPx(slotId, heightPx)
            : false;
    }

    applyHeightState(component) {
        let html = component.getHtml();
        let root = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (!(root instanceof Element)) {
            return false;
        }

        let heightPx = typeof component.getHeightPx === "function"
            ? component.getHeightPx()
            : null;
        let content = root.querySelector('[data-ym-role="slot-content"]');
        let sizeHeight = resolveSlotSizeHeight(heightPx);
        if (Number.isFinite(heightPx)) {
            root.style.setProperty("--studio-slot-height", heightPx + "px");
            setStateFlag(html, "resized", true);
        } else {
            root.style.removeProperty("--studio-slot-height");
            setStateFlag(html, "resized", false);
        }
        this.applySizeHeightAttribute(root, sizeHeight);
        this.applySizeHeightAttribute(content, sizeHeight);
        return true;
    }

    applySizeHeightAttribute(element, sizeHeight = null) {
        if (!(element instanceof Element)) {
            return false;
        }
        if (typeof sizeHeight === "string" && sizeHeight.length > 0) {
            element.setAttribute(SLOT_SIZE_HEIGHT_ATTRIBUTE, sizeHeight);
        } else {
            element.removeAttribute(SLOT_SIZE_HEIGHT_ATTRIBUTE);
        }
        return true;
    }

    renderLabel(component, html) {
        let el = $(html).find('[data-ym-role="slot-title"]');
        if (el) el.html(normalizeHtmlContent(component.getLabel()));
    }

    resolveFallbackIconMarkup(component) {
        let candidates = [
            typeof component.getLabel === "function" ? component.getLabel() : null,
            typeof component.getPluginId === "function" ? component.getPluginId() : null
        ];

        for (let i = 0; i < candidates.length; i++) {
            let value = typeof candidates[i] === "string" ? candidates[i].trim() : "";
            if (value.length < 1) {
                continue;
            }

            let match = value.match(/[A-Za-zА-Яа-я0-9]/u);
            let glyph = match != null ? match[0].toUpperCase() : value[0].toUpperCase();
            return '<span class="studio-slot__icon-fallback">' + escapeHtml(glyph) + '</span>';
        }

        return '<span class="studio-slot__icon-fallback">?</span>';
    }

    renderIcon(component, html, icon) {
        let el = $(html).find('[data-ym-role="slot-icon"]');
        if (!el) {
            return;
        }

        let normalized = normalizeHtmlContent(icon);
        if (typeof normalized === "string" && normalized.trim().length > 0) {
            el.html(normalized);
            return;
        }

        el.html(this.resolveFallbackIconMarkup(component));
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {
            let slot = propertyEvent.getSource();
            this.renderLabel(slot, slot.getHtml());
        } else if (name === 'ICON_CHANGED') {
            let icon = propertyEvent.getNewValue();
            let slot = propertyEvent.getSource();
            if (typeof icon === 'string' && icon.trim().startsWith('<')) {
                let wrapper = $('<div>' + icon + '</div>');
                if (wrapper) {
                    let svgEl = wrapper.find('svg');
                    if (svgEl) {
                        svgEl.css('width', '22px');
                        svgEl.css('height', '22px');
                        svgEl.css('filter', ' brightness(0) invert(1)');
                    }
                    icon = wrapper.html();
                }
            }
            this.renderIcon(slot, slot.getHtml(), icon);
        }
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
        this.uninstallResizeInteraction(component);
    }

}
