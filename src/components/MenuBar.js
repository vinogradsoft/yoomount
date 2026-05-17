import Container from "./Container";
import MenuBarUI from "./ui/MenuBarUI";
import MenuBarItem from "./MenuBarItem";
import MenuMutationAssistant from "./menu/MenuMutationAssistant";
import InsertMenuMutation from "./menu/InsertMenuMutation";
import RemoveMenuMutation from "./menu/RemoveMenuMutation";
import UpdateMenuMutation from "./menu/UpdateMenuMutation";
import SingleSelectedModel from "./SingleSelectedModel";
import {
    assertHostedPluginRefIdentityConsistent,
    normalizeHostedPluginRef
} from "./HostedPluginReference";

export default class MenuBar extends Container {

    constructor() {
        super();
        this.name = 'MenuBar';
        this.init();
    }

    init() {
        this.bus;
        this.menuMutationAssistant = new MenuMutationAssistant();
        this.selectedModel = new SingleSelectedModel();
        this.commandExecutor = null;
        this.handler = new Handler(this);
        this.menuHandler = new MenuHandler(this);
        this.menuMutationAssistant.addListener(this.menuHandler);
        this.setUI(MenuBarUI.createUi(this));
    }

    getDescription() {
        return 'MenuBar описание гайд в HTML';
    }

    getType() {
        return 'system';
    }

    createMenuItems(input = {}) {
        let source = input != null && typeof input === "object" ? input : {};
        assertHostedPluginRefIdentityConsistent(source, "Menu runtime target identity fields must agree");
        let menus = Array.isArray(source.menus) ? source.menus : [];
        let pluginId = source.pluginId;
        let instanceId = source.instanceId;
        let sourceTarget = normalizeHostedPluginRef(source.target != null
            ? source.target
            : {
                pluginId: pluginId,
                instanceId: instanceId
            });
        let placementArea = source.placementArea;
        let max = menus.length;

        for (let i = 0; i < max; i++) {
            assertHostedPluginRefIdentityConsistent(menus[i], "Menu runtime target identity fields must agree");
        }

        this.menuMutationAssistant.setStrategy(new InsertMenuMutation());

        for (let i = 0; i < max; i++) {
            let execParams = Object.assign({}, menus[i]);
            let entryTarget = normalizeHostedPluginRef(execParams.target != null
                ? execParams.target
                : {
                    pluginId: execParams.pluginId,
                    instanceId: execParams.instanceId
                }) || sourceTarget;
            if (entryTarget != null && execParams.target == null) {
                execParams.target = entryTarget;
            }
            if ((typeof execParams.placementArea !== "string" || execParams.placementArea.length < 1)
                && typeof placementArea === "string") {
                execParams.placementArea = placementArea;
            }
            if ((typeof execParams.pluginId !== "string" || execParams.pluginId.length < 1)
                && entryTarget != null
                && typeof entryTarget.pluginId === "string") {
                execParams.pluginId = entryTarget.pluginId;
            }
            if ((typeof execParams.instanceId !== "string" || execParams.instanceId.length < 1)
                && entryTarget != null
                && typeof entryTarget.instanceId === "string") {
                execParams.instanceId = entryTarget.instanceId;
            }

            this.menuMutationAssistant.setExecutionParams(execParams);
            let item = this.menuMutationAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
                menubarItem.visit(this.menuMutationAssistant);
            } else {
                let newMenubarItem = new MenuBarItem();
                newMenubarItem.setLabel(item);
                this.menuMutationAssistant.external(newMenubarItem);
                this.add(newMenubarItem);
            }
        }
        this.menuMutationAssistant.setStrategy(null);
        return true;
    }

    removeMenuItems(input = {}) {
        let source = input != null && typeof input === "object" ? input : {};
        let menus = Array.isArray(source.menus) ? source.menus : [];
        let max = menus.length;

        this.menuMutationAssistant.setStrategy(new RemoveMenuMutation());

        for (let i = 0; i < max; i++) {
            let execParams = Object.assign({}, menus[i]);
            let removedItems = this.collectBoundMenuItemsForPath(execParams != null ? execParams.path : null);
            this.menuMutationAssistant.setExecutionParams(execParams);
            let item = this.menuMutationAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
                this.menuMutationAssistant.external(menubarItem);
                let menu = menubarItem.getMenu();
                if (menu == null) {
                    this.removeComponent(menubarItem);
                }
            }

            for (let j = 0; j < removedItems.length; j++) {
                this.menuHandler.unbindMenuItem(removedItems[j]);
            }
        }
        this.menuMutationAssistant.setStrategy(null);
        return true;
    }

    updateMenuItems(input = {}) {
        let source = input != null && typeof input === "object" ? input : {};
        let menus = Array.isArray(source.menus) ? source.menus : [];
        let max = menus.length;

        this.menuMutationAssistant.setStrategy(new UpdateMenuMutation());

        for (let i = 0; i < max; i++) {
            let execParams = Object.assign({}, menus[i]);
            this.menuMutationAssistant.setExecutionParams(execParams);
            let item = this.menuMutationAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
                this.menuMutationAssistant.external(menubarItem);
            }
        }

        this.menuMutationAssistant.setStrategy(null);
        return true;
    }

    setCommandExecutor(commandExecutor = null) {
        this.commandExecutor = commandExecutor != null && typeof commandExecutor.executeMenuCommand === "function"
            ? commandExecutor
            : null;
        return this.commandExecutor;
    }

    getCommandExecutor() {
        return this.commandExecutor;
    }

    executeMenuCommand(commandSpec = null) {
        let commandExecutor = this.getCommandExecutor();
        if (commandExecutor == null) {
            return false;
        }

        return commandExecutor.executeMenuCommand(commandSpec);
    }

    setSelected(idx) {
        this.selectedModel.setSelectedIndex(idx);
    }

    clearSelection() {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.clearSelection !== "function") {
            return false;
        }

        selectedModel.clearSelection();
        return true;
    }

    hasSelection() {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.isSelected !== "function") {
            return false;
        }

        return selectedModel.isSelected();
    }

    isSelected(idx) {
        return this.selectedModel.getSelectedIndex() === idx;
    }

    toggleItemSelectionById(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return false;
        }

        let index = this.getIndexOf(itemId);
        if (index === -1) {
            return false;
        }

        if (this.isSelected(index)) {
            return this.clearSelection();
        }

        this.setSelected(index);
        return true;
    }

    hoverItemById(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return false;
        }

        if (!this.hasSelection()) {
            return false;
        }

        let index = this.getIndexOf(itemId);
        if (index === -1 || this.isSelected(index)) {
            return false;
        }

        this.setSelected(index);
        return true;
    }

    getMenuBarItems() {
        return this.components.filter((component) => component instanceof MenuBarItem);
    }

    syncSelectionState() {
        let selectedModel = this.getSelectedModel();
        let selectedIndex = selectedModel != null && typeof selectedModel.getSelectedIndex === "function"
            ? selectedModel.getSelectedIndex()
            : -1;
        let items = this.getMenuBarItems();

        for (let i = 0; i < items.length; i++) {
            items[i].setSelected(i === selectedIndex);
        }
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    getComponentOf(label) {
        let items = this.getMenuBarItems();
        if (items.length === 0) {
            return null;
        }

        for (let i = 0; i < items.length; i++) {
            if (items[i].getLabel() === label) {
                return items[i];
            }
        }

        return null;
    }

    getComponentByPath(path) {
        let parts = typeof path === "string" && path.length > 0
            ? path.split("/")
            : [];
        if (parts.length === 0) {
            return null;
        }

        let current = this.getComponentOf(parts[0]);
        for (let i = 1; i < parts.length; i++) {
            let menu = current != null && typeof current.getMenu === "function"
                ? current.getMenu()
                : null;
            current = menu != null && typeof menu.getComponentOf === "function"
                ? menu.getComponentOf(parts[i])
                : null;
        }

        return current;
    }

    collectBoundMenuItemsForPath(path) {
        let root = this.getComponentByPath(path);
        let output = [];
        this.collectBoundMenuItems(root, output);
        return output;
    }

    collectBoundMenuItems(component, output = []) {
        if (component == null) {
            return output;
        }

        let actionCommand = typeof component.getActionCommand === "function"
            ? component.getActionCommand()
            : null;
        if (typeof actionCommand === "string" && actionCommand.length > 0) {
            output.push(component);
        }

        let menu = typeof component.getMenu === "function"
            ? component.getMenu()
            : null;
        let children = menu != null && typeof menu.getComponents === "function"
            ? menu.getComponents()
            : [];

        for (let i = 0; i < children.length; i++) {
            this.collectBoundMenuItems(children[i], output);
        }

        return output;
    }
}

class Handler {

    constructor(component) {
        this.component = component;
        this.oldSelected = false;
        this.component.addPropertyChangeListener(this);

        let selectedModel = this.component.getSelectedModel();
        if (selectedModel != null && typeof selectedModel.addStateChangedListener === "function") {
            selectedModel.addStateChangedListener(this);
            if (typeof selectedModel.isSelected === "function") {
                this.oldSelected = selectedModel.isSelected();
            }
        }
    }

    firePropertyChange(propertyEvent) {
        this.component.syncSelectionState();
        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }
    }

    stateChanged(event) {
        this.component.syncSelectionState();
        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }

        let selectedModel = event.getSource();
        let selected = selectedModel.isSelected();
        if (this.oldSelected === selected) {
            return;
        }
        this.oldSelected = selected;
        if (this.component.getUI() != null) {
            this.component.getUI().switchEventHandler(selected, this.component);
        }
    }

}

class MenuHandler {

    constructor(component) {
        this.component = component;
        this.commandStorage = new Map();
    }

    menuItemCreated(event) {
        let menuItem = event.getValue();
        let assistant = event.getSource();
        let params = assistant.getExecutionParams();
        let commandSpec = this.createCommandSpec(params);

        if (commandSpec == null) {
            return;
        }

        this.bindMenuItem(menuItem, commandSpec);
    }

    menuItemRemoved(event) {
        let menuItem = event.getValue();
        this.unbindMenuItem(menuItem);
    }

    actionPerformed(event) {
        let command = event.getActionCommand();
        let commandSpec = this.commandStorage.get(command);
        if (commandSpec == null) {
            return;
        }

        this.component.executeMenuCommand(commandSpec);
    }

    createActionCommand() {
        return btoa(Math.random()).substring(0, 12);
    }

    createCommandSpec(params) {
        assertHostedPluginRefIdentityConsistent(params, "Menu runtime target identity fields must agree");
        if (params != null && Reflect.has(params, 'command')) {
            let target = normalizeHostedPluginRef(params.target != null
                ? params.target
                : {
                    pluginId: params.pluginId,
                    instanceId: params.instanceId
                });
            return {
                type: "free-command",
                target: target,
                command: params.command
            };
        }

        let pluginId = params != null ? params.pluginId : null;
        let placementArea = params != null ? params.placementArea : null;
        let target = normalizeHostedPluginRef(params != null && params.target != null
            ? params.target
            : {
                pluginId: pluginId,
                instanceId: params != null ? params.instanceId : null
            });
        if (target == null || typeof placementArea !== "string" || placementArea.length < 1) {
            return null;
        }

        return {
            type: "plugin-placement",
            target: target,
            placementArea: placementArea
        };
    }

    bindMenuItem(menuItem, commandSpec) {
        if (menuItem == null || commandSpec == null) {
            return false;
        }

        this.unbindMenuItem(menuItem);

        let actionCommand = this.createActionCommand();
        menuItem.setActionCommand(actionCommand);
        menuItem.addActionListener(this);
        this.commandStorage.set(actionCommand, commandSpec);
        return true;
    }

    unbindMenuItem(menuItem) {
        if (menuItem == null) {
            return false;
        }

        let actionCommand = typeof menuItem.getActionCommand === "function"
            ? menuItem.getActionCommand()
            : null;
        if (typeof actionCommand === "string" && actionCommand.length > 0) {
            this.commandStorage.delete(actionCommand);
        }

        if (typeof menuItem.removeActionListener === "function") {
            menuItem.removeActionListener(this);
        }
        if (typeof menuItem.setActionCommand === "function") {
            menuItem.setActionCommand(null);
        }
        return true;
    }
}
