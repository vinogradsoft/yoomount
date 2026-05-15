import Panel from "./Panel";
import Slot from "./Slot";
import PalettesUI from "./ui/PalettesUI";
import PropertyEvent from "./event/PropertyEvent";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import SingleSelectedModel from "./SingleSelectedModel";
import {
    isSameHostedPluginRef,
    normalizeHostedPluginRef,
    resolveHostedPluginLabel
} from "./HostedPluginReference";

export default class Palettes extends Panel {

    constructor(data = {position: 'right', sizeMode: 'normal'}) {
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

    getType() {
        return 'system';
    }

    getPluginEmbedding() {
        return this.pluginEmbedding;
    }

    getHostedPluginRuntimeProfile() {
        return "panel-docked";
    }

    applySlotPresentation(slot, pluginRef) {
        if (!(slot instanceof Slot)) {
            return false;
        }

        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return false;
        }

        slot.setPluginRef(target);
        let pluginEmbedding = this.getPluginEmbedding();
        let presentation = pluginEmbedding != null && typeof pluginEmbedding.getPresentation === "function"
            ? pluginEmbedding.getPresentation(target)
            : null;

        slot.setLabel(presentation != null && typeof presentation.title === "string"
            ? presentation.title
            : resolveHostedPluginLabel(target));
        slot.setIcon(presentation != null ? presentation.icon : null);
        return true;
    }

    bindSlotPlugin(slot, pluginRef, {activateDeferred = true} = {}) {
        if (!(slot instanceof Slot)) {
            return false;
        }

        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return false;
        }

        this.applySlotPresentation(slot, target);

        let pluginEmbedding = this.getPluginEmbedding();
        let binding = pluginEmbedding != null && typeof pluginEmbedding.bindPlugin === "function"
            ? pluginEmbedding.bindPlugin(target, {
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

    togglePlugin(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return false;
        }

        let slot = this.getSlotByPluginRef(target);
        if (slot != null) {
            this.removeComponent(slot);
            let pluginEmbedding = this.getPluginEmbedding();
            pluginEmbedding.clearPluginContainer(slot.getPlugin());
            slot.setPlugin(null);
            this.transform(this);
            return true;
        }
        slot = new Slot();
        this.bindSlotPlugin(slot, target, {activateDeferred: true});
        this.add(slot);
        return true;
    }

    handlePluginRegistered(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return false;
        }

        let slot = this.getSlotByPluginRef(target);
        if (slot == null || slot.getPlugin() != null) {
            return false;
        }

        return this.bindSlotPlugin(slot, target, {activateDeferred: false});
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

    toggleSlotSelectionById(slotId) {
        if (typeof slotId !== "string" || slotId.length < 1) {
            return false;
        }

        let index = this.getSlotIndexById(slotId);
        if (index === -1) {
            return false;
        }

        if (this.isSelected(index)) {
            return this.clearSelection();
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

    getSlot(index) {
        let slots = this.getSlots();
        if (!Number.isInteger(index) || index < 0 || index >= slots.length) {
            return null;
        }

        return slots[index];
    }

    getSlotIndexById(slotId) {
        if (typeof slotId !== "string" || slotId.length < 1) {
            return -1;
        }

        let slots = this.getSlots();
        return slots.findIndex((slot) => slot.getId() === slotId);
    }

    getSlotById(slotId) {
        let slot = this.getComponent(slotId);
        return slot instanceof Slot ? slot : null;
    }

    getSelectedSlotId() {
        let selectedModel = this.getSelectedModel();
        let selectedIndex = selectedModel != null && typeof selectedModel.getSelectedIndex === "function"
            ? selectedModel.getSelectedIndex()
            : -1;
        let slot = this.getSlot(selectedIndex);
        return slot != null ? slot.getId() : null;
    }

    moveSlotById(sourceSlotId, targetSlotId, position = "before") {
        let sourceIndex = this.getSlotIndexById(sourceSlotId);
        let targetIndex = this.getSlotIndexById(targetSlotId);
        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
            return false;
        }

        let normalizedPosition = position === "after" ? "after" : "before";
        let destinationIndex = normalizedPosition === "after" ? targetIndex + 1 : targetIndex;
        if (sourceIndex < destinationIndex) {
            destinationIndex -= 1;
        }

        return this._moveSlotToIndex(sourceIndex, destinationIndex);
    }

    moveSlotToIndex(slotId, index) {
        let sourceIndex = this.getSlotIndexById(slotId);
        if (sourceIndex === -1 || !Number.isInteger(index)) {
            return false;
        }

        let slots = this.getSlots();
        if (index < 0 || index >= slots.length) {
            return false;
        }

        return this._moveSlotToIndex(sourceIndex, index);
    }

    getSlotByPluginRef(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return null;
        }

        let slots = this.getSlots();
        if (slots.length === 0) {
            return null;
        }

        for (let i = 0; i < slots.length; i++) {
            if (isSameHostedPluginRef(slots[i].getPluginRef(), target)) {
                return slots[i];
            }
        }

        return null;
    }

    _moveSlotToIndex(fromIndex, toIndex) {
        if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) {
            return false;
        }

        let slots = this.getSlots();
        if (fromIndex < 0 || fromIndex >= slots.length || toIndex < 0 || toIndex >= slots.length) {
            return false;
        }

        if (fromIndex === toIndex) {
            return true;
        }

        let selectedSlotId = this.getSelectedSlotId();
        let moved = slots.splice(fromIndex, 1)[0];
        slots.splice(toIndex, 0, moved);

        let nonSlots = this.components.filter((component) => !(component instanceof Slot));
        this.components = slots.concat(nonSlots);

        if (selectedSlotId != null) {
            let selectedModel = this.getSelectedModel();
            let selectedIndex = this.getSlotIndexById(selectedSlotId);
            if (selectedModel != null
                && selectedIndex !== -1
                && typeof selectedModel.setSelectedIndex === "function") {
                selectedModel.setSelectedIndex(selectedIndex);
            }
        }

        this.transform(this); //TODO:  что ui на модель не подписан?? метод отстой
        return true;
    }

    setPosition(position) {
        let changed = super.setPosition(position);
        if (!changed) {
            return false;
        }

        this.clearSelection(); // TODO: и что получается изменена позиция и выделение пропало?!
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
