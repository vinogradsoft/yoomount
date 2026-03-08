export default class DnDBehavior {

    canStartDrag(component, context = {}) {
        return false;
    }

    createPayload(component, context = {}) {
        return null;
    }

    getAllowedEffects(component, context = {}) {
        return null;
    }

    createSourceSpec(component, context = {}) {
        return null;
    }

    acceptDrop(component, session, surface = null, context = {}) {
        return {
            accepted: false,
            reason: "unsupported-target"
        };
    }

    getFeedback(component, session, surface = null, context = {}) {
        return null;
    }

    handleDrop(component, session, surface = null, context = {}) {
        return {
            accepted: false,
            reason: "unsupported-target"
        };
    }

    createTargetSpec(component, context = {}) {
        let componentId = component != null && typeof component.getId === "function"
            ? component.getId()
            : null;
        if (typeof componentId !== "string" || componentId.length < 1) {
            return null;
        }

        let behavior = this;
        return {
            id: "target:" + componentId,
            accept(input = {}) {
                return behavior.acceptDrop(component, input.session, null, context);
            },
            drop(input = {}) {
                return behavior.handleDrop(component, input.session, null, context);
            }
        };
    }

    getSurfaces(component, context = {}) {
        return [];
    }

}
