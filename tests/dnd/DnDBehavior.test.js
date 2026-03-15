import {describe, expect, it, vi} from "vitest";
import DnDBehavior from "../../src/dnd/DnDBehavior.js";

describe("DnDBehavior", () => {

    it("creates target specs that delegate through canonical accept/drop hooks", () => {
        class ProbeBehavior extends DnDBehavior {

            accept(component, session, surface, context) {
                return {
                    accepted: component.getId() === "component-a"
                        && session === "session-a"
                        && surface === null
                        && context.flag === true
                };
            }

            drop(component, session, surface, context) {
                return {
                    dropped: component.getId() === "component-a"
                        && session === "session-a"
                        && surface === null
                        && context.flag === true
                };
            }

        }

        let component = {
            getId() {
                return "component-a";
            }
        };
        let behavior = new ProbeBehavior();
        let spec = behavior.createTargetSpec(component, {flag: true});

        expect(spec.id).toBe("target:component-a");
        expect(spec.accept({
            session: "session-a"
        })).toEqual({
            accepted: true
        });
        expect(spec.drop({
            session: "session-a"
        })).toEqual({
            dropped: true
        });
    });

    it("returns null target specs for components without ids", () => {
        let behavior = new DnDBehavior();

        expect(behavior.createTargetSpec({})).toBe(null);
    });

});
