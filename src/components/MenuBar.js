import Container from "./Container";
import MenuBarUI from "./ui/MenuBarUI";
import PropertyEvent from "./event/PropertyEvent";
import MenuBarItem from "./MenuBarItem";
import InsertStrategy from "../bootstrap/InsertStrategy";
import DeleteStrategy from "../bootstrap/DeleteStrategy";
import UpdateStrategy from "../bootstrap/UpdateStrategy";
import FreeCommandCommunicator from "./FreeCommandCommunicator";
import ToggleComponentCommunicator from "./ToggleComponentСommunicator";

export default class MenuBar extends Container {

    constructor() {
        super();
        this.init();
    }

    init() {
        this.bus;
        this.menuBarAssistant;
        this.sender;
        this.stateSubscribe = false;
        this.stateAccept = false;
        this.handler = new Handler(this);
        this.menuHandler = new MenuHandler(this);
        this.setUI(MenuBarUI.createUi(this));
    }

    setMenuBarAssistant(assistant) {
        let oldValue = this.menuBarAssistant;
        this.menuBarAssistant = assistant;
        if (oldValue != null) {
            oldValue.removeFactoryListener(this.menuHandler);
        }
        this.menuBarAssistant.addFactoryListener(this.menuHandler);
        let event = new PropertyEvent(this, 'ASSISTANT_CHANGED', oldValue, assistant);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getMenuBarAssistant() {
        return this.menuBarAssistant;
    }

    getDescription() {
        return 'MenuBar описание гайд в HTML';
    }

    getSender() {
        return this.sender;
    }

    setSender(sender) {
        let oldValue = this.sender;
        this.sender = sender;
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
            'MENU_ITEM_CRETED',//TODO: переименовать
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

    setStateAccept(state) {
        this.stateAccept = state;
    }

    setStateSubscribe(state) {
        this.stateSubscribe = state;
    }

    getStateAccept() {
        return this.stateAccept;
    }

    getStateSubscribe() {
        return this.stateSubscribe;
    }

    createMenuItemFromPaths(event) {
        let meta = event.meta.menus;
        let name = event.meta.name;
        let initial = event.meta.initial;
        let max = meta.length;

        this.menuBarAssistant.setStrategy(new InsertStrategy());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            execParams.initial = initial;
            execParams.name = name;

            this.menuBarAssistant.setExecutionParams(execParams);
            let item = this.menuBarAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
                menubarItem.visit(this.menuBarAssistant);
            } else {
                let newMenubarItem = new MenuBarItem();
                newMenubarItem.setLabel(item);
               // newMenubarItem.visit(this.menuBarAssistant);
                this.menuBarAssistant.external(newMenubarItem)
                this.add(newMenubarItem);
            }
        }
        this.menuBarAssistant.setStrategy(null);
    }

    removeMenuItemFromPaths(event) {
        let meta = event.meta.menus;
        let max = meta.length;

        this.menuBarAssistant.setStrategy(new DeleteStrategy());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            this.menuBarAssistant.setExecutionParams(execParams);
            let item = this.menuBarAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
             //   menubarItem.visit(this.menuBarAssistant);
                this.menuBarAssistant.external(menubarItem)
                let menu = menubarItem.getMenu();
                if (menu == null) {
                    this.removeComponent(menubarItem);
                }
            }
        }
        this.menuBarAssistant.setStrategy(null);
    }

    updateMenuItemFromPaths(event) {
        let meta = event.meta.menus;
        let max = meta.length;

        this.menuBarAssistant.setStrategy(new UpdateStrategy());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            this.menuBarAssistant.setExecutionParams(execParams);
            let item = this.menuBarAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
               // menubarItem.visit(this.menuBarAssistant);
                this.menuBarAssistant.external(menubarItem);
            }
        }

        this.menuBarAssistant.setStrategy(null);
    }

    setSelected(idx) {
        this.selectedModel.setSelectedIndex(idx);
    }

    isSelected(idx) {
        return this.selectedModel.getSelectedIndex() === idx;
    }

    setSelectedModel(selectedModel) {
        let oldValue = this.selectedModel;
        this.selectedModel = selectedModel;
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    getComponentOf(label) {
        if (this.components.length === 0) {
            return null;
        }

        let idx = this.components.findIndex(function (currentValue) {
            if (!currentValue instanceof MenuBarItem) {
                return false;
            }
            return currentValue.getLabel() === label;
        });

        return this.getComponentAt(idx);
    }
}

class Handler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
            this.oldSelected = newModel.isSelected();
        } else if (name === 'SENDER_CHANGED') {
            let sender = propertyEvent.getNewValue();
            this.component.menuHandler.setSender(sender);
        }
        this.component.transform(this.component);
    }

    stateChanged(event) {
        this.component.transform(this.component);

        let selectedModel = event.getSource();
        let selected = selectedModel.isSelected();
        if (this.oldSelected === selected) {
            return;
        }
        this.oldSelected = selected;
        this.component.getUI().switchEventHandler(selected, this.component);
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

