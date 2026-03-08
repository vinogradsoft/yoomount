import Container from "./Container";
import ComponentRuntimePolicySupport from "./ComponentRuntimePolicySupport";
import MenuBarUI from "./ui/MenuBarUI";
import PropertyEvent from "./event/PropertyEvent";
import MenuBarItem from "./MenuBarItem";
import MenuMutationAssistant from "./menu/MenuMutationAssistant";
import InsertMenuMutation from "./menu/InsertMenuMutation";
import RemoveMenuMutation from "./menu/RemoveMenuMutation";
import UpdateMenuMutation from "./menu/UpdateMenuMutation";
import FreeCommandCommunicator from "./FreeCommandCommunicator";
import SingleSelectedModel from "./SingleSelectedModel";
import ToggleComponentCommunicator from "./ToggleComponentСommunicator";

export default class MenuBar extends Container {

    constructor() {
        super();
        this.init();
    }

    init() {
        this.bus;
        this.menuMutationAssistant = new MenuMutationAssistant();
        this.selectedModel = new SingleSelectedModel();
        this.handler = new Handler(this);
        this.menuHandler = new MenuHandler(this);
        this.runtimePolicy = new ComponentRuntimePolicySupport(this, {
            markerBase: "MENU_BAR_RUNTIME"
        });
        this.menuMutationAssistant.addListener(this.menuHandler);
        this.setUI(MenuBarUI.createUi(this));
    }

    getDescription() {
        return 'MenuBar описание гайд в HTML';
    }

    getSender() {
        return super.getSender();
    }

    setSender(sender) {
        let oldValue = this.getSender();
        super.setSender(sender);
        let event = new PropertyEvent(this, 'SENDER_CHANGED', oldValue, sender);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getAcceptMessageMap() {
        return {
            CREATE_MENU_ITEMS: this.createMenuItemFromPaths,
            UPDATE_MENU_ITEMS: this.updateMenuItemFromPaths,
            REMOVE_MENU_ITEMS: this.removeMenuItemFromPaths
        };
    }

    getSendMessageMap() {
        return [
            'MENU_ITEM_CREATED',
            'MENU_ITEM_UPDATED',
            'MENU_ITEM_REMOVED'
        ];
    }

    getName() {
        return 'MenuBar';
    }

    getType() {
        return 'system';
    }

    createMenuItemFromPaths(event) {
        let meta = event.meta.menus;
        let name = event.meta.name;
        let initial = event.meta.initial;
        let max = meta.length;

        this.menuMutationAssistant.setStrategy(new InsertMenuMutation());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            execParams.initial = initial;
            execParams.name = name;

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

        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.isSelected !== "function" || !selectedModel.isSelected()) {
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

    setSelectedModel(selectedModel) {
        let oldValue = this.selectedModel;
        if (oldValue === selectedModel) {
            return false;
        }
        this.selectedModel = selectedModel;
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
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
        let name = propertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
                this.oldSelected = typeof newModel.isSelected === "function"
                    ? newModel.isSelected()
                    : false;
            }
        } else if (name === 'SENDER_CHANGED') {
            let sender = propertyEvent.getNewValue();
            this.component.menuHandler.setSender(sender);
        }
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
        this.freeCommandCommunicator = new FreeCommandCommunicator();
        this.toggleComponentCommunicator = new ToggleComponentCommunicator();
    }

    setSender(sender) {
        this.freeCommandCommunicator.sender = sender;
        this.toggleComponentCommunicator.sender = sender;
    }

    menuItemCreated(event) {
        let menuItem = event.getValue();
        let assistant = event.getSource();
        let params = assistant.getExecutionParams();

        if (Reflect.has(params, 'command')) {
            let command = params.command;
            menuItem.setActionCommand(command.message);
            menuItem.addActionListener(this);

            this.commandStorage.set(command.message, {data: command.data, communicator: this.freeCommandCommunicator});
        } else {
            let initial = params.initial;
            let command = this.createActionCommand();
            menuItem.setActionCommand(command);
            menuItem.addActionListener(this);

            this.commandStorage.set(command, {
                data: {
                    name: params.name,
                    initial: initial
                }, communicator: this.toggleComponentCommunicator
            });
        }
    }

    menuItemUpdated(event) {

    }

    menuItemRemoved(event) {

    }

    actionPerformed(event) {
        let command = event.getActionCommand();
        let bunchOfInformation = this.commandStorage.get(command);
        let data = bunchOfInformation.data;
        let communicator = bunchOfInformation.communicator;
        communicator.communication(command, data);
    }

    createActionCommand() {
        return btoa(Math.random()).substring(0, 12);
    }
}
