import Panel from "./Panel";
import Slot from "./Slot";
import PalettesUI from "./ui/PalettesUI";
import PropertyEvent from "./event/PropertyEvent";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import SingleSelectedModel from "./SingleSelectedModel";

export default class Palettes extends Panel {

    constructor(data = {position: 'right', sizeMode:'normal'}) {
        super(data);
    }

    init(data) {
        this.name = 'Palettes';
        this.pluginEmbedding = new PluginEmbeddingSupport(this);
        this.setSelectedModel(new SingleSelectedModel());
        this.setUI(PalettesUI.createUi(this));
        this.setSizeMode(data.sizeMode);
        this.setPosition(data.position);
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

    getPluginEmbedding() {
        return this.pluginEmbedding;
    }

    getHostedPluginRuntimeProfile() {
        return "panel-docked";
    }

    applySlotPresentation(slot, pluginId) {
        if (!(slot instanceof Slot)) {
            return false;
        }

        slot.setPluginName(pluginId);
        let pluginEmbedding = this.getPluginEmbedding();
        let presentation = pluginEmbedding != null && typeof pluginEmbedding.getPresentation === "function"
            ? pluginEmbedding.getPresentation(pluginId)
            : null;

        slot.setLabel(presentation != null && typeof presentation.title === "string"
            ? presentation.title
            : pluginId);
        slot.setIcon(presentation != null ? presentation.icon : null);
        return true;
    }

    bindSlotPlugin(slot, pluginId, {activateDeferred = true} = {}) {
        if (!(slot instanceof Slot)) {
            return false;
        }

        this.applySlotPresentation(slot, pluginId);

        let pluginEmbedding = this.getPluginEmbedding();
        let binding = pluginEmbedding != null && typeof pluginEmbedding.bindPlugin === "function"
            ? pluginEmbedding.bindPlugin(pluginId, {
                activateDeferred: activateDeferred,
                currentContainer: slot.getPlugin()
            })
            : null;
        if (binding == null || binding.bound !== true) {
            slot.setPlugin(null);
            return false;
        }

        slot.setPlugin(binding.container);
        return true;
    }

    togglePluginById(pluginId) {
        if (typeof pluginId !== "string" || pluginId.length < 1) {
            return false;
        }

        let slot = this.getComponentOf(pluginId);
        if (slot != null) {
            this.removeComponent(slot);
            let pluginEmbedding = this.getPluginEmbedding();
            pluginEmbedding.clearPluginContainer(slot.getPlugin());
            slot.setPlugin(null);
            return true;
        }
        slot = new Slot();
        this.bindSlotPlugin(slot, pluginId, {activateDeferred: true});
        this.add(slot);
        return true;
    }

    handlePluginRegistered(pluginId) {
        let slot = this.getComponentOf(pluginId);
        if (slot == null || slot.getPlugin() != null) {
            return false;
        }

        return this.bindSlotPlugin(slot, pluginId, {activateDeferred: false});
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

    getComponentOf(pluginId) {
        let slots = this.getSlots();
        if (slots.length === 0) {
            return null;
        }

        for (let i = 0; i < slots.length; i++) {
            if (slots[i].getPluginName() === pluginId) {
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
