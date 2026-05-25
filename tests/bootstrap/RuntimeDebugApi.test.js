import {describe, expect, it, vi} from "vitest";
import {
    createRuntimeDebugApi,
    syncRuntimeDebugApi
} from "../../src/bootstrap/RuntimeDebugApi.js";
import {createReplayContributionRegistry} from "../../src/bus/ReplayContributionRegistry.js";

describe("RuntimeDebugApi", () => {

    it("exposes grouped runtime accessors for bus, sender, registries, and config", () => {
        let definition = {
            pluginId: "TabbedPane"
        };
        let instanceResolver = {
            id: "instance-resolver"
        };
        let referenceResolver = {
            describe(pluginId) {
                return pluginId === "TabbedPane"
                    ? {
                        pluginId: "TabbedPane"
                    }
                    : null;
            }
        };
        let capabilityResolver = {
            id: "capability-resolver"
        };
        let dispatchErrorLog = [{
            phase: "dispatch",
            errorMessage: "handler failed"
        }];
        let dispatchErrorLogCleared = false;
        let deferredOptions = null;
        let deferredHealth = {
            healthy: false,
            summary: {
                total: 2
            },
            issues: {
                activation: 1,
                requirements: 1
            },
            activationIssues: [{
                pluginId: "LazyTool"
            }],
            requirementIssues: [{
                pluginId: "LazyTool"
            }]
        };
        let assemblyDiagnostics = {
            healthy: false,
            summary: {
                catalogDefinitions: 1,
                assemblyEntries: 1,
                issues: 2,
                errors: 1,
                warnings: 1
            },
            issues: [{
                code: "bad-entry",
                severity: "error",
                message: "Bad entry",
                details: {
                    path: "plugins.assembly[0]"
                }
            }, {
                code: "missing-entry",
                severity: "warning",
                message: "Missing entry"
            }]
        };
        let layoutDiagnostics = {
            healthy: false,
            summary: {
                children: 2,
                runtimeNodes: 2,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [{
                code: "layout-normalization-failed",
                severity: "error",
                message: "Bad layout",
                details: {
                    path: "layout.children"
                }
            }]
        };
        let themeDiagnostics = {
            healthy: false,
            summary: {
                templates: 1,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [{
                code: "invalid-runtime-theme-config",
                severity: "error",
                message: "Bad theme",
                details: {
                    path: "theme.templates.Frame"
                }
            }]
        };
        let sent = [];
        let routeDiagnosticsMessage = null;
        let routeDiagnostics = {
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor",
            policy: "fan-out",
            routeFound: true
        };
        let routeTableDiagnostics = {
            routeCount: 1,
            roomCount: 1,
            ownerRouteCount: 0,
            fanOutRouteCount: 1,
            unknownRouteCount: 0,
            unscopedRouteCount: 0,
            subscriptionRouteCount: 1,
            subscriptionSubscriberCount: 1,
            unscopedSubscriptionRouteCount: 0,
            unscopedSubscriptionSubscriberCount: 0,
            routes: [{
                name: "TOPIC_CHANGED",
                routeType: "fan-out",
                publisher: {
                    pluginId: "TopicPublisher",
                    instanceId: "topicPublisher"
                },
                subscriberCount: 1,
                subscriptions: [{
                    subscriberCount: 1,
                    subscribers: [{
                        pluginId: "TopicSubscriber",
                        instanceId: "topicSubscriber"
                    }]
                }]
            }]
        };
        let causalityPolicyDiagnostics = {
            summary: {
                correlationCount: 1,
                signatureCount: 2,
                maxSignatureCount: 3,
                atLimitCount: 1,
                overLimitCount: 0,
                repeatedSignatureCount: 1,
                trackedMessageCount: 4,
                causalityWarningCount: 2,
                causalityCycleCount: 1,
                orphanCausationCount: 1,
                duplicateMessageIdCount: 1,
                selfCausationCount: 0,
                missingMessageIdCount: 0
            }
        };
        let causalityPolicyMessageDiagnostics = {
            currentCount: 1,
            nextCount: 2,
            wouldExceedLimit: false
        };
        let replayContributionRegistry = createReplayContributionRegistry({
            policyPacks: [{
                id: "workspace",
                getReplayPolicyConfig() {
                    return {
                        allow: ["WORKSPACE_OPEN_CONTEXT"],
                        causalityPolicy: {
                            blockGraphWarnings: ["causality-cycle"]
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
                }
            }]
        });
        let messageDiagnostics = {
            route: routeDiagnostics,
            causalityPolicy: causalityPolicyMessageDiagnostics
        };
        let causalityPolicyMessageDiagnosticsMessage = null;
        let messageDiagnosticsMessage = null;
        let sender = {
            sendMessage(message) {
                sent.push(message);
            }
        };
        let instanceRegistry = {};
        let definitionRegistry = {
            getDefinition(name) {
                return name === "TabbedPane" ? definition : null;
            }
        };
        let frame = {
            getRuntimeConfig() {
                return {
                    id: "frame-config"
                };
            }
        };
        let runtime = {
            frame: frame,
            config: {
                id: "runtime-config",
                getPluginAssemblyDiagnostics() {
                    return assemblyDiagnostics;
                },
                getLayoutDiagnostics() {
                    return layoutDiagnostics;
                },
                getThemeDiagnostics() {
                    return themeDiagnostics;
                }
            },
            bus: {
                getSender() {
                    return sender;
                },
                getDispatchErrorLog() {
                    return dispatchErrorLog;
                },
                clearDispatchErrorLog() {
                    dispatchErrorLogCleared = true;
                    dispatchErrorLog = [];
                },
                getMessageRouter() {
                    return {
                        getRouteDiagnostics(message) {
                            routeDiagnosticsMessage = message;
                            return routeDiagnostics;
                        },
                        getRouteTableDiagnostics() {
                            return routeTableDiagnostics;
                        }
                    };
                },
                getCausalityPolicy() {
                    return {
                        mode: "throw",
                        maxRepeatedSignaturePerCorrelation: 32,
                        blockGraphWarnings: ["self-causation"]
                    };
                },
                getCausalityPolicyDiagnostics() {
                    return causalityPolicyDiagnostics;
                },
                getCausalityPolicyMessageDiagnostics(message) {
                    causalityPolicyMessageDiagnosticsMessage = message;
                    return causalityPolicyMessageDiagnostics;
                },
                getMessageDiagnostics(message) {
                    messageDiagnosticsMessage = message;
                    return messageDiagnostics;
                },
                getReplayContributionRegistry() {
                    return replayContributionRegistry;
                },
                getDeferredEndpointInspector() {
                    return {
                        getHealth(options = {}) {
                            deferredOptions = options;
                            return deferredHealth;
                        }
                    };
                },
                getPluginDefinitionRegistry() {
                    return definitionRegistry;
                },
                getPluginInstanceRegistry() {
                    return instanceRegistry;
                },
                getPluginInstanceResolver() {
                    return instanceResolver;
                },
                getCapabilityResolver() {
                    return capabilityResolver;
                },
                getPluginReferenceResolver() {
                    return referenceResolver;
                }
            }
        };
        let api = createRuntimeDebugApi(() => runtime);

        expect(api.getRuntime()).toBe(runtime);
        expect(api.getFrame()).toBe(frame);
        expect(api.getConfig()).toMatchObject({
            id: "runtime-config"
        });
        expect(api.getBus()).toBe(runtime.bus);
        expect(api.getDispatchErrorLog()).toBe(dispatchErrorLog);
        expect(api.getRouteDiagnostics({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor"
        })).toBe(routeDiagnostics);
        expect(routeDiagnosticsMessage).toEqual({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor"
        });
        expect(api.getRouteTableDiagnostics()).toBe(routeTableDiagnostics);
        expect(api.getCausalityPolicyDiagnostics()).toBe(causalityPolicyDiagnostics);
        expect(api.getCausalityPolicyMessageDiagnostics({
            name: "PING"
        })).toBe(causalityPolicyMessageDiagnostics);
        expect(causalityPolicyMessageDiagnosticsMessage).toEqual({
            name: "PING"
        });
        expect(api.getMessageDiagnostics({
            name: "TOPIC_CHANGED"
        })).toBe(messageDiagnostics);
        expect(messageDiagnosticsMessage).toEqual({
            name: "TOPIC_CHANGED"
        });
        expect(api.getReplayPolicyDiagnostics()).toMatchObject({
            policyPackIds: ["workspace"],
            allowlist: ["WORKSPACE_OPEN_CONTEXT"],
            remap: {
                active: true,
                contextIdCount: 1,
                instanceIdCount: 0,
                ruleCount: 1
            },
            causalityPolicy: {
                sources: {
                    runtime: true,
                    policyPack: true,
                    explicit: false
                },
                policy: {
                    mode: "throw",
                    maxRepeatedSignaturePerCorrelation: 32,
                    blockGraphWarnings: ["self-causation", "causality-cycle"]
                }
            }
        });
        let health = api.getHealth({
            deferred: {
                includeOptional: true
            }
        });
        expect(health).toMatchObject({
            healthy: false,
            status: "degraded",
            summary: {
                issues: 7,
                assemblyIssues: 2,
                assemblyErrors: 1,
                assemblyWarnings: 1,
                layoutIssues: 1,
                layoutErrors: 1,
                layoutWarnings: 0,
                themeTemplates: 1,
                themeIssues: 1,
                themeErrors: 1,
                themeWarnings: 0,
                deferredActivationIssues: 1,
                deferredRequirementIssues: 1,
                routeCount: 1,
                routeRoomCount: 1,
                ownerRouteCount: 0,
                fanOutRouteCount: 1,
                unknownRouteCount: 0,
                unscopedRouteCount: 0,
                subscriptionRouteCount: 1,
                subscriptionSubscriberCount: 1,
                unscopedSubscriptionRouteCount: 0,
                unscopedSubscriptionSubscriberCount: 0,
                routingIssues: 0,
                routingErrors: 0,
                routingWarnings: 0,
                dispatchErrors: 1,
                causalityPolicyEnabled: true,
                causalityPolicyTrackedCorrelations: 1,
                causalityPolicyTrackedSignatures: 2,
                causalityPolicyRepeatedSignatures: 1,
                causalityPolicyAtLimit: 1,
                causalityPolicyOverLimit: 0,
                causalityPolicyMaxSignatureCount: 3,
                causalityPolicyTrackedMessages: 4,
                causalityPolicyGraphWarnings: 2,
                causalityPolicyCycles: 1,
                causalityPolicyOrphans: 1,
                causalityPolicyDuplicateMessageIds: 1,
                causalityPolicySelfCausations: 0,
                causalityPolicyMissingMessageIds: 0,
                replayPolicyPackCount: 1,
                replayAllowlistCount: 1,
                replayRemapActive: true,
                replayRemapRuleCount: 1,
                replayRemapContextIdCount: 1,
                replayRemapInstanceIdCount: 0,
                replayCausalityPolicyRuntime: true,
                replayCausalityPolicyPolicyPack: true,
                replayCausalityPolicyExplicit: false,
                replayCausalityBlockGraphWarningsAll: false,
                replayCausalityBlockGraphWarningCount: 2,
                diagnosticErrors: 0
            },
            checks: {
                assembly: {
                    healthy: false,
                    diagnostics: assemblyDiagnostics,
                    error: null
                },
                layout: {
                    healthy: false,
                    diagnostics: layoutDiagnostics,
                    error: null
                },
                theme: {
                    healthy: false,
                    diagnostics: themeDiagnostics,
                    error: null
                },
                deferred: {
                    healthy: false,
                    health: deferredHealth,
                    error: null
                },
                routing: {
                    healthy: true,
                    diagnostics: routeTableDiagnostics,
                    summary: {
                        issues: 0,
                        errors: 0,
                        warnings: 0
                    },
                    issues: [],
                    error: null
                },
                dispatch: {
                    healthy: false,
                    errors: 1,
                    entries: dispatchErrorLog,
                    error: null
                },
                causalityPolicy: {
                    healthy: true,
                    enabled: true,
                    policy: {
                        mode: "throw",
                        maxRepeatedSignaturePerCorrelation: 32,
                        blockGraphWarnings: ["self-causation"]
                    },
                    diagnostics: causalityPolicyDiagnostics,
                    error: null
                },
                replayPolicy: {
                    healthy: true,
                    summary: {
                        policyPackCount: 1,
                        allowlistCount: 1,
                        remapActive: true,
                        remapRuleCount: 1,
                        remapContextIdCount: 1,
                        remapInstanceIdCount: 0,
                        causalityPolicyRuntime: true,
                        causalityPolicyPolicyPack: true,
                        causalityPolicyExplicit: false,
                        causalityBlockGraphWarningsAll: false,
                        causalityBlockGraphWarningCount: 2
                    },
                    error: null
                }
            }
        });
        expect(health.issues).toEqual([{
            source: "assembly",
            check: "assembly",
            code: "bad-entry",
            severity: "error",
            message: "Bad entry",
            details: {
                path: "plugins.assembly[0]"
            },
            raw: assemblyDiagnostics.issues[0]
        }, {
            source: "assembly",
            check: "assembly",
            code: "missing-entry",
            severity: "warning",
            message: "Missing entry",
            raw: assemblyDiagnostics.issues[1]
        }, {
            source: "layout",
            check: "layout",
            code: "layout-normalization-failed",
            severity: "error",
            message: "Bad layout",
            details: {
                path: "layout.children"
            },
            raw: layoutDiagnostics.issues[0]
        }, {
            source: "theme",
            check: "theme",
            code: "invalid-runtime-theme-config",
            severity: "error",
            message: "Bad theme",
            details: {
                path: "theme.templates.Frame"
            },
            raw: themeDiagnostics.issues[0]
        }, {
            source: "deferred",
            check: "deferred",
            code: "deferred-activation-issue",
            severity: "error",
            message: "Deferred plugin has activation issues",
            details: {
                pluginId: "LazyTool",
                instanceId: null
            },
            raw: deferredHealth.activationIssues[0]
        }, {
            source: "deferred",
            check: "deferred",
            code: "deferred-requirement-issue",
            severity: "error",
            message: "Deferred plugin has requirement issues",
            details: {
                pluginId: "LazyTool",
                instanceId: null
            },
            raw: deferredHealth.requirementIssues[0]
        }, {
            source: "dispatch",
            check: "dispatch",
            code: "dispatch-error",
            severity: "error",
            message: "handler failed",
            details: {
                index: 0,
                phase: "dispatch"
            },
            raw: dispatchErrorLog[0]
        }]);
        expect(deferredOptions).toEqual({
            includeOptional: true
        });
        api.clearDispatchErrorLog();
        expect(dispatchErrorLogCleared).toBe(true);
        expect(api.getDispatchErrorLog()).toEqual([]);
        expect(api.getSender()).toBe(sender);
        expect(api.getPluginDefinitionRegistry()).toBe(definitionRegistry);
        expect(api.getPluginInstanceRegistry()).toBe(instanceRegistry);
        expect(api.getPluginInstanceResolver()).toBe(instanceResolver);
        expect(api.getCapabilityResolver()).toBe(capabilityResolver);
        expect(api.getPluginReferenceResolver()).toBe(referenceResolver);
        expect(api.getPluginDefinition("TabbedPane")).toBe(definition);
        expect(api.describePluginReference("TabbedPane")).toEqual({
            pluginId: "TabbedPane"
        });
        expect(api.getPluginAssemblyDiagnostics()).toEqual({
            healthy: false,
            summary: {
                catalogDefinitions: 1,
                assemblyEntries: 1,
                issues: 2,
                errors: 1,
                warnings: 1
            },
            issues: [{
                code: "bad-entry",
                severity: "error",
                message: "Bad entry",
                details: {
                    path: "plugins.assembly[0]"
                }
            }, {
                code: "missing-entry",
                severity: "warning",
                message: "Missing entry"
            }]
        });
        expect(api.getLayoutDiagnostics()).toEqual({
            healthy: false,
            summary: {
                children: 2,
                runtimeNodes: 2,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [{
                code: "layout-normalization-failed",
                severity: "error",
                message: "Bad layout",
                details: {
                    path: "layout.children"
                }
            }]
        });
        expect(api.getThemeDiagnostics()).toEqual({
            healthy: false,
            summary: {
                templates: 1,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [{
                code: "invalid-runtime-theme-config",
                severity: "error",
                message: "Bad theme",
                details: {
                    path: "theme.templates.Frame"
                }
            }]
        });

        api.sendMessage({
            head: "job",
            body: {
                name: "TEST"
            }
        });

        expect(sent).toEqual([{
            head: "job",
            body: {
                name: "TEST"
            }
        }]);
    });

    it("reports routing table identity issues in runtime health", () => {
        let routeTableDiagnostics = {
            routeCount: 3,
            roomCount: 2,
            ownerRouteCount: 1,
            fanOutRouteCount: 1,
            unknownRouteCount: 1,
            unscopedRouteCount: 1,
            subscriptionRouteCount: 1,
            subscriptionSubscriberCount: 2,
            unscopedSubscriptionRouteCount: 1,
            unscopedSubscriptionSubscriberCount: 2,
            globalSubscriptionRouteCount: 1,
            globalSubscriptionSubscriberCount: 2,
            routes: [{
                name: "OPEN_CONTEXT",
                family: "command",
                familyKey: "command",
                room: "workspace.editor",
                roomKey: "workspace.editor",
                routeType: "owner",
                owner: {
                    pluginId: "WorkspaceHost",
                    instanceId: null
                }
            }, {
                name: "TOPIC_CHANGED",
                family: "event",
                familyKey: "event",
                room: "workspace.editor",
                roomKey: "workspace.editor",
                routeType: "fan-out",
                publisher: {
                    pluginId: "TopicPublisher",
                    instanceId: null
                },
                subscriberCount: 2,
                subscriptions: [{
                    scope: "global",
                    room: null,
                    roomKey: "__unscoped__",
                    subscriberCount: 2,
                    subscribers: [{
                        pluginId: "TopicSubscriber",
                        instanceId: "topicSubscriber"
                    }, {
                        pluginId: "BrokenSubscriber",
                        instanceId: null
                    }]
                }]
            }, {
                name: "MYSTERY",
                family: "event",
                familyKey: "event",
                room: null,
                roomKey: "__unscoped__",
                routeType: "unknown"
            }]
        };
        let api = createRuntimeDebugApi(() => ({
            config: {
                getPluginAssemblyDiagnostics() {
                    return {
                        healthy: true,
                        summary: {
                            issues: 0,
                            errors: 0,
                            warnings: 0
                        },
                        issues: []
                    };
                },
                getLayoutDiagnostics() {
                    return {
                        healthy: true,
                        summary: {
                            issues: 0,
                            errors: 0,
                            warnings: 0
                        },
                        issues: []
                    };
                }
            },
            bus: {
                getDispatchErrorLog() {
                    return [];
                },
                getMessageRouter() {
                    return {
                        getRouteTableDiagnostics() {
                            return routeTableDiagnostics;
                        }
                    };
                }
            }
        }));

        let health = api.getHealth();

        expect(health).toMatchObject({
            healthy: false,
            status: "degraded",
            summary: {
                issues: 4,
                routeCount: 3,
                routeRoomCount: 2,
                ownerRouteCount: 1,
                fanOutRouteCount: 1,
                unknownRouteCount: 1,
                unscopedRouteCount: 1,
                subscriptionRouteCount: 1,
                subscriptionSubscriberCount: 2,
                unscopedSubscriptionRouteCount: 1,
                unscopedSubscriptionSubscriberCount: 2,
                globalSubscriptionRouteCount: 1,
                globalSubscriptionSubscriberCount: 2,
                routingIssues: 4,
                routingErrors: 4,
                routingWarnings: 0
            },
            checks: {
                routing: {
                    healthy: false,
                    diagnostics: routeTableDiagnostics,
                    summary: {
                        issues: 4,
                        errors: 4,
                        warnings: 0
                    }
                }
            }
        });
        expect(health.issues.map((issue) => issue.code)).toEqual([
            "route-owner-missing-runtime-identity",
            "route-publisher-missing-runtime-identity",
            "route-subscriber-missing-runtime-identity",
            "unknown-route-type"
        ]);
        expect(health.issues[0]).toMatchObject({
            source: "routing",
            check: "routing",
            severity: "error",
            details: {
                routeIndex: 0,
                name: "OPEN_CONTEXT",
                family: "command",
                room: "workspace.editor",
                routeType: "owner",
                identityRole: "owner",
                pluginId: "WorkspaceHost",
                instanceId: null
            }
        });
        expect(health.issues[2]).toMatchObject({
            details: {
                routeIndex: 1,
                subscriptionIndex: 0,
                subscriberIndex: 1,
                scope: "global",
                subscriptionRoom: null,
                pluginId: "BrokenSubscriber",
                instanceId: null
            }
        });
    });

    it("does not expose ambiguous pluginId-only facade references", () => {
        let leftDefinition = {
            pluginId: "GenericTabs",
            runtime: {
                instanceId: "leftTabs"
            }
        };
        let rightDefinition = {
            pluginId: "GenericTabs",
            runtime: {
                instanceId: "rightTabs"
            }
        };
        let leftAssembly = {
            target: {
                pluginId: "GenericTabs",
                instanceId: "leftTabs"
            }
        };
        let rightAssembly = {
            target: {
                pluginId: "GenericTabs",
                instanceId: "rightTabs"
            }
        };
        let rightDescription = {
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        };
        let definitionRegistry = {
            getDefinition(ref) {
                if (ref != null && typeof ref === "object" && ref.instanceId === "rightTabs") {
                    return rightDefinition;
                }
                return ref === "GenericTabs" ? leftDefinition : null;
            },
            getDefinitionsByPluginId(pluginId) {
                return pluginId === "GenericTabs" ? [leftDefinition, rightDefinition] : [];
            }
        };
        let assemblyRegistry = {
            getEntry(ref) {
                if (ref != null && typeof ref === "object" && ref.instanceId === "rightTabs") {
                    return rightAssembly;
                }
                return ref === "GenericTabs" ? leftAssembly : null;
            },
            getEntriesByPluginId(pluginId) {
                return pluginId === "GenericTabs" ? [leftAssembly, rightAssembly] : [];
            }
        };
        let referenceResolver = {
            describe(ref) {
                if (ref != null && typeof ref === "object" && ref.instanceId === "rightTabs") {
                    return rightDescription;
                }
                return ref === "GenericTabs"
                    ? {
                        pluginId: "GenericTabs",
                        instanceId: "leftTabs"
                    }
                    : null;
            }
        };
        let runtime = {
            bus: {
                getPluginDefinitionRegistry() {
                    return definitionRegistry;
                },
                getPluginAssemblyRegistry() {
                    return assemblyRegistry;
                },
                getPluginReferenceResolver() {
                    return referenceResolver;
                },
                getPluginInstanceResolver() {
                    return {
                        resolveAllByPluginId(pluginId) {
                            return pluginId === "GenericTabs" ? [{}, {}] : [];
                        }
                    };
                }
            }
        };
        let api = createRuntimeDebugApi(() => runtime);

        expect(api.getPluginDefinition("GenericTabs")).toBe(null);
        expect(api.getPluginDefinition({
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        })).toBe(rightDefinition);
        expect(api.getPluginAssembly("GenericTabs")).toBe(null);
        expect(api.getPluginAssembly({
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        })).toBe(rightAssembly);
        expect(api.describePluginReference("GenericTabs")).toBe(null);
        expect(api.describePluginReference({
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        })).toBe(rightDescription);
    });

    it("keeps runtime health readable when diagnostic collectors fail", () => {
        let runtime = {
            config: {
                getPluginAssemblyDiagnostics() {
                    throw new Error("assembly failed");
                },
                getLayoutDiagnostics() {
                    throw new Error("layout failed");
                },
                getThemeDiagnostics() {
                    throw new Error("theme failed");
                }
            },
            bus: {
                getDispatchErrorLog() {
                    throw new Error("dispatch log failed");
                },
                getCausalityPolicy() {
                    throw new Error("causality policy failed");
                },
                getDeferredEndpointInspector() {
                    return {
                        getHealth() {
                            throw new Error("deferred failed");
                        }
                    };
                }
            }
        };
        let api = createRuntimeDebugApi(() => runtime);

        expect(api.getHealth()).toMatchObject({
            healthy: false,
            status: "degraded",
            summary: {
                issues: 7,
                assemblyIssues: 0,
                assemblyErrors: 0,
                assemblyWarnings: 0,
                layoutIssues: 0,
                layoutErrors: 0,
                layoutWarnings: 0,
                themeIssues: 0,
                themeErrors: 0,
                themeWarnings: 0,
                deferredActivationIssues: 0,
                deferredRequirementIssues: 0,
                dispatchErrors: 0,
                causalityPolicyEnabled: false,
                replayPolicyPackCount: 0,
                replayAllowlistCount: 0,
                replayRemapActive: false,
                replayRemapRuleCount: 0,
                replayRemapContextIdCount: 0,
                replayRemapInstanceIdCount: 0,
                replayCausalityPolicyRuntime: false,
                replayCausalityPolicyPolicyPack: false,
                replayCausalityPolicyExplicit: false,
                replayCausalityBlockGraphWarningsAll: false,
                replayCausalityBlockGraphWarningCount: 0,
                diagnosticErrors: 7
            },
            issues: [{
                source: "runtime-health",
                check: "assembly",
                code: "diagnostic-collector-error",
                severity: "error",
                message: "assembly failed",
                error: {
                    name: "Error",
                    message: "assembly failed"
                }
            }, {
                source: "runtime-health",
                check: "layout",
                code: "diagnostic-collector-error",
                severity: "error",
                message: "layout failed",
                error: {
                    name: "Error",
                    message: "layout failed"
                }
            }, {
                source: "runtime-health",
                check: "theme",
                code: "diagnostic-collector-error",
                severity: "error",
                message: "theme failed",
                error: {
                    name: "Error",
                    message: "theme failed"
                }
            }, {
                source: "runtime-health",
                check: "deferred",
                code: "diagnostic-collector-error",
                severity: "error",
                message: "deferred failed",
                error: {
                    name: "Error",
                    message: "deferred failed"
                }
            }, {
                source: "runtime-health",
                check: "dispatch",
                code: "diagnostic-collector-error",
                severity: "error",
                message: "dispatch log failed",
                error: {
                    name: "Error",
                    message: "dispatch log failed"
                }
            }, {
                source: "runtime-health",
                check: "causalityPolicy",
                code: "diagnostic-collector-error",
                severity: "error",
                message: "causality policy failed",
                error: {
                    name: "Error",
                    message: "causality policy failed"
                }
            }, {
                source: "runtime-health",
                check: "replayPolicy",
                code: "diagnostic-collector-error",
                severity: "error",
                message: "causality policy failed",
                error: {
                    name: "Error",
                    message: "causality policy failed"
                }
            }],
            checks: {
                assembly: {
                    healthy: false,
                    diagnostics: null,
                    error: {
                        name: "Error",
                        message: "assembly failed"
                    }
                },
                layout: {
                    healthy: false,
                    diagnostics: null,
                    error: {
                        name: "Error",
                        message: "layout failed"
                    }
                },
                theme: {
                    healthy: false,
                    diagnostics: null,
                    error: {
                        name: "Error",
                        message: "theme failed"
                    }
                },
                deferred: {
                    healthy: false,
                    health: null,
                    error: {
                        name: "Error",
                        message: "deferred failed"
                    }
                },
                dispatch: {
                    healthy: false,
                    errors: 0,
                    entries: [],
                    error: {
                        name: "Error",
                        message: "dispatch log failed"
                    }
                },
                causalityPolicy: {
                    healthy: false,
                    enabled: false,
                    policy: null,
                    error: {
                        name: "Error",
                        message: "causality policy failed"
                    }
                },
                replayPolicy: {
                    healthy: false,
                    diagnostics: null,
                    summary: {
                        policyPackCount: 0,
                        allowlistCount: 0,
                        remapActive: false,
                        remapRuleCount: 0,
                        remapContextIdCount: 0,
                        remapInstanceIdCount: 0,
                        causalityPolicyRuntime: false,
                        causalityPolicyPolicyPack: false,
                        causalityPolicyExplicit: false,
                        causalityBlockGraphWarningsAll: false,
                        causalityBlockGraphWarningCount: 0
                    },
                    error: {
                        name: "Error",
                        message: "causality policy failed"
                    }
                }
            }
        });
    });

    it("syncs the grouped runtime namespace against the bootstrap debug root", () => {
        let target = {
            __CH_BOOTSTRAP_DEBUG__: {}
        };
        let runtime = {
            bus: {
                getSender() {
                    return {
                        sendMessage: vi.fn()
                    };
                },
                getPluginDefinitionRegistry() {
                    return null;
                },
                getPluginInstanceRegistry() {
                    return null;
                },
                getPluginInstanceResolver() {
                    return null;
                },
                getCapabilityResolver() {
                    return null;
                },
                getPluginReferenceResolver() {
                    return null;
                }
            }
        };

        syncRuntimeDebugApi(target, () => runtime);
        expect(target.__CH_BOOTSTRAP_DEBUG__.runtime).toBeTruthy();
        expect(target.__CH_BOOTSTRAP_DEBUG__.runtime.getRuntime()).toBe(runtime);
        expect(target.__CH_BOOTSTRAP_DEBUG__.runtime.getBus()).toBe(runtime.bus);

        syncRuntimeDebugApi(target, () => null);
        expect(target.__CH_BOOTSTRAP_DEBUG__.runtime).toBeUndefined();
    });

});
