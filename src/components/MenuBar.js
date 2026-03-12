import Container from "./Container";
import MenuBarUI from "./ui/MenuBarUI";
import MenuBarItem from "./MenuBarItem";
import MenuMutationAssistant from "./menu/MenuMutationAssistant";
import InsertMenuMutation from "./menu/InsertMenuMutation";
import RemoveMenuMutation from "./menu/RemoveMenuMutation";
import UpdateMenuMutation from "./menu/UpdateMenuMutation";
import SingleSelectedModel from "./SingleSelectedModel";

export default class MenuBar extends Container {

    constructor() {
        super();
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

    getName() {
        return 'MenuBar';
    }

    getType() {
        return 'system';
    }

    createMenuItemFromPaths(event) {
        let meta = event.meta.menus;
        let pluginId = event.meta.pluginId;
        let placementArea = event.meta.placementArea;
        let max = meta.length;

        this.menuMutationAssistant.setStrategy(new InsertMenuMutation());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            execParams.placementArea = placementArea;
            execParams.pluginId = pluginId;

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
    }

    removeMenuItemFromPaths(event) {
        let meta = event.meta.menus;
        let max = meta.length;

        this.menuMutationAssistant.setStrategy(new RemoveMenuMutation());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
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
        }
        this.menuMutationAssistant.setStrategy(null);
    }

    updateMenuItemFromPaths(event) {
        let meta = event.meta.menus;
        let max = meta.length;

        this.menuMutationAssistant.setStrategy(new UpdateMenuMutation());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            this.menuMutationAssistant.setExecutionParams(execParams);
            let item = this.menuMutationAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
                this.menuMutationAssistant.external(menubarItem);
            }
        }

        this.menuMutationAssistant.setStrategy(null);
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

        if (Reflect.has(params, 'command')) {
            let command = params.command;
            let actionCommand = this.createActionCommand();
            menuItem.setActionCommand(actionCommand);
            menuItem.addActionListener(this);

            this.commandStorage.set(actionCommand, {
                type: "free-command",
                pluginId: typeof params.pluginId === "string" ? params.pluginId : null,
                command: command
            });
        } else {
            let pluginId = params.pluginId;
            let placementArea = params.placementArea;
            if (typeof pluginId !== "string" || pluginId.length < 1
                || typeof placementArea !== "string" || placementArea.length < 1) {
                return;
            }

            let command = this.createActionCommand();
            menuItem.setActionCommand(command);
            menuItem.addActionListener(this);

            this.commandStorage.set(command, {
                type: "plugin-placement",
                pluginId: pluginId,
                placementArea: placementArea
            });
        }
    }

    menuItemUpdated(event) {

    }

    menuItemRemoved(event) {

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
}
