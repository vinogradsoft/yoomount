import Panel from "./Panel";
import Slot from "./Slot";
import PalettesUI from "./ui/PalettesUI";
import PropertyEvent from "./event/PropertyEvent";
import Plugin from "./Plugin";
import SingleSelectedModel from "./SingleSelectedModel";

export default class Palettes extends Panel {

    constructor(data = {position: 'right', sizeMode:'normal'}) {
        super(data);
    }

    init(data) {
        this.name = 'Palettes';
        this.setSelectedModel(new SingleSelectedModel());
        this.setUI(PalettesUI.createUi(this));
        this.setSizeMode(data.sizeMode);
        this.setPosition(data.position);
    }

    getAcceptMessageMap() {
        return {
            TOGGLE_PLUGIN_IN_PALETTES: this.togglePlugin,
            INITIAL_PLUGIN_IN_PALETTES: this.initialPlugin,
            REMOVE_PLUGIN_IN_PALETTES: this.removePlugin,
        };
    }

    getSendMessageMap() {
        return [

        ];
    }

    getName() {
        return this.name;
    }

    setName(name) {
        this.name = name;
    }

    getType() {
        return 'system';
    }

    togglePlugin(event) {
        let pluginName = event.meta.name;
        let slot = this.getComponentOf(pluginName);
        if (slot != null) {
            this.removeComponent(slot);
            let pluginContainer = slot.getPlugin();
            pluginContainer.setVisible(false);
            slot.setPlugin(null);
            pluginContainer.setPlugin(null);
            return;
        }
        let pluginStorage = this.bus.getPluginStorage();
        let plugin = pluginStorage.getPluginByName(pluginName);
        slot = new Slot();
        let pluginContainer = new Plugin();
        pluginContainer.setSender(this.bus.getSender());
        pluginContainer.setPlugin(plugin);
        pluginContainer.setVisible(true);
        slot.setPlugin(pluginContainer);
        slot.setPluginName(pluginName);
        this.add(slot);
    }

    initialPlugin(event) {
        let pluginName = event.meta.name;
        let pluginStorage = this.bus.getPluginStorage();
        let plugin = pluginStorage.getPluginByName(pluginName);

        let slot = new Slot();
        let pluginContainer = new Plugin();
        pluginContainer.setPlugin(plugin);
        slot.setPlugin(pluginContainer);
        slot.setPluginName(pluginName);
        this.add(slot);
    }

    removePlugin(event) {

    }

    add(slot) {
        if (slot instanceof Slot) {
            super.add(slot);
        }
    }

    getSizeMode() {
        return this.sizeMode;
    }

    setSelected(idx) {
        this.selectedModel.setSelectedIndex(idx);
    }

    selectSlotById(slotId) {
        if (typeof slotId !== "string" || slotId.length < 1) {
            return false;
        }

        let index = this.getIndexOf(slotId);
        if (index === -1) {
            return false;
        }

        this.setSelected(index);
        return true;
    }

    isSelected(idx) {
        return this.selectedModel.getSelectedIndex() === idx;
    }

    syncSelectionState() {
        let selectedModel = this.getSelectedModel();
        let selectedIndex = selectedModel != null && typeof selectedModel.getSelectedIndex === "function"
            ? selectedModel.getSelectedIndex()
            : -1;
        let slots = this.getSlots();

        for (let i = 0; i < slots.length; i++) {
            slots[i].setSelected(i === selectedIndex);
        }
    }

    getSlots() {
        return this.components.filter((component) => component instanceof Slot);
    }

    getComponentOf(pluginName) {
        let slots = this.getSlots();
        if (slots.length === 0) {
            return null;
        }

        for (let i = 0; i < slots.length; i++) {
            if (slots[i].getPluginName() === pluginName) {
                return slots[i];
            }
        }

        return null;
    }

    setPosition(position) {
        let changed = super.setPosition(position);
        if (!changed) {
            return false;
        }

        this.clearSelection();
        return true;
    }

    setSizeMode(sizeMode) {
        let oldValue = this.sizeMode;
        if (oldValue === sizeMode) {
            return false;
        }

        this.sizeMode = sizeMode;
        let event = new PropertyEvent(this, this.contextSupport.SIZE_MODE_CHANGED, oldValue, sizeMode);
        this.contextSupport.getSupport(this).executeEvent(event);
        this.clearSelection();
        return true;
    }

}
