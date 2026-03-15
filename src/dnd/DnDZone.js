import DropSurface from "./DropSurface";

function resolveValue(value, context) {
    return typeof value === "function" ? value(context) : value;
}

export default class DnDZone {

    constructor({
                    id = null,
                    role = null,
                    groupId = null,
                    selector = null,
                    element = null,
                    feedbackLabel = null,
                    accept = null,
                    drop = null
                } = {}) {
        this.id = id;
        this.role = role;
        this.groupId = groupId;
        this.selector = selector;
        this.element = element;
        this.feedbackLabel = feedbackLabel;
        this.accept = typeof accept === "function" ? accept : null;
        this.drop = typeof drop === "function" ? drop : null;
    }

    toSurface(component, program = null) {
        let zone = this;
        let context = {
            component: component,
            program: program,
            zone: zone
        };

        return new DropSurface({
            id: resolveValue(zone.id, context),
            ownerComponent: component,
            role: resolveValue(zone.role, context),
            groupId: resolveValue(zone.groupId, context),
            selector: resolveValue(zone.selector, context),
            element: resolveValue(zone.element, context),
            feedbackLabel: resolveValue(zone.feedbackLabel, context),
            accept(input = {}) {
                if (zone.accept == null) {
                    return {
                        accepted: false,
                        reason: "unsupported-target"
                    };
                }

                return zone.accept(Object.assign({}, input, context));
            },
            drop(input = {}) {
                if (zone.drop == null) {
                    return {
                        accepted: false,
                        reason: "unsupported-target"
                    };
                }

                return zone.drop(Object.assign({}, input, context));
            }
        });
    }

}
