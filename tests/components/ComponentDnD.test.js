import {describe, expect, it} from "vitest";
import Component from "../../src/components/Component.js";
import DnDRuntime from "../../src/dnd/DnDRuntime.js";
import DnDBehavior from "../../src/dnd/DnDBehavior.js";

class DirectTargetBehavior extends DnDBehavior {

    getFeedback(component, session, surface = null, context = {}) {
        return {
            label: context.targetId === "target:component-a"
                ? "Drop plugin into component-a"
                : "Drop plugin"
        };
    }

    accept(component, session, surface = null, context = {}) {
        let payload = session != null ? session.payload : null;
        return {
            accepted: payload != null && payload.type === "plugin-slot",
            meta: {
                targetId: context.targetId || null
            }
        };
    }

    drop(component, session, surface = null, context = {}) {
        let payload = session != null ? session.payload : null;
        return {
            inserted: true,
            type: payload != null ? payload.type : null,
            targetId: context.targetId || null
        };
    }

}

class DirectTargetComponent extends Component {

    constructor() {
        super();
        this.setId("component-a");
        this.setDnDBehavior(new DirectTargetBehavior());
    }

    transform() {
        return true;
    }

}

describe("Component DnD behavior contract", () => {

    it("creates a working target spec from the attached behavior", () => {
        let component = new DirectTargetComponent();
        let behavior = component.getDnDBehavior();
        let spec = behavior.createTargetSpec(component, {
            targetId: "target:component-a"
        });

        expect(spec.id).toBe("target:component-a");
        expect(spec.feedbackLabel({
            session: {
                payload: {
                    type: "plugin-slot"
                }
            }
        })).toBe("Drop plugin into component-a");
        expect(spec.accept({
            session: {
                payload: {
                    type: "plugin-slot"
                }
            }
        })).toEqual({
            accepted: true,
            meta: {
                targetId: "target:component-a"
            }
        });
        expect(spec.drop({
            session: {
                payload: {
                    type: "plugin-slot"
                }
            }
        })).toEqual({
            inserted: true,
            type: "plugin-slot",
            targetId: "target:component-a"
        });
    });

    it("works end-to-end in DnDRuntime through the canonical behavior target spec", () => {
        let runtime = new DnDRuntime();
        let component = new DirectTargetComponent();
        let behavior = component.getDnDBehavior();

        runtime.registerSource({
            id: "source-a",
            type: "plugin-slot",
            createPayload() {
                return {
                    type: "plugin-slot",
                    data: {
                        pluginId: "alpha"
                    }
                };
            }
        });
        runtime.registerTarget(behavior.createTargetSpec(component, {
            targetId: "target:component-a"
        }));

        runtime.startSession({sourceId: "source-a"});

        expect(runtime.enterTarget("target:component-a")).toEqual({
            accepted: true,
            effect: "move",
            reason: null,
            meta: {
                targetId: "target:component-a"
            }
        });
        expect(runtime.drop("target:component-a")).toEqual({
            accepted: true,
            targetId: "target:component-a",
            decision: {
                accepted: true,
                effect: "move",
                reason: null,
                meta: {
                    targetId: "target:component-a"
                }
            },
            result: {
                inserted: true,
                type: "plugin-slot",
                targetId: "target:component-a"
            }
        });
    });

});
