import DnDService from "./DnDService";

let serviceInstance = null;

export function getGlobalDnDService(target = globalThis) {
    if (serviceInstance == null) {
        serviceInstance = new DnDService();
    }

    if (target != null && typeof target === 'object') {
        target.__CH_DND_SERVICE__ = serviceInstance;
    }

    return serviceInstance;
}
