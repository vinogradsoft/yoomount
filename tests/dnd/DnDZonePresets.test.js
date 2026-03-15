// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import {
    createFixedPlacementZone,
    createPayloadTypeZone,
    createResolvedPlacementZone
} from "../../src/dnd/DnDZonePresets.js";

describe("DnDZonePresets", () => {

    it("builds payload-type zones that gate by payload type", () => {
        let zone = createPayloadTypeZone({
            id: "workspace-a",
            role: "workspace",
            groupId: "pane-a",
            selector: ".workspace",
            payloadType: "plugin-slot",
            acceptPayload: ({payloadData}) => ({
                accepted: true,
                meta: payloadData
            }),
            dropPayload: ({payloadData}) => ({
                accepted: true,
                opened: payloadData.pluginId
            })
        });
        let spec = zone.toSurface({}, {}).toTargetSpec();

        expect(spec.accept({
            session: {
                payload: {
                    type: "plugin-slot",
                    data: {
                        pluginId: "alpha"
                    }
                }
            }
        })).toEqual({
            accepted: true,
            meta: {
                pluginId: "alpha"
            }
        });

        expect(spec.drop({
            session: {
                payload: {
                    type: "plugin-slot",
                    data: {
                        pluginId: "alpha"
                    }
                }
            }
        })).toEqual({
            accepted: true,
            opened: "alpha"
        });

        expect(spec.accept({
            session: {
                payload: {
                    type: "tab-context"
                }
            }
        })).toEqual({
            accepted: false,
            reason: "unsupported-type"
        });
    });

    it("builds resolved-placement zones for dynamic reorder targets", () => {
        let resolvePlacement = vi.fn(() => ({
            position: "before",
            targetId: "tab-target:ctx-b"
        }));
        let zone = createResolvedPlacementZone({
            id: "tab-strip-a",
            role: "tab-strip",
            groupId: "pane-a",
            selector: ".tabs",
            payloadType: "tab-context",
            resolvePlacement,
            acceptResolved: ({placement}) => ({
                accepted: true,
                meta: placement
            }),
            dropResolved: ({placement}) => ({
                accepted: true,
                result: placement
            })
        });
        let spec = zone.toSurface({}, {}).toTargetSpec();

        expect(spec.accept({
            session: {
                payload: {
                    type: "tab-context"
                }
            },
            data: {
                domEvent: {clientX: 150}
            }
        })).toEqual({
            accepted: true,
            meta: {
                position: "before",
                targetId: "tab-target:ctx-b"
            }
        });

        expect(spec.drop({
            session: {
                payload: {
                    type: "tab-context"
                }
            },
            data: {
                domEvent: {clientX: 150}
            }
        })).toEqual({
            accepted: true,
            result: {
                position: "before",
                targetId: "tab-target:ctx-b"
            }
        });
        expect(resolvePlacement).toHaveBeenCalled();
    });

    it("builds fixed-placement zones as a specialization of resolved zones", () => {
        let zone = createFixedPlacementZone({
            id: "tab-end-a",
            role: "tab-end",
            groupId: "pane-a",
            selector: ".tab-end",
            payloadType: "tab-context",
            placement: {
                position: "end",
                targetId: "tab-end-a"
            },
            acceptResolved: ({placement}) => ({
                accepted: true,
                meta: placement
            }),
            dropResolved: ({placement}) => ({
                accepted: true,
                result: placement
            })
        });
        let spec = zone.toSurface({}, {}).toTargetSpec();

        expect(spec.accept({
            session: {
                payload: {
                    type: "tab-context"
                }
            }
        })).toEqual({
            accepted: true,
            meta: {
                position: "end",
                targetId: "tab-end-a"
            }
        });
    });

});
