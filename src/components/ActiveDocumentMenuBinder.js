import MenuBarItem from "./MenuBarItem";
import MenuItem from "./MenuItem";
import PopUpMenu from "./PopUpMenu";

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function normalizeNullableString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function toPathSegments(value) {
    let normalized = normalizeNullableString(value);
    if (normalized == null) {
        return [];
    }

    return normalized.split("/").map((item) => normalizeNullableString(item)).filter((item) => item != null);
}

function createTreeNode(label = null) {
    return {
        label: label,
        descriptor: null,
        children: new Map()
    };
}

const DEFAULT_MENU_ROOT_ORDERS = Object.freeze({
    File: 10,
    Edit: 20,
    View: 30,
    Run: 40,
    Debug: 50,
    Tools: 60,
    Window: 70,
    Help: 80
});

export default class ActiveDocumentMenuBinder {

    constructor({tabbedPane = null, menuBar = null} = {}) {
        this.tabbedPane = null;
        this.menuBar = menuBar || null;
        this.installed = false;
        this.boundSelectedModel = null;
        this.renderedRootItems = [];
        this.registryListener = {
            stateChanged: () => {
                this.refresh();
            }
        };
        this.selectedModelListener = {
            stateChanged: () => {
                this.refresh();
            }
        };
        this.setTabbedPane(tabbedPane);
    }

    setTabbedPane(tabbedPane) {
        if (this.tabbedPane === tabbedPane) {
            return;
        }

        if (this.installed) {
            this.unbindTabbedPane();
        }

        this.tabbedPane = tabbedPane;

        if (this.installed) {
            this.bindTabbedPane();
            this.refresh();
        }
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    setMenuBar(menuBar) {
        this.menuBar = menuBar || null;
        if (this.installed) {
            this.refresh();
        }
    }

    getMenuBar() {
        return this.menuBar;
    }

    install() {
        if (this.installed) {
            this.refresh();
            return true;
        }

        this.installed = true;
        this.bindTabbedPane();
        this.refresh();
        return true;
    }

    uninstall() {
        if (!this.installed) {
            return false;
        }

        this.installed = false;
        this.unbindTabbedPane();
        this.clearMenuBar();
        return true;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "SELECTED_MODEL_CHANGED") {
            this.rebindSelectedModel(propertyEvent.getOldValue(), propertyEvent.getNewValue());
            this.refresh();
            return;
        }

        if (name === "COMPONENT_ADDED" || name === "COMPONENT_REMOVED") {
            this.refresh();
        }
    }

    refresh() {
        if (!this.installed) {
            return false;
        }

        let tabbedPane = this.getTabbedPane();
        let menuBar = this.getMenuBar();
        if (tabbedPane == null || menuBar == null) {
            this.clearMenuBar();
            return false;
        }

        let descriptors = tabbedPane.getActiveDocumentContributions({
            category: "menu"
        });

        this.renderMenus(Array.isArray(descriptors) ? descriptors : []);
        return true;
    }

    bindTabbedPane() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null) {
            return;
        }

        tabbedPane.addPropertyChangeListener(this, "SELECTED_MODEL_CHANGED");
        tabbedPane.addPropertyChangeListener(this, "COMPONENT_ADDED");
        tabbedPane.addPropertyChangeListener(this, "COMPONENT_REMOVED");

        let registry = typeof tabbedPane.getContributionRegistry === "function"
            ? tabbedPane.getContributionRegistry()
            : null;
        if (registry != null && typeof registry.addChangeListener === "function") {
            registry.addChangeListener(this.registryListener);
        }

        this.bindSelectedModel(tabbedPane.getSelectedModel());
    }

    unbindTabbedPane() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null) {
            return;
        }

        tabbedPane.removePropertyChangeListener(this);

        let registry = typeof tabbedPane.getContributionRegistry === "function"
            ? tabbedPane.getContributionRegistry()
            : null;
        if (registry != null && typeof registry.removeChangeListener === "function") {
            registry.removeChangeListener(this.registryListener);
        }

        this.bindSelectedModel(null);
    }

    bindSelectedModel(model) {
        if (this.boundSelectedModel != null && typeof this.boundSelectedModel.removeStateChangedListener === "function") {
            this.boundSelectedModel.removeStateChangedListener(this.selectedModelListener);
        }

        this.boundSelectedModel = model || null;

        if (this.boundSelectedModel != null && typeof this.boundSelectedModel.addStateChangedListener === "function") {
            this.boundSelectedModel.addStateChangedListener(this.selectedModelListener);
        }
    }

    rebindSelectedModel(oldModel, newModel) {
        if (oldModel === this.boundSelectedModel || newModel !== this.boundSelectedModel) {
            this.bindSelectedModel(newModel);
        }
    }

    renderMenus(descriptors) {
        let menuBar = this.getMenuBar();
        if (menuBar == null) {
            return;
        }

        this.clearMenuBar();

        let tree = this.buildMenuTree(descriptors);
        let roots = Array.from(tree.children.values());
        let rendered = [];

        for (let i = 0; i < roots.length; i++) {
            let item = this.createRootMenuItem(roots[i]);
            if (item != null) {
                menuBar.add(item);
                rendered.push(item);
            }
        }

        this.renderedRootItems = rendered;
        this.stabilizeRootOrder();

        if (typeof menuBar.setVisible === "function") {
            menuBar.setVisible(rendered.length > 0);
        }
    }

    clearMenuBar() {
        let menuBar = this.getMenuBar();
        if (menuBar == null) {
            this.renderedRootItems = [];
            return;
        }

        for (let i = 0; i < this.renderedRootItems.length; i++) {
            let item = this.renderedRootItems[i];
            if (item != null && typeof item.getParent === "function" && item.getParent() === menuBar) {
                menuBar.removeComponent(item);
            }
        }

        this.renderedRootItems = [];

        if (typeof menuBar.setVisible === "function") {
            menuBar.setVisible(menuBar.getComponentCount() > 0);
        }
    }

    buildMenuTree(descriptors) {
        let root = createTreeNode(null);

        for (let i = 0; i < descriptors.length; i++) {
            let descriptor = descriptors[i];
            let path = this.resolveDescriptorPath(descriptor);
            if (path.length === 0) {
                continue;
            }

            let current = root;
            for (let j = 0; j < path.length; j++) {
                let segment = path[j];
                let next = current.children.get(segment) || null;
                if (next == null) {
                    next = createTreeNode(segment);
                    current.children.set(segment, next);
                }
                current = next;
            }

            current.descriptor = descriptor;
        }

        return root;
    }

    resolveDescriptorPath(descriptor) {
        let metaPath = descriptor != null && descriptor.meta != null && typeof descriptor.meta === "object"
            ? descriptor.meta.path
            : null;
        let segments = toPathSegments(metaPath);
        if (segments.length > 0) {
            return segments;
        }

        let label = descriptor != null ? normalizeNullableString(descriptor.label) : null;
        return label != null ? [label] : [];
    }

    createRootMenuItem(node) {
        if (node == null || node.children.size === 0) {
            return null;
        }

        let item = new MenuBarItem();
        item.setLabel(node.label);

        let menu = this.createPopupMenu(node);
        if (menu == null || menu.getComponentCount() === 0) {
            return null;
        }

        item.setMenu(menu);
        return item;
    }

    createPopupMenu(node) {
        let popup = new PopUpMenu();
        let children = Array.from(node.children.values());

        for (let i = 0; i < children.length; i++) {
            let item = this.createPopupMenuItem(children[i]);
            if (item != null) {
                popup.add(item);
            }
        }

        return popup.getComponentCount() > 0 ? popup : null;
    }

    createPopupMenuItem(node) {
        let item = new MenuItem();
        item.setLabel(node.label);

        if (node.children.size > 0) {
            let menu = this.createPopupMenu(node);
            if (menu == null) {
                return null;
            }
            item.setMenu(menu);
            return item;
        }

        if (node.descriptor == null) {
            return null;
        }

        let descriptor = node.descriptor;
        let labelInfo = this.resolveDescriptorLabelInfo(descriptor);
        let enabled = this.resolveDescriptorEnabled(descriptor);
        let handler = this.createActionHandler(descriptor);

        if (labelInfo != null) {
            item.setLabelInfo(labelInfo);
        }

        item.setActionCommand(descriptor.id);
        item.setEnable(enabled && handler != null);
        if (handler != null) {
            item.addActionListener({
                actionPerformed: handler
            });
        }
        return item;
    }

    resolveDescriptorLabelInfo(descriptor) {
        if (descriptor == null || descriptor.meta == null || typeof descriptor.meta !== "object") {
            return null;
        }

        return normalizeNullableString(descriptor.meta.labelInfo) || normalizeNullableString(descriptor.meta.shortcutLabel);
    }

    resolveDescriptorEnabled(descriptor) {
        let meta = descriptor != null && descriptor.meta != null && typeof descriptor.meta === "object"
            ? descriptor.meta
            : null;

        if (meta == null) {
            return true;
        }

        if (meta.disabled === true) {
            return false;
        }

        let enable = meta.enable;
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || enable == null || typeof enable !== "object") {
            return true;
        }

        let channel = normalizeNullableString(enable.channel);
        let actionName = normalizeNullableString(enable.actionName);
        if (channel == null || actionName == null) {
            return true;
        }

        return tabbedPane.routeActiveDocument(channel, actionName, cloneValue(enable.payload)) === true;
    }

    createActionHandler(descriptor) {
        let tabbedPane = this.getTabbedPane();
        let execute = descriptor != null && descriptor.meta != null && typeof descriptor.meta === "object"
            ? descriptor.meta.execute
            : null;

        if (tabbedPane == null || execute == null || typeof execute !== "object") {
            return null;
        }

        let channel = normalizeNullableString(execute.channel);
        let actionName = normalizeNullableString(execute.actionName);
        if (channel == null || actionName == null) {
            return null;
        }

        return function () {
            return tabbedPane.routeActiveDocument(channel, actionName, cloneValue(execute.payload));
        };
    }

    stabilizeRootOrder() {
        let menuBar = this.getMenuBar();
        if (menuBar == null || typeof menuBar.getComponents !== "function") {
            return;
        }

        let components = menuBar.getComponents();
        if (!Array.isArray(components) || components.length < 2) {
            return;
        }

        let selectedModel = typeof menuBar.getSelectedModel === "function"
            ? menuBar.getSelectedModel()
            : null;
        let selectedIndex = selectedModel != null && typeof selectedModel.getSelectedIndex === "function"
            ? selectedModel.getSelectedIndex()
            : -1;
        let selectedComponent = selectedIndex >= 0 && selectedIndex < components.length
            ? components[selectedIndex]
            : null;

        let indexed = components.map((component, index) => ({
            component: component,
            index: index,
            label: this.resolveRootLabel(component)
        }));
        let sorted = indexed.slice().sort((left, right) => this.compareRootOrder(left, right));

        let changed = false;
        for (let i = 0; i < indexed.length; i++) {
            if (indexed[i].component !== sorted[i].component) {
                changed = true;
                break;
            }
        }

        if (!changed) {
            return;
        }

        menuBar.components = sorted.map((entry) => entry.component);
        this.syncRootOrderDom(menuBar, menuBar.components);

        if (selectedModel == null || typeof selectedModel.setSelectedIndex !== "function") {
            return;
        }

        if (selectedComponent == null) {
            return;
        }

        let nextSelectedIndex = menuBar.components.indexOf(selectedComponent);
        if (nextSelectedIndex !== -1 && nextSelectedIndex !== selectedIndex) {
            selectedModel.setSelectedIndex(nextSelectedIndex);
        }
    }

    compareRootOrder(left, right) {
        let leftOrder = this.resolveKnownRootOrder(left.label);
        let rightOrder = this.resolveKnownRootOrder(right.label);

        if (leftOrder != null && rightOrder != null) {
            if (leftOrder !== rightOrder) {
                return leftOrder - rightOrder;
            }
            return left.index - right.index;
        }

        if (leftOrder != null) {
            return -1;
        }

        if (rightOrder != null) {
            return 1;
        }

        return left.index - right.index;
    }

    resolveKnownRootOrder(label) {
        return Object.prototype.hasOwnProperty.call(DEFAULT_MENU_ROOT_ORDERS, label)
            ? DEFAULT_MENU_ROOT_ORDERS[label]
            : null;
    }

    resolveRootLabel(component) {
        if (component == null || typeof component.getLabel !== "function") {
            return null;
        }

        return normalizeNullableString(component.getLabel());
    }

    syncRootOrderDom(menuBar, components) {
        if (menuBar == null || typeof menuBar.getHtml !== "function") {
            return;
        }

        let html = menuBar.getHtml();
        let container = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (container == null) {
            return;
        }

        for (let i = 0; i < components.length; i++) {
            let component = components[i];
            if (component == null || typeof component.getID !== "function") {
                continue;
            }

            let id = component.getID();
            let element = Array.from(container.children).find((child) => child.id === id) || null;
            if (element != null) {
                container.appendChild(element);
            }
        }
    }
}
