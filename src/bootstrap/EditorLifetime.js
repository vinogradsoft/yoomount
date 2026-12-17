import DragEngine from "../dnd/DragEngine";
import ThemeManager from "../components/ui/ThemeManager";
import {bindEditorBus, releaseScope} from "../components/ui/EditorScope";

export function resolveMountTarget(target) {
    const host = typeof target === "string" ? document.querySelector(target) : target;
    if (!(host instanceof HTMLElement) || host.getRootNode() !== document) {
        throw new TypeError("Yoomount mount requires a connected HTML element or a matching selector");
    }
    return host;
}

// One lifetime owns only the nodes, listeners and transports created by its startup.
export default class EditorLifetime {
    constructor(host = null) {
        this.root = host ? document.createElement("div") : null;
        this.themeManager = host ? new ThemeManager() : ThemeManager.getInstance();
        this.dragEngine = host ? new DragEngine(this.root) : DragEngine.getInstance();
        this.components = new Set();
        this.cleanup = new Set();
        this.destroyed = false;
        if (host) {
            this.root.setAttribute("data-ym-editor", "");
            host.appendChild(this.root);
        }
    }

    connect(bus) {
        this.bus = bus;
        bindEditorBus(bus, this);
    }

    onDestroy(dispose) {
        if (this.destroyed) dispose();
        else this.cleanup.add(dispose);
        return () => this.cleanup.delete(dispose);
    }

    runtime(config) {
        return {
            frame: this.frame, config, bus: this.bus, theme: this.themeManager,
            onDestroy: callback => this.onDestroy(callback),
            destroy: () => this.destroy()
        };
    }

    destroy() {
        if (this.destroyed) return false;
        this.destroyed = true;
        const errors = [];
        const run = dispose => {
            try {
                dispose();
            } catch (error) {
                errors.push(error);
            }
        };

        // Leave the DOM connected while plugins and models release their listeners.
        run(() => this.frame?.setVisible(false));
        for (const dispose of this.cleanup) run(dispose);
        this.cleanup.clear();
        for (const component of [...this.components].reverse()) {
            run(() => component.getUI()?.uninstallUI(component));
            run(() => component.setSender?.(null));
            releaseScope(component);
        }
        this.components.clear();
        run(() => this.frame?.setBus?.(null));
        if (this.bus) {
            releaseScope(this.bus);
            run(() => this.bus.dispose ? this.bus.dispose() : this.bus.getQueueTransport?.()?.dispose?.());
        }
        this.root?.remove();
        if (errors.length) throw new AggregateError(errors, "Yoomount editor cleanup failed");
        return true;
    }
}
