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
        let evt = new PropertyEvent(this, 'ASSISTANT_CHANGED', oldValue, assistant);
        this.contextSupport.getSupport(this).executEvent(evt);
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
        let evt = new PropertyEvent(this, 'SENDER_CHANGED', oldValue, sender);
        this.contextSupport.getSupport(this).executEvent(evt);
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

    createMenuItemFromPaths(e) {
        let meta = e.meta.menus;
        let name = e.meta.name;
        let initial = e.meta.initial;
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
                newMenubarItem.visit(this.menuBarAssistant);
                this.add(newMenubarItem);
            }
        }
        this.menuBarAssistant.setStrategy(null);
    }

    removeMenuItemFromPaths(e) {
        let meta = e.meta.menus;
        let max = meta.length;

        this.menuBarAssistant.setStrategy(new DeleteStrategy());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            this.menuBarAssistant.setExecutionParams(execParams);
            let item = this.menuBarAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
                menubarItem.visit(this.menuBarAssistant);
                let menu = menubarItem.getMenu();
                if (menu == null) {
                    this.removeComponent(menubarItem);
                }
            }
        }
        this.menuBarAssistant.setStrategy(null);
    }

    updateMenuItemFromPaths(e) {
        let meta = e.meta.menus;
        let max = meta.length;

        this.menuBarAssistant.setStrategy(new UpdateStrategy());

        for (let i = 0; i < max; i++) {
            let execParams = meta[i];
            this.menuBarAssistant.setExecutionParams(execParams);
            let item = this.menuBarAssistant.nextMenuItem();
            let menubarItem = this.getComponentOf(item);

            if (menubarItem != null) {
                menubarItem.visit(this.menuBarAssistant);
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
        let evt = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executEvent(evt);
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

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChengeListener(this);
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
            this.comp.menuHandler.setSender(sender);
        }
        this.comp.transform(this.comp);
    }

    stateChanged(e) {
        this.comp.transform(this.comp);

        let selectedModel = e.getSource();
        let selected = selectedModel.isSelected();
        if (this.oldSelected === selected) {
            return;
        }
        this.oldSelected = selected;
        let ui = this.comp.getUI();

        ui.switchEventHandler(selected, this.comp);
    }

}

class MenuHandler {

    constructor(comp) {
        this.comp = comp;
        this.commandStorage = new Map();
        this.freeCommandCommunicator = new FreeCommandCommunicator();
        this.toggleComponentCommunicator = new ToggleComponentCommunicator();
    }

    setSender(sender) {
        this.freeCommandCommunicator.sender = sender;
        this.toggleComponentCommunicator.sender = sender;
    }

    menuItemCreated(evt) {
        let menuItem = evt.getValue();
        let assistant = evt.getSource();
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

    menuItemUpdated(evt) {

    }

    menuItemRemoved(evt) {

    }

    actionPerformed(evt) {
        let command = evt.getActionCommand();
        let bunchOfInformation = this.commandStorage.get(command);
        let data = bunchOfInformation.data;
        let communicator = bunchOfInformation.communicator;
        communicator.communication(command, data);
    }

    createActionCommand() {
        return btoa(Math.random()).substring(0, 12);
    }
}

