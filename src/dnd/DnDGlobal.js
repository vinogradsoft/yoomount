import DnDRuntime from "./DnDRuntime";

let runtimeInstance = null;

export function getGlobalDnDRuntime(target = globalThis) {
    if (runtimeInstance == null) {
        runtimeInstance = new DnDRuntime();
    }

    if (target != null && typeof target === 'object') {
        target.__CH_DND_RUNTIME__ = runtimeInstance;
    }

    return runtimeInstance;
}
