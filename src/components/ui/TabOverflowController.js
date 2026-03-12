import IconButton from "../IconButton";
import MenuItem from "../MenuItem";
import PopUpMenu from "../PopUpMenu";
import TabOverflowMenuManager from "./TabOverflowMenuManager";

const OVERFLOW_ICON = '<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 7.88 5.36" aria-hidden="true"><polygon fill="#b2b1b1" points="3.94,0 3.94,1.56 5.58,2.68 3.94,3.79 3.94,5.36 7.88,2.68"></polygon><polygon fill="#b2b1b1" points="0,0 0,1.56 1.64,2.68 0,3.79 0,5.36 3.94,2.68"></polygon></svg>';
const VISIBILITY_EPSILON = 1;

export default class TabOverflowController {

    constructor(tabContainer) {
        this.tabContainer = tabContainer;
        this.button = this.createButton();
        this.popupMenu = this.createPopupMenu();
        this.menuManager = new TabOverflowMenuManager();
        this.popupEntries = [];
        this.popupSignature = "";
        this.lastSelectedTabId = null;
        this.rootElement = null;
        this.tabsListElement = null;
        this.hostElement = null;
        this.resizeObserver = null;
        this.refreshFrame = 0;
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
        this.tabsListElement = rootElement.querySelector('[data-ym-role="tabs-list"]');
        this.hostElement = rootElement.querySelector('[data-ym-role="tabs-overflow-space"]');

        if (!(this.tabsListElement instanceof Element) || !(this.hostElement instanceof Element)) {
            this.rootElement = null;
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

        this.hostElement.appendChild(buttonElement);
        this.button.insertToDocument();
        this.bindLayoutEvents();
        this.refresh();
        return true;
    }

    destroy() {
        this.cancelScheduledRefresh();
        this.unbindLayoutEvents();
        this.clearPopupItems();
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

        this.rootElement = null;
        this.tabsListElement = null;
        this.hostElement = null;
        this.lastSelectedTabId = null;
        this.popupSignature = "";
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

        if (selectedTabId != null && selectedTabId !== this.lastSelectedTabId) {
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
            if (shouldShowButton && selectedTabId != null) {
                this.revealTab(selectedTabId);
            }
            hiddenDescriptors = shouldShowButton ? this.resolveHiddenTabDescriptors() : [];
        }

        this.button.setEnable(shouldShowButton);
        this.syncPopupItems(hiddenDescriptors);
        this.lastSelectedTabId = selectedTabId;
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
        event.preventDefault();
        this.scheduleRefresh();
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

        if (action === "select") {
            this.revealTab(tabId);
            if (typeof this.tabContainer.selectTabById === "function") {
                this.tabContainer.selectTabById(tabId);
            }
            this.scheduleRefresh();
        }
    }

    revealTab(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        let tabElement = document.getElementById(tabId);
        if (!(tabElement instanceof Element)) {
            return false;
        }

        if (typeof tabElement.scrollIntoView === "function") {
            tabElement.scrollIntoView({
                block: "nearest",
                inline: "nearest"
            });
            return true;
        }

        return false;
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

            let tabElement = document.getElementById(tabId);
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
            menuItem.setLabel(this.resolveMenuLabel(descriptor));
            menuItem.setIcon(descriptor.icon == null ? "" : descriptor.icon);
            menuItem.setActionCommand("select#" + tabId);
            menuItem.setEnable(descriptor.disabled !== true);
            menuItem.setSelected(descriptor.active === true);
            menuItem.addActionListener(this.popupActionHandler);

            this.popupMenu.add(menuItem);
            this.popupEntries.push(menuItem);
        }

        this.popupSignature = nextSignature;
    }

    clearPopupItems() {
        for (let i = 0; i < this.popupEntries.length; i++) {
            let menuItem = this.popupEntries[i];
            menuItem.removeActionListener(this.popupActionHandler);
        }

        while (this.popupMenu.getComponentCount() > 0) {
            this.popupMenu.removeComponentAt(this.popupMenu.getComponentCount() - 1);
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
