import Panel from "./Panel";
import Slot from "./Slot";
import PalettesUI from "./ui/PalettesUI";
import PropertyEvent from "./event/PropertyEvent";
import Plugin from "./Plugin";

export default class Palettes extends Panel {

    constructor(data = {position: 'right', sizeMode:'normal'}) {
        super(data);
    }

    init(data) {
        this.name = 'Palettes';
        this.position = data.position;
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

    setSizeMode(sizeMode) {
        let oldValue = this.sizeMode;
        this.sizeMode = sizeMode;
        let event = new PropertyEvent(this, this.contextSupport.SIZE_MODE_CHANGED, oldValue, sizeMode);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSizeMode() {
        return this.sizeMode;
    }

    setSelected(idx) {
        this.selectedModel.setSelectedIndex(idx);
    }

    isSelected(idx) {
        return this.selectedModel.getSelectedIndex() === idx;
    }

    getComponentOf(pluginName) {
        if (this.components.length === 0) {
            return null;
        }

        let idx = this.components.findIndex(function (currentValue) {
            if (!currentValue instanceof Slot) {
                return false;
            }
            return currentValue.getPluginName() === pluginName;
        });

        return this.getComponentAt(idx);
    }

}

