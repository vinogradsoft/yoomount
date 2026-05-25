import {describe, expect, it} from "vitest";
import {createReplayContributionRegistry} from "../../src/bus/ReplayContributionRegistry.js";
import {
    createBusReplayPolicyDiagnostics
} from "../../src/bus/BusReplay.js";

describe("BusReplayPolicyDiagnostics", () => {

    it("describes effective replay filters, remap, and causality policy sources", () => {
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "workspace",
                getReplayPolicyConfig() {
                    return {
                        allow: ["WORKSPACE_OPEN_CONTEXT"],
                        allowFamilies: ["command"],
                        allowRooms: ["workspace"],
                        causalityPolicy: {
                            blockGraphWarnings: ["causality-cycle"],
                            blockReplayWarnings: ["repeated-causality-key"]
                        }
                    };
                },
                getReplayRemapConfig() {
                    return {
                        contextIds: {
                            "ctx-recorded": "ctx-live"
                        },
                        rules: [{
                            id: "workspace-room",
                            match: {
                                rooms: ["workspace"]
                            },
                            instanceIds: {
                                "panel-recorded": "panel-live"
                            }
                        }]
                    };
                },
                createReplayValidationSession() {
                    return {
                        validate() {
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return null;
                        },
                        async waitForEffect() {
                        },
                        consume() {
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getCausalityPolicy() {
                return {
                    maxRepeatedSignaturePerCorrelation: 7,
                    blockGraphWarnings: ["self-causation"],
                    blockReplayWarnings: ["causation-without-correlation"]
                };
            }
        };

        let diagnostics = createBusReplayPolicyDiagnostics(bus);

        expect(diagnostics).toMatchObject({
            policyPackIds: ["workspace"],
            allowlist: ["WORKSPACE_OPEN_CONTEXT"],
            filter: {
                allow: ["WORKSPACE_OPEN_CONTEXT"],
                allowFamilies: ["command"],
                allowRooms: ["workspace"],
                excludeNames: [],
                excludeFamilies: [],
                excludeRooms: [],
                includeTransient: false,
                delayMs: 0
            },
            remap: {
                active: true,
                contextIdCount: 1,
                instanceIdCount: 0,
                ruleCount: 1,
                global: {
                    contextIds: {
                        "ctx-recorded": "ctx-live"
                    },
                    instanceIds: {}
                },
                rules: [{
                    id: "workspace-room",
                    contextIdCount: 0,
                    instanceIdCount: 1,
                    overrides: []
                }]
            },
            causalityPolicy: {
                sources: {
                    runtime: true,
                    policyPack: true,
                    explicit: false
                },
                policy: {
                    maxRepeatedSignaturePerCorrelation: 7,
                    blockGraphWarnings: ["self-causation", "causality-cycle"],
                    blockReplayWarnings: ["causation-without-correlation", "repeated-causality-key"]
                }
            },
            options: {
                hasExplicitCausalityPolicy: false,
                hasPolicyPackCausalityPolicy: true
            }
        });
        expect(diagnostics.contributionPolicy).toMatchObject({
            allow: ["WORKSPACE_OPEN_CONTEXT"],
            allowFamilies: ["command"],
            allowRooms: ["workspace"],
            causalityPolicy: {
                blockGraphWarnings: ["causality-cycle"],
                blockReplayWarnings: ["repeated-causality-key"]
            }
        });
    });

    it("shows explicit replay options overriding policy pack causality defaults", () => {
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "strict",
                getReplayPolicyConfig() {
                    return {
                        allow: ["LOOP_A"],
                        causalityPolicy: {
                            blockGraphWarnings: ["causality-cycle"]
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getCausalityPolicy() {
                return {
                    blockGraphWarnings: ["self-causation"]
                };
            }
        };

        let diagnostics = createBusReplayPolicyDiagnostics(bus, {
            allow: ["LOOP_B"],
            causalityPolicy: {
                blockGraphWarnings: []
            }
        });

        expect(diagnostics).toMatchObject({
            allowlist: ["LOOP_B"],
            filter: {
                allow: ["LOOP_B"]
            },
            causalityPolicy: {
                sources: {
                    runtime: true,
                    policyPack: true,
                    explicit: true
                },
                policy: {
                    blockGraphWarnings: []
                }
            },
            options: {
                hasExplicitCausalityPolicy: true,
                hasPolicyPackCausalityPolicy: true
            }
        });
    });

    it("keeps causality policy disabled when a later policy pack has no causality defaults", () => {
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "disable-causality",
                getReplayPolicyConfig() {
                    return {
                        causalityPolicy: false
                    };
                }
            }, {
                id: "workspace",
                getReplayPolicyConfig() {
                    return {
                        allow: ["WORKSPACE_OPEN_CONTEXT"]
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getCausalityPolicy() {
                return {
                    blockGraphWarnings: ["self-causation"]
                };
            }
        };

        let diagnostics = createBusReplayPolicyDiagnostics(bus);

        expect(diagnostics).toMatchObject({
            policyPackIds: ["disable-causality", "workspace"],
            causalityPolicy: {
                sources: {
                    runtime: true,
                    policyPack: true,
                    explicit: false
                },
                policy: {
                    mode: "off",
                    blockGraphWarnings: []
                }
            },
            options: {
                hasPolicyPackCausalityPolicy: true
            }
        });
        expect(diagnostics.contributionPolicy.causalityPolicy).toBe(false);
    });

});
