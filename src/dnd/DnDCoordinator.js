export default class DnDCoordinator {

    getSurfaces(component) {
        return [];
    }

    resolveActiveSurface(session, hit, component) {
        return null;
    }

    applyFeedback(component, surface, session) {
        return false;
    }

    clearFeedback(component) {
        return false;
    }

    performDrop(component, surface, session) {
        return {
            accepted: false,
            reason: "unsupported-target"
        };
    }

}
