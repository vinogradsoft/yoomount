import Panel from "./Panel";
import Slot from "./Slot";
import PalettesUI from "./ui/PalettesUI";
import ComponentEvent from "./event/ComponentEvent";
import PropertyEvent from "./event/PropertyEvent";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import SingleSelectedModel from "./SingleSelectedModel";
import {
    assertHostedPluginRefUsesTarget,
    isSameHostedPluginRef,
    normalizeHostedPluginRef,
    resolveHostedPluginLabel
} from "./HostedPluginReference";
import {
    createPalettesIntentJobMessage,
    PALETTES_MOVE_SLOT,
    PALETTES_RESIZE_PANEL,
    PALETTES_RESIZE_SLOT,
    PALETTES_SELECT_SLOT,
    PALETTES_SET_SIZE_MODE,
    PALETTES_TRANSFER_SLOT,
    PALETTES_TOGGLE_SLOT_SELECTION
} from "./PalettesIntentNames";
import {normalizeSlotHeightPx} from "./SlotModel";
import {normalizePalettesPanelWidthPx} from "./PalettesModel";
import {normalizePluginRuntimeTarget} from "../bus/PluginRuntimeTarget";
import DockItemDraggableProgram from "../dnd2/DockItemDraggableProgram";

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function isPlainConfigObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function resolveStateConfig(input = null) {
    return input != null && typeof input === "object" && input.state != null && typeof input.state === "object"
        ? input.state
        : null;
}

function createSlotTargetConfig(slot = null) {
    let target = slot != null && typeof slot.getPluginRef === "function"
        ? slot.getPluginRef()
        : null;
    return target != null
        ? cloneConfigValue(target)
        : null;
}

function createSlotStateConfig(slot = null) {
    let target = createSlotTargetConfig(slot);
    if (target == null) {
        return null;
    }

    let result = {
        target: target
    };
    let id = slot != null && typeof slot.getId === "function"
        ? resolveString(slot.getId())
        : null;
    if (id != null) {
        result.id = id;
    }
    let heightPx = slot != null && typeof slot.getHeightPx === "function"
        ? slot.getHeightPx()
        : null;
    if (Number.isFinite(heightPx)) {
        result.heightPx = heightPx;
    }
    let children = createSlotChildConfigs(slot);
    if (children.length > 0) {
        result.children = children;
    }
    return result;
}

function createSlotDescriptor(slot = null, index = -1, component = null) {
    if (!(slot instanceof Slot)) {
        return null;
    }

    let pluginContainer = typeof slot.getPlugin === "function" ? slot.getPlugin() : null;
    let hostedPlugin = pluginContainer != null && typeof pluginContainer.getPlugin === "function"
        ? pluginContainer.getPlugin()
        : null;
    let runtimeProfile = pluginContainer != null && typeof pluginContainer.getRuntimeProfile === "function"
        ? pluginContainer.getRuntimeProfile()
        : null;
    let icon = typeof slot.getIcon === "function" ? slot.getIcon() : null;
    let label = typeof slot.getLabel === "function" ? slot.getLabel() : null;

    let descriptor = {
        id: typeof slot.getId === "function" ? resolveString(slot.getId()) : null,
        target: createSlotTargetConfig(slot),
        selected: component != null && typeof component.isSelected === "function"
            ? component.isSelected(index)
            : false,
        label: typeof label === "string" ? label : "",
        icon: typeof icon === "string" ? icon : null,
        pluginBound: hostedPlugin != null
    };
    let heightPx = typeof slot.getHeightPx === "function" ? slot.getHeightPx() : null;
    if (Number.isFinite(heightPx)) {
        descriptor.heightPx = heightPx;
    }

    if (runtimeProfile != null) {
        descriptor.runtimeProfile = runtimeProfile;
    }

    return descriptor;
}

function createSlotChildConfigs(slot = null) {
    if (slot == null || typeof slot.getChildComponents !== "function") {
        return [];
    }

    let plugin = typeof slot.getPlugin === "function" ? slot.getPlugin() : null;
    return slot.getChildComponents()
        .filter((component) => component != null && component !== plugin)
        .map((component) => typeof component.toConfig === "function" ? component.toConfig() : null)
        .filter(Boolean);
}

function normalizeSlotChildrenConfig(children, path) {
    if (children == null) {
        return [];
    }
    if (!Array.isArray(children)) {
        throw new Error(path + " must be an array");
    }

    let normalized = [];
    for (let i = 0; i < children.length; i++) {
        let child = children[i];
        let childPath = path + "[" + i + "]";
        if (!isPlainConfigObject(child)) {
            throw new Error(childPath + " must be an object");
        }
        if (resolveString(child.component) == null) {
            throw new Error(childPath + ".component must be a non-empty string");
        }
        if (resolveString(child.role) == null) {
            throw new Error(childPath + ".role must be a non-empty string");
        }
        normalized.push(cloneConfigValue(child));
    }
    return normalized;
}

function buildSlotChildrenFromState(slot, childConfigs = [], environment = null) {
    if (!Array.isArray(childConfigs) || childConfigs.length < 1) {
        return false;
    }
    if (environment == null || typeof environment.createComponent !== "function") {
        throw new Error("Palette slot children require component environment");
    }

    for (let i = 0; i < childConfigs.length; i++) {
        let childConfig = childConfigs[i];
        let componentType = childConfig.component;
        let role = childConfig.role;
        let componentConfig = Object.assign({}, childConfig);
        delete componentConfig.component;
        delete componentConfig.role;

        let component = environment.createComponent(componentType);
        if (typeof environment.withDefinition === "function") {
            environment.withDefinition(componentConfig, () => {
                component.buildFromEnvironment(environment);
            });
        } else {
            environment.setDefinition(componentConfig);
            component.buildFromEnvironment(environment);
        }

        slot.addTo(role, component);

        if (typeof environment.notifyComponentCreated === "function") {
            let event = new ComponentEvent(environment, {parent: slot}, "COMPONENT_CREATE", component);
            environment.notifyComponentCreated(event);
        }
    }
    return true;
}

function resolveRuntimeTargetOrNull(target = null) {
    try {
        return normalizePluginRuntimeTarget(target);
    } catch (error) {
        return null;
    }
}

export default class Palettes extends Panel {

    constructor(data = {position: 'right', sizeMode: 'normal'}) {
        super(data);
    }

    init(data) {
        this.name = 'Palettes';
        this.pluginEmbedding = new PluginEmbeddingSupport(this);
        this.setSelectedModel(new SingleSelectedModel());
        this.setDraggableProgram(new DockItemDraggableProgram());
        if (Object.prototype.hasOwnProperty.call(data, "framePanelMovable")) {
            this.setFramePanelMovable(data.framePanelMovable);
        }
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

        let activePlacements = this.getSlotPlacementsByPluginRef(target);
        if (activePlacements.length > 0) {
            let removed = false;
            for (let i = 0; i < activePlacements.length; i++) {
                let placement = activePlacements[i];
                if (placement.owner instanceof Palettes) {
                    removed = placement.owner.removeSlot(placement.slot) || removed;
                }
            }
            return removed;
        }

        let slot = new Slot();
        this.bindSlotPlugin(slot, target, {activateDeferred: true});
        this.add(slot);
        return true;
    }

    removeSlot(slot) {
        if (!(slot instanceof Slot) || slot.getParent() !== this) {
            return false;
        }

        let selectedSlotId = this.getSelectedSlotId();
        let pluginEmbedding = this.getPluginEmbedding();
        if (pluginEmbedding != null && typeof pluginEmbedding.clearPluginContainer === "function") {
            pluginEmbedding.clearPluginContainer(slot.getPlugin());
        }
        slot.setPlugin(null);
        this.removeComponent(slot);
        this.restoreSelectionBySlotId(selectedSlotId);
        this.transform(this);
        return true;
    }

    getSlotPlacementsByPluginRef(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return [];
        }

        let root = this.getComponentTreeRoot();
        let result = [];
        this.collectSlotPlacementsByPluginRef(root, target, result);
        return result;
    }

    collectSlotPlacementsByPluginRef(component, target, result) {
        if (component == null || !Array.isArray(result)) {
            return;
        }

        if (component instanceof Palettes) {
            let slot = component.getSlotByPluginRef(target);
            if (slot instanceof Slot) {
                result.push({
                    owner: component,
                    slot: slot
                });
            }
        }

        if (typeof component.getChildComponents !== "function") {
            return;
        }

        let children = component.getChildComponents();
        for (let i = 0; i < children.length; i++) {
            this.collectSlotPlacementsByPluginRef(children[i], target, result);
        }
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

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object), environment);
    }

    applyStateConfig(state = null, environment = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let position = resolveString(state.position);
        if (position != null) {
            this.setPosition(position);
        }

        let sizeMode = resolveString(state.sizeMode);
        if (sizeMode != null) {
            this.setSizeMode(sizeMode);
        }

        if (Object.prototype.hasOwnProperty.call(state, "widthPx")) {
            this.setPanelWidthPx(state.widthPx);
        }

        if (Object.prototype.hasOwnProperty.call(state, "framePanelMovable")) {
            this.setFramePanelMovable(state.framePanelMovable);
        }

        if (Array.isArray(state.slots)) {
            this.replaceSlotsFromState(state.slots, resolveString(state.selectedSlotId), environment);
        } else if (resolveString(state.selectedSlotId) == null) {
            this.clearSelection();
        }

        return true;
    }

    replaceSlotsFromState(slotConfigs = [], selectedSlotId = null, environment = null) {
        let slots = [];
        for (let i = 0; i < slotConfigs.length; i++) {
            let config = slotConfigs[i];
            assertHostedPluginRefUsesTarget(config, "Palette slot target identity must be declared in target");

            let target = normalizeHostedPluginRef(config != null ? config.target : null);
            if (target == null) {
                continue;
            }

            let slotId = resolveString(config != null ? config.id : null);
            slots.push({
                id: slotId,
                target: target,
                heightPx: Number.isFinite(config != null ? config.heightPx : null)
                    ? config.heightPx
                    : null,
                children: normalizeSlotChildrenConfig(config != null ? config.children : null, "state.slots[" + i + "].children")
            });
        }

        this.clearSlots();

        for (let i = 0; i < slots.length; i++) {
            let config = slots[i];
            let slot = new Slot();
            let slotId = config.id;
            if (slotId != null) {
                slot.setId(slotId);
            }
            if (Number.isFinite(config.heightPx)) {
                slot.setHeightPx(config.heightPx);
            }

            if (selectedSlotId != null && slotId === selectedSlotId) {
                this.bindSlotPlugin(slot, config.target, {activateDeferred: true});
            } else {
                this.applySlotPresentation(slot, config.target);
            }
            this.add(slot);
            buildSlotChildrenFromState(slot, config.children, environment);
        }

        if (selectedSlotId != null) {
            this.selectSlotById(selectedSlotId);
        } else {
            this.clearSelection();
        }
        return true;
    }

    clearSlots() {
        let slots = this.getSlots().slice();
        let pluginEmbedding = this.getPluginEmbedding();
        for (let i = 0; i < slots.length; i++) {
            let slot = slots[i];
            if (pluginEmbedding != null && typeof pluginEmbedding.clearPluginContainer === "function") {
                pluginEmbedding.clearPluginContainer(slot.getPlugin());
            }
            slot.setPlugin(null);
            this.removeComponent(slot);
        }
        this.clearSelection();
        return true;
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

        let index = this.getSlotIndexById(slotId);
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

    requestSelectSlotById(slotId) {
        if (typeof slotId !== "string" || slotId.length < 1 || this.getSlotIndexById(slotId) === -1) {
            return false;
        }

        return this.requestIntent(PALETTES_SELECT_SLOT, {
            slotId: slotId
        }, () => this.getSelectedSlotId() === slotId || this.selectSlotById(slotId));
    }

    requestToggleSlotSelectionById(slotId) {
        if (typeof slotId !== "string" || slotId.length < 1 || this.getSlotIndexById(slotId) === -1) {
            return false;
        }

        return this.requestIntent(PALETTES_TOGGLE_SLOT_SELECTION, {
            slotId: slotId
        }, () => this.toggleSlotSelectionById(slotId));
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
        return this.getChildComponents().filter((component) => component instanceof Slot);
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
        if (typeof slotId !== "string" || slotId.length < 1) {
            return null;
        }

        let slots = this.getSlots();
        for (let i = 0; i < slots.length; i++) {
            if (slots[i].getId() === slotId) {
                return slots[i];
            }
        }
        return null;
    }

    getSlotDescriptors() {
        let slots = this.getSlots();
        let result = [];
        for (let i = 0; i < slots.length; i++) {
            let descriptor = createSlotDescriptor(slots[i], i, this);
            if (descriptor != null) {
                result.push(descriptor);
            }
        }
        return result;
    }

    getSlotDescriptorById(slotId) {
        if (typeof slotId !== "string" || slotId.length < 1) {
            return null;
        }

        let descriptors = this.getSlotDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i].id === slotId) {
                return descriptors[i];
            }
        }
        return null;
    }

    getSlotDescriptorByPluginRef(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return null;
        }

        let descriptors = this.getSlotDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (isSameHostedPluginRef(descriptors[i].target, target)) {
                return descriptors[i];
            }
        }
        return null;
    }

    getSlotHeightPx(slotId) {
        let slot = this.getSlotById(slotId);
        return slot != null && typeof slot.getHeightPx === "function"
            ? slot.getHeightPx()
            : null;
    }

    setSlotHeightPx(slotId, heightPx) {
        let slot = this.getSlotById(slotId);
        return slot != null && typeof slot.setHeightPx === "function"
            ? slot.setHeightPx(heightPx)
            : false;
    }

    canSetSlotHeightPx(slotId, heightPx) {
        if (typeof heightPx === "undefined") {
            return false;
        }
        return this.getSlotById(slotId) != null
            && typeof normalizeSlotHeightPx(heightPx) !== "undefined";
    }

    requestSetSlotHeightPx(slotId, heightPx) {
        if (typeof heightPx === "undefined") {
            return false;
        }
        let normalizedHeightPx = normalizeSlotHeightPx(heightPx);
        if (this.getSlotById(slotId) == null || typeof normalizedHeightPx === "undefined") {
            return false;
        }

        return this.requestIntent(PALETTES_RESIZE_SLOT, {
            slotId: slotId,
            heightPx: normalizedHeightPx
        }, () => this.getSlotHeightPx(slotId) === normalizedHeightPx
            || this.setSlotHeightPx(slotId, normalizedHeightPx));
    }

    getPanelWidthPx() {
        return Number.isFinite(this.widthPx)
            ? this.widthPx
            : null;
    }

    setPanelWidthPx(widthPx) {
        let normalizedWidthPx = normalizePalettesPanelWidthPx(widthPx);
        if (typeof normalizedWidthPx === "undefined") {
            return false;
        }
        let oldValue = this.getPanelWidthPx();
        if (oldValue === normalizedWidthPx) {
            return false;
        }

        this.widthPx = normalizedWidthPx;
        let event = new PropertyEvent(this, "PANEL_WIDTH_CHANGED", oldValue, normalizedWidthPx);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    canSetPanelWidthPx(widthPx) {
        if (typeof widthPx === "undefined") {
            return false;
        }
        return typeof normalizePalettesPanelWidthPx(widthPx) !== "undefined";
    }

    requestSetPanelWidthPx(widthPx) {
        if (typeof widthPx === "undefined") {
            return false;
        }
        let normalizedWidthPx = normalizePalettesPanelWidthPx(widthPx);
        if (typeof normalizedWidthPx === "undefined") {
            return false;
        }

        return this.requestIntent(PALETTES_RESIZE_PANEL, {
            widthPx: normalizedWidthPx
        }, () => this.getPanelWidthPx() === normalizedWidthPx
            || this.setPanelWidthPx(normalizedWidthPx));
    }

    getSelectedSlotDescriptor() {
        let selectedModel = this.getSelectedModel();
        let selectedIndex = selectedModel != null && typeof selectedModel.getSelectedIndex === "function"
            ? selectedModel.getSelectedIndex()
            : -1;
        let slot = this.getSlot(selectedIndex);
        return createSlotDescriptor(slot, selectedIndex, this);
    }

    getActivePluginBindingDescriptor() {
        let selected = this.getSelectedSlotDescriptor();
        let slot = selected != null && typeof selected.id === "string"
            ? this.getSlotById(selected.id)
            : null;
        let container = slot != null && typeof slot.getPlugin === "function"
            ? slot.getPlugin()
            : null;
        let plugin = container != null && typeof container.getPlugin === "function"
            ? container.getPlugin()
            : null;
        let runtimeProfile = container != null && typeof container.getRuntimeProfile === "function"
            ? container.getRuntimeProfile()
            : null;
        let pluginName = plugin != null && typeof plugin.getName === "function"
            ? plugin.getName()
            : null;

        return {
            slotId: selected != null ? selected.id : null,
            target: selected != null && selected.target != null ? cloneConfigValue(selected.target) : null,
            bound: plugin != null,
            pluginName: pluginName,
            runtimeProfile: runtimeProfile
        };
    }

    canMoveSlotToIndex(slotId, index) {
        let sourceIndex = this.getSlotIndexById(slotId);
        if (sourceIndex === -1 || !Number.isInteger(index)) {
            return false;
        }

        let slots = this.getSlots();
        return index >= 0 && index < slots.length;
    }

    canTransferSlotToIndex(slot, index) {
        if (!(slot instanceof Slot) || !Number.isInteger(index)) {
            return false;
        }

        let source = typeof slot.getParent === "function" ? slot.getParent() : null;
        if (!(source instanceof Palettes) || source === this) {
            return false;
        }

        let slotId = typeof slot.getId === "function" ? resolveString(slot.getId()) : null;
        if (slotId == null || source.getSlotIndexById(slotId) === -1 || this.getSlotIndexById(slotId) !== -1) {
            return false;
        }

        let slots = this.getSlots();
        return index >= 0 && index <= slots.length;
    }

    requestMoveSlotToIndex(slotId, index) {
        if (!this.canMoveSlotToIndex(slotId, index)) {
            return false;
        }

        return this.requestIntent(PALETTES_MOVE_SLOT, {
            slotId: slotId,
            toIndex: index
        }, () => this.moveSlotToIndex(slotId, index));
    }

    requestTransferSlotToIndex(slot, index) {
        if (!this.canTransferSlotToIndex(slot, index)) {
            return false;
        }

        let source = slot.getParent();
        let sourceTarget = source != null && typeof source.createRuntimeTarget === "function"
            ? source.createRuntimeTarget()
            : null;
        if (sourceTarget == null || sourceTarget.instanceId == null) {
            return this.transferSlotToIndex(slot, index);
        }

        return this.requestIntent(PALETTES_TRANSFER_SLOT, {
            source: sourceTarget,
            slotId: slot.getId(),
            toIndex: index
        }, () => this.transferSlotToIndex(slot, index));
    }

    restoreSelectionBySlotId(slotId) {
        if (slotId != null && this.getSlotById(slotId) != null) {
            return this.selectSlotById(slotId);
        }

        return this.clearSelection();
    }

    transferSlotToIndex(slot, index) {
        if (!this.canTransferSlotToIndex(slot, index)) {
            return false;
        }

        let source = slot.getParent();
        let sourceSelectedSlotId = source.getSelectedSlotId();
        let targetSelectedSlotId = this.getSelectedSlotId();

        if (!source.moveChildToContainerRoleIndex(slot, this, "default", index)) {
            return false;
        }

        source.restoreSelectionBySlotId(sourceSelectedSlotId);
        this.restoreSelectionBySlotId(targetSelectedSlotId);
        source.transform(source);
        this.transform(this);
        return true;
    }

    transferSlotFromTargetToIndex(sourceTarget, slotId, index) {
        if (typeof slotId !== "string" || slotId.length < 1 || !Number.isInteger(index)) {
            return false;
        }

        let source = this.resolveTransferSourcePalettes(sourceTarget);
        if (source == null) {
            return false;
        }

        let slot = source.getSlotById(slotId);
        return slot != null
            ? this.transferSlotToIndex(slot, index)
            : false;
    }

    resolveTransferSourcePalettes(sourceTarget = null) {
        let normalizedTarget = resolveRuntimeTargetOrNull(sourceTarget);
        if (normalizedTarget == null) {
            return null;
        }

        let root = this.getComponentTreeRoot();
        let matches = [];
        this.collectMatchingPalettes(root, normalizedTarget, matches);
        let peers = matches.filter((component) => component !== this);
        return peers.length === 1 ? peers[0] : null;
    }

    getComponentTreeRoot() {
        let root = this;
        while (root != null && typeof root.getParent === "function" && root.getParent() != null) {
            root = root.getParent();
        }
        return root;
    }

    collectMatchingPalettes(component, target, result) {
        if (component == null || !Array.isArray(result)) {
            return;
        }

        if (component instanceof Palettes
            && typeof component.matchesRuntimeTarget === "function"
            && component.matchesRuntimeTarget(target)) {
            result.push(component);
        }

        if (typeof component.getChildComponents !== "function") {
            return;
        }

        let children = component.getChildComponents();
        for (let i = 0; i < children.length; i++) {
            this.collectMatchingPalettes(children[i], target, result);
        }
    }

    getSlotComponents(slotId, role = null) {
        let slot = this.getSlotById(slotId);
        if (!(slot instanceof Slot)) {
            return [];
        }

        if (typeof role === "string" && role.length > 0 && typeof slot.getChildrenInRole === "function") {
            return slot.getChildrenInRole(role).slice();
        }

        return typeof slot.getChildComponents === "function"
            ? slot.getChildComponents().slice()
            : [];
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
        if (!this.canMoveSlotToIndex(slotId, index)) {
            return false;
        }

        let sourceIndex = this.getSlotIndexById(slotId);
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
        let moved = slots[fromIndex];
        let movedResult = this.moveChildToRoleIndex(moved, moved.getRole(), toIndex);
        if (!movedResult) {
            return false;
        }

        if (selectedSlotId != null) {
            let selectedModel = this.getSelectedModel();
            let selectedIndex = this.getSlotIndexById(selectedSlotId);
            if (selectedModel != null
                && selectedIndex !== -1
                && typeof selectedModel.setSelectedIndex === "function") {
                selectedModel.setSelectedIndex(selectedIndex);
            }
        }

        this.transform(this);
        return true;
    }

    getStateEnvironment() {
        let state = {};
        let position = resolveString(this.getPosition());
        if (position != null) {
            state.position = position;
        }

        let sizeMode = resolveString(this.getSizeMode());
        if (sizeMode != null) {
            state.sizeMode = sizeMode;
        }

        let widthPx = this.getPanelWidthPx();
        if (Number.isFinite(widthPx)) {
            state.widthPx = widthPx;
        }

        if (typeof this.isFramePanelMovable === "function" && !this.isFramePanelMovable()) {
            state.framePanelMovable = false;
        }

        let slots = this.getSlots()
            .map((slot) => createSlotStateConfig(slot))
            .filter(Boolean);
        if (slots.length > 0) {
            state.slots = slots;
        }

        let selectedSlotId = this.getSelectedSlotId();
        if (selectedSlotId != null) {
            state.selectedSlotId = selectedSlotId;
        }

        return Object.keys(state).length > 0 ? state : null;
    }

    toConfig() {
        let env = super.toConfig();
        let children = this.getChildComponents()
            .filter((component) => !(component instanceof Slot))
            .map((component) => component.toConfig());
        if (children.length > 0) {
            env.children = children;
        } else {
            delete env.children;
        }

        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }

    setPosition(position) {
        return super.setPosition(position);
    }

    setSizeMode(sizeMode) {
        let oldValue = this.sizeMode;
        if (oldValue === sizeMode) {
            return false;
        }

        this.sizeMode = sizeMode;
        let event = new PropertyEvent(this, this.contextSupport.SIZE_MODE_CHANGED, oldValue, sizeMode);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    requestSetSizeMode(sizeMode) {
        if (typeof sizeMode !== "string" || sizeMode.length < 1) {
            return false;
        }

        return this.requestIntent(PALETTES_SET_SIZE_MODE, {
            sizeMode: sizeMode
        }, () => this.getSizeMode() === sizeMode || this.setSizeMode(sizeMode));
    }

    requestIntent(name, meta = {}, fallback = null) {
        return this.requestRuntimeIntent(name, meta, createPalettesIntentJobMessage, fallback);
    }

}
