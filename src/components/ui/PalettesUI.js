import AbstractPanelUI from "./AbstractPanelUI";
import panelContainer from '../../themes/studio/html/panel-container.html';
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag, setUiValue} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import PalettesDropZone from "../../dnd2/PalettesDropZone";
import {
    normalizePalettesPanelWidthPx,
    PALETTES_PANEL_DEFAULT_WIDTH_PX
} from "../PalettesModel";

const PALETTES_PANEL_RESIZE_INTERACTION = Symbol("palettes-panel-resize-interaction");

const PALETTES_ROLE_TEMPLATE = createRoleTemplate({
    html: panelContainer,
    roles: {
        default: '[data-ym-role="panel-slots"]'
    },
    defaultRole: 'default',
    requiredRoles: [
        'panel-root',
        'panel-drag-handle',
        'panel-slots',
        'panel-resize-handle',
        'panel-expand-trigger',
        'panel-collapse-trigger',
        'panel-minimize-trigger'
    ]
});

var ui = null;

function resolveEventClientX(event) {
    if (event != null && typeof event.clientX === "number") {
        return event.clientX;
    }
    let touches = event != null && event.touches != null ? event.touches : null;
    if (touches != null && touches.length > 0 && typeof touches[0].clientX === "number") {
        return touches[0].clientX;
    }
    return 0;
}

function resolveRectWidth(element) {
    if (!(element instanceof Element) || typeof element.getBoundingClientRect !== "function") {
        return null;
    }
    let rect = element.getBoundingClientRect();
    return rect != null && Number.isFinite(rect.width) && rect.width > 0
        ? rect.width
        : null;
}

export default class PalettesUI extends AbstractPanelUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new PalettesUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return PALETTES_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDropZoneProgram('slots', new PalettesDropZone())
        if (typeof component.getSizeMode === "function") {
            setUiValue(component.html, "size-mode", component.getSizeMode());
        }
        if (typeof component.getPosition === "function") {
            setUiValue(component.html, "position", component.getPosition());
        }
        this.applyPanelWidthState(component);
    }

    executeHandle(e) {
        let parents = $(e.target).parents('[data-ym-role="slot-root"]');
        if (!parents || parents.length === 0) {
            return true;
        }
        let id = parents[0].attr('id');
        let palettes = e.data.palettes;
        if (typeof palettes.requestToggleSlotSelectionById === "function") {
            palettes.requestToggleSlotSelectionById(id);
        }
        return true;
    }

    installDomListeners(component) {
        let id = '#' + component.getId();
        $(id + ' [data-ym-role="panel-expand-trigger"]').on('click', function (e) {
            if (typeof component.requestSetSizeMode === "function") {
                component.requestSetSizeMode('max');
            }
        });

        $(id + ' [data-ym-role="panel-collapse-trigger"]').on('click', function (e) {
            if (typeof component.requestSetSizeMode === "function") {
                component.requestSetSizeMode('normal');
            }
        });

        $(id + ' [data-ym-role="panel-minimize-trigger"]').on('click', function (e) {
            if (typeof component.requestSetSizeMode === "function") {
                component.requestSetSizeMode('min');
            }
        });

        $(id).on('click', '[data-ym-role="slot-icon"]', {palettes: component}, this.executeHandle);
        this.installPanelResizeInteraction(component);
    }

    uninstallDomListeners(component) {
        let id = '#' + component.getId();
        this.uninstallPanelResizeInteraction(component);
        $(id).off('click', this.executeHandle);
        $(id + ' [data-ym-role="panel-expand-trigger"]').off('click');
        $(id + ' [data-ym-role="panel-collapse-trigger"]').off('click');
        $(id + ' [data-ym-role="panel-minimize-trigger"]').off('click');
    }

    installPanelResizeInteraction(component) {
        this.uninstallPanelResizeInteraction(component);

        let root = component.getHtml() != null && typeof component.getHtml().get === "function"
            ? component.getHtml().get()
            : null;
        let handle = root instanceof Element
            ? root.querySelector('[data-ym-role="panel-resize-handle"]')
            : null;
        if (!(handle instanceof Element)) {
            return false;
        }

        let interaction = {
            active: null,
            handle: handle,
            pointerDown: (event) => this.startPanelResize(component, event),
            mouseDown: (event) => this.startPanelResize(component, event)
        };
        handle.addEventListener("pointerdown", interaction.pointerDown);
        handle.addEventListener("mousedown", interaction.mouseDown);
        handle.addEventListener("dragstart", this.preventPanelResizeHandleDrag);
        component[PALETTES_PANEL_RESIZE_INTERACTION] = interaction;
        return true;
    }

    uninstallPanelResizeInteraction(component) {
        let interaction = component[PALETTES_PANEL_RESIZE_INTERACTION];
        if (interaction == null) {
            return false;
        }

        if (interaction.handle instanceof Element) {
            interaction.handle.removeEventListener("pointerdown", interaction.pointerDown);
            interaction.handle.removeEventListener("mousedown", interaction.mouseDown);
            interaction.handle.removeEventListener("dragstart", this.preventPanelResizeHandleDrag);
        }
        this.finishPanelResize(component);
        delete component[PALETTES_PANEL_RESIZE_INTERACTION];
        return true;
    }

    preventPanelResizeHandleDrag(event) {
        event.preventDefault();
        event.stopPropagation();
    }

    resolveMeasuredPanelWidth(component) {
        let root = component.getHtml() != null && typeof component.getHtml().get === "function"
            ? component.getHtml().get()
            : null;
        return resolveRectWidth(root);
    }

    resolveStartPanelWidth(component) {
        let configuredWidth = typeof component.getPanelWidthPx === "function"
            ? component.getPanelWidthPx()
            : null;
        if (Number.isFinite(configuredWidth)) {
            return configuredWidth;
        }

        let measuredWidth = this.resolveMeasuredPanelWidth(component);
        return Number.isFinite(measuredWidth)
            ? measuredWidth
            : PALETTES_PANEL_DEFAULT_WIDTH_PX;
    }

    startPanelResize(component, event) {
        let interaction = component[PALETTES_PANEL_RESIZE_INTERACTION];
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

        interaction.active = {
            document: doc,
            startX: resolveEventClientX(event),
            startWidth: this.resolveStartPanelWidth(component),
            move: (moveEvent) => this.movePanelResize(component, moveEvent),
            stop: (stopEvent) => this.stopPanelResize(component, stopEvent)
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

    resolvePanelResizeWidth(component, event) {
        let interaction = component[PALETTES_PANEL_RESIZE_INTERACTION];
        let active = interaction != null ? interaction.active : null;
        if (active == null) {
            return null;
        }

        let position = typeof component.getPosition === "function"
            ? component.getPosition()
            : "right";
        let delta = resolveEventClientX(event) - active.startX;
        let signedDelta = position === "left" ? delta : -delta;
        return normalizePalettesPanelWidthPx(active.startWidth + signedDelta);
    }

    movePanelResize(component, event) {
        let nextWidth = this.resolvePanelResizeWidth(component, event);
        if (typeof nextWidth === "undefined" || nextWidth == null) {
            return false;
        }

        if (typeof component.setPanelWidthPx === "function") {
            component.setPanelWidthPx(nextWidth);
        }

        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    stopPanelResize(component, event) {
        let interaction = component[PALETTES_PANEL_RESIZE_INTERACTION];
        let wasActive = interaction != null && interaction.active != null;
        this.movePanelResize(component, event);
        this.finishPanelResize(component);
        if (wasActive) {
            this.commitPanelResize(component);
        }
        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    finishPanelResize(component) {
        let interaction = component[PALETTES_PANEL_RESIZE_INTERACTION];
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

    commitPanelResize(component) {
        let widthPx = typeof component.getPanelWidthPx === "function"
            ? component.getPanelWidthPx()
            : null;
        return Number.isFinite(widthPx) && typeof component.requestSetPanelWidthPx === "function"
            ? component.requestSetPanelWidthPx(widthPx)
            : false;
    }

    htmlInserted(component) {
        super.htmlInserted(component);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
    }

    transform(component) {
        let html = component.getHtml();
        let rootElement = html != null && typeof html.get === "function" ? html.get() : null;
        if (!(rootElement instanceof Element)) {
            return;
        }

        this.applyPanelWidthState(component);
        let selector = this.getDefaultRoleSelector(component, 'default');
        let slotsContainer = rootElement.matches(selector)
            ? rootElement
            : rootElement.querySelector(selector);
        if (!(slotsContainer instanceof Element) || typeof component.getSlots !== "function") {
            return;
        }

        let slots = component.getSlots();
        for (let i = 0; i < slots.length; i++) {
            let slot = slots[i];
            let slotHtml = slot != null && slot.html != null
                ? slot.html
                : slot != null && typeof slot.getHtml === "function"
                    ? slot.getHtml()
                    : null;
            let slotElement = slotHtml != null && typeof slotHtml.get === "function" ? slotHtml.get() : null;
            if (!(slotElement instanceof Element)) {
                continue;
            }

            slotsContainer.appendChild(slotElement);
        }
    }

    positionChanged(palettes, oldPos, newPos) {
        let html = palettes.getHtml();
        if (newPos === 'left' || newPos === 'right' || newPos === 'top' || newPos === 'bottom') {
            setUiValue(html, "position", newPos);
        }
        if (newPos === 'min' || newPos === 'normal' || newPos === 'max') {
            setUiValue(html, "size-mode", newPos);
        }
    }

    applyPanelWidthState(component) {
        let html = component.getHtml();
        let root = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (!(root instanceof Element)) {
            return false;
        }

        let widthPx = typeof component.getPanelWidthPx === "function"
            ? component.getPanelWidthPx()
            : null;
        if (Number.isFinite(widthPx)) {
            root.style.setProperty("--studio-panel-width", widthPx + "px");
            setStateFlag(html, "resized", true);
        } else {
            root.style.removeProperty("--studio-panel-width");
            setStateFlag(html, "resized", false);
        }
        return true;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SIZE_MODE_CHANGED') {

            let palettes = propertyEvent.getSource();
            this.positionChanged(palettes, propertyEvent.getOldValue(), propertyEvent.getNewValue());

        } else if (name === 'PANEL_POSITION') {

            let palettes = propertyEvent.getSource();
            this.positionChanged(palettes, propertyEvent.getOldValue(), propertyEvent.getNewValue());
        } else if (name === 'PANEL_WIDTH_CHANGED') {

            this.applyPanelWidthState(propertyEvent.getSource());
        }
    }

}
