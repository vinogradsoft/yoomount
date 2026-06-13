import IconButton from "../IconButton";
import MenuItem from "../MenuItem";
import PopUpMenu from "../PopUpMenu";
import TabOverflowMenuManager from "./TabOverflowMenuManager";

const OVERFLOW_ICON = '<svg viewBox="0 0 500 500" aria-hidden="true"><path d="M250,355 C277.614237,355 300,377.385763 300,405 C300,432.614237 277.614237,455 250,455 C222.385763,455 200,432.614237 200,405 C200,377.385763 222.385763,355 250,355 Z M250,200 C277.614237,200 300,222.385763 300,250 C300,277.614237 277.614237,300 250,300 C222.385763,300 200,277.614237 200,250 C200,222.385763 222.385763,200 250,200 Z M250,45 C277.614237,45 300,67.3857625 300,95 C300,122.614237 277.614237,145 250,145 C222.385763,145 200,122.614237 200,95 C200,67.3857625 222.385763,45 250,45 Z"></path></svg>';
const VISIBILITY_EPSILON = 1;

function escapeHtmlAttribute(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

export default class TabOverflowController {

    constructor(tabContainer) {
        this.tabContainer = tabContainer;
        this.handlePopupCloseClick = this.handlePopupCloseClick.bind(this);
        this.button = this.createButton();
        this.popupMenu = this.createPopupMenu();
        this.menuManager = new TabOverflowMenuManager();
        this.popupEntries = [];
        this.popupSignature = "";
        this.lastSelectedTabId = null;
        this.lastLayoutSignature = null;
        this.pendingScrollPreservation = null;
        this.rootElement = null;
        this.headerElement = null;
        this.tabsListElement = null;
        this.hostElement = null;
        this.resizeObserver = null;
        this.refreshFrame = 0;
        this.boundPopupElement = null;
        this.buttonActionHandler = {
            actionPerformed: this.handleButtonAction.bind(this)
        };
        this.popupActionHandler = {
            actionPerformed: this.handlePopupAction.bind(this)
        };
        this.handleScroll = this.scheduleRefresh.bind(this);
        this.handleWheel = this.onWheel.bind(this);
        this.handleWindowResize = this.scheduleRefresh.bind(this);

        this.button.addActionListener(this.buttonActionHandler);
        this.button.setMenu(this.popupMenu);
        this.menuManager.setComponent(this.button);
    }

    createButton() {
        let button = new IconButton();
        button.setIcon(OVERFLOW_ICON);
        button.setActionCommand("toggle-overflow-menu");
        button.setVisible(false);

        let buttonHtml = button.getHtml();
        let buttonElement = buttonHtml != null && typeof buttonHtml.get === "function"
            ? buttonHtml.get()
            : null;
        if (buttonElement instanceof Element) {
            buttonElement.classList.add("cmln-tabs-list-button");
            buttonElement.setAttribute("data-ym-role", "tabs-overflow-trigger");
            buttonElement.setAttribute("tabindex", "0");
            buttonElement.setAttribute("title", "Hidden tabs");
        }

        return button;
    }

    createPopupMenu() {
        let popupMenu = new PopUpMenu();
        let popupHtml = popupMenu.getHtml();
        let popupElement = popupHtml != null && typeof popupHtml.get === "function"
            ? popupHtml.get()
            : null;
        if (popupElement instanceof Element) {
            popupElement.setAttribute("tabindex", "-1");
        }
        return popupMenu;
    }

    attach(rootElement) {
        if (!(rootElement instanceof Element)) {
            return false;
        }

        this.rootElement = rootElement;
        this.headerElement = rootElement.closest('[data-ym-role="tabs-container"]');
        this.tabsListElement = rootElement.querySelector('[data-ym-role="tabs-list"]');
        this.hostElement = rootElement.querySelector('[data-ym-role="tabs-overflow-space"]');

        if (!(this.tabsListElement instanceof Element) || !(this.hostElement instanceof Element)) {
            this.rootElement = null;
            this.headerElement = null;
            this.tabsListElement = null;
            this.hostElement = null;
            return false;
        }

        let buttonHtml = this.button.getHtml();
        let buttonElement = buttonHtml != null && typeof buttonHtml.get === "function"
            ? buttonHtml.get()
            : null;
        if (!(buttonElement instanceof Element)) {
            return false;
        }

        this.removeStaleOverflowTriggers(buttonElement);
        this.hostElement.appendChild(buttonElement);
        this.button.insertToDocument();
        this.bindLayoutEvents();
        this.refresh();
        return true;
    }

    removeStaleOverflowTriggers(buttonElement) {
        if (!(this.hostElement instanceof Element)) {
            return false;
        }

        let triggers = this.hostElement.querySelectorAll('[data-ym-role="tabs-overflow-trigger"]');
        let removed = false;
        for (let i = 0; i < triggers.length; i++) {
            let trigger = triggers[i];
            if (trigger === buttonElement) {
                continue;
            }
            if (trigger.parentElement instanceof Element) {
                trigger.parentElement.removeChild(trigger);
                removed = true;
            }
        }
        return removed;
    }

    destroy() {
        this.cancelScheduledRefresh();
        this.unbindLayoutEvents();
        this.clearPopupItems();
        this.unbindPopupCloseListener();
        this.button.removeActionListener(this.buttonActionHandler);
        this.button.setSelected(false);
        this.menuManager.setComponent(null);

        if (this.button.isDocumentInserted()) {
            this.button.removeFromDocument();
        }

        let buttonElement = document.getElementById(this.button.getId());
        if (!(buttonElement instanceof Element)) {
            let buttonHtml = this.button.getHtml();
            buttonElement = buttonHtml != null && typeof buttonHtml.get === "function"
                ? buttonHtml.get()
                : null;
        }
        if (buttonElement instanceof Element && buttonElement.parentElement instanceof Element) {
            buttonElement.parentElement.removeChild(buttonElement);
        }

        this.clearScrollState();
        this.rootElement = null;
        this.headerElement = null;
        this.tabsListElement = null;
        this.hostElement = null;
        this.lastSelectedTabId = null;
        this.lastLayoutSignature = null;
        this.pendingScrollPreservation = null;
        this.popupSignature = "";
    }

    preserveScrollOnNextRefresh() {
        if (!(this.tabsListElement instanceof Element)) {
            return false;
        }

        if (this.pendingScrollPreservation != null) {
            return true;
        }

        this.pendingScrollPreservation = {
            scrollLeft: this.tabsListElement.scrollLeft,
            anchors: this.resolveScrollPreservationAnchors()
        };
        return true;
    }

    preserveTabPositionOnNextRefresh(tabId, offsetLeft, targetIndex = null) {
        if (!(this.tabsListElement instanceof Element)
            || typeof tabId !== "string"
            || tabId.length < 1
            || !Number.isFinite(offsetLeft)) {
            return false;
        }

        this.pendingScrollPreservation = {
            scrollLeft: this.tabsListElement.scrollLeft,
            targetTabId: tabId,
            targetOffsetLeft: offsetLeft,
            targetIndex: Number.isInteger(targetIndex) ? targetIndex : null,
            anchors: this.resolveScrollPreservationAnchors()
        };
        return true;
    }

    clearScrollPreservation() {
        let hadPreservation = this.pendingScrollPreservation != null;
        this.pendingScrollPreservation = null;
        return hadPreservation;
    }

    restorePreservedScroll(preservation) {
        if (!(this.tabsListElement instanceof Element)
            || preservation == null
            || !Number.isFinite(preservation.scrollLeft)) {
            return false;
        }

        let normalizedScrollLeft = this.resolvePreservedAnchorScrollLeft(preservation);
        if (Math.abs(normalizedScrollLeft - this.tabsListElement.scrollLeft) <= VISIBILITY_EPSILON) {
            return false;
        }

        this.tabsListElement.scrollLeft = normalizedScrollLeft;
        return true;
    }

    resolveScrollPreservationAnchors() {
        if (!(this.tabsListElement instanceof Element)) {
            return [];
        }

        let listRect = this.tabsListElement.getBoundingClientRect();
        let elements = this.tabsListElement.querySelectorAll('[data-ym-role="tab-root"]');
        let anchors = [];
        for (let i = 0; i < elements.length; i++) {
            let tabId = elements[i].getAttribute("data-ym-context-id");
            if (typeof tabId !== "string" || tabId.length < 1) {
                continue;
            }

            let rect = elements[i].getBoundingClientRect();
            let intersectsViewport = rect.right > listRect.left + VISIBILITY_EPSILON
                && rect.left < listRect.right - VISIBILITY_EPSILON;
            if (!intersectsViewport) {
                continue;
            }

            anchors.push({
                tabId: tabId,
                offsetLeft: rect.left - listRect.left
            });
        }
        return anchors;
    }

    resolvePreservedAnchorScrollLeft(preservation) {
        let fallbackScrollLeft = this.clampScrollLeft(preservation.scrollLeft);
        let targetScrollLeft = this.resolveTargetTabScrollLeft(preservation);
        if (targetScrollLeft != null) {
            return targetScrollLeft;
        }

        let anchors = Array.isArray(preservation.anchors) ? preservation.anchors : [];
        if (anchors.length === 0) {
            return fallbackScrollLeft;
        }

        let listRect = this.tabsListElement.getBoundingClientRect();
        for (let i = 0; i < anchors.length; i++) {
            let anchor = anchors[i];
            let tabElement = anchor != null ? this.findTabElement(anchor.tabId) : null;
            if (!(tabElement instanceof Element) || !Number.isFinite(anchor.offsetLeft)) {
                continue;
            }

            let rect = tabElement.getBoundingClientRect();
            let currentOffsetLeft = rect.left - listRect.left;
            return this.clampScrollLeft(
                this.tabsListElement.scrollLeft + currentOffsetLeft - anchor.offsetLeft
            );
        }

        return fallbackScrollLeft;
    }

    isScrollPreservationReady(preservation) {
        if (preservation == null || !Number.isInteger(preservation.targetIndex)) {
            return true;
        }
        if (typeof preservation.targetTabId !== "string" || preservation.targetTabId.length < 1) {
            return true;
        }
        if (this.tabContainer == null || typeof this.tabContainer.getTabIndexById !== "function") {
            return true;
        }
        return this.tabContainer.getTabIndexById(preservation.targetTabId) === preservation.targetIndex;
    }

    resolveTargetTabScrollLeft(preservation) {
        if (preservation == null
            || typeof preservation.targetTabId !== "string"
            || preservation.targetTabId.length < 1
            || !Number.isFinite(preservation.targetOffsetLeft)) {
            return null;
        }

        let tabElement = this.findTabElement(preservation.targetTabId);
        if (!(tabElement instanceof Element)) {
            return null;
        }

        let listRect = this.tabsListElement.getBoundingClientRect();
        let tabRect = tabElement.getBoundingClientRect();
        let currentOffsetLeft = tabRect.left - listRect.left;
        return this.clampScrollLeft(
            this.tabsListElement.scrollLeft + currentOffsetLeft - preservation.targetOffsetLeft
        );
    }

    refresh() {
        this.cancelScheduledRefresh();
        this.performRefresh();
    }

    scheduleRefresh() {
        if (this.refreshFrame !== 0) {
            return;
        }

        let callback = () => {
            this.refreshFrame = 0;
            this.performRefresh();
        };

        if (typeof requestAnimationFrame === "function") {
            this.refreshFrame = requestAnimationFrame(callback);
            return;
        }

        this.refreshFrame = setTimeout(callback, 0);
    }

    cancelScheduledRefresh() {
        if (this.refreshFrame === 0) {
            return;
        }

        if (typeof cancelAnimationFrame === "function") {
            cancelAnimationFrame(this.refreshFrame);
        } else {
            clearTimeout(this.refreshFrame);
        }

        this.refreshFrame = 0;
    }

    performRefresh() {
        if (!(this.rootElement instanceof Element) || !(this.tabsListElement instanceof Element)) {
            return;
        }

        let selectedTabId = typeof this.tabContainer.getSelectedTabId === "function"
            ? this.tabContainer.getSelectedTabId()
            : null;
        let layoutSignature = this.resolveLayoutSignature();
        let layoutChanged = this.lastLayoutSignature != null
            && layoutSignature !== this.lastLayoutSignature;
        let selectedChanged = selectedTabId != null && selectedTabId !== this.lastSelectedTabId;
        let scrollPreservation = this.pendingScrollPreservation;
        let preserveScroll = scrollPreservation != null;
        let scrollPreservationReady = preserveScroll && this.isScrollPreservationReady(scrollPreservation);

        if (scrollPreservationReady) {
            this.pendingScrollPreservation = null;
            this.restorePreservedScroll(scrollPreservation);
        } else if (!preserveScroll && (selectedChanged || (selectedTabId != null && layoutChanged))) {
            this.revealTab(selectedTabId);
        }

        let hiddenDescriptors = this.resolveHiddenTabDescriptors();
        let shouldShowButton = hiddenDescriptors.length > 0;
        let visibilityChanged = this.button.isVisible() !== shouldShowButton;

        if (!shouldShowButton && this.button.isSelected()) {
            this.button.setSelected(false);
        }

        if (visibilityChanged) {
            this.button.setVisible(shouldShowButton);
            if (!preserveScroll && shouldShowButton && selectedTabId != null) {
                this.revealTab(selectedTabId);
            }
            if (scrollPreservationReady) {
                this.restorePreservedScroll(scrollPreservation);
            }
            hiddenDescriptors = shouldShowButton ? this.resolveHiddenTabDescriptors() : [];
        }

        this.button.setEnable(shouldShowButton);
        this.syncPopupItems(hiddenDescriptors);
        this.syncScrollState();
        this.lastSelectedTabId = selectedTabId;
        this.lastLayoutSignature = layoutSignature;
    }

    bindLayoutEvents() {
        if (!(this.tabsListElement instanceof Element)) {
            return;
        }

        this.tabsListElement.addEventListener("scroll", this.handleScroll);
        this.tabsListElement.addEventListener("wheel", this.handleWheel, {passive: false});

        if (typeof ResizeObserver === "function") {
            this.resizeObserver = new ResizeObserver(() => {
                this.scheduleRefresh();
            });
            this.resizeObserver.observe(this.rootElement);
            this.resizeObserver.observe(this.tabsListElement);
            return;
        }

        window.addEventListener("resize", this.handleWindowResize);
    }

    unbindLayoutEvents() {
        if (this.tabsListElement instanceof Element) {
            this.tabsListElement.removeEventListener("scroll", this.handleScroll);
            this.tabsListElement.removeEventListener("wheel", this.handleWheel, {passive: false});
        }

        if (this.resizeObserver != null) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
            return;
        }

        window.removeEventListener("resize", this.handleWindowResize);
    }

    onWheel(event) {
        if (!(this.tabsListElement instanceof Element)) {
            return;
        }

        if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) {
            return;
        }

        if (this.tabsListElement.scrollWidth <= this.tabsListElement.clientWidth + VISIBILITY_EPSILON) {
            return;
        }

        this.tabsListElement.scrollLeft += event.deltaY;
        this.syncScrollState();
        event.preventDefault();
        this.scheduleRefresh();
    }

    getScrollStateTargets() {
        let targets = [];
        if (this.rootElement instanceof Element) {
            targets.push(this.rootElement);
        }
        if (this.headerElement instanceof Element && targets.indexOf(this.headerElement) === -1) {
            targets.push(this.headerElement);
        }
        return targets;
    }

    setScrollStateFlag(name, enabled) {
        let attrName = "data-ym-" + name;
        let targets = this.getScrollStateTargets();
        for (let i = 0; i < targets.length; i++) {
            if (enabled === true) {
                targets[i].setAttribute(attrName, "true");
            } else {
                targets[i].removeAttribute(attrName);
            }
        }
    }

    clearScrollState() {
        this.setScrollStateFlag("scroll-left", false);
        this.setScrollStateFlag("scroll-right", false);
    }

    syncScrollState() {
        if (!(this.tabsListElement instanceof Element)) {
            this.clearScrollState();
            return false;
        }

        let maxScrollLeft = Math.max(0, this.tabsListElement.scrollWidth - this.tabsListElement.clientWidth);
        let hasScrollableOverflow = maxScrollLeft > VISIBILITY_EPSILON;
        let scrollLeft = this.tabsListElement.scrollLeft;
        let hasLeftOverflow = hasScrollableOverflow && scrollLeft > VISIBILITY_EPSILON;
        let hasRightOverflow = hasScrollableOverflow && scrollLeft < maxScrollLeft - VISIBILITY_EPSILON;

        this.setScrollStateFlag("scroll-left", hasLeftOverflow);
        this.setScrollStateFlag("scroll-right", hasRightOverflow);
        return hasScrollableOverflow;
    }

    handleButtonAction() {
        let hiddenDescriptors = this.resolveHiddenTabDescriptors();
        if (hiddenDescriptors.length === 0) {
            this.button.setSelected(false);
            return;
        }

        let nextSelected = !this.button.isSelected();
        this.button.setSelected(nextSelected);

        let buttonElement = document.getElementById(this.button.getId());
        if (nextSelected && buttonElement != null && typeof buttonElement.focus === "function") {
            buttonElement.focus();
        }
        if (nextSelected) {
            this.bindPopupCloseListener();
        } else {
            this.unbindPopupCloseListener();
        }
    }

    handlePopupAction(actionEvent) {
        if (actionEvent == null || typeof actionEvent.getActionCommand !== "function") {
            return;
        }

        let command = actionEvent.getActionCommand();
        if (typeof command !== "string" || command.length < 1) {
            return;
        }

        let parts = command.split("#");
        if (parts.length < 2) {
            return;
        }

        let action = parts[0];
        let tabId = parts[1];
        this.button.setSelected(false);
        this.unbindPopupCloseListener();

        if (action === "select") {
            this.revealTab(tabId);
            if (typeof this.tabContainer.requestSelectTabById === "function") {
                this.tabContainer.requestSelectTabById(tabId);
            }
            this.scheduleRefresh();
        }
    }

    handlePopupCloseClick(event) {
        let target = event != null && event.target instanceof Element
            ? event.target.closest('[data-ym-role="tabs-overflow-close-trigger"]')
            : null;
        let popupElement = this.resolvePopupElement();
        if (!(target instanceof Element)
            || !(popupElement instanceof Element)
            || !popupElement.contains(target)) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        let tabId = target.getAttribute("data-ym-tab-id");
        if (typeof tabId !== "string" || tabId.length < 1) {
            return;
        }

        this.button.setSelected(false);
        this.unbindPopupCloseListener();
        if (typeof this.tabContainer.requestCloseTabById === "function") {
            this.tabContainer.requestCloseTabById(tabId);
        }
        this.scheduleRefresh();
    }

    bindPopupCloseListener() {
        let popupElement = this.resolvePopupElement();
        if (!(popupElement instanceof Element)) {
            return false;
        }
        if (this.boundPopupElement === popupElement) {
            return true;
        }

        this.unbindPopupCloseListener();
        popupElement.addEventListener("click", this.handlePopupCloseClick, true);
        this.boundPopupElement = popupElement;
        return true;
    }

    unbindPopupCloseListener() {
        if (this.boundPopupElement instanceof Element) {
            this.boundPopupElement.removeEventListener("click", this.handlePopupCloseClick, true);
        }
        this.boundPopupElement = null;
        return true;
    }

    resolvePopupElement() {
        let popupHtml = this.popupMenu != null && typeof this.popupMenu.getHtml === "function"
            ? this.popupMenu.getHtml()
            : null;
        let popupElement = popupHtml != null && typeof popupHtml.get === "function"
            ? popupHtml.get()
            : null;
        if (popupElement instanceof Element) {
            return popupElement;
        }
        return this.popupMenu != null && typeof this.popupMenu.getId === "function"
            ? document.getElementById(this.popupMenu.getId())
            : null;
    }

    revealTab(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        let tabElement = this.findTabElement(tabId);
        if (!(tabElement instanceof Element)) {
            return false;
        }

        let revealedByScroll = this.revealTabInList(tabElement);
        if (revealedByScroll) {
            return true;
        }

        if (!this.isTabRevealStable(tabId) && typeof tabElement.scrollIntoView === "function") {
            tabElement.scrollIntoView({
                block: "nearest",
                inline: "nearest"
            });
            return true;
        }

        return false;
    }

    revealTabInList(tabElement) {
        if (!(tabElement instanceof Element) || !(this.tabsListElement instanceof Element)) {
            return false;
        }

        let maxScrollLeft = this.resolveMaxScrollLeft();
        if (maxScrollLeft <= VISIBILITY_EPSILON) {
            return false;
        }

        let listRect = this.tabsListElement.getBoundingClientRect();
        let tabRect = tabElement.getBoundingClientRect();
        let nextScrollLeft = this.tabsListElement.scrollLeft;
        let tabWidth = this.resolveRectInlineSize(tabRect);
        let listWidth = this.resolveRectInlineSize(listRect);

        if (tabWidth > listWidth + VISIBILITY_EPSILON) {
            if (tabRect.left > listRect.left + VISIBILITY_EPSILON) {
                nextScrollLeft += tabRect.left - listRect.left;
            } else if (tabRect.right < listRect.right - VISIBILITY_EPSILON) {
                nextScrollLeft -= listRect.right - tabRect.right;
            } else {
                return false;
            }

            let normalizedScrollLeft = this.clampScrollLeft(nextScrollLeft);
            if (Math.abs(normalizedScrollLeft - this.tabsListElement.scrollLeft) <= VISIBILITY_EPSILON) {
                return false;
            }

            this.tabsListElement.scrollLeft = normalizedScrollLeft;
            this.syncScrollState();
            return true;
        }

        if (tabRect.left < listRect.left - VISIBILITY_EPSILON) {
            nextScrollLeft -= listRect.left - tabRect.left;
        } else if (tabRect.right > listRect.right + VISIBILITY_EPSILON) {
            nextScrollLeft += tabRect.right - listRect.right;
        } else {
            return false;
        }

        let normalizedScrollLeft = this.clampScrollLeft(nextScrollLeft);
        if (Math.abs(normalizedScrollLeft - this.tabsListElement.scrollLeft) <= VISIBILITY_EPSILON) {
            return false;
        }

        this.tabsListElement.scrollLeft = normalizedScrollLeft;
        this.syncScrollState();
        return true;
    }

    isTabFullyVisible(tabId) {
        if (!(this.tabsListElement instanceof Element) || typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        if (this.resolveMaxScrollLeft() <= VISIBILITY_EPSILON) {
            return true;
        }

        let tabElement = this.findTabElement(tabId);
        if (!(tabElement instanceof Element)) {
            return false;
        }

        let listRect = this.tabsListElement.getBoundingClientRect();
        let tabRect = tabElement.getBoundingClientRect();
        return tabRect.left >= listRect.left - VISIBILITY_EPSILON
            && tabRect.right <= listRect.right + VISIBILITY_EPSILON;
    }

    isTabRevealStable(tabId) {
        if (this.isTabFullyVisible(tabId)) {
            return true;
        }

        if (!(this.tabsListElement instanceof Element) || typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        if (this.resolveMaxScrollLeft() <= VISIBILITY_EPSILON) {
            return true;
        }

        let tabElement = this.findTabElement(tabId);
        if (!(tabElement instanceof Element)) {
            return false;
        }

        let listRect = this.tabsListElement.getBoundingClientRect();
        let tabRect = tabElement.getBoundingClientRect();
        let tabWidth = this.resolveRectInlineSize(tabRect);
        let listWidth = this.resolveRectInlineSize(listRect);
        if (tabWidth <= listWidth + VISIBILITY_EPSILON) {
            return false;
        }

        return tabRect.left <= listRect.left + VISIBILITY_EPSILON
            && tabRect.right >= listRect.right - VISIBILITY_EPSILON;
    }

    resolveRectInlineSize(rect) {
        if (rect == null) {
            return 0;
        }
        if (Number.isFinite(rect.width)) {
            return rect.width;
        }
        return Number.isFinite(rect.right) && Number.isFinite(rect.left)
            ? Math.max(0, rect.right - rect.left)
            : 0;
    }

    findTabElement(tabId) {
        if (!(this.tabsListElement instanceof Element) || typeof tabId !== "string" || tabId.length < 1) {
            return null;
        }

        let elements = this.tabsListElement.querySelectorAll('[data-ym-role="tab-root"]');
        for (let i = 0; i < elements.length; i++) {
            if (elements[i].getAttribute("data-ym-context-id") === tabId) {
                return elements[i];
            }
        }
        return null;
    }

    resolveMaxScrollLeft() {
        if (!(this.tabsListElement instanceof Element)) {
            return 0;
        }
        return Math.max(0, this.tabsListElement.scrollWidth - this.tabsListElement.clientWidth);
    }

    resolveLayoutSignature() {
        if (!(this.tabsListElement instanceof Element)) {
            return "";
        }

        let descriptors = typeof this.tabContainer.getTabDescriptors === "function"
            ? this.tabContainer.getTabDescriptors()
            : [];
        let tabIds = Array.isArray(descriptors)
            ? descriptors.map((descriptor) => descriptor != null ? descriptor.contextId : "").join("|")
            : "";
        let rootWidth = this.rootElement instanceof Element ? this.rootElement.clientWidth : "";

        return [
            rootWidth,
            this.tabsListElement.clientWidth,
            this.tabsListElement.scrollWidth,
            tabIds
        ].join(":");
    }

    clampScrollLeft(value) {
        let maxScrollLeft = this.resolveMaxScrollLeft();
        if (!Number.isFinite(value)) {
            return 0;
        }
        return Math.max(0, Math.min(maxScrollLeft, value));
    }

    resolveHiddenTabDescriptors() {
        if (!(this.tabsListElement instanceof Element)) {
            return [];
        }

        if (this.tabsListElement.scrollWidth <= this.tabsListElement.clientWidth + VISIBILITY_EPSILON) {
            return [];
        }

        let descriptors = typeof this.tabContainer.getTabDescriptors === "function"
            ? this.tabContainer.getTabDescriptors()
            : [];
        if (!Array.isArray(descriptors) || descriptors.length === 0) {
            return [];
        }

        let listRect = this.tabsListElement.getBoundingClientRect();
        let hidden = [];

        for (let i = 0; i < descriptors.length; i++) {
            let descriptor = descriptors[i];
            let tabId = descriptor != null ? descriptor.contextId : null;
            if (typeof tabId !== "string" || tabId.length < 1) {
                continue;
            }

            let tabElement = this.findTabElement(tabId);
            if (!(tabElement instanceof Element)) {
                continue;
            }

            let rect = tabElement.getBoundingClientRect();
            let fullyVisible = rect.left >= listRect.left - VISIBILITY_EPSILON
                && rect.right <= listRect.right + VISIBILITY_EPSILON;

            if (!fullyVisible) {
                hidden.push(descriptor);
            }
        }

        return hidden;
    }

    syncPopupItems(hiddenDescriptors) {
        let descriptors = Array.isArray(hiddenDescriptors) ? hiddenDescriptors : [];
        let nextSignature = this.createPopupSignature(descriptors);
        if (nextSignature === this.popupSignature) {
            return;
        }

        this.clearPopupItems();

        for (let i = 0; i < descriptors.length; i++) {
            let descriptor = descriptors[i];
            let tabId = descriptor != null ? descriptor.contextId : null;
            if (typeof tabId !== "string" || tabId.length < 1) {
                continue;
            }

            let menuItem = new MenuItem();
            let label = this.resolveMenuLabel(descriptor);
            menuItem.setLabel(label);
            menuItem.setIcon(descriptor.icon == null ? "" : descriptor.icon);
            menuItem.setLabelInfo(this.createCloseButtonMarkup(descriptor, label));
            menuItem.setActionCommand("select#" + tabId);
            menuItem.setEnable(descriptor.disabled !== true);
            menuItem.setSelected(descriptor.active === true);
            menuItem.addActionListener(this.popupActionHandler);
            this.markPopupItem(menuItem, descriptor);

            this.popupMenu.add(menuItem);
            this.popupEntries.push(menuItem);
        }

        this.popupSignature = nextSignature;
    }

    markPopupItem(menuItem, descriptor) {
        let html = menuItem != null && typeof menuItem.getHtml === "function"
            ? menuItem.getHtml()
            : null;
        let element = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (!(element instanceof Element)) {
            return false;
        }

        element.setAttribute("data-ym-overflow-tab", "true");
        if (this.isDescriptorClosable(descriptor)) {
            element.setAttribute("data-ym-overflow-tab-closable", "true");
        } else {
            element.removeAttribute("data-ym-overflow-tab-closable");
        }
        return true;
    }

    createCloseButtonMarkup(descriptor, label) {
        if (!this.isDescriptorClosable(descriptor)) {
            return "";
        }

        let tabId = descriptor != null ? descriptor.contextId : null;
        if (typeof tabId !== "string" || tabId.length < 1) {
            return "";
        }

        let ariaLabel = "Close tab";
        if (typeof label === "string" && label.length > 0) {
            ariaLabel += " " + label;
        }

        return '<button class="studio-tabs-overflow__close" type="button"'
            + ' data-ym-role="tabs-overflow-close-trigger"'
            + ' data-ym-tab-id="' + escapeHtmlAttribute(tabId) + '"'
            + ' data-dnd-no-drag=""'
            + ' aria-label="' + escapeHtmlAttribute(ariaLabel) + '"></button>';
    }

    isDescriptorClosable(descriptor) {
        return descriptor != null && descriptor.closable !== false && descriptor.disabled !== true;
    }

    clearPopupItems() {
        for (let i = 0; i < this.popupEntries.length; i++) {
            let menuItem = this.popupEntries[i];
            menuItem.removeActionListener(this.popupActionHandler);
            this.popupMenu.removeComponent(menuItem);
        }

        this.popupEntries = [];
        this.popupSignature = "";
    }

    createPopupSignature(descriptors) {
        if (!Array.isArray(descriptors) || descriptors.length === 0) {
            return "";
        }

        return descriptors.map((descriptor) => {
            let tabId = descriptor != null && typeof descriptor.contextId === "string" ? descriptor.contextId : "";
            let label = descriptor != null && typeof descriptor.label === "string" ? descriptor.label : "";
            let icon = descriptor != null && descriptor.icon != null ? String(descriptor.icon) : "";
            let disabled = descriptor != null && descriptor.disabled === true ? "1" : "0";
            let closable = descriptor != null && descriptor.closable === false ? "0" : "1";
            let active = descriptor != null && descriptor.active === true ? "1" : "0";
            return [tabId, label, icon, disabled, closable, active].join("|");
        }).join(",");
    }

    resolveMenuLabel(descriptor) {
        if (descriptor != null && typeof descriptor.label === "string" && descriptor.label.length > 0) {
            return descriptor.label;
        }

        if (descriptor != null && typeof descriptor.contextId === "string" && descriptor.contextId.length > 0) {
            return descriptor.contextId;
        }

        return "";
    }

}
