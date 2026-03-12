function normalizePresetId(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function resolvePresetId(input) {
    if (typeof input === "string") {
        return normalizePresetId(input);
    }
    if (input != null && typeof input === "object") {
        return normalizePresetId(input.id);
    }
    return null;
}

export default class ReplayPresetCatalog {

    constructor({presets = []} = {}) {
        this.presets = new Map();
        this.registerAll(presets);
    }

    register(preset) {
        if (preset == null || typeof preset !== "object") {
            throw new Error("ReplayPresetCatalog.register preset must be an object");
        }

        let id = normalizePresetId(preset.id);
        if (id == null) {
            throw new Error("ReplayPresetCatalog preset.id is required");
        }

        this.presets.set(id, preset);
        return preset;
    }

    registerAll(presets = []) {
        if (!Array.isArray(presets)) {
            return this;
        }

        for (let i = 0; i < presets.length; i++) {
            this.register(presets[i]);
        }

        return this;
    }

    getPreset(id) {
        let normalizedId = normalizePresetId(id);
        if (normalizedId == null) {
            return null;
        }
        return this.presets.get(normalizedId) || null;
    }

    requirePreset(id) {
        let preset = this.getPreset(id);
        if (preset == null) {
            throw new Error("Unknown replay preset \"" + id + "\"");
        }
        return preset;
    }

    resolvePresets(inputs = []) {
        if (!Array.isArray(inputs)) {
            return [];
        }

        let resolved = [];
        let seen = new Set();

        for (let i = 0; i < inputs.length; i++) {
            let id = resolvePresetId(inputs[i]);
            if (id == null || seen.has(id)) {
                continue;
            }
            resolved.push(this.requirePreset(id));
            seen.add(id);
        }

        return resolved;
    }

    list() {
        return Array.from(this.presets.values());
    }
}
