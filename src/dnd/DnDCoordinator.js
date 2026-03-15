export default class DnDCoordinator {

    getSurfaces(component) {
        return [];
    }

    accept(component, session, surface = null) {
        return {
            accepted: false,
            reason: "unsupported-target"
        };
    }

    drop(component, session, surface = null) {
        return {
            accepted: false,
            reason: "unsupported-target"
        };
    }

}
