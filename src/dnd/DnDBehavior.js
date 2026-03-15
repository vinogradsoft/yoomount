export default class DnDBehavior {

    createSourceSpec(component, context = {}) {
        return null;
    }

    getFeedback(component, session, surface = null, context = {}) {
        return null;
    }

    accept(component, session, surface = null, context = {}) {
        return {
            accepted: false,
            reason: "unsupported-target"
        };
    }

    drop(component, session, surface = null, context = {}) {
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
            feedbackLabel(input = {}) {
                let feedback = behavior.getFeedback(
                    component,
                    Object.prototype.hasOwnProperty.call(input, "session") ? input.session : null,
                    null,
                    context
                );
                if (typeof feedback === "string" && feedback.length > 0) {
                    return feedback;
                }
                return feedback != null && typeof feedback.label === "string" && feedback.label.length > 0
                    ? feedback.label
                    : null;
            },
            accept(input = {}) {
                return behavior.accept(component, input.session, null, context);
            },
            drop(input = {}) {
                return behavior.drop(component, input.session, null, context);
            }
        };
    }

    getSurfaces(component, context = {}) {
        return [];
    }

}
