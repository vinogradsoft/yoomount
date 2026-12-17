import DomModulePluginLoadStrategy from "./DomModulePluginLoadStrategy";
import ClassicScriptPluginLoadStrategy from "./ClassicScriptPluginLoadStrategy";

export const CLASSIC_SCRIPT_PLUGIN_LOAD_STRATEGY = 'classic-script';
export const DOM_MODULE_PLUGIN_LOAD_STRATEGY = 'dom-module';

export default class PluginLoadStrategySelector {

    constructor(
        defaultStrategy = new ClassicScriptPluginLoadStrategy(),
        domModuleStrategy = new DomModulePluginLoadStrategy()
    ) {
        this.defaultStrategyName = CLASSIC_SCRIPT_PLUGIN_LOAD_STRATEGY;
        this.strategies = new Map([
            [this.defaultStrategyName, defaultStrategy],
            [DOM_MODULE_PLUGIN_LOAD_STRATEGY, domModuleStrategy]
        ]);
    }

    dispose() {
        for (const strategy of this.strategies.values()) strategy.dispose?.();
    }

    select(event) {
        let requestedName = this.resolveRequestedName(event);
        let strategy = this.strategies.get(requestedName);
        if (strategy != null) {
            return {
                name: requestedName,
                requestedName: requestedName,
                fallback: false,
                strategy: strategy
            };
        }

        return {
            name: this.defaultStrategyName,
            requestedName: requestedName,
            fallback: requestedName !== this.defaultStrategyName,
            strategy: this.strategies.get(this.defaultStrategyName)
        };
    }

    resolveRequestedName(event) {
        let meta = event != null ? event.meta : null;
        if (meta != null && meta.loader != null && typeof meta.loader.mode === 'string' && meta.loader.mode.length > 0) {
            return meta.loader.mode;
        }

        let self = meta != null ? meta.self : null;
        if (self != null && self.type === 'module') {
            return DOM_MODULE_PLUGIN_LOAD_STRATEGY;
        }

        return this.defaultStrategyName;
    }
}
