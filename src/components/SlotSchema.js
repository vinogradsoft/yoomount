export default class SlotSchema {

    constructor({defaultSlotName = null} = {}) {
        this.defaultSlotName = defaultSlotName;
        this.slots = new Map();
        this.aliases = new Map();
    }

    register(name, selectorResolver, aliases = []) {
        this.slots.set(name, selectorResolver);
        let max = aliases.length;
        for (let i = 0; i < max; i++) {
            this.aliases.set(aliases[i], name);
        }
        return this;
    }

    getNames() {
        return Array.from(this.slots.keys());
    }

    normalize(name) {
        if (typeof name !== 'string' || name.length < 1) {
            return this.defaultSlotName;
        }

        if (this.aliases.has(name)) {
            return this.aliases.get(name);
        }

        if (this.slots.has(name)) {
            return name;
        }

        return null;
    }

    resolve(name, owner, ownerName = 'Component') {
        let slotName = this.assertSupported(name, ownerName);
        return {
            name: slotName,
            selector: this.resolveSelectorByName(slotName, owner)
        };
    }

    serialize(name, selector, owner) {
        let normalizedName = this.normalize(name);
        if (normalizedName != null) {
            return normalizedName;
        }

        let names = this.getNames();
        let max = names.length;
        for (let i = 0; i < max; i++) {
            let slotName = names[i];
            if (this.resolveSelectorByName(slotName, owner) === selector) {
                return slotName;
            }
        }

        return null;
    }

    assertSupported(name, ownerName = 'Component') {
        let slotName = this.normalize(name);
        if (slotName != null) {
            return slotName;
        }

        let value = typeof name === 'undefined' ? 'undefined' : String(name);
        throw new Error(ownerName + ' does not support slot "' + value + '"');
    }

    resolveSelectorByName(name, owner) {
        let selectorResolver = this.slots.get(name);
        if (typeof selectorResolver === 'function') {
            return selectorResolver(owner, name);
        }
        return selectorResolver;
    }
}
