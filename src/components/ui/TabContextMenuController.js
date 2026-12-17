import MenuItem from "../MenuItem";
import PopUpMenu from "../PopUpMenu";

const ADJACENT_GROUP_ACTIONS = Object.freeze([
    {
        command: "move-to-left-group",
        label: "Переместить в группу слева",
        options: {
            position: "before"
        }
    },
    {
        command: "move-to-right-group",
        label: "Переместить в группу справа",
        options: {
            position: "after"
        }
    }
]);

const SPLIT_VIEW_ACTIONS = Object.freeze([
    {
        command: "split",
        label: "Разделить",
        options: {
            orientation: "horizontal",
            position: "after"
        }
    },
    {
        command: "split-view-right",
        label: "Разделить справа",
        options: {
            orientation: "horizontal",
            position: "after"
        }
    },
    {
        command: "split-view-down",
        label: "Разделить снизу",
        options: {
            orientation: "vertical",
            position: "after"
        }
    }
]);

const NEW_GROUP_ACTIONS = Object.freeze([
    {
        command: "split-left",
        label: "Переместить в новую группу слева",
        options: {
            orientation: "horizontal",
            position: "before"
        }
    },
    {
        command: "split-right",
        label: "Переместить в новую группу справа",
        options: {
            orientation: "horizontal",
            position: "after"
        }
    },
    {
        command: "split-up",
        label: "Переместить в новую группу сверху",
        options: {
            orientation: "vertical",
            position: "before"
        }
    },
    {
        command: "split-down",
        label: "Переместить в новую группу снизу",
        options: {
            orientation: "vertical",
            position: "after"
        }
    }
]);

const CLOSE_ACTIONS = Object.freeze([
    {
        command: "close",
        label: "Закрыть"
    },
    {
        command: "close-group",
        label: "Закрыть группу"
    },
    {
        command: "close-others",
        label: "Закрыть все вкладки, кроме активной"
    },
    {
        command: "close-all",
        label: "Закрыть все вкладки"
    },
    {
        command: "close-unmodified",
        label: "Закрыть все неизмененные вкладки"
    },
    {
        command: "close-left",
        label: "Закрыть вкладки слева"
    },
    {
        command: "close-right",
        label: "Закрыть вкладки справа"
    },
    {
        command: "close-readonly",
        label: "Закрыть все редакторы только для чтения"
    }
]);

const MENU_ACTIONS = Object.freeze([
    ...ADJACENT_GROUP_ACTIONS,
    ...SPLIT_VIEW_ACTIONS,
    ...NEW_GROUP_ACTIONS,
    ...CLOSE_ACTIONS
]);

function getDescriptorTabId(descriptor = null) {
    return descriptor != null && typeof descriptor.contextId === "string" && descriptor.contextId.length > 0
        ? descriptor.contextId
        : null;
}

function getGroupAction(command) {
    for (let i = 0; i < NEW_GROUP_ACTIONS.length; i++) {
        if (NEW_GROUP_ACTIONS[i].command === command) {
            return NEW_GROUP_ACTIONS[i];
        }
    }
    return null;
}

function getAdjacentGroupAction(command) {
    for (let i = 0; i < ADJACENT_GROUP_ACTIONS.length; i++) {
        if (ADJACENT_GROUP_ACTIONS[i].command === command) {
            return ADJACENT_GROUP_ACTIONS[i];
        }
    }
    return null;
}

function getSplitViewAction(command) {
    for (let i = 0; i < SPLIT_VIEW_ACTIONS.length; i++) {
        if (SPLIT_VIEW_ACTIONS[i].command === command) {
            return SPLIT_VIEW_ACTIONS[i];
        }
    }
    return null;
}

function isDescriptorClosable(descriptor = null) {
    return descriptor != null && descriptor.closable !== false && descriptor.disabled !== true;
}

function isDescriptorReadOnly(descriptor = null) {
    if (descriptor == null) {
        return false;
    }
    if (descriptor.readOnly === true) {
        return true;
    }
    return descriptor.contextData != null
        && typeof descriptor.contextData === "object"
        && descriptor.contextData.readOnly === true;
}

export default class TabContextMenuController {

    constructor(tabContainer) {
        this.tabContainer = tabContainer;
        this.rootElement = null;
        this.tabsListElement = null;
        this.activeTabId = null;
        this.popupMenu = this.createPopupMenu();
        this.items = new Map();
        this.itemActionHandler = {
            actionPerformed: this.handleItemAction.bind(this)
        };
        this.handleContextMenu = this.handleContextMenu.bind(this);
        this.handleDocumentPointerDown = this.handleDocumentPointerDown.bind(this);
        this.handleDocumentKeyDown = this.handleDocumentKeyDown.bind(this);
        this.handleWindowBlur = this.handleWindowBlur.bind(this);

        this.createMenuItems();
    }

    createPopupMenu() {
        let popupMenu = new PopUpMenu();
        let element = this.resolvePopupElement(popupMenu);
        if (element instanceof Element) {
            element.setAttribute("tabindex", "-1");
            element.setAttribute("data-ym-tab-context-menu", "true");
        }
        return popupMenu;
    }

    createMenuItems() {
        for (let i = 0; i < MENU_ACTIONS.length; i++) {
            let action = MENU_ACTIONS[i];
            let item = new MenuItem();
            item.setLabel(action.label);
            item.setActionCommand(action.command);
            item.addActionListener(this.itemActionHandler);
            this.markMenuItem(item, action.command);
            this.popupMenu.add(item);
            this.items.set(action.command, item);
        }
    }

    markMenuItem(item, command) {
        let html = item != null && typeof item.getHtml === "function"
            ? item.getHtml()
            : null;
        let element = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (!(element instanceof Element)) {
            return false;
        }

        element.setAttribute("data-ym-tab-context-menu-item", "true");
        element.setAttribute("data-ym-tab-context-menu-command", command);
        return true;
    }

    attach(rootElement) {
        if (!(rootElement instanceof Element)) {
            return false;
        }

        this.rootElement = rootElement;
        this.tabsListElement = rootElement.querySelector('[data-ym-role="tabs-list"]');
        if (!(this.tabsListElement instanceof Element)) {
            this.rootElement = null;
            return false;
        }

        this.tabsListElement.addEventListener("contextmenu", this.handleContextMenu);
        this.tabContainer.addComponentChangeListener(this);
        return true;
    }

    destroy() {
        this.tabContainer.removeComponentChangeListener(this);
        this.hide();
        if (this.tabsListElement instanceof Element) {
            this.tabsListElement.removeEventListener("contextmenu", this.handleContextMenu);
        }

        for (let item of this.items.values()) {
            item.removeActionListener(this.itemActionHandler);
            this.popupMenu.removeComponent(item);
        }

        this.items.clear();
        this.rootElement = null;
        this.tabsListElement = null;
        this.activeTabId = null;
    }

    refresh() {
        if (this.popupMenu.isVisible()) {
            this.syncMenuItems(this.activeTabId);
        }
    }

    componentUiAvailabilityChanged(event) {
        if (!event.getValue()) {
            this.hide();
        }
    }

    handleContextMenu(event) {
        if (!this.tabContainer.isUiAvailable()) {
            return;
        }
        let tabElement = event.target instanceof Element
            ? event.target.closest('[data-ym-role="tab-root"]')
            : null;
        if (!(tabElement instanceof Element) || !(this.tabsListElement instanceof Element)) {
            return;
        }
        if (!this.tabsListElement.contains(tabElement)) {
            return;
        }

        let tabId = tabElement.getAttribute("data-ym-context-id");
        if (typeof tabId !== "string" || tabId.length < 1) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (typeof this.tabContainer.isTabDisabled !== "function" || !this.tabContainer.isTabDisabled(tabId)) {
            if (typeof this.tabContainer.requestSelectTabById === "function") {
                this.tabContainer.requestSelectTabById(tabId);
            }
        }

        this.activeTabId = tabId;
        this.syncMenuItems(tabId);
        this.show(event.clientX, event.clientY);
    }

    show(clientX, clientY) {
        if (!this.tabContainer.isUiAvailable()) {
            this.hide();
            return;
        }
        this.popupMenu.setLocation(clientX, clientY);
        this.popupMenu.setVisible(true);
        this.bindCloseListeners();
        this.clampToViewport(clientX, clientY);

        let popupElement = this.resolvePopupElement();
        if (popupElement instanceof Element && typeof popupElement.focus === "function") {
            popupElement.focus();
        }
    }

    hide() {
        this.unbindCloseListeners();
        this.popupMenu.setVisible(false);
        this.activeTabId = null;
    }

    bindCloseListeners() {
        document.addEventListener("pointerdown", this.handleDocumentPointerDown, true);
        document.addEventListener("mousedown", this.handleDocumentPointerDown, true);
        document.addEventListener("keydown", this.handleDocumentKeyDown, true);
        window.addEventListener("blur", this.handleWindowBlur);
    }

    unbindCloseListeners() {
        document.removeEventListener("pointerdown", this.handleDocumentPointerDown, true);
        document.removeEventListener("mousedown", this.handleDocumentPointerDown, true);
        document.removeEventListener("keydown", this.handleDocumentKeyDown, true);
        window.removeEventListener("blur", this.handleWindowBlur);
    }

    handleDocumentPointerDown(event) {
        let target = event.target instanceof Element ? event.target : null;
        let popupElement = this.resolvePopupElement();
        if (popupElement instanceof Element && target instanceof Element && popupElement.contains(target)) {
            return;
        }

        this.hide();
    }

    handleDocumentKeyDown(event) {
        if (event.key === "Escape") {
            event.preventDefault();
            this.hide();
        }
    }

    handleWindowBlur() {
        this.hide();
    }

    handleItemAction(actionEvent) {
        if (actionEvent == null || typeof actionEvent.getActionCommand !== "function") {
            return;
        }

        let command = actionEvent.getActionCommand();
        let tabId = this.activeTabId;
        this.hide();
        this.executeCommand(command, tabId);
    }

    executeCommand(command, tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return 0;
        }

        if (command === "close") {
            return typeof this.tabContainer.requestCloseTabById === "function"
                && this.tabContainer.requestCloseTabById(tabId) ? 1 : 0;
        }
        if (command === "close-group") {
            return typeof this.tabContainer.requestCloseGroupTabs === "function"
                ? this.tabContainer.requestCloseGroupTabs()
                : 0;
        }
        if (command === "close-others") {
            return typeof this.tabContainer.requestCloseOtherTabs === "function"
                ? this.tabContainer.requestCloseOtherTabs(tabId)
                : 0;
        }
        if (command === "close-all") {
            return typeof this.tabContainer.requestCloseAllTabs === "function"
                ? this.tabContainer.requestCloseAllTabs()
                : 0;
        }
        if (command === "close-unmodified") {
            return typeof this.tabContainer.requestCloseUnmodifiedTabs === "function"
                ? this.tabContainer.requestCloseUnmodifiedTabs()
                : 0;
        }
        if (command === "close-left") {
            return typeof this.tabContainer.requestCloseTabsLeftOf === "function"
                ? this.tabContainer.requestCloseTabsLeftOf(tabId)
                : 0;
        }
        if (command === "close-right") {
            return typeof this.tabContainer.requestCloseTabsRightOf === "function"
                ? this.tabContainer.requestCloseTabsRightOf(tabId)
                : 0;
        }
        if (command === "close-readonly") {
            return typeof this.tabContainer.requestCloseReadOnlyTabs === "function"
                ? this.tabContainer.requestCloseReadOnlyTabs()
                : 0;
        }
        let adjacentGroupAction = getAdjacentGroupAction(command);
        if (adjacentGroupAction != null) {
            return typeof this.tabContainer.requestMoveTabToAdjacentGroup === "function"
                && this.tabContainer.requestMoveTabToAdjacentGroup(tabId, adjacentGroupAction.options) ? 1 : 0;
        }
        let splitViewAction = getSplitViewAction(command);
        if (splitViewAction != null) {
            return typeof this.tabContainer.requestSplitTabView === "function"
                && this.tabContainer.requestSplitTabView(tabId, splitViewAction.options) ? 1 : 0;
        }
        let groupAction = getGroupAction(command);
        if (groupAction != null) {
            return typeof this.tabContainer.requestMoveTabToNewGroup === "function"
                && this.tabContainer.requestMoveTabToNewGroup(tabId, groupAction.options) ? 1 : 0;
        }
        return 0;
    }

    syncMenuItems(tabId) {
        let state = this.resolveCommandState(tabId);
        for (let i = 0; i < MENU_ACTIONS.length; i++) {
            let command = MENU_ACTIONS[i].command;
            let item = this.items.get(command);
            if (item != null) {
                item.setEnable(state[command] === true);
            }
        }
    }

    resolveCommandState(tabId) {
        let descriptors = typeof this.tabContainer.getTabDescriptors === "function"
            ? this.tabContainer.getTabDescriptors()
            : [];
        let index = Array.isArray(descriptors)
            ? descriptors.findIndex((descriptor) => getDescriptorTabId(descriptor) === tabId)
            : -1;
        let current = index === -1 ? null : descriptors[index];
        let closable = Array.isArray(descriptors)
            ? descriptors.filter(isDescriptorClosable)
            : [];

        return {
            "move-to-left-group": typeof this.tabContainer.canMoveTabToAdjacentGroup === "function"
                && this.tabContainer.canMoveTabToAdjacentGroup(tabId, {position: "before"}),
            "move-to-right-group": typeof this.tabContainer.canMoveTabToAdjacentGroup === "function"
                && this.tabContainer.canMoveTabToAdjacentGroup(tabId, {position: "after"}),
            "split-left": typeof this.tabContainer.canMoveTabToNewGroup === "function"
                && this.tabContainer.canMoveTabToNewGroup(tabId, {orientation: "horizontal", position: "before"}),
            "split": typeof this.tabContainer.canSplitTabView === "function"
                && this.tabContainer.canSplitTabView(tabId, {orientation: "horizontal", position: "after"}),
            "split-view-right": typeof this.tabContainer.canSplitTabView === "function"
                && this.tabContainer.canSplitTabView(tabId, {orientation: "horizontal", position: "after"}),
            "split-view-down": typeof this.tabContainer.canSplitTabView === "function"
                && this.tabContainer.canSplitTabView(tabId, {orientation: "vertical", position: "after"}),
            "split-right": typeof this.tabContainer.canMoveTabToNewGroup === "function"
                && this.tabContainer.canMoveTabToNewGroup(tabId, {orientation: "horizontal", position: "after"}),
            "split-up": typeof this.tabContainer.canMoveTabToNewGroup === "function"
                && this.tabContainer.canMoveTabToNewGroup(tabId, {orientation: "vertical", position: "before"}),
            "split-down": typeof this.tabContainer.canMoveTabToNewGroup === "function"
                && this.tabContainer.canMoveTabToNewGroup(tabId, {orientation: "vertical", position: "after"}),
            "close": isDescriptorClosable(current),
            "close-group": closable.length > 0,
            "close-others": closable.some((descriptor) => getDescriptorTabId(descriptor) !== tabId),
            "close-all": closable.length > 0,
            "close-unmodified": closable.some((descriptor) => descriptor.dirty !== true),
            "close-left": index > 0 && descriptors.slice(0, index).some(isDescriptorClosable),
            "close-right": index !== -1 && descriptors.slice(index + 1).some(isDescriptorClosable),
            "close-readonly": closable.some(isDescriptorReadOnly)
        };
    }

    clampToViewport(preferredX, preferredY) {
        let popupElement = this.resolvePopupElement();
        if (!(popupElement instanceof Element)) {
            return false;
        }

        let rect = popupElement.getBoundingClientRect();
        let viewportWidth = typeof window.innerWidth === "number" ? window.innerWidth : 0;
        let viewportHeight = typeof window.innerHeight === "number" ? window.innerHeight : 0;
        let x = preferredX;
        let y = preferredY;

        if (viewportWidth > 0 && rect.width > 0) {
            x = Math.max(0, Math.min(preferredX, viewportWidth - rect.width - 4));
        }
        if (viewportHeight > 0 && rect.height > 0) {
            y = Math.max(0, Math.min(preferredY, viewportHeight - rect.height - 4));
        }

        if (x !== preferredX || y !== preferredY) {
            this.popupMenu.setLocation(x, y);
        }
        return true;
    }

    resolvePopupElement(popupMenu = this.popupMenu) {
        let popupHtml = popupMenu != null && typeof popupMenu.getHtml === "function"
            ? popupMenu.getHtml()
            : null;
        let popupElement = popupHtml != null && typeof popupHtml.get === "function"
            ? popupHtml.get()
            : null;
        if (popupElement instanceof Element) {
            return popupElement;
        }
        return popupMenu != null && typeof popupMenu.getId === "function"
            ? document.getElementById(popupMenu.getId())
            : null;
    }

}
