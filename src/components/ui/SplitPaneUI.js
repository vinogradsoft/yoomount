import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/split-pane-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag, setUiValue} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import {
    resolveSplitPanePaneIdFromRole,
    SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX,
    SPLIT_PANE_DEFAULT_START_PANE_ID,
    toSplitPanePaneRole
} from "../SplitPaneModel";

const SPLIT_PANE_RESIZE_INTERACTION = Symbol("split-pane-resize-interaction");
const SPLIT_PANE_DEFAULT_DIVIDER_SIZE_PX = 6;
const SPLIT_PANE_LAYOUT_NOTIFICATION = new WeakMap();

const SPLIT_PANE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: toSplitPanePaneRole(SPLIT_PANE_DEFAULT_START_PANE_ID),
    requiredRoles: [
        "split-pane-root"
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
    return Number.isFinite(size) && size > 0 ? Math.round(size) : null;
}

function clampNumber(value, min, max) {
    if (!Number.isFinite(value)) {
        return value;
    }
    return Math.max(min, Math.min(max, value));
}

function createPaneSelector(paneId) {
    return '[data-ym-role="split-pane-pane"][data-ym-pane-id="' + paneId + '"]';
}

function resolvePaneElementSize(component, paneElement, paneId, orientation, fallbackSize = SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX) {
    let measuredSize = resolveRectPrimarySize(paneElement, orientation);
    if (Number.isFinite(measuredSize)) {
        return measuredSize;
    }
    let configuredSize = typeof component.getPaneSizePx === "function"
        ? component.getPaneSizePx(paneId)
        : null;
    return Number.isFinite(configuredSize)
        ? configuredSize
        : fallbackSize;
}

function resolvePaneSizePx(component, paneDescriptor) {
    if (paneDescriptor == null) {
        return null;
    }
    let sizePx = typeof component.getPaneSizePx === "function"
        ? component.getPaneSizePx(paneDescriptor.id)
        : paneDescriptor.sizePx;
    return Number.isFinite(sizePx) ? sizePx : null;
}

function isPaneCollapsed(component, paneDescriptor) {
    return resolvePaneSizePx(component, paneDescriptor) === 0;
}

function isRevealPane(paneDescriptor) {
    return paneDescriptor != null &&
        typeof paneDescriptor.id === "string" &&
        paneDescriptor.id.endsWith("-reveal");
}

function isCollapsedEdgeDividerElement(divider) {
    return divider instanceof Element
        && divider.getAttribute("data-ym-state-collapsed-edge") === "true";
}

function resolveFillAvailablePaneId(component, panes) {
    if (!Array.isArray(panes)) {
        return null;
    }

    let paneId = null;
    for (let i = 0; i < panes.length; i++) {
        if (!isRevealPane(panes[i]) && !isPaneCollapsed(component, panes[i])) {
            paneId = panes[i].id;
        }
    }
    return paneId;
}

function resolveSplitPaneRootElement(component) {
    let ownHtml = component != null ? component.html : null;
    let ownElement = ownHtml != null && typeof ownHtml.get === "function"
        ? ownHtml.get()
        : ownHtml;
    if (ownElement instanceof Element) {
        return ownElement;
    }

    let html = component != null && typeof component.getHtml === "function"
        ? component.getHtml()
        : null;
    let element = html != null && typeof html.get === "function"
        ? html.get()
        : html;
    return element instanceof Element ? element : null;
}

function scheduleLayoutNotification(component) {
    if (component == null
        || typeof component.notifyLayoutChanged !== "function"
        || SPLIT_PANE_LAYOUT_NOTIFICATION.has(component)) {
        return false;
    }

    let callback = () => {
        SPLIT_PANE_LAYOUT_NOTIFICATION.delete(component);
        component.notifyLayoutChanged();
    };
    if (typeof requestAnimationFrame === "function") {
        SPLIT_PANE_LAYOUT_NOTIFICATION.set(component, requestAnimationFrame(callback));
    } else {
        SPLIT_PANE_LAYOUT_NOTIFICATION.set(component, setTimeout(callback, 0));
    }
    return true;
}

function resolveDirectPaneElements(root) {
    if (!(root instanceof Element)) {
        return [];
    }
    return Array.from(root.children).filter((element) => {
        return element instanceof Element
            && element.getAttribute("data-ym-role") === "split-pane-pane";
    });
}

function resolveDirectPaneElement(root, paneId) {
    if (!(root instanceof Element) || typeof paneId !== "string") {
        return null;
    }
    let panes = resolveDirectPaneElements(root);
    for (let i = 0; i < panes.length; i++) {
        if (panes[i].getAttribute("data-ym-pane-id") === paneId) {
            return panes[i];
        }
    }
    return null;
}

function lockSplitPaneRootLayout(root) {
    if (!(root instanceof Element)) {
        return false;
    }

    let orientation = root.getAttribute("data-ym-orientation") === "vertical"
        ? "vertical"
        : "horizontal";
    let panes = resolveDirectPaneElements(root);
    let locked = false;
    for (let i = 0; i < panes.length; i++) {
        let size = resolveRectPrimarySize(panes[i], orientation);
        if (!Number.isFinite(size)) {
            continue;
        }
        panes[i].style.setProperty("--studio-split-pane-resize-lock-size", size + "px");
        panes[i].setAttribute("data-ym-state-resize-layout-locked", "true");
        locked = true;
    }

    if (locked) {
        root.setAttribute("data-ym-state-resize-layout-locked-root", "true");
    }
    return locked;
}

function unlockSplitPaneRootLayout(root) {
    if (!(root instanceof Element)) {
        return false;
    }

    root.removeAttribute("data-ym-state-resize-layout-locked-root");
    let panes = resolveDirectPaneElements(root);
    for (let i = 0; i < panes.length; i++) {
        panes[i].removeAttribute("data-ym-state-resize-layout-locked");
        panes[i].style.removeProperty("--studio-split-pane-resize-lock-size");
    }
    return true;
}

function setLockedPaneElementSize(paneElement, sizePx) {
    if (!(paneElement instanceof Element) || !Number.isFinite(sizePx)) {
        return false;
    }
    paneElement.style.setProperty("--studio-split-pane-resize-lock-size", Math.round(sizePx) + "px");
    paneElement.setAttribute("data-ym-state-resize-layout-locked", "true");
    return true;
}

function preserveLockedSplitPaneRootPaneSizes(root) {
    if (!(root instanceof Element)) {
        return false;
    }

    let orientation = root.getAttribute("data-ym-orientation") === "vertical"
        ? "vertical"
        : "horizontal";
    let panes = resolveDirectPaneElements(root);
    let preserved = false;
    for (let i = 0; i < panes.length; i++) {
        if (panes[i].getAttribute("data-ym-state-resize-layout-locked") !== "true") {
            continue;
        }
        let size = resolveRectPrimarySize(panes[i], orientation);
        if (!Number.isFinite(size)) {
            let lockSize = Number.parseFloat(panes[i].style.getPropertyValue("--studio-split-pane-resize-lock-size"));
            size = Number.isFinite(lockSize) ? Math.round(lockSize) : null;
        }
        if (!Number.isFinite(size)) {
            continue;
        }
        panes[i].style.setProperty("--studio-split-pane-pane-size", size + "px");
        panes[i].setAttribute("data-ym-state-sized", "true");
        setStateFlag(panes[i], "collapsed", size === 0);
        preserved = true;
    }
    return preserved;
}

function lockAncestorSplitPaneLayouts(component) {
    let root = resolveSplitPaneRootElement(component);
    let lockedRoots = [];
    let node = root instanceof Element ? root.parentElement : null;
    while (node instanceof Element) {
        if (node.getAttribute("data-ym-role") === "split-pane-root"
            && lockSplitPaneRootLayout(node)) {
            lockedRoots.push(node);
        }
        node = node.parentElement;
    }
    return lockedRoots;
}

function lockDescendantSplitPaneLayouts(paneElements, activeOrientation) {
    if (!Array.isArray(paneElements)) {
        return [];
    }

    let lockedRoots = [];
    let seen = new Set();
    for (let i = 0; i < paneElements.length; i++) {
        let pane = paneElements[i];
        if (!(pane instanceof Element)) {
            continue;
        }
        let roots = pane.querySelectorAll('[data-ym-role="split-pane-root"]');
        for (let j = 0; j < roots.length; j++) {
            let root = roots[j];
            if (!(root instanceof Element) || seen.has(root)) {
                continue;
            }
            seen.add(root);
            let orientation = root.getAttribute("data-ym-orientation") === "vertical"
                ? "vertical"
                : "horizontal";
            if (orientation === activeOrientation) {
                continue;
            }
            if (lockSplitPaneRootLayout(root)) {
                lockedRoots.push(root);
            }
        }
    }
    return lockedRoots;
}

function mergeLockedSplitPaneRoots(...items) {
    let result = [];
    let seen = new Set();
    for (let i = 0; i < items.length; i++) {
        let roots = Array.isArray(items[i]) ? items[i] : [];
        for (let j = 0; j < roots.length; j++) {
            let root = roots[j];
            if (root instanceof Element && !seen.has(root)) {
                seen.add(root);
                result.push(root);
            }
        }
    }
    return result;
}

function unlockSplitPaneRootLayouts(roots, options = {}) {
    if (!Array.isArray(roots)) {
        return false;
    }

    let preservePaneSizes = options != null
        && typeof options === "object"
        && options.preservePaneSizes === true;
    for (let i = 0; i < roots.length; i++) {
        if (preservePaneSizes) {
            preserveLockedSplitPaneRootPaneSizes(roots[i]);
        }
        unlockSplitPaneRootLayout(roots[i]);
    }
    return roots.length > 0;
}

function resolveDebugWindow(component) {
    let root = resolveSplitPaneRootElement(component);
    let ownerWindow = root instanceof Element && root.ownerDocument != null
        ? root.ownerDocument.defaultView
        : null;
    if (ownerWindow != null) {
        return ownerWindow;
    }
    return typeof window !== "undefined" ? window : null;
}

function isResizeDebugEnabled(component) {
    let target = resolveDebugWindow(component);
    return target != null && target.__YM_SPLIT_PANE_RESIZE_DEBUG__ === true;
}

function getElementClassName(element) {
    if (!(element instanceof Element)) {
        return null;
    }
    let className = element.getAttribute("class");
    return typeof className === "string" && className.length > 0 ? className : null;
}

function createElementDebugDescriptor(element, orientation = "horizontal") {
    if (!(element instanceof Element)) {
        return null;
    }

    let rect = typeof element.getBoundingClientRect === "function"
        ? element.getBoundingClientRect()
        : null;
    let styles = typeof getComputedStyle === "function"
        ? getComputedStyle(element)
        : null;
    return {
        tagName: element.tagName,
        id: typeof element.id === "string" && element.id.length > 0 ? element.id : null,
        className: getElementClassName(element),
        role: element.getAttribute("data-ym-role"),
        paneId: element.getAttribute("data-ym-pane-id"),
        primarySize: resolveRectPrimarySize(element, orientation),
        rectWidth: rect != null ? Math.round(rect.width) : null,
        rectHeight: rect != null ? Math.round(rect.height) : null,
        clientWidth: element.clientWidth,
        clientHeight: element.clientHeight,
        scrollWidth: element.scrollWidth,
        scrollHeight: element.scrollHeight,
        overflowX: styles != null ? styles.overflowX : null,
        overflowY: styles != null ? styles.overflowY : null,
        pointerEvents: styles != null ? styles.pointerEvents : null
    };
}

function createScrollableDebugDescriptors(root, orientation = "horizontal", limit = 6) {
    if (!(root instanceof Element)) {
        return [];
    }

    let result = [];
    let candidates = [root].concat(Array.from(root.querySelectorAll("*")));
    for (let i = 0; i < candidates.length; i++) {
        let element = candidates[i];
        if (!(element instanceof Element)) {
            continue;
        }
        let hasHorizontalScroll = element.scrollWidth > element.clientWidth + 1;
        let hasVerticalScroll = element.scrollHeight > element.clientHeight + 1;
        if (!hasHorizontalScroll && !hasVerticalScroll) {
            continue;
        }
        result.push({
            ...createElementDebugDescriptor(element, orientation),
            hasHorizontalScroll: hasHorizontalScroll,
            hasVerticalScroll: hasVerticalScroll
        });
        if (result.length >= limit) {
            break;
        }
    }
    return result;
}

function pushResizeDebugTrace(component, entry) {
    if (!isResizeDebugEnabled(component)) {
        return false;
    }

    let target = resolveDebugWindow(component);
    if (target == null) {
        return false;
    }
    if (!Array.isArray(target.__YM_SPLIT_PANE_RESIZE_TRACE__)) {
        target.__YM_SPLIT_PANE_RESIZE_TRACE__ = [];
    }
    target.__YM_SPLIT_PANE_RESIZE_TRACE__.push(entry);
    if (target.__YM_SPLIT_PANE_RESIZE_TRACE__.length > 500) {
        target.__YM_SPLIT_PANE_RESIZE_TRACE__.splice(0, target.__YM_SPLIT_PANE_RESIZE_TRACE__.length - 500);
    }
    return true;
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

    getDefaultRoleSelector(component, role) {
        let resolvedRole = component != null && typeof component.resolveChildPaneRole === "function"
            ? component.resolveChildPaneRole(role)
            : role;
        let paneId = resolveSplitPanePaneIdFromRole(resolvedRole);
        if (paneId != null) {
            return createPaneSelector(paneId);
        }
        return super.getDefaultRoleSelector(component, role);
    }

    resolveDirectPaneRoleTarget(component, role) {
        let paneId = resolveSplitPanePaneIdFromRole(this.resolveRole(component, role));
        if (paneId == null) {
            return null;
        }
        return resolveDirectPaneElement(resolveSplitPaneRootElement(component), paneId);
    }

    resolveRoleTarget(component, role) {
        let paneTarget = this.resolveDirectPaneRoleTarget(component, role);
        return paneTarget instanceof Element
            ? paneTarget
            : super.resolveRoleTarget(component, role);
    }

    resolveInsertTarget(component, {role = null, selector = null} = {}) {
        if (selector == null) {
            let paneTarget = this.resolveDirectPaneRoleTarget(component, role);
            if (paneTarget instanceof Element) {
                return $(paneTarget);
            }
        }
        return super.resolveInsertTarget(component, {role, selector});
    }

    resolveRole(component, role) {
        if (component != null && typeof component.resolveChildPaneRole === "function") {
            return component.resolveChildPaneRole(role);
        }
        return super.resolveRole(component, role);
    }

    createHtml(component) {
        super.createHtml(component);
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

        let root = resolveSplitPaneRootElement(component);
        if (!(root instanceof Element)) {
            return false;
        }

        let interaction = {
            active: null,
            root: root,
            pointerDown: (event) => this.startResize(component, event, this.resolveDividerFromEvent(root, event)),
            mouseDown: (event) => this.startResize(component, event, this.resolveDividerFromEvent(root, event)),
            dragStart: (event) => {
                if (this.resolveDividerFromEvent(root, event) != null) {
                    this.preventResizeHandleDrag(event);
                }
            }
        };
        root.addEventListener("pointerdown", interaction.pointerDown);
        root.addEventListener("mousedown", interaction.mouseDown);
        root.addEventListener("dragstart", interaction.dragStart);
        component[SPLIT_PANE_RESIZE_INTERACTION] = interaction;
        return true;
    }

    uninstallResizeInteraction(component) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        if (interaction == null) {
            return false;
        }

        if (interaction.root instanceof Element) {
            interaction.root.removeEventListener("pointerdown", interaction.pointerDown);
            interaction.root.removeEventListener("mousedown", interaction.mouseDown);
            interaction.root.removeEventListener("dragstart", interaction.dragStart);
        }
        this.finishResize(component);
        delete component[SPLIT_PANE_RESIZE_INTERACTION];
        return true;
    }

    preventResizeHandleDrag(event) {
        event.preventDefault();
        event.stopPropagation();
    }

    resolveDividerFromEvent(root, event) {
        let target = event != null ? event.target : null;
        if (!(target instanceof Element) || !(root instanceof Element)) {
            return null;
        }
        let divider = target.closest('[data-ym-role="split-pane-divider"]');
        return divider instanceof Element && divider.parentElement === root && !isCollapsedEdgeDividerElement(divider)
            ? divider
            : null;
    }

    resolvePaneElements(component) {
        let root = resolveSplitPaneRootElement(component);
        if (!(root instanceof Element)) {
            return [];
        }
        return Array.from(root.children).filter((element) => {
            return element instanceof Element
                && element.getAttribute("data-ym-role") === "split-pane-pane";
        });
    }

    resolveDividerElements(component) {
        let root = resolveSplitPaneRootElement(component);
        if (!(root instanceof Element)) {
            return [];
        }
        return Array.from(root.children).filter((element) => {
            return element instanceof Element
                && element.getAttribute("data-ym-role") === "split-pane-divider";
        });
    }

    resolveDividerTotalSize(component, orientation) {
        let dividers = this.resolveDividerElements(component);
        let totalSize = 0;
        for (let i = 0; i < dividers.length; i++) {
            if (isCollapsedEdgeDividerElement(dividers[i])) {
                continue;
            }
            let measured = resolveRectPrimarySize(dividers[i], orientation);
            totalSize += Number.isFinite(measured) ? measured : SPLIT_PANE_DEFAULT_DIVIDER_SIZE_PX;
        }
        return totalSize;
    }

    isCollapsedEdgeDivider(component, panes, dividerIndex) {
        if (!Array.isArray(panes)
            || !Number.isInteger(dividerIndex)
            || dividerIndex < 0
            || dividerIndex >= panes.length - 1) {
            return false;
        }
        return dividerIndex === 0 && isPaneCollapsed(component, panes[0])
            || dividerIndex === panes.length - 2 && isPaneCollapsed(component, panes[panes.length - 1]);
    }

    resolveResizePairSize(component, paneElements, leftIndex, rightIndex, orientation, startLeftSize, startRightSize) {
        let root = resolveSplitPaneRootElement(component);
        let rootSize = resolveRectPrimarySize(root, orientation);
        if (!Number.isFinite(rootSize)) {
            return startLeftSize + startRightSize;
        }

        let panes = typeof component.getPaneDescriptors === "function"
            ? component.getPaneDescriptors()
            : [];
        let dividerTotal = this.resolveDividerTotalSize(component, orientation);
        let otherPaneSize = 0;
        for (let i = 0; i < panes.length; i++) {
            if (i === leftIndex || i === rightIndex) {
                continue;
            }
            otherPaneSize += resolvePaneElementSize(component, paneElements[i], panes[i].id, orientation, 0);
        }

        let minPairSize = this.resolvePaneMinSize(component, panes[leftIndex].id)
            + this.resolvePaneMinSize(component, panes[rightIndex].id);
        return Math.max(minPairSize, rootSize - dividerTotal - otherPaneSize);
    }

    resolvePaneMinSize(component, paneId) {
        let minSize = typeof component.getPaneMinSizePx === "function"
            ? component.getPaneMinSizePx(paneId)
            : null;
        return Number.isFinite(minSize) ? minSize : 0;
    }

    resolvePaneMaxSize(component, paneId) {
        let maxSize = typeof component.getPaneMaxSizePx === "function"
            ? component.getPaneMaxSizePx(paneId)
            : null;
        return Number.isFinite(maxSize) ? maxSize : null;
    }

    startResize(component, event, handle = null) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        if (interaction == null || interaction.active != null || !(handle instanceof Element)) {
            if (event != null && interaction != null && interaction.active != null) {
                event.preventDefault();
                event.stopPropagation();
            }
            return false;
        }

        if (event != null && typeof event.button === "number" && event.button !== 0) {
            return false;
        }

        let dividerIndex = Number.parseInt(handle.getAttribute("data-ym-divider-index"), 10);
        if (!Number.isInteger(dividerIndex) || dividerIndex < 0) {
            return false;
        }

        let paneElements = this.resolvePaneElements(component);
        let panes = typeof component.getPaneDescriptors === "function"
            ? component.getPaneDescriptors()
            : [];
        if (dividerIndex >= panes.length - 1
            || !(paneElements[dividerIndex] instanceof Element)
            || !(paneElements[dividerIndex + 1] instanceof Element)) {
            return false;
        }
        if (this.isCollapsedEdgeDivider(component, panes, dividerIndex)) {
            return false;
        }

        let doc = handle.ownerDocument != null
            ? handle.ownerDocument
            : typeof document !== "undefined"
                ? document
                : null;
        if (doc == null) {
            return false;
        }

        let orientation = typeof component.getOrientation === "function"
            ? component.getOrientation()
            : "horizontal";
        let leftPaneId = panes[dividerIndex].id;
        let rightPaneId = panes[dividerIndex + 1].id;
        let activePaneElements = [
            paneElements[dividerIndex],
            paneElements[dividerIndex + 1]
        ];
        let rootElement = resolveSplitPaneRootElement(component);
        let startLeftSize = resolvePaneElementSize(component, paneElements[dividerIndex], leftPaneId, orientation);
        let startRightSize = resolvePaneElementSize(component, paneElements[dividerIndex + 1], rightPaneId, orientation);
        let pairSize = this.resolveResizePairSize(
            component,
            paneElements,
            dividerIndex,
            dividerIndex + 1,
            orientation,
            startLeftSize,
            startRightSize
        );
        let lockedAncestorLayoutRoots = lockAncestorSplitPaneLayouts(component);
        let lockedActiveLayoutRoot = rootElement instanceof Element && lockSplitPaneRootLayout(rootElement)
            ? rootElement
            : null;
        let lockedDescendantLayoutRoots = lockDescendantSplitPaneLayouts(activePaneElements, orientation);

        interaction.active = {
            document: doc,
            handle: handle,
            orientation: orientation,
            dividerIndex: dividerIndex,
            leftPaneId: leftPaneId,
            rightPaneId: rightPaneId,
            rootElement: rootElement,
            leftPaneElement: paneElements[dividerIndex],
            rightPaneElement: paneElements[dividerIndex + 1],
            lockedAncestorLayoutRoots: lockedAncestorLayoutRoots,
            lockedActiveLayoutRoot: lockedActiveLayoutRoot,
            lockedDescendantLayoutRoots: lockedDescendantLayoutRoots,
            lockedLayoutRoots: mergeLockedSplitPaneRoots(
                lockedAncestorLayoutRoots,
                lockedActiveLayoutRoot instanceof Element ? [lockedActiveLayoutRoot] : [],
                lockedDescendantLayoutRoots
            ),
            pairSize: pairSize,
            startCoordinate: resolveEventClientCoordinate(event, orientation),
            startLeftSize: startLeftSize,
            startRightSize: startRightSize,
            lastPaneSizes: null,
            move: (moveEvent) => this.moveResize(component, moveEvent),
            stop: (stopEvent) => this.stopResize(component, stopEvent)
        };

        doc.addEventListener("pointermove", interaction.active.move);
        doc.addEventListener("pointerup", interaction.active.stop);
        doc.addEventListener("pointercancel", interaction.active.stop);
        doc.addEventListener("mousemove", interaction.active.move);
        doc.addEventListener("mouseup", interaction.active.stop);

        if (typeof handle.setPointerCapture === "function"
            && event != null
            && typeof event.pointerId === "number") {
            try {
                handle.setPointerCapture(event.pointerId);
            } catch (error) {
            }
        }

        setStateFlag(component.getHtml(), "resizing", true);
        this.pushResizeTrace(component, "start", this.resolveResizeState(component, event), event);
        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    resolveResizeState(component, event) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        let active = interaction != null ? interaction.active : null;
        if (active == null) {
            return null;
        }

        let minLeft = this.resolvePaneMinSize(component, active.leftPaneId);
        let minRight = this.resolvePaneMinSize(component, active.rightPaneId);
        let maxLeft = this.resolvePaneMaxSize(component, active.leftPaneId);
        let maxRight = this.resolvePaneMaxSize(component, active.rightPaneId);
        let minLeftBound = Number.isFinite(maxRight)
            ? Math.max(minLeft, active.pairSize - maxRight)
            : minLeft;
        let maxLeftBound = active.pairSize - minRight;
        if (Number.isFinite(maxLeft)) {
            maxLeftBound = Math.min(maxLeftBound, maxLeft);
        }
        maxLeftBound = Math.max(minLeftBound, maxLeftBound);

        let currentCoordinate = resolveEventClientCoordinate(event, active.orientation);
        let delta = currentCoordinate - active.startCoordinate;
        let nextLeftSize = clampNumber(Math.round(active.startLeftSize + delta), minLeftBound, maxLeftBound);
        let nextRightSize = Math.max(minRight, active.pairSize - nextLeftSize);
        return {
            active: active,
            currentCoordinate: currentCoordinate,
            delta: delta,
            minLeft: minLeft,
            minRight: minRight,
            maxLeft: maxLeft,
            maxRight: maxRight,
            minLeftBound: minLeftBound,
            maxLeftBound: maxLeftBound,
            nextLeftSize: nextLeftSize,
            nextRightSize: nextRightSize,
            paneSizes: [{
                paneId: active.leftPaneId,
                sizePx: nextLeftSize
            }, {
                paneId: active.rightPaneId,
                sizePx: nextRightSize
            }]
        };
    }

    resolveResizeSizes(component, event) {
        let resizeState = this.resolveResizeState(component, event);
        return resizeState != null ? resizeState.paneSizes : null;
    }

    pushResizeTrace(component, phase, resizeState, event = null) {
        if (!isResizeDebugEnabled(component) || resizeState == null || resizeState.active == null) {
            return false;
        }

        let active = resizeState.active;
        let paneSizes = Array.isArray(resizeState.paneSizes) ? resizeState.paneSizes : [];
        let leftModelSize = typeof component.getPaneSizePx === "function"
            ? component.getPaneSizePx(active.leftPaneId)
            : null;
        let rightModelSize = typeof component.getPaneSizePx === "function"
            ? component.getPaneSizePx(active.rightPaneId)
            : null;
        let rootElement = active.rootElement instanceof Element
            ? active.rootElement
            : resolveSplitPaneRootElement(component);
        return pushResizeDebugTrace(component, {
            phase: phase,
            time: typeof performance !== "undefined" && typeof performance.now === "function"
                ? Math.round(performance.now())
                : Date.now(),
            eventType: event != null ? event.type : null,
            orientation: active.orientation,
            dividerIndex: active.dividerIndex,
            leftPaneId: active.leftPaneId,
            rightPaneId: active.rightPaneId,
            startCoordinate: active.startCoordinate,
            currentCoordinate: resizeState.currentCoordinate,
            delta: resizeState.delta,
            pairSize: active.pairSize,
            startLeftSize: active.startLeftSize,
            startRightSize: active.startRightSize,
            minLeft: resizeState.minLeft,
            minRight: resizeState.minRight,
            maxLeft: resizeState.maxLeft,
            maxRight: resizeState.maxRight,
            minLeftBound: resizeState.minLeftBound,
            maxLeftBound: resizeState.maxLeftBound,
            nextLeftSize: resizeState.nextLeftSize,
            nextRightSize: resizeState.nextRightSize,
            paneSizes: paneSizes.map((item) => ({
                paneId: item.paneId,
                sizePx: item.sizePx
            })),
            modelLeftSize: leftModelSize,
            modelRightSize: rightModelSize,
            root: createElementDebugDescriptor(rootElement, active.orientation),
            leftPane: createElementDebugDescriptor(active.leftPaneElement, active.orientation),
            rightPane: createElementDebugDescriptor(active.rightPaneElement, active.orientation),
            leftScrollable: createScrollableDebugDescriptors(active.leftPaneElement, active.orientation),
            rightScrollable: createScrollableDebugDescriptors(active.rightPaneElement, active.orientation)
        });
    }

    pushResizeSnapshot(component, phase, active, event = null) {
        if (!isResizeDebugEnabled(component) || active == null) {
            return false;
        }

        let leftModelSize = typeof component.getPaneSizePx === "function"
            ? component.getPaneSizePx(active.leftPaneId)
            : null;
        let rightModelSize = typeof component.getPaneSizePx === "function"
            ? component.getPaneSizePx(active.rightPaneId)
            : null;
        let rootElement = active.rootElement instanceof Element
            ? active.rootElement
            : resolveSplitPaneRootElement(component);
        return pushResizeDebugTrace(component, {
            phase: phase,
            time: typeof performance !== "undefined" && typeof performance.now === "function"
                ? Math.round(performance.now())
                : Date.now(),
            eventType: event != null ? event.type : null,
            orientation: active.orientation,
            dividerIndex: active.dividerIndex,
            leftPaneId: active.leftPaneId,
            rightPaneId: active.rightPaneId,
            startCoordinate: active.startCoordinate,
            currentCoordinate: resolveEventClientCoordinate(event, active.orientation),
            startLeftSize: active.startLeftSize,
            startRightSize: active.startRightSize,
            pairSize: active.pairSize,
            lastPaneSizes: Array.isArray(active.lastPaneSizes)
                ? active.lastPaneSizes.map((item) => ({
                    paneId: item.paneId,
                    sizePx: item.sizePx
                }))
                : null,
            modelLeftSize: leftModelSize,
            modelRightSize: rightModelSize,
            rootResizing: rootElement instanceof Element
                ? rootElement.getAttribute("data-ym-state-resizing")
                : null,
            root: createElementDebugDescriptor(rootElement, active.orientation),
            leftPane: createElementDebugDescriptor(active.leftPaneElement, active.orientation),
            rightPane: createElementDebugDescriptor(active.rightPaneElement, active.orientation),
            leftScrollable: createScrollableDebugDescriptors(active.leftPaneElement, active.orientation),
            rightScrollable: createScrollableDebugDescriptors(active.rightPaneElement, active.orientation)
        });
    }

    moveResize(component, event) {
        let resizeState = this.resolveResizeState(component, event);
        let paneSizes = resizeState != null ? resizeState.paneSizes : null;
        if (!Array.isArray(paneSizes)) {
            return false;
        }

        this.pushResizeTrace(component, "move-before", resizeState, event);
        for (let i = 0; i < paneSizes.length; i++) {
            if (resizeState.active != null && paneSizes[i].paneId === resizeState.active.leftPaneId) {
                setLockedPaneElementSize(resizeState.active.leftPaneElement, paneSizes[i].sizePx);
            } else if (resizeState.active != null && paneSizes[i].paneId === resizeState.active.rightPaneId) {
                setLockedPaneElementSize(resizeState.active.rightPaneElement, paneSizes[i].sizePx);
            }
            if (typeof component.setPaneSizePx === "function") {
                component.setPaneSizePx(paneSizes[i].paneId, paneSizes[i].sizePx);
            }
        }
        resizeState.active.lastPaneSizes = paneSizes.map((paneSize) => ({
            paneId: paneSize.paneId,
            sizePx: paneSize.sizePx
        }));
        this.pushResizeTrace(component, "move-after", resizeState, event);

        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    stopResize(component, event) {
        let interaction = component[SPLIT_PANE_RESIZE_INTERACTION];
        let active = interaction != null ? interaction.active : null;
        let wasActive = active != null;
        if (wasActive && !Array.isArray(active.lastPaneSizes)) {
            this.pushResizeSnapshot(component, "stop-no-move-before-finish", active, event);
            this.finishResize(component);
            this.pushResizeSnapshot(component, "stop-no-move-after-finish", active, event);
            if (event != null) {
                event.preventDefault();
                event.stopPropagation();
            }
            return true;
        }
        let commitPayload = wasActive ? this.createResizeCommitPayload(component, active) : null;
        if (wasActive) {
            this.pushResizeSnapshot(component, "stop-before-finish", active, event);
        }
        this.finishResize(component, {
            preserveDescendantLayoutLocks: true
        });
        if (wasActive) {
            this.pushResizeSnapshot(component, "stop-after-finish", active, event);
        }
        if (wasActive) {
            this.commitResize(component, commitPayload);
            this.pushResizeSnapshot(component, "stop-after-commit", active, event);
            if (isResizeDebugEnabled(component)) {
                let target = resolveDebugWindow(component);
                let callback = () => this.pushResizeSnapshot(component, "stop-after-frame", active, event);
                if (target != null && typeof target.requestAnimationFrame === "function") {
                    target.requestAnimationFrame(callback);
                } else if (typeof requestAnimationFrame === "function") {
                    requestAnimationFrame(callback);
                } else {
                    setTimeout(callback, 0);
                }
            }
        }
        if (event != null) {
            event.preventDefault();
            event.stopPropagation();
        }
        return true;
    }

    finishResize(component, options = {}) {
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
        if (Array.isArray(active.lockedAncestorLayoutRoots)
            || Array.isArray(active.lockedDescendantLayoutRoots)) {
            unlockSplitPaneRootLayouts(active.lockedAncestorLayoutRoots);
            unlockSplitPaneRootLayouts(active.lockedActiveLayoutRoot instanceof Element
                ? [active.lockedActiveLayoutRoot]
                : []);
            unlockSplitPaneRootLayouts(active.lockedDescendantLayoutRoots, {
                preservePaneSizes: options != null
                    && typeof options === "object"
                    && options.preserveDescendantLayoutLocks === true
            });
        } else {
            unlockSplitPaneRootLayouts(active.lockedLayoutRoots);
        }
        interaction.active = null;
        setStateFlag(component.getHtml(), "resizing", false);
        return true;
    }

    createResizeCommitPayload(component, active) {
        if (active == null) {
            return null;
        }
        let paneSizes = Array.isArray(active.lastPaneSizes)
            ? active.lastPaneSizes
            : [{
                paneId: active.leftPaneId,
                sizePx: typeof component.getPaneSizePx === "function"
                    ? component.getPaneSizePx(active.leftPaneId)
                    : null
            }, {
                paneId: active.rightPaneId,
                sizePx: typeof component.getPaneSizePx === "function"
                    ? component.getPaneSizePx(active.rightPaneId)
                    : null
            }];
        return {
            dividerIndex: active.dividerIndex,
            paneSizes: paneSizes.map((paneSize) => ({
                paneId: paneSize.paneId,
                sizePx: paneSize.sizePx
            }))
        };
    }

    commitResize(component, payload) {
        return payload != null
            && Number.isInteger(payload.dividerIndex)
            && Array.isArray(payload.paneSizes)
            && typeof component.requestResizeDivider === "function"
            ? component.requestResizeDivider(payload.dividerIndex, payload.paneSizes)
            : false;
    }

    transform(component) {
        this.applyOrientationState(component);
        this.renderPaneStructure(component);
        this.applyPaneStates(component);
        this.renderPaneChildren(component);
    }

    renderPaneStructure(component) {
        let root = resolveSplitPaneRootElement(component);
        if (!(root instanceof Element)) {
            return false;
        }

        let panes = typeof component.getPaneDescriptors === "function"
            ? component.getPaneDescriptors()
            : [];
        let existingChildren = Array.from(root.children).filter((element) => element instanceof Element);
        let existingPanes = new Map();
        existingChildren
            .filter((pane) => pane.getAttribute("data-ym-role") === "split-pane-pane")
            .forEach((pane) => {
                if (pane instanceof Element) {
                    existingPanes.set(pane.getAttribute("data-ym-pane-id"), pane);
                }
            });
        let existingDividers = existingChildren
            .filter((divider) => divider.getAttribute("data-ym-role") === "split-pane-divider");

        let fragment = root.ownerDocument.createDocumentFragment();
        for (let i = 0; i < panes.length; i++) {
            let pane = existingPanes.get(panes[i].id) || root.ownerDocument.createElement("section");
            pane.className = "studio-split-pane__pane";
            pane.setAttribute("data-ym-role", "split-pane-pane");
            pane.setAttribute("data-ym-pane-id", panes[i].id);
            pane.setAttribute("data-ym-pane-index", String(i));
            fragment.appendChild(pane);

            if (i < panes.length - 1) {
                let divider = existingDividers.shift() || root.ownerDocument.createElement("div");
                divider.className = "studio-split-pane__divider";
                divider.setAttribute("data-ym-role", "split-pane-divider");
                divider.setAttribute("data-ym-divider-index", String(i));
                divider.setAttribute("data-dnd-no-drag", "");
                divider.setAttribute("draggable", "false");
                divider.setAttribute("aria-hidden", "true");
                fragment.appendChild(divider);
            }
        }

        root.replaceChildren(fragment);
        return true;
    }

    renderPaneChildren(component) {
        let panes = typeof component.getPaneDescriptors === "function"
            ? component.getPaneDescriptors()
            : [];
        for (let i = 0; i < panes.length; i++) {
            this.renderRoleChildren(component, toSplitPanePaneRole(panes[i].id));
        }
    }

    renderRoleChildren(component, role) {
        let rootElement = resolveSplitPaneRootElement(component);
        if (!(rootElement instanceof Element) || typeof component.getChildrenInRole !== "function") {
            return false;
        }

        let paneId = resolveSplitPanePaneIdFromRole(this.resolveRole(component, role));
        let selector = this.getRoleSelector(component, role);
        let container = paneId != null
            ? resolveDirectPaneElement(rootElement, paneId)
            : selector == null || selector === ""
                ? rootElement
                : rootElement.matches(selector)
                    ? rootElement
                    : rootElement.querySelector(selector);
        if (!(container instanceof Element)) {
            return false;
        }

        let children = component.getChildrenInRole(role);
        for (let i = 0; i < children.length; i++) {
            let child = children[i];
            let childHtml = child != null && child.html != null
                ? child.html
                : child != null && typeof child.getHtml === "function"
                    ? child.getHtml()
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
        return setUiValue(resolveSplitPaneRootElement(component), "orientation", orientation);
    }

    applyPaneStates(component) {
        let root = resolveSplitPaneRootElement(component);
        if (!(root instanceof Element)) {
            return false;
        }

        let panes = typeof component.getPaneDescriptors === "function"
            ? component.getPaneDescriptors()
            : [];
        let hasSizedPane = false;
        let fillAvailablePaneId = resolveFillAvailablePaneId(component, panes);
        for (let i = 0; i < panes.length; i++) {
            let pane = resolveDirectPaneElement(root, panes[i].id);
            if (!(pane instanceof Element)) {
                continue;
            }
            let sizePx = typeof component.getPaneSizePx === "function"
                ? component.getPaneSizePx(panes[i].id)
                : panes[i].sizePx;
            let minSizePx = typeof component.getPaneMinSizePx === "function"
                ? component.getPaneMinSizePx(panes[i].id)
                : panes[i].minSizePx;
            let maxSizePx = typeof component.getPaneMaxSizePx === "function"
                ? component.getPaneMaxSizePx(panes[i].id)
                : panes[i].maxSizePx;

            pane.style.setProperty("--studio-split-pane-pane-min-size", (Number.isFinite(minSizePx) ? minSizePx : 0) + "px");
            pane.style.setProperty(
                "--studio-split-pane-pane-max-size",
                Number.isFinite(maxSizePx) ? maxSizePx + "px" : "none"
            );
            if (Number.isFinite(sizePx)) {
                pane.style.setProperty("--studio-split-pane-pane-size", sizePx + "px");
                pane.setAttribute("data-ym-state-sized", "true");
                setStateFlag(pane, "collapsed", sizePx === 0);
                hasSizedPane = true;
            } else {
                pane.style.removeProperty("--studio-split-pane-pane-size");
                pane.removeAttribute("data-ym-state-sized");
                setStateFlag(pane, "collapsed", false);
            }
            setStateFlag(pane, "fill-available", panes[i].id === fillAvailablePaneId);
        }

        this.applyDividerStates(root, component, panes);
        setStateFlag(root, "resized", hasSizedPane);
        return true;
    }

    applyDividerStates(root, component, panes) {
        let dividers = Array.from(root.children).filter((element) => {
            return element instanceof Element
                && element.getAttribute("data-ym-role") === "split-pane-divider";
        });
        for (let i = 0; i < dividers.length; i++) {
            let dividerIndex = Number.parseInt(dividers[i].getAttribute("data-ym-divider-index"), 10);
            let collapsedEdge = this.isCollapsedEdgeDivider(component, panes, dividerIndex);
            setStateFlag(dividers[i], "collapsed-edge", collapsedEdge);
            setStateFlag(dividers[i], "disabled", collapsedEdge);
        }
        return true;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "SPLIT_PANE_ORIENTATION_CHANGED") {
            this.applyOrientationState(propertyEvent.getSource());
        } else if (name === "SPLIT_PANE_PANES_CHANGED") {
            this.transform(propertyEvent.getSource());
        } else if (name === "SPLIT_PANE_PANE_SIZE_CHANGED"
            || name === "SPLIT_PANE_PANE_MIN_SIZE_CHANGED"
            || name === "SPLIT_PANE_PANE_MAX_SIZE_CHANGED"
            || name === "SPLIT_PANE_PRIMARY_SIZE_CHANGED"
            || name === "SPLIT_PANE_MIN_START_SIZE_CHANGED"
            || name === "SPLIT_PANE_MIN_END_SIZE_CHANGED"
            || name === "SPLIT_PANE_MAX_START_SIZE_CHANGED") {
            this.applyPaneStates(propertyEvent.getSource());
            scheduleLayoutNotification(propertyEvent.getSource());
        }
    }

}
