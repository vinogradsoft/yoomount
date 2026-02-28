(function () {
    function sleep(ms) {
        return new Promise(function (resolve) {
            setTimeout(resolve, ms);
        });
    }

    function waitFor(predicate, options) {
        let settings = options || {};
        let timeoutMs = Number.isInteger(settings.timeoutMs) ? settings.timeoutMs : 8000;
        let intervalMs = Number.isInteger(settings.intervalMs) ? settings.intervalMs : 25;
        let label = typeof settings.label === 'string' && settings.label.length > 0
            ? settings.label
            : 'condition';
        let startedAt = Date.now();

        return new Promise(function (resolve, reject) {
            let check = function () {
                let value;
                try {
                    value = predicate();
                } catch (error) {
                    reject(error);
                    return;
                }

                if (value) {
                    resolve(value);
                    return;
                }

                if (Date.now() - startedAt >= timeoutMs) {
                    reject(new Error('Timeout while waiting for ' + label));
                    return;
                }

                setTimeout(check, intervalMs);
            };

            check();
        });
    }

    function getDream() {
        return waitFor(function () {
            return window.Dream;
        }, {
            label: 'window.Dream'
        });
    }

    let smokeBootstrapPromise = null;

    async function ensureSmokeBootstrap() {
        if (window.__CH_DEBUG_BUS__) {
            return window.__CH_DEBUG_BUS__;
        }

        if (smokeBootstrapPromise != null) {
            return smokeBootstrapPromise;
        }

        smokeBootstrapPromise = getDream()
            .then(function (dream) {
                return fetch('/dist/env/studio.json')
                    .then(function (response) {
                        if (!response.ok) {
                            throw new Error('Failed to load /dist/env/studio.json');
                        }
                        return response.json();
                    })
                    .then(function (jsonObject) {
                        return dream.startDreamApp({
                            jsonObject: jsonObject,
                            eventQueue: '/dist/eventqueue.js'
                        });
                    });
            })
            .then(function () {
                return waitFor(function () {
                    return window.__CH_DEBUG_BUS__;
                }, {
                    timeoutMs: 12000,
                    label: '__CH_DEBUG_BUS__'
                });
            });

        return smokeBootstrapPromise;
    }

    function getDebugApi() {
        return waitFor(function () {
            return window.__CH_BOOTSTRAP_DEBUG__;
        }, {
            label: '__CH_BOOTSTRAP_DEBUG__'
        });
    }

    function getDebugBus() {
        return ensureSmokeBootstrap();
    }

    function normalizeTrace(names) {
        window.__CH_BUS_TRACE_LOG__ = [];
        window.__CH_BUS_TRACE__ = {
            enabled: true,
            console: false,
            store: true,
            max: 100,
            includeRemote: false,
            phases: ['send', 'dispatch'],
            only: names
        };
    }

    function dispatchBusMessage(bus, message) {
        let context = bus && typeof bus.getDispatcherContext === 'function'
            ? bus.getDispatcherContext()
            : null;
        if (!context || typeof context.getSupport !== 'function') {
            throw new Error('Bus dispatcher context not found');
        }
        context.getSupport(message.name).accept(message);
    }

    function getTraceBody(entry) {
        if (!entry || entry.payload == null) {
            return null;
        }

        if (entry.phase === 'send') {
            return entry.payload.body || null;
        }

        return entry.payload;
    }

    function getTraceMetaName(entry) {
        let body = getTraceBody(entry);
        return body && body.meta ? body.meta.name : null;
    }

    async function t11PublicApi() {
        let dream = await getDream();
        let debug = await getDebugApi();
        let report = {
            hasDreamGlobal: !!dream,
            hasDebugGlobal: !!debug,
            hasAppNamespace: typeof (dream && dream.app && dream.app.startDreamApp) === 'function',
            hasBootstrapNamespace: typeof (dream && dream.bootstrap && dream.bootstrap.PlatformBootstrap) === 'function',
            hasBusNamespace: typeof (dream && dream.bus && dream.bus.classifyBusEnvelope) === 'function',
            hasComponentsNamespace: typeof (dream && dream.components && dream.components.Frame) === 'function',
            hasDndNamespace: typeof (dream && dream.dnd && dream.dnd.DnDService) === 'function',
            flatStartAvailable: typeof (dream && dream.startDreamApp) === 'function',
            debugBootstrapMirrorsDream: dream && debug && dream.bootstrap.PlatformBootstrap === debug.bootstrap.PlatformBootstrap,
            debugBusMirrorsDream: dream && debug && dream.bus.Bus === debug.bus.Bus,
            debugComponentsMirrorsDream: dream && debug && dream.components.TabbedPane === debug.components.TabbedPane,
            debugDndMirrorsDream: dream && debug && dream.dnd.DnDService === debug.dnd.DnDService,
            workspaceIntentOpen: dream && dream.components && dream.components.WORKSPACE_INTENTS
                ? dream.components.WORKSPACE_INTENTS.OPEN_CONTEXT
                : null,
            dndPluginSlotType: dream && dream.dnd && dream.dnd.DND_CONTENT_TYPES
                ? dream.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT
                : null,
            ok: false
        };

        report.ok =
            report.hasDreamGlobal === true &&
            report.hasDebugGlobal === true &&
            report.hasAppNamespace === true &&
            report.hasBootstrapNamespace === true &&
            report.hasBusNamespace === true &&
            report.hasComponentsNamespace === true &&
            report.hasDndNamespace === true &&
            report.flatStartAvailable === true &&
            report.debugBootstrapMirrorsDream === true &&
            report.debugBusMirrorsDream === true &&
            report.debugComponentsMirrorsDream === true &&
            report.debugDndMirrorsDream === true &&
            report.workspaceIntentOpen === 'WORKSPACE_OPEN_CONTEXT' &&
            report.dndPluginSlotType === 'plugin-slot';

        return report;
    }

    async function t5PlatformBootstrap() {
        let dream = await getDream();
        let previousDebugBus = window.__CH_DEBUG_BUS__;
        let rootId = 'ch-t5-bootstrap-smoke-root';
        let root = document.getElementById(rootId);
        if (root) {
            root.remove();
        }

        root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let bootstrap = new dream.bootstrap.PlatformBootstrap({
            frameFactory() {
                let frame = new dream.components.Frame();
                frame.setInsertSpaceSelector('#' + rootId);
                return frame;
            }
        });

        let result = await bootstrap.start({
            jsonObject: {
                name: 'Probe',
                title: 'Probe',
                description: 'T5 smoke',
                children: [],
                plugins: [],
                styles: {}
            },
            eventQueue: 'dist/eventqueue.js'
        });

        let frame = result.frame;
        let runtimeConfig = frame.getRuntimeConfig();
        let report = {
            hasRuntimeConfig: !!runtimeConfig,
            eventQueue: runtimeConfig ? runtimeConfig.getEventQueue() : null,
            pluginsCount: Array.isArray(runtimeConfig && runtimeConfig.getJsonObject && runtimeConfig.getJsonObject().plugins)
                ? runtimeConfig.getJsonObject().plugins.length
                : null,
            rootRendered: root.querySelector('.cmln-frame') != null,
            busAvailable: !!(frame.getView() && frame.getView().bus),
            ok: false
        };

        report.ok =
            report.hasRuntimeConfig === true &&
            report.eventQueue === 'dist/eventqueue.js' &&
            report.pluginsCount === 0 &&
            report.rootRendered === true &&
            report.busAvailable === true;

        root.remove();
        window.__CH_DEBUG_BUS__ = previousDebugBus;
        return report;
    }

    async function t7LoaderError() {
        let bus = await getDebugBus();
        normalizeTrace(['REGISTER_START', 'REGISTER_COMPLETE', 'LOAD_ERROR']);

        let pluginName = '__MissingGlobalSmoke_' + Date.now();
        let scriptUrl = URL.createObjectURL(new Blob([
            'globalThis.__someOtherExport = { loaded: true };'
        ], {type: 'text/javascript'}));

        dispatchBusMessage(bus, {
            name: 'REGISTER_PLUGIN',
            meta: {
                name: pluginName,
                self: {
                    src: scriptUrl,
                    type: 'text/javascript'
                }
            },
            priority: 1
        });

        await waitFor(function () {
            let records = Array.isArray(window.__CH_BUS_TRACE_LOG__) ? window.__CH_BUS_TRACE_LOG__ : [];
            return records.some(function (entry) {
                return entry.phase === 'send' &&
                    getTraceMetaName(entry) === pluginName &&
                    (entry.name === 'LOAD_ERROR' || entry.name === 'REGISTER_COMPLETE');
            });
        }, {
            timeoutMs: 4000,
            label: 't7 loader error records'
        });

        let records = (Array.isArray(window.__CH_BUS_TRACE_LOG__) ? window.__CH_BUS_TRACE_LOG__ : []).filter(function (entry) {
            return getTraceMetaName(entry) === pluginName;
        });
        let loadErrorEntry = records.find(function (entry) {
            return entry.name === 'LOAD_ERROR' && entry.phase === 'send';
        });
        let loadErrorBody = getTraceBody(loadErrorEntry);
        let loadError = loadErrorBody && loadErrorBody.meta ? loadErrorBody.meta.loadError : null;

        let report = {
            eventNames: records.map(function (entry) {
                return entry.phase + ':' + entry.name;
            }),
            loadError: loadError,
            ok: false
        };

        report.ok =
            report.eventNames.includes('send:REGISTER_START') &&
            report.eventNames.includes('send:LOAD_ERROR') &&
            !report.eventNames.includes('send:REGISTER_COMPLETE') &&
            loadError &&
            loadError.code === 'PLUGIN_GLOBAL_NOT_FOUND' &&
            loadError.phase === 'register' &&
            loadError.pluginName === pluginName &&
            loadError.assetSrc === scriptUrl &&
            loadError.assetTag === 'script';

        URL.revokeObjectURL(scriptUrl);
        return report;
    }

    async function t7DomModuleUpdate() {
        let bus = await getDebugBus();
        let storage = bus.getPluginStorage();
        if (!storage) {
            throw new Error('Bus storage not found');
        }

        normalizeTrace(['REGISTER_START', 'REGISTER_COMPLETE', 'UPDATE_START', 'UPDATE_COMPLETE', 'LOAD_ERROR']);

        let pluginName = '__DomModuleUpdateSmoke_' + Date.now();
        let counterKey = '__domModuleUpdateCounter_' + Date.now();
        let moduleUrl = URL.createObjectURL(new Blob([[
            'globalThis[' + JSON.stringify(counterKey) + '] = (globalThis[' + JSON.stringify(counterKey) + '] || 0) + 1;',
            'const version = globalThis[' + JSON.stringify(counterKey) + '];',
            'globalThis.__CH_REGISTER_MODULE_PLUGIN__(' + JSON.stringify(pluginName) + ', {',
            'getName() { return ' + JSON.stringify(pluginName) + '; },',
            'getVersion() { return version; },',
            'setSender(sender) { this.sender = sender; },',
            'getAcceptMessageMap() { return {}; }',
            '});'
        ].join('\n')], {type: 'text/javascript'}));

        let meta = {
            name: pluginName,
            loader: {
                mode: 'dom-module'
            },
            self: {
                src: moduleUrl,
                type: 'module'
            }
        };

        dispatchBusMessage(bus, {
            name: 'REGISTER_PLUGIN',
            meta: meta,
            priority: 1
        });

        await waitFor(function () {
            let records = Array.isArray(window.__CH_BUS_TRACE_LOG__) ? window.__CH_BUS_TRACE_LOG__ : [];
            return records.some(function (entry) {
                return entry.phase === 'send' &&
                    getTraceMetaName(entry) === pluginName &&
                    (entry.name === 'REGISTER_COMPLETE' || entry.name === 'LOAD_ERROR');
            });
        }, {
            timeoutMs: 4000,
            label: 't7 dom module register'
        });

        let beforeUpdatePlugin = storage.getPluginByName(pluginName);
        let beforeUpdateVersion = beforeUpdatePlugin && typeof beforeUpdatePlugin.getVersion === 'function'
            ? beforeUpdatePlugin.getVersion()
            : null;

        dispatchBusMessage(bus, {
            name: 'UPDATE_PLUGIN',
            meta: meta,
            priority: 1
        });

        await waitFor(function () {
            let records = Array.isArray(window.__CH_BUS_TRACE_LOG__) ? window.__CH_BUS_TRACE_LOG__ : [];
            return records.some(function (entry) {
                return entry.phase === 'send' &&
                    getTraceMetaName(entry) === pluginName &&
                    (entry.name === 'UPDATE_COMPLETE' || entry.name === 'LOAD_ERROR');
            });
        }, {
            timeoutMs: 4000,
            label: 't7 dom module update'
        });

        let afterUpdatePlugin = storage.getPluginByName(pluginName);
        let afterUpdateVersion = afterUpdatePlugin && typeof afterUpdatePlugin.getVersion === 'function'
            ? afterUpdatePlugin.getVersion()
            : null;
        let resolvedModule = typeof window.__CH_RESOLVE_MODULE_PLUGIN__ === 'function'
            ? window.__CH_RESOLVE_MODULE_PLUGIN__(pluginName)
            : null;
        let resolvedVersion = resolvedModule && typeof resolvedModule.getVersion === 'function'
            ? resolvedModule.getVersion()
            : null;
        let records = (Array.isArray(window.__CH_BUS_TRACE_LOG__) ? window.__CH_BUS_TRACE_LOG__ : []).filter(function (entry) {
            return getTraceMetaName(entry) === pluginName;
        });

        let report = {
            eventNames: records.map(function (entry) {
                return entry.phase + ':' + entry.name;
            }),
            beforeUpdateVersion: beforeUpdateVersion,
            afterUpdateVersion: afterUpdateVersion,
            resolvedVersion: resolvedVersion,
            replacedInstance: beforeUpdatePlugin !== afterUpdatePlugin,
            ok: false
        };

        report.ok =
            report.eventNames.includes('send:REGISTER_COMPLETE') &&
            report.eventNames.includes('send:UPDATE_START') &&
            report.eventNames.includes('send:UPDATE_COMPLETE') &&
            !report.eventNames.includes('send:LOAD_ERROR') &&
            report.beforeUpdateVersion === 1 &&
            report.afterUpdateVersion === 2 &&
            report.resolvedVersion === 2 &&
            report.replacedInstance === true;

        storage.unregisterPlugin(pluginName);
        if (typeof window.__CH_UNREGISTER_MODULE_PLUGIN__ === 'function') {
            window.__CH_UNREGISTER_MODULE_PLUGIN__(pluginName);
        }
        delete window[counterKey];
        URL.revokeObjectURL(moduleUrl);

        return report;
    }

    async function t9SnapshotHistory() {
        let dream = await getDream();
        let tabbedPane = new dream.components.TabbedPane();

        let contextA = tabbedPane.openWorkspaceContext({title: 'A'});
        tabbedPane.captureWorkspaceSnapshot({step: 'A1'}, 'A1');
        tabbedPane.captureWorkspaceSnapshot({step: 'A2'}, 'A2');
        let undoA = tabbedPane.undoWorkspaceSnapshot();
        tabbedPane.captureWorkspaceSnapshot({step: 'A3'}, 'A3');

        let contextB = tabbedPane.openWorkspaceContext({title: 'B'});
        tabbedPane.captureWorkspaceSnapshot({step: 'B1'}, 'B1');
        tabbedPane.captureWorkspaceSnapshot({step: 'B2'}, 'B2');
        let undoB = tabbedPane.undoWorkspaceSnapshot();
        let redoB = tabbedPane.redoWorkspaceSnapshot();

        tabbedPane.selectWorkspaceContext(contextA);
        let currentA = tabbedPane.getCurrentWorkspaceSnapshot();

        tabbedPane.selectWorkspaceContext(contextB);
        tabbedPane.closeWorkspaceContext(contextB);

        let historyRuntime = tabbedPane.getSnapshotHistoryRuntime();
        let currentAfterClose = tabbedPane.getCurrentWorkspaceSnapshot();
        let report = {
            undoA: undoA ? undoA.getState().step : null,
            currentA: currentA ? currentA.getState().step : null,
            canRedoAAfterBranch: tabbedPane.canRedoWorkspaceSnapshot(),
            undoB: undoB ? undoB.getState().step : null,
            redoB: redoB ? redoB.getState().step : null,
            currentContextAfterClose: historyRuntime.getCurrentContextId(),
            currentAfterClose: currentAfterClose ? currentAfterClose.getState().step : null,
            sizeAfterClose: tabbedPane.getSnapshotHistoryRuntime().size(),
            ok: false
        };

        report.ok =
            report.undoA === 'A1' &&
            report.currentA === 'A3' &&
            report.canRedoAAfterBranch === false &&
            report.undoB === 'B1' &&
            report.redoB === 'B2' &&
            report.currentContextAfterClose === contextA &&
            report.currentAfterClose === 'A3' &&
            report.sizeAfterClose === 2;

        return report;
    }

    async function t10TabReorder() {
        let dream = await getDream();
        let tabbedPane = new dream.components.TabbedPane();

        let firstId = tabbedPane.openWorkspaceContext({title: 'A'});
        tabbedPane.openWorkspaceContext({title: 'B'});
        let thirdId = tabbedPane.openWorkspaceContext({title: 'C'});

        let tabs = tabbedPane.getTabs();
        let firstTab = tabs.find(function (tab) {
            return tab.getId() === firstId;
        });
        let thirdTab = tabs.find(function (tab) {
            return tab.getId() === thirdId;
        });

        let service = new dream.dnd.DnDService();
        service.registerSource(thirdTab);
        service.registerTarget(firstTab);
        service.registerTarget(thirdTab);

        service.beginDrag({sourceId: thirdTab.getDnDSourceSpec().id});
        let rejectSelf = service.enterTarget(thirdTab.getDnDTargetSpec().id);
        service.cancel('self-check');

        service.beginDrag({sourceId: thirdTab.getDnDSourceSpec().id});
        let accepted = service.enterTarget(firstTab.getDnDTargetSpec().id);
        let dropped = service.drop(firstTab.getDnDTargetSpec().id);

        let labels = tabbedPane.getTabDescriptors().map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = tabbedPane.getSelectedTabContextId();
        let activeDescriptor = tabbedPane.getTabDescriptors().find(function (descriptor) {
            return descriptor.active;
        });
        let report = {
            rejectSelfAccepted: rejectSelf.accepted,
            rejectSelfReason: rejectSelf.reason,
            accepted: accepted.accepted,
            effect: accepted.effect,
            moved: dropped.result ? dropped.result.moved : null,
            labels: labels,
            activeContextId: activeContextId,
            activeLabel: activeDescriptor ? activeDescriptor.label : null,
            ok: false
        };

        report.ok =
            report.rejectSelfAccepted === false &&
            report.rejectSelfReason === 'same-source' &&
            report.accepted === true &&
            report.effect === dream.dnd.DND_EFFECTS.MOVE &&
            report.moved === true &&
            report.labels.length === 3 &&
            report.labels[0] === 'C' &&
            report.labels[1] === 'A' &&
            report.labels[2] === 'B' &&
            report.activeContextId === thirdId &&
            report.activeLabel === 'C';

        return report;
    }

    let scenarios = {
        't11-public-api': t11PublicApi,
        't5-platform-bootstrap': t5PlatformBootstrap,
        't7-loader-error': t7LoaderError,
        't7-dom-module-update': t7DomModuleUpdate,
        't9-snapshot-history': t9SnapshotHistory,
        't10-tab-reorder': t10TabReorder
    };

    window.__CH_SMOKE_SCENARIOS__ = scenarios;
    window.__CH_SMOKE_DEFAULT_SUITE__ = [
        't11-public-api',
        't5-platform-bootstrap',
        't7-loader-error',
        't7-dom-module-update',
        't9-snapshot-history',
        't10-tab-reorder'
    ];
})();
