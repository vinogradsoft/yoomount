(function () {
    function sleep(ms) {
        return new Promise(function (resolve) {
            setTimeout(resolve, ms);
        });
    }

    function getActiveSmokeContextId(tabbedPane) {
        return tabbedPane != null && typeof tabbedPane.getActiveContextId === 'function'
            ? tabbedPane.getActiveContextId()
            : null;
    }

    function openSmokeWorkspaceContext(tabbedPane, input = {}) {
        let opened = tabbedPane != null && typeof tabbedPane.openContext === 'function'
            ? tabbedPane.openContext(input)
            : null;
        return opened != null ? opened.contextId : null;
    }

    function selectSmokeWorkspaceContext(tabbedPane, contextId) {
        return tabbedPane != null && typeof tabbedPane.selectContext === 'function'
            ? tabbedPane.selectContext(contextId)
            : false;
    }

    function closeSmokeWorkspaceContext(tabbedPane, contextId) {
        return tabbedPane != null && typeof tabbedPane.closeContext === 'function'
            ? tabbedPane.closeContext(contextId)
            : false;
    }

    function closeActiveSmokeWorkspaceContext(tabbedPane) {
        let contextId = getActiveSmokeContextId(tabbedPane);
        return typeof contextId === 'string' && contextId.length > 0
            ? closeSmokeWorkspaceContext(tabbedPane, contextId)
            : false;
    }

    function getSmokeTabContainer(tabbedPane) {
        return tabbedPane != null && typeof tabbedPane.getTabContainer === 'function'
            ? tabbedPane.getTabContainer()
            : null;
    }

    function getSmokeTabDescriptors(tabbedPane) {
        return tabbedPane != null && typeof tabbedPane.getContextDescriptors === 'function'
            ? tabbedPane.getContextDescriptors()
            : [];
    }

    function getSmokeTabDescriptorByIndex(tabbedPane, index) {
        let descriptors = getSmokeTabDescriptors(tabbedPane);
        return Number.isInteger(index) && index >= 0 && index < descriptors.length
            ? descriptors[index]
            : null;
    }

    function resolveSmokeTabId(tabbedPane, reference) {
        if (typeof reference === 'string' && reference.length > 0) {
            return reference;
        }

        if (Number.isInteger(reference)) {
            let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, reference);
            return descriptor != null && typeof descriptor.contextId === 'string'
                ? descriptor.contextId
                : null;
        }

        if (reference != null && typeof reference === 'object') {
            if (typeof reference.tabId === 'string' && reference.tabId.length > 0) {
                return reference.tabId;
            }
            if (typeof reference.contextId === 'string' && reference.contextId.length > 0) {
                return reference.contextId;
            }
            if (Number.isInteger(reference.index)) {
                let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, reference.index);
                return descriptor != null && typeof descriptor.contextId === 'string'
                    ? descriptor.contextId
                    : null;
            }
        }

        return null;
    }

    function syncSmokeTabContentHost(tabbedPane) {
        if (tabbedPane != null && typeof tabbedPane.syncContentHost === 'function') {
            tabbedPane.syncContentHost();
        }
    }

    function getSmokeTabs(tabbedPane) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        return tabContainer != null && typeof tabContainer.getTabs === 'function'
            ? tabContainer.getTabs()
            : [];
    }

    function countSmokeTabs(tabbedPane) {
        return getSmokeTabDescriptors(tabbedPane).length;
    }

    function getSmokeTabById(tabbedPane, tabId) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        return tabContainer != null && typeof tabContainer.getTabById === 'function'
            ? tabContainer.getTabById(tabId)
            : null;
    }

    function getSelectedSmokeTabId(tabbedPane) {
        return getActiveSmokeContextId(tabbedPane);
    }

    function getSelectedSmokeTabIndex(tabbedPane) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        if (tabContainer != null && typeof tabContainer.getSelectedTabIndex === 'function') {
            return tabContainer.getSelectedTabIndex();
        }

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null && descriptors[i].active === true) {
                return i;
            }
        }

        return -1;
    }

    function addSmokeTab(tabbedPane, tab, options = {}) {
        if (tabbedPane == null || typeof tabbedPane.openContext !== 'function') {
            return null;
        }

        let openInput = {
            ...options
        };
        let tabId = tab != null && typeof tab.getId === 'function'
            ? tab.getId()
            : null;
        if (typeof tabId === 'string' && tabId.length > 0) {
            openInput.contextId = tabId;
        }

        let opened = tabbedPane.openContext(openInput);
        let contextId = opened != null ? opened.contextId : null;
        return {
            index: opened != null ? opened.index : -1,
            tabId: contextId,
            tab: getSmokeTabById(tabbedPane, contextId)
        };
    }

    function insertSmokeTab(tabbedPane, index, tab, options = {}) {
        if (tabbedPane == null || typeof tabbedPane.openContext !== 'function') {
            return {
                index: -1,
                tabId: null,
                tab: null
            };
        }

        let openInput = {
            ...options,
            index: index
        };
        let tabId = tab != null && typeof tab.getId === 'function'
            ? tab.getId()
            : null;
        if (typeof tabId === 'string' && tabId.length > 0) {
            openInput.contextId = tabId;
        }

        let opened = tabbedPane.openContext(openInput);
        let contextId = opened != null ? opened.contextId : null;
        return {
            index: opened != null ? opened.index : -1,
            tabId: contextId,
            tab: getSmokeTabById(tabbedPane, contextId)
        };
    }

    function selectSmokeTabById(tabbedPane, tabId) {
        return tabbedPane != null && typeof tabbedPane.selectContext === 'function'
            ? tabbedPane.selectContext(tabId)
            : false;
    }

    function removeSmokeTabById(tabbedPane, tabId) {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        if (tabContainer == null || typeof tabContainer.removeTabById !== 'function') {
            return null;
        }

        let removed = tabContainer.removeTabById(tabId);
        if (removed == null) {
            return null;
        }

        let host = tabbedPane != null && typeof tabbedPane.getContentHost === 'function'
            ? tabbedPane.getContentHost()
            : null;
        if (host != null && typeof host.unregister === 'function') {
            host.unregister(tabId);
        }

        syncSmokeTabContentHost(tabbedPane);
        return removed;
    }

    function moveSmokeTabById(tabbedPane, sourceTabId, targetTabId, position = 'before') {
        let tabContainer = getSmokeTabContainer(tabbedPane);
        if (tabContainer == null || typeof tabContainer.moveTabById !== 'function') {
            return false;
        }

        let moved = tabContainer.moveTabById(sourceTabId, targetTabId, position);
        if (moved) {
            syncSmokeTabContentHost(tabbedPane);
        }
        return moved;
    }

    function updateSmokeTab(tabbedPane, reference, patch) {
        if (tabbedPane == null || typeof tabbedPane.updateContext !== 'function') {
            return false;
        }

        let tabId = resolveSmokeTabId(tabbedPane, reference);
        return tabId != null ? tabbedPane.updateContext(tabId, patch) : false;
    }

    function setSmokeTabTitle(tabbedPane, index, title) {
        return updateSmokeTab(tabbedPane, index, {title: title});
    }

    function setSmokeTabIcon(tabbedPane, index, icon) {
        return updateSmokeTab(tabbedPane, index, {icon: icon});
    }

    function setSmokeTabClosable(tabbedPane, index, closable) {
        return updateSmokeTab(tabbedPane, index, {closable: closable});
    }

    function getSmokeTabIndexOfTitle(tabbedPane, title) {
        return getSmokeTabDescriptors(tabbedPane).findIndex(function (descriptor) {
            return descriptor != null && descriptor.label === title;
        });
    }

    function getSmokeTabTitle(tabbedPane, index) {
        let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, index);
        return descriptor != null ? descriptor.label : null;
    }

    function getSmokeTabIcon(tabbedPane, index) {
        let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, index);
        return descriptor != null ? descriptor.icon : null;
    }

    function isSmokeTabClosable(tabbedPane, index) {
        let descriptor = getSmokeTabDescriptorByIndex(tabbedPane, index);
        return descriptor != null ? descriptor.closable === true : false;
    }

    function normalizeSmokeTabIntents(intents = {}) {
        return {
            select: typeof intents.SELECT_TAB === 'string'
                ? intents.SELECT_TAB
                : (typeof intents.select === 'string' ? intents.select : 'TABBED_PANE_SELECT_TAB'),
            close: typeof intents.CLOSE_TAB === 'string'
                ? intents.CLOSE_TAB
                : (typeof intents.close === 'string' ? intents.close : 'TABBED_PANE_CLOSE_TAB'),
            move: typeof intents.MOVE_TAB === 'string'
                ? intents.MOVE_TAB
                : (typeof intents.move === 'string' ? intents.move : 'TABBED_PANE_MOVE_TAB'),
            update: typeof intents.UPDATE_TAB === 'string'
                ? intents.UPDATE_TAB
                : (typeof intents.update === 'string' ? intents.update : 'TABBED_PANE_UPDATE_TAB')
        };
    }

    function applySmokeTabIntent(tabbedPane, intents, intent, payload = {}) {
        let normalizedIntents = normalizeSmokeTabIntents(intents);
        let intentName = typeof intent === 'string'
            ? intent
            : (intent != null && typeof intent === 'object' && typeof intent.name === 'string'
                ? intent.name
                : null);
        let meta = intent != null && typeof intent === 'object' && intent.meta != null && typeof intent.meta === 'object'
            ? intent.meta
            : payload;

        if (intentName === normalizedIntents.select) {
            let tabId = resolveSmokeTabId(tabbedPane, meta);
            return tabId != null ? selectSmokeTabById(tabbedPane, tabId) : false;
        }

        if (intentName === normalizedIntents.close) {
            let tabId = resolveSmokeTabId(tabbedPane, meta);
            return tabId != null ? closeSmokeWorkspaceContext(tabbedPane, tabId) : false;
        }

        if (intentName === normalizedIntents.move) {
            let sourceTabId = typeof meta.sourceTabId === 'string'
                ? meta.sourceTabId
                : resolveSmokeTabId(tabbedPane, {index: meta.fromIndex});
            let targetTabId = typeof meta.targetTabId === 'string'
                ? meta.targetTabId
                : resolveSmokeTabId(tabbedPane, {index: meta.toIndex});
            return sourceTabId != null
                && targetTabId != null
                && tabbedPane != null
                && typeof tabbedPane.moveContext === 'function'
                ? tabbedPane.moveContext(sourceTabId, targetTabId, meta.position || 'before')
                : false;
        }

        if (intentName === normalizedIntents.update) {
            return meta != null && typeof meta.patch === 'object'
                ? updateSmokeTab(tabbedPane, meta, meta.patch)
                : false;
        }

        return false;
    }

    function requestSmokeSelectTab(tabbedPane, intents, payload = {}) {
        let normalizedIntents = normalizeSmokeTabIntents(intents);
        let sender = tabbedPane != null && typeof tabbedPane.getSender === 'function'
            ? tabbedPane.getSender()
            : null;
        if (sender != null && typeof sender.sendMessage === 'function') {
            return sender.sendMessage({
                head: 'job',
                body: {
                    name: normalizedIntents.select,
                    family: 'command',
                    room: 'workspace.host',
                    meta: payload,
                    priority: 1
                }
            });
        }

        let resolvedTabId = resolveSmokeTabId(tabbedPane, payload);
        if (resolvedTabId != null && getActiveSmokeContextId(tabbedPane) === resolvedTabId) {
            return true;
        }

        return applySmokeTabIntent(tabbedPane, normalizedIntents, normalizedIntents.select, payload);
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

    function getRawYoomount() {
        return waitFor(function () {
            return window.Yoomount;
        }, {
            label: 'window.Yoomount'
        });
    }

    function getYoomount() {
        return getRawYoomount().then(function (yoomount) {
            return yoomount;
        });
    }

    function getWorkspaceIntentNames(yoomount) {
        let intents = yoomount && yoomount.components ? yoomount.components.WORKSPACE_INTENTS : null;
        if (intents && typeof intents === 'object') {
            return intents;
        }
        return {
            OPEN_CONTEXT: 'WORKSPACE_OPEN_CONTEXT',
            SELECT_CONTEXT: 'WORKSPACE_SELECT_CONTEXT',
            CLOSE_CONTEXT: 'WORKSPACE_CLOSE_CONTEXT',
            CLOSE_ACTIVE_CONTEXT: 'WORKSPACE_CLOSE_ACTIVE_CONTEXT',
            REGISTER_EDITOR_VIEW: 'WORKSPACE_REGISTER_EDITOR_VIEW',
            UNREGISTER_EDITOR_VIEW: 'WORKSPACE_UNREGISTER_EDITOR_VIEW',
            SET_ACTIVE_VIEW: 'WORKSPACE_SET_ACTIVE_VIEW'
        };
    }

    function createSmokeEditorManager() {
        return {
            switchEditor() {
                return true;
            },
            registerEditor() {
                return true;
            },
            unregisterEditor() {
                return null;
            }
        };
    }

    let smokeBootstrapPromise = null;

    function resolveRuntimeDebugBus() {
        let root = window.__CH_BOOTSTRAP_DEBUG__;
        let runtime = root && typeof root === 'object' ? root.runtime : null;
        return runtime && typeof runtime.getBus === 'function'
            ? runtime.getBus()
            : null;
    }

    async function ensureSmokeBootstrap() {
        let existingBus = resolveRuntimeDebugBus();
        if (existingBus) {
            return existingBus;
        }

        if (window.__CH_DEBUG_BUS__) {
            return window.__CH_DEBUG_BUS__;
        }

        if (smokeBootstrapPromise != null) {
            return smokeBootstrapPromise;
        }

        smokeBootstrapPromise = getYoomount()
            .then(function (yoomount) {
                return fetch('/dist/env/studio.json')
                    .then(function (response) {
                        if (!response.ok) {
                            throw new Error('Failed to load /dist/env/studio.json');
                        }
                        return response.json();
                    })
                    .then(function (jsonObject) {
                        let config = jsonObject != null && typeof jsonObject === 'object'
                            ? Object.assign({}, jsonObject)
                            : {};
                        return yoomount.startYoomountApp({
                            jsonObject: config,
                            queueTransport: '/dist/queue-worker.js'
                        });
                    });
            })
            .then(function () {
                return waitFor(function () {
                    return resolveRuntimeDebugBus() || window.__CH_DEBUG_BUS__;
                }, {
                    timeoutMs: 12000,
                    label: '__CH_BOOTSTRAP_DEBUG__.runtime.getBus()'
                });
            });

        return smokeBootstrapPromise;
    }

    function getDebugApi() {
        return waitFor(function () {
            return window.__CH_BOOTSTRAP_DEBUG__;
        }, {
            label: '__CH_BOOTSTRAP_DEBUG__'
        }).then(function (debug) {
            if (!debug || typeof debug !== 'object') {
                return debug;
            }
            return debug;
        });
    }

    function getDebugBus() {
        return ensureSmokeBootstrap();
    }

    async function getPluginRuntimeDebugApi() {
        let debug = await getDebugApi();
        let plugins = debug && typeof debug === 'object' ? debug.plugins : null;

        if (!plugins || typeof plugins.resolvePluginInstance !== 'function') {
            throw new Error('__CH_BOOTSTRAP_DEBUG__.plugins not found');
        }

        return plugins;
    }

    async function getTabbedPanePlugin() {
        let plugins = await getPluginRuntimeDebugApi();
        let bus = await getDebugBus();
        let instanceRegistry = typeof plugins.getPluginInstanceRegistry === 'function'
            ? plugins.getPluginInstanceRegistry()
            : null;
        let tabbedPane = plugins.resolvePluginInstance({
            pluginId: 'TabbedPane'
        });

        if (!tabbedPane) {
            throw new Error('TabbedPane plugin not found');
        }

        return {
            bus: bus,
            instanceRegistry: instanceRegistry,
            tabbedPane: tabbedPane
        };
    }

    function createComponentEnvironment(yoomount, environmentObject) {
        let current = environmentObject;
        return {
            getDefinition() {
                return current;
            },
            setDefinition(environment) {
                current = environment;
            },
            createComponent(componentType) {
                let ComponentClass = yoomount.components[componentType];
                if (typeof ComponentClass !== 'function') {
                    throw new Error('Component type "' + componentType + '" is not available in smoke environment');
                }
                return new ComponentClass();
            },
            notifyBuildStarted() {
                return true;
            },
            notifyComponentCreated() {
                return true;
            },
            notifyBuildCompleted() {
                return true;
            }
        };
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
        let yoomount = window.Yoomount;
        let name = message != null && typeof message === 'object'
            ? message.name
            : null;
        let descriptor = yoomount && yoomount.bus && typeof yoomount.bus.resolveRuntimeMessageDescriptor === 'function'
            ? yoomount.bus.resolveRuntimeMessageDescriptor(name)
            : null;
        if (descriptor == null && yoomount && yoomount.bus && typeof yoomount.bus.resolvePlatformUiMessageDescriptor === 'function') {
            descriptor = yoomount.bus.resolvePlatformUiMessageDescriptor(name);
        }
        if (descriptor == null && yoomount && yoomount.planning && typeof yoomount.planning.resolveWorkspaceIntentDescriptor === 'function') {
            descriptor = yoomount.planning.resolveWorkspaceIntentDescriptor(name);
        }
        if (descriptor == null && yoomount && yoomount.components && typeof yoomount.components.resolveTabbedPaneIntentDescriptor === 'function') {
            descriptor = yoomount.components.resolveTabbedPaneIntentDescriptor(name);
        }

        let enrichedMessage = descriptor != null && message != null && typeof message === 'object'
            ? {
                ...message,
                family: typeof message.family === 'string' ? message.family : descriptor.family,
                room: typeof message.room === 'string' ? message.room : descriptor.room
            }
            : message;
        let context = bus && typeof bus.getMessageRouter === 'function'
            ? bus.getMessageRouter()
            : null;
        if (!context || typeof context.dispatch !== 'function') {
            throw new Error('Bus message router not found');
        }
        context.dispatch(enrichedMessage);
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
        return body && body.meta
            ? (body.meta.pluginId || body.meta.name || null)
            : null;
    }

    function dispatchMouse(target, type) {
        target.dispatchEvent(new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            view: window
        }));
    }

    function dispatchInput(target, value) {
        target.value = value;
        target.dispatchEvent(new Event('input', {
            bubbles: true,
            cancelable: true
        }));
    }

    function dispatchDrag(target, type, dataTransfer, options) {
        let event = new Event(type, {
            bubbles: true,
            cancelable: true
        });
        let settings = options || {};

        Object.defineProperty(event, 'dataTransfer', {
            value: dataTransfer,
            configurable: true
        });
        Object.defineProperty(event, 'clientX', {
            value: typeof settings.clientX === 'number' ? settings.clientX : 0,
            configurable: true
        });
        Object.defineProperty(event, 'clientY', {
            value: typeof settings.clientY === 'number' ? settings.clientY : 0,
            configurable: true
        });

        target.dispatchEvent(event);
        return event;
    }

    function hasDndFlag(element, attrName, legacyClassName) {
        if (!(element instanceof Element)) {
            return false;
        }
        if (element.hasAttribute(attrName)) {
            return true;
        }
        return typeof legacyClassName === 'string' && legacyClassName.length > 0
            ? element.classList.contains(legacyClassName)
            : false;
    }

    function getDndValue(element, attrName, legacyDatasetKey) {
        if (!(element instanceof Element)) {
            return null;
        }
        let value = element.getAttribute(attrName);
        if (typeof value === 'string' && value.length > 0) {
            return value;
        }
        if (typeof legacyDatasetKey === 'string' && legacyDatasetKey.length > 0 && element.dataset != null) {
            let fallback = element.dataset[legacyDatasetKey];
            return typeof fallback === 'string' && fallback.length > 0 ? fallback : null;
        }
        return null;
    }

    function readDndTargetState(target) {
        return {
            accept: hasDndFlag(target, 'data-ym-dnd-target-accept', 'cmln-dnd-target-accept'),
            over: hasDndFlag(target, 'data-ym-dnd-target-over', 'cmln-dnd-target-over'),
            reject: hasDndFlag(target, 'data-ym-dnd-target-reject', 'cmln-dnd-target-reject')
        };
    }

    function isDndSourceAttached(source) {
        return hasDndFlag(source, 'data-ym-dnd-source-attached', 'cmln-dnd-source');
    }

    function isDndSourceDragging(source) {
        let state = getDndValue(source, 'data-ym-dnd-source-state', null);
        if (state === 'dragging') {
            return true;
        }
        return hasDndFlag(source, 'data-ym-dnd-source-state', 'cmln-dnd-dragging');
    }

    function readDndOverlay() {
        let overlay = document.querySelector('[data-ym-role="dnd-feedback-overlay"], .cmln-dnd-feedback-overlay');
        let status = overlay ? overlay.querySelector('[data-ym-role="dnd-feedback-status"], .cmln-dnd-feedback-status') : null;
        let source = overlay ? overlay.querySelector('[data-ym-role="dnd-feedback-source"], .cmln-dnd-feedback-source') : null;
        let target = overlay ? overlay.querySelector('[data-ym-role="dnd-feedback-target"], .cmln-dnd-feedback-target') : null;
        let effect = overlay ? overlay.querySelector('[data-ym-role="dnd-feedback-effect"], .cmln-dnd-feedback-effect') : null;

        return {
            present: overlay != null,
            visible: hasDndFlag(overlay, 'data-ym-state-open', 'cmln-show'),
            accept: hasDndFlag(overlay, 'data-ym-dnd-overlay-accept', 'cmln-dnd-overlay-accept'),
            reject: hasDndFlag(overlay, 'data-ym-dnd-overlay-reject', 'cmln-dnd-overlay-reject'),
            state: getDndValue(overlay, 'data-ym-dnd-state', 'cmlnDndState'),
            sourceType: getDndValue(overlay, 'data-ym-dnd-source-type', 'cmlnDndSourceType'),
            targetId: getDndValue(overlay, 'data-ym-dnd-target', 'cmlnDndTarget'),
            effectValue: getDndValue(overlay, 'data-ym-dnd-effect', 'cmlnDndEffect'),
            positionMode: getDndValue(overlay, 'data-ym-dnd-position', 'cmlnDndPosition'),
            left: overlay ? overlay.style.left || null : null,
            top: overlay ? overlay.style.top || null : null,
            statusText: status ? status.textContent : null,
            sourceText: source ? source.textContent : null,
            targetText: target ? target.textContent : null,
            effectText: effect ? effect.textContent : null
        };
    }

    function isPixelValue(value) {
        return typeof value === 'string' && /px$/.test(value);
    }

    function getRectSnapshot(element) {
        if (!(element instanceof Element)) {
            return null;
        }

        let rect = element.getBoundingClientRect();
        return {
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
            centerX: rect.left + (rect.width / 2),
            centerY: rect.top + (rect.height / 2)
        };
    }

    function readDndBodyState() {
        return {
            active: hasDndFlag(document.body, 'data-ym-dnd-feedback-active', 'cmln-dnd-feedback-active'),
            accept: hasDndFlag(document.body, 'data-ym-dnd-feedback-accept', 'cmln-dnd-feedback-accept'),
            reject: hasDndFlag(document.body, 'data-ym-dnd-feedback-reject', 'cmln-dnd-feedback-reject'),
            state: getDndValue(document.body, 'data-ym-dnd-state', 'cmlnDndState'),
            effect: getDndValue(document.body, 'data-ym-dnd-effect', 'cmlnDndEffect'),
            target: getDndValue(document.body, 'data-ym-dnd-target', 'cmlnDndTarget')
        };
    }

    function removePopupMenus() {
        Array.from(document.querySelectorAll('.cmln-popup-menu')).forEach(function (element) {
            element.remove();
        });
    }

    function getVisiblePopupElements() {
        return Array.from(document.querySelectorAll('.cmln-popup-menu[data-ym-state-open], .cmln-popup-menu.cmln-show'));
    }

    function getVisiblePopupCount() {
        return getVisiblePopupElements().length;
    }

    function clearTabbedPane(tabbedPane) {
        let tabs = getSmokeTabs(tabbedPane).slice();
        for (let i = 0; i < tabs.length; i++) {
            let tabId = typeof tabs[i].getId === 'function' ? tabs[i].getId() : null;
            if (typeof tabId !== 'string' || tabId.length === 0) {
                continue;
            }
            if (typeof tabbedPane.closeContext === 'function') {
                closeSmokeWorkspaceContext(tabbedPane, tabId);
                continue;
            }
            if (typeof tabbedPane.removeTabById === 'function') {
                removeSmokeTabById(tabbedPane, tabId);
            }
        }
    }

    function disableBuiltinDemoEditors(tabbedPane) {
        if (typeof tabbedPane.unregisterEditorView !== 'function') {
            return;
        }
        tabbedPane.unregisterEditorView('visual');
        tabbedPane.unregisterEditorView('source');
    }

    function installStandaloneDemoEditors(yoomount, tabbedPane, providerName = 'smoke') {
        let visualId = 'visual';
        let sourceId = 'source';
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });
        let editorManager = createSmokeEditorManager();

        tabbedPane.setDataManager(dataManager);
        tabbedPane.setEditorManager(editorManager);
        if (typeof tabbedPane.unregisterEditorView === 'function') {
            tabbedPane.unregisterEditorView(visualId);
            tabbedPane.unregisterEditorView(sourceId);
        }
        if (typeof tabbedPane.registerEditorView === 'function') {
            tabbedPane.registerEditorView({
                viewId: visualId,
                type: visualId,
                providerName: providerName
            });
            tabbedPane.registerEditorView({
                viewId: sourceId,
                type: sourceId,
                providerName: providerName
            });
        }

        return {
            visualId: visualId,
            sourceId: sourceId,
            cleanup() {
                if (typeof tabbedPane.unregisterEditorView === 'function') {
                    tabbedPane.unregisterEditorView(visualId);
                    tabbedPane.unregisterEditorView(sourceId);
                }
                tabbedPane.setEditorManager(null);
                tabbedPane.setDataManager(null);
            }
        };
    }

    function createStandaloneWorkspaceBus(yoomount, tabbedPane) {
        let messageRouter = new yoomount.bus.BusRouter();
        let sender = {
            sendMessage(envelope) {
                yoomount.bus.recordBusSend(envelope);
                let body = envelope && envelope.body ? envelope.body : null;
                if (body == null || typeof body.name !== 'string') {
                    return false;
                }
                messageRouter.dispatch(body);
                if (typeof yoomount.bus.syncBusDispatchState === 'function') {
                    yoomount.bus.syncBusDispatchState(body);
                }
                return true;
            }
        };

        let pluginInstanceRegistry = {
            getInstanceByPluginId(name) {
                if (name === 'TabbedPane') {
                    return tabbedPane;
                }
                return null;
            }
        };

        messageRouter.setSender(sender);
        messageRouter.registerPlugin(tabbedPane);

        return {
            getSender() {
                return sender;
            },
            getMessageRouter() {
                return messageRouter;
            },
            getPluginInstanceRegistry() {
                return pluginInstanceRegistry;
            }
        };
    }

    function createDirectWorkspaceSender(yoomount, tabbedPane) {
        return {
            sendMessage(envelope) {
                let body = envelope && envelope.body ? envelope.body : {};
                let meta = body.meta || {};

                if (body.name === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT) {
                    return typeof openSmokeWorkspaceContext(tabbedPane, meta) === 'string';
                }

                if (body.name === getWorkspaceIntentNames(yoomount).SELECT_CONTEXT) {
                    return selectSmokeWorkspaceContext(tabbedPane, meta.contextId);
                }

                if (body.name === getWorkspaceIntentNames(yoomount).CLOSE_CONTEXT) {
                    return closeSmokeWorkspaceContext(tabbedPane, meta.contextId);
                }

                if (body.name === getWorkspaceIntentNames(yoomount).CLOSE_ACTIVE_CONTEXT) {
                    return closeActiveSmokeWorkspaceContext(tabbedPane);
                }

                if (body.name === getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW) {
                    if (typeof tabbedPane.setActiveWorkspaceView === 'function') {
                        tabbedPane.setActiveWorkspaceView(meta.contextId, meta.viewId);
                        return true;
                    }
                    return false;
                }

                if (body.name === getWorkspaceIntentNames(yoomount).REGISTER_EDITOR_VIEW) {
                    if (typeof tabbedPane.registerEditorView === 'function') {
                        tabbedPane.registerEditorView(meta);
                        return true;
                    }
                    return false;
                }

                if (body.name === getWorkspaceIntentNames(yoomount).UNREGISTER_EDITOR_VIEW) {
                    if (typeof tabbedPane.unregisterEditorView === 'function') {
                        tabbedPane.unregisterEditorView(meta.viewId);
                        return true;
                    }
                    return false;
                }

                return false;
            }
        };
    }

    async function createStandaloneFrameRoot(yoomount, rootId) {
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let frame = new yoomount.components.Frame();
        if (typeof frame.setInsertSpaceSelector === 'function') {
            frame.setInsertSpaceSelector('#' + rootId);
        }

        return {
            root: root,
            frame: frame
        };
    }

    async function createStandaloneMenuBarFixture(yoomount, rootId) {
        let debug = await getDebugApi();
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;
        let outsideButton = document.createElement('button');
        outsideButton.id = rootId + '-outside';
        outsideButton.textContent = 'outside';
        root.append(outsideButton);

        let menuBar = new debug.MenuBar();
        menuBar.setSender({
            sendMessage() {
                return true;
            }
        });

        let file = new debug.MenuBarItem();
        file.setLabel('File');
        let fileMenu = new debug.PopUpMenu();
        let fileOpen = new yoomount.components.MenuItem();
        fileOpen.setLabel('Open');
        let fileRecent = new yoomount.components.MenuItem();
        fileRecent.setLabel('Recent');
        let fileRecentMenu = new debug.PopUpMenu();
        let fileRecentProject = new yoomount.components.MenuItem();
        fileRecentProject.setLabel('Project A');
        fileRecentMenu.add(fileRecentProject);
        fileRecent.setMenu(fileRecentMenu);
        fileMenu.add(fileOpen);
        fileMenu.add(fileRecent);
        file.setMenu(fileMenu);

        let edit = new debug.MenuBarItem();
        edit.setLabel('Edit');
        let editMenu = new debug.PopUpMenu();
        let editCopy = new yoomount.components.MenuItem();
        editCopy.setLabel('Copy');
        editMenu.add(editCopy);
        edit.setMenu(editMenu);

        menuBar.add(file);
        menuBar.add(edit);
        frame.addTo('top', menuBar);
        frame.setVisible(true);

        await waitFor(function () {
            return document.getElementById(file.getId()) && document.getElementById(edit.getId());
        }, {
            timeoutMs: 4000,
            label: 'standalone menu bar roots'
        });

        return {
            root: root,
            frame: frame,
            menuBar: menuBar,
            roots: {
                file: file,
                edit: edit
            },
            menus: {
                file: fileMenu,
                edit: editMenu,
                fileRecent: fileRecentMenu
            },
            items: {
                fileOpen: fileOpen,
                fileRecent: fileRecent,
                fileRecentProject: fileRecentProject,
                editCopy: editCopy
            },
            outsideButton: outsideButton
        };
    }

    async function t11PublicApi() {
        let yoomount = await getRawYoomount();
        let debug = await getDebugApi();
        let report = {
            hasYoomountGlobal: !!window.Yoomount,
            hasDebugGlobal: !!debug,
            hasAppNamespace: typeof (yoomount && yoomount.app && yoomount.app.startYoomountApp) === 'function',
            hasBootstrapNamespace: typeof (yoomount && yoomount.bootstrap && yoomount.bootstrap.PlatformBootstrap) === 'function',
            hasBusNamespace: typeof (yoomount && yoomount.bus && yoomount.bus.classifyBusEnvelope) === 'function',
            hasSyncBusDispatchState: typeof (yoomount && yoomount.bus && yoomount.bus.syncBusDispatchState) === 'function',
            hasComponentsNamespace: typeof (yoomount && yoomount.components && yoomount.components.Frame) === 'function',
            hasActiveDocumentRouter: typeof (yoomount && yoomount.components && yoomount.components.ActiveDocumentRouter) === 'function',
            hasActiveDocumentContributionBinder: typeof (yoomount && yoomount.components && yoomount.components.ActiveDocumentContributionBinder) === 'function',
            hasActiveDocumentMenuBinder: typeof (yoomount && yoomount.components && yoomount.components.ActiveDocumentMenuBinder) === 'function',
            hasMenuBar: typeof (yoomount && yoomount.components && yoomount.components.MenuBar) === 'function',
            hasDocumentSession: typeof (yoomount && yoomount.components && yoomount.components.DocumentSession) === 'function',
            hasDocumentSessionManager: typeof (yoomount && yoomount.components && yoomount.components.DocumentSessionManager) === 'function',
            hasEditorCommandRegistry: typeof (yoomount && yoomount.components && yoomount.components.EditorCommandRegistry) === 'function',
            hasEditorCommandRuntime: typeof (yoomount && yoomount.components && yoomount.components.EditorCommandRuntime) === 'function',
            hasEditorEventLogRuntime: typeof (yoomount && yoomount.components && yoomount.components.EditorEventLogRuntime) === 'function',
            hasEditorUndoRuntime: typeof (yoomount && yoomount.components && yoomount.components.EditorUndoRuntime) === 'function',
            hasTaskRuntime: typeof (yoomount && yoomount.components && yoomount.components.TaskRuntime) === 'function',
            hasPlanningNamespace: typeof (yoomount && yoomount.planning && yoomount.planning.PlanRequestBuilder) === 'function',
            hasPlanningValidator: typeof (yoomount && yoomount.planning && yoomount.planning.PlanValidator) === 'function',
            hasPlanningExecutor: typeof (yoomount && yoomount.planning && yoomount.planning.PlanExecutor) === 'function',
            hasPlanningRemoteAdapter: typeof (yoomount && yoomount.planning && yoomount.planning.PlanningRemoteAdapter) === 'function',
            hasFetchPlanningRemoteAdapter: typeof (yoomount && yoomount.planning && yoomount.planning.FetchPlanningRemoteAdapter) === 'function',
            hasWorkerPlanningRemoteAdapter: typeof (yoomount && yoomount.planning && yoomount.planning.WorkerPlanningRemoteAdapter) === 'function',
            hasPlanningPlugin: typeof (yoomount && yoomount.planning && yoomount.planning.PlanningPlugin) === 'function',
            hasNoLegacyBuiltinDocumentWorkbenchInstaller: typeof (yoomount && yoomount.bootstrap && yoomount.bootstrap.BuiltinDocumentWorkbenchInstaller) !== 'function',
            hasNoLegacyContributionPanelCard: typeof (yoomount && yoomount.components && yoomount.components.ContributionPanelCard) !== 'function',
            hasNoLegacyContributionPanelHost: typeof (yoomount && yoomount.components && yoomount.components.ContributionPanelHost) !== 'function',
            hasNoLegacyContributionRegistry: typeof (yoomount && yoomount.components && yoomount.components.ContributionRegistry) !== 'function',
            hasNoLegacyContributionToolButton: typeof (yoomount && yoomount.components && yoomount.components.ContributionToolButton) !== 'function',
            hasNoLegacyWorkspaceDocumentEditor: typeof (yoomount && yoomount.components && yoomount.components.WorkspaceDocumentEditor) !== 'function',
            hasNoLegacyTemplateHtmlWorkbench: typeof (yoomount && yoomount.components && yoomount.components.TemplateHtmlWorkbench) !== 'function',
            hasNoLegacyStudioTemplateEditor: typeof (yoomount && yoomount.components && yoomount.components.StudioTemplateEditor) !== 'function',
            hasNoLegacyWorkspaceIntents: typeof (yoomount && yoomount.components && yoomount.components.WORKSPACE_INTENTS) === 'undefined',
            flatStartAvailable: typeof (yoomount && yoomount.startYoomountApp) === 'function',
            debugBootstrapMirrorsYoomount: yoomount && debug && yoomount.bootstrap.PlatformBootstrap === debug.bootstrap.PlatformBootstrap,
            debugBusMirrorsYoomount: yoomount && debug && yoomount.bus.Bus === debug.bus.Bus,
            debugComponentsMirrorsYoomount: yoomount && debug && yoomount.components.TabbedPane === debug.components.TabbedPane,
            debugContributionBinderMirrorsYoomount: yoomount && debug && yoomount.components.ActiveDocumentContributionBinder === debug.components.ActiveDocumentContributionBinder,
            debugMenuBinderMirrorsYoomount: yoomount && debug && yoomount.components.ActiveDocumentMenuBinder === debug.components.ActiveDocumentMenuBinder,
            debugPlanningMirrorsYoomount: yoomount && debug && yoomount.planning.PlanRequestBuilder === debug.planning.PlanRequestBuilder,
            debugPlanningValidatorMirrorsYoomount: yoomount && debug && yoomount.planning.PlanValidator === debug.planning.PlanValidator,
            debugPlanningExecutorMirrorsYoomount: yoomount && debug && yoomount.planning.PlanExecutor === debug.planning.PlanExecutor,
            debugPlanningRemoteAdapterMirrorsYoomount: yoomount && debug && yoomount.planning.PlanningRemoteAdapter === debug.planning.PlanningRemoteAdapter,
            debugFetchPlanningRemoteAdapterMirrorsYoomount: yoomount && debug && yoomount.planning.FetchPlanningRemoteAdapter === debug.planning.FetchPlanningRemoteAdapter,
            debugWorkerPlanningRemoteAdapterMirrorsYoomount: yoomount && debug && yoomount.planning.WorkerPlanningRemoteAdapter === debug.planning.WorkerPlanningRemoteAdapter,
            debugPlanningPluginMirrorsYoomount: yoomount && debug && yoomount.planning.PlanningPlugin === debug.planning.PlanningPlugin,
            planningActiveAlias: yoomount && yoomount.planning
                ? yoomount.planning.ACTIVE_CONTEXT_ALIAS
                : null,
            planningRunLocalMessage: yoomount && yoomount.planning && yoomount.planning.PLANNING_MESSAGE_NAMES
                ? yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_LOCAL
                : null,
            planningRunRemoteMessage: yoomount && yoomount.planning && yoomount.planning.PLANNING_MESSAGE_NAMES
                ? yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_REMOTE
                : null,
            taskQueuedStatus: yoomount && yoomount.components && yoomount.components.TASK_STATUSES
                ? yoomount.components.TASK_STATUSES.QUEUED
                : null,
            undoCaptureEntryType: yoomount && yoomount.components && yoomount.components.EDITOR_UNDO_ENTRY_TYPES
                ? yoomount.components.EDITOR_UNDO_ENTRY_TYPES.CAPTURE
                : null,
            ok: false
        };

        report.ok =
            report.hasYoomountGlobal === true &&
            report.hasDebugGlobal === true &&
            report.hasAppNamespace === true &&
            report.hasBootstrapNamespace === true &&
            report.hasBusNamespace === true &&
            report.hasSyncBusDispatchState === true &&
            report.hasComponentsNamespace === true &&
            report.hasActiveDocumentRouter === false &&
            report.hasActiveDocumentContributionBinder === false &&
            report.hasActiveDocumentMenuBinder === false &&
            report.hasMenuBar === true &&
            report.hasDocumentSession === false &&
            report.hasDocumentSessionManager === false &&
            report.hasEditorCommandRegistry === false &&
            report.hasEditorCommandRuntime === false &&
            report.hasEditorEventLogRuntime === false &&
            report.hasEditorUndoRuntime === true &&
            report.hasTaskRuntime === true &&
            report.hasPlanningNamespace === true &&
            report.hasPlanningValidator === true &&
            report.hasPlanningExecutor === true &&
            report.hasPlanningRemoteAdapter === true &&
            report.hasFetchPlanningRemoteAdapter === true &&
            report.hasWorkerPlanningRemoteAdapter === true &&
            report.hasPlanningPlugin === true &&
            report.hasNoLegacyBuiltinDocumentWorkbenchInstaller === true &&
            report.hasNoLegacyContributionPanelCard === true &&
            report.hasNoLegacyContributionPanelHost === true &&
            report.hasNoLegacyContributionRegistry === true &&
            report.hasNoLegacyContributionToolButton === true &&
            report.hasNoLegacyWorkspaceDocumentEditor === true &&
            report.hasNoLegacyTemplateHtmlWorkbench === true &&
            report.hasNoLegacyStudioTemplateEditor === true &&
            report.hasNoLegacyWorkspaceIntents === true &&
            report.flatStartAvailable === true &&
            report.debugBootstrapMirrorsYoomount === true &&
            report.debugBusMirrorsYoomount === true &&
            report.debugComponentsMirrorsYoomount === true &&
            report.debugContributionBinderMirrorsYoomount === true &&
            report.debugMenuBinderMirrorsYoomount === true &&
            report.debugPlanningMirrorsYoomount === true &&
            report.debugPlanningValidatorMirrorsYoomount === true &&
            report.debugPlanningExecutorMirrorsYoomount === true &&
            report.debugPlanningRemoteAdapterMirrorsYoomount === true &&
            report.debugFetchPlanningRemoteAdapterMirrorsYoomount === true &&
            report.debugWorkerPlanningRemoteAdapterMirrorsYoomount === true &&
            report.debugPlanningPluginMirrorsYoomount === true &&
            report.planningActiveAlias === '@active' &&
            report.planningRunLocalMessage === 'PLANNING_RUN_LOCAL' &&
            report.planningRunRemoteMessage === 'PLANNING_RUN_REMOTE' &&
            report.taskQueuedStatus === 'queued' &&
            report.undoCaptureEntryType === 'undo:capture';

        return report;
    }

    async function t12PlanRequestBuilder() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let visualId = 'visual';
        let sourceId = 'source';
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });
        let editorManager = createSmokeEditorManager();
        let visualEditor = null;
        let sourceEditor = null;

        clearTabbedPane(tabbedPane);
        tabbedPane.setDataManager(dataManager);
        tabbedPane.setEditorManager(editorManager);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);

        tabbedPane.registerEditorView({
            viewId: visualId,
            type: 'visual',
            providerName: 'smoke',
            editor: visualEditor
        });
        tabbedPane.registerEditorView({
            viewId: sourceId,
            type: 'source',
            providerName: 'smoke',
            editor: sourceEditor
        });

        let contextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Planning Document',
            resourceRef: 'workspace-document:json-menu',
            projectData: {
                source: 'json-menu',
                menuPath: 'Debug/Open Demo Document',
                resourceRef: 'workspace-document:json-menu'
            }
        });

        tabbedPane.captureWorkspaceSnapshot({
            kind: 'json-menu-resource',
            title: 'Planning Document',
            resourceRef: 'workspace-document:json-menu',
            content: 'Planning content',
            notes: 'Planning notes',
            meta: {
                source: 'json-menu',
                menuPath: 'Debug/Open Demo Document'
            }
        }, 'document:init');

        tabbedPane.setActiveWorkspaceView(contextId, sourceId);

        let resolver = new yoomount.planning.ExecutionContextResolver(tabbedPane);
        let planningContext = resolver.resolvePlanningContext({contextId: contextId});
        let builder = new yoomount.planning.PlanRequestBuilder({resolver: resolver});
        let request = builder.build({
            sessionId: 'smoke-session',
            goal: 'Inspect the active menu document',
            contextId: contextId,
            history: [
                {name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT},
                {name: getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW}
            ]
        });

        let report = {
            contextId: planningContext != null ? planningContext.contextId : null,
            snapshotId: request.refs.snapshotId,
            resourceRef: request.refs.resourceRef,
            activeContextId: request.scope.workspace.activeContextId,
            activeViewId: request.scope.workspace.activeViewId,
            openContextIds: request.scope.workspace.openContextIds,
            digestKind: request.stateDigest.kind,
            digestTitle: request.stateDigest.title,
            digestSource: request.stateDigest.source,
            digestMenuPath: request.stateDigest.menuPath,
            digestSnapshotMessageKey: request.stateDigest.snapshotMessageKey,
            capabilityIntents: request.capabilities.intents,
            capabilityViews: request.capabilities.views.map(function (view) {
                return view.viewId;
            }),
            historyNames: request.history.map(function (entry) {
                return entry.name;
            }),
            ok: false
        };

        report.ok =
            report.contextId === contextId &&
            typeof report.snapshotId === 'string' &&
            report.snapshotId.length > 0 &&
            report.resourceRef === 'workspace-document:json-menu' &&
            report.activeContextId === contextId &&
            report.activeViewId === sourceId &&
            Array.isArray(report.openContextIds) &&
            report.openContextIds.length === 1 &&
            report.openContextIds[0] === contextId &&
            report.digestKind === 'json-menu-resource' &&
            report.digestTitle === 'Planning Document' &&
            report.digestSource === 'json-menu' &&
            report.digestMenuPath === 'Debug/Open Demo Document' &&
            report.digestSnapshotMessageKey === 'document:init' &&
            report.capabilityIntents.join(',') === yoomount.planning.DEFAULT_PLANNING_INTENTS.join(',') &&
            report.capabilityViews.join(',') === [visualId, sourceId].join(',') &&
            report.historyNames.join(',') === [
                getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW
            ].join(',');

        clearTabbedPane(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.setEditorManager(null);
        tabbedPane.setDataManager(null);
        return report;
    }

    async function t13DocumentSessions() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        clearTabbedPane(tabbedPane);

        let sourceContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Source HTML',
            sessionId: 'docsess-homepage',
            sessionTitle: 'Homepage Template',
            documentType: 'template-html',
            editorType: 'source',
            resourceRef: 'workspace-document:homepage'
        });
        let canvasContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Source Canvas',
            sessionId: 'docsess-homepage',
            documentType: 'template-html',
            editorType: 'visual',
            resourceRef: 'workspace-document:homepage'
        });
        let otherContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Other Template',
            sessionTitle: 'Other Template',
            documentType: 'template-html',
            editorType: 'visual',
            resourceRef: 'workspace-document:other'
        });

        let manager = tabbedPane.getDocumentSessionManager();
        let homepageSession = manager.getSession('docsess-homepage');
        let otherSession = manager.getSessionByContextId(otherContextId);
        let sessionCountAfterOpen = manager.size();
        let homepageContextIds = homepageSession != null ? homepageSession.getContextIds() : [];
        let homepageDocumentType = homepageSession != null ? homepageSession.getDocumentType() : null;
        let homepageTitle = homepageSession != null ? homepageSession.getTitle() : null;
        let homepageResourceRef = homepageSession != null ? homepageSession.getResourceRef() : null;
        let activeSessionAfterOpen = manager.getActiveSessionId();

        selectSmokeWorkspaceContext(tabbedPane, sourceContextId);

        let activeSessionAfterSelect = manager.getActiveSessionId();
        let homepageSessionAfterSelect = manager.getSession('docsess-homepage');
        let homepageActiveViewAfterSelect = homepageSessionAfterSelect != null ? homepageSessionAfterSelect.getActiveViewId() : null;
        let selectedContext = tabbedPane.getWorkspaceRuntime().getContext(sourceContextId);

        closeSmokeWorkspaceContext(tabbedPane, sourceContextId);

        let homepageAfterFirstClose = manager.getSession('docsess-homepage');
        let sessionCountAfterFirstClose = manager.size();
        let homepageContextCountAfterFirstClose = homepageAfterFirstClose != null ? homepageAfterFirstClose.getContextIds().length : null;

        closeSmokeWorkspaceContext(tabbedPane, canvasContextId);

        let homepageAfterSecondClose = manager.getSession('docsess-homepage');
        let sessionCountAfterSecondClose = manager.size();
        let remainingSession = manager.getActiveSession();

        let report = {
            sessionCountAfterOpen: sessionCountAfterOpen,
            homepageContextIds: homepageContextIds,
            homepageDocumentType: homepageDocumentType,
            homepageTitle: homepageTitle,
            homepageResourceRef: homepageResourceRef,
            activeSessionAfterOpen: activeSessionAfterOpen,
            activeSessionAfterSelect: activeSessionAfterSelect,
            homepageActiveViewAfterSelect: homepageActiveViewAfterSelect,
            sourceContextSessionId: selectedContext != null ? selectedContext.documentSessionId : null,
            sourceContextDocumentType: selectedContext != null ? selectedContext.documentType : null,
            otherSessionId: otherSession != null ? otherSession.getSessionId() : null,
            sessionCountAfterFirstClose: sessionCountAfterFirstClose,
            homepageContextCountAfterFirstClose: homepageContextCountAfterFirstClose,
            sessionCountAfterSecondClose: sessionCountAfterSecondClose,
            homepageRemovedAfterSecondClose: homepageAfterSecondClose == null,
            remainingSessionId: remainingSession != null ? remainingSession.getSessionId() : null,
            remainingSessionTitle: remainingSession != null ? remainingSession.getTitle() : null,
            ok: false
        };

        report.ok =
            report.sessionCountAfterOpen === 2 &&
            report.homepageContextIds.length === 2 &&
            report.homepageContextIds[0] === sourceContextId &&
            report.homepageContextIds[1] === canvasContextId &&
            report.homepageDocumentType === 'template-html' &&
            report.homepageTitle === 'Homepage Template' &&
            report.homepageResourceRef === 'workspace-document:homepage' &&
            report.activeSessionAfterOpen === report.otherSessionId &&
            report.activeSessionAfterSelect === 'docsess-homepage' &&
            report.homepageActiveViewAfterSelect === 'source' &&
            report.sourceContextSessionId === 'docsess-homepage' &&
            report.sourceContextDocumentType === 'template-html' &&
            report.sessionCountAfterFirstClose === 2 &&
            report.homepageContextCountAfterFirstClose === 1 &&
            report.sessionCountAfterSecondClose === 1 &&
            report.homepageRemovedAfterSecondClose === true &&
            report.remainingSessionId === report.otherSessionId &&
            report.remainingSessionTitle === 'Other Template';

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t13ActiveDocumentRouter() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        clearTabbedPane(tabbedPane);

        let homepageSourceContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Source',
            sessionId: 'docsess-homepage',
            sessionTitle: 'Homepage Template',
            documentType: 'template-html',
            editorType: 'source',
            resourceRef: 'workspace-document:homepage'
        });
        let homepageCanvasContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Canvas',
            sessionId: 'docsess-homepage',
            documentType: 'template-html',
            editorType: 'visual',
            resourceRef: 'workspace-document:homepage'
        });
        let profileContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Profile Document',
            sessionId: 'docsess-profile',
            sessionTitle: 'Profile Document',
            documentType: 'profile-json',
            editorType: 'visual',
            resourceRef: 'workspace-document:profile'
        });

        let router = tabbedPane.getActiveDocumentRouter();
        let callLog = [];
        router.registerDefaultTarget('status', {
            dispatch(actionName, payload, route) {
                callLog.push({
                    source: 'default',
                    actionName: actionName,
                    payload: payload,
                    route: route
                });
                return 'default';
            }
        });
        router.registerDocumentTypeTarget('template-html', 'planner', {
            dispatch(actionName, payload, route) {
                callLog.push({
                    source: 'documentType',
                    actionName: actionName,
                    payload: payload,
                    route: route
                });
                return 'documentType';
            }
        });
        router.registerSessionTarget('docsess-profile', 'planner', {
            dispatch(actionName, payload, route) {
                callLog.push({
                    source: 'session',
                    actionName: actionName,
                    payload: payload,
                    route: route
                });
                return 'session';
            }
        });

        let routeForProfile = router.getActiveRoute('planner');
        let resultForProfile = router.route('planner', 'compile', {source: 'menu-profile'});

        selectSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);

        let routeForHomepage = router.getActiveRoute('planner');
        let resultForHomepage = router.route('planner', 'compile', {source: 'menu-homepage'});
        let routeForDefault = router.getActiveRoute('status');
        let resultForDefault = router.route('status', 'refresh', {source: 'status-bar'});

        let report = {
            hasRouter: router instanceof yoomount.components.ActiveDocumentRouter,
            canRoutePlannerForProfile: routeForProfile != null && router.canRoute('planner', 'compile'),
            routeLevelForProfile: routeForProfile != null ? routeForProfile.level : null,
            routeSessionForProfile: routeForProfile != null ? routeForProfile.sessionId : null,
            routeDocumentTypeForProfile: routeForProfile != null ? routeForProfile.documentType : null,
            routeActiveContextForProfile: routeForProfile != null ? routeForProfile.activeContextId : null,
            resultForProfile: resultForProfile,
            routeLevelForHomepage: routeForHomepage != null ? routeForHomepage.level : null,
            routeSessionForHomepage: routeForHomepage != null ? routeForHomepage.sessionId : null,
            routeDocumentTypeForHomepage: routeForHomepage != null ? routeForHomepage.documentType : null,
            routeActiveContextForHomepage: routeForHomepage != null ? routeForHomepage.activeContextId : null,
            routeActiveViewForHomepage: routeForHomepage != null ? routeForHomepage.activeViewId : null,
            resultForHomepage: resultForHomepage,
            routeLevelForDefault: routeForDefault != null ? routeForDefault.level : null,
            routeSessionForDefault: routeForDefault != null ? routeForDefault.sessionId : null,
            resultForDefault: resultForDefault,
            missingChannelCanRoute: router.canRoute('missing', 'noop'),
            callSources: callLog.map(item => item.source),
            ok: false
        };

        report.ok =
            report.hasRouter === true &&
            report.canRoutePlannerForProfile === true &&
            report.routeLevelForProfile === 'session' &&
            report.routeSessionForProfile === 'docsess-profile' &&
            report.routeDocumentTypeForProfile === 'profile-json' &&
            report.routeActiveContextForProfile === profileContextId &&
            report.resultForProfile === 'session' &&
            report.routeLevelForHomepage === 'documentType' &&
            report.routeSessionForHomepage === 'docsess-homepage' &&
            report.routeDocumentTypeForHomepage === 'template-html' &&
            report.routeActiveContextForHomepage === homepageSourceContextId &&
            report.routeActiveViewForHomepage === 'source' &&
            report.resultForHomepage === 'documentType' &&
            report.routeLevelForDefault === 'default' &&
            report.routeSessionForDefault === 'docsess-homepage' &&
            report.resultForDefault === 'default' &&
            report.missingChannelCanRoute === false &&
            report.callSources.length === 3 &&
            report.callSources[0] === 'session' &&
            report.callSources[1] === 'documentType' &&
            report.callSources[2] === 'default';

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t13EditorCommandRuntime() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        clearTabbedPane(tabbedPane);
        disableBuiltinDemoEditors(tabbedPane);

        let homepageSourceContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Source',
            sessionId: 'docsess-homepage',
            sessionTitle: 'Homepage Template',
            documentType: 'template-html',
            editorType: 'source',
            resourceRef: 'workspace-document:homepage'
        });
        let homepageCanvasContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Canvas',
            sessionId: 'docsess-homepage',
            documentType: 'template-html',
            editorType: 'visual',
            resourceRef: 'workspace-document:homepage'
        });
        let profileContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Profile Document',
            sessionId: 'docsess-profile',
            sessionTitle: 'Profile Document',
            documentType: 'profile-json',
            editorType: 'visual',
            resourceRef: 'workspace-document:profile'
        });

        let homepageRuntime = tabbedPane.getEditorCommandRuntime('docsess-homepage');
        let profileRuntime = tabbedPane.getEditorCommandRuntime('docsess-profile');
        let listenerLog = [];

        homepageRuntime.addListener({
            beforeExecute(entry) {
                listenerLog.push('before:' + entry.type);
            },
            afterExecute(entry) {
                listenerLog.push('after:' + entry.command.type);
            },
            executeError(entry) {
                listenerLog.push('error:' + entry.command.type);
            }
        });

        homepageRuntime.registerCommand('compile', function ({command, route}) {
            return {
                target: 'homepage',
                value: command.payload != null ? command.payload.value : null,
                activeViewId: route != null ? route.activeViewId : null
            };
        });
        homepageRuntime.registerCommand('explode', function () {
            throw new Error('explode-homepage');
        });
        profileRuntime.registerCommand('compile', function ({command, route}) {
            return {
                target: 'profile',
                value: command.payload != null ? command.payload.value : null,
                activeViewId: route != null ? route.activeViewId : null
            };
        });

        let profileCompile = tabbedPane.executeActiveDocumentCommand({
            type: 'compile',
            payload: {value: 'profile-pass'},
            meta: {source: 'menu'}
        });

        selectSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);

        let homepageCompile = tabbedPane.executeActiveDocumentCommand({
            type: 'compile',
            payload: {value: 'homepage-pass'},
            meta: {source: 'menu'}
        });
        let homepageExplode = tabbedPane.executeActiveDocumentCommand({
            type: 'explode',
            payload: {value: 'boom'},
            meta: {source: 'menu'}
        });

        closeSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);
        closeSmokeWorkspaceContext(tabbedPane, homepageCanvasContextId);

        let report = {
            homepageRuntimeExists: homepageRuntime instanceof yoomount.components.EditorCommandRuntime,
            profileRuntimeExists: profileRuntime instanceof yoomount.components.EditorCommandRuntime,
            profileCompileOk: profileCompile != null ? profileCompile.ok : false,
            profileCompileSessionId: profileCompile != null ? profileCompile.sessionId : null,
            profileCompileDocumentType: profileCompile != null ? profileCompile.documentType : null,
            profileCompileOutput: profileCompile != null ? profileCompile.output : null,
            homepageCompileOk: homepageCompile != null ? homepageCompile.ok : false,
            homepageCompileSessionId: homepageCompile != null ? homepageCompile.sessionId : null,
            homepageCompileDocumentType: homepageCompile != null ? homepageCompile.documentType : null,
            homepageCompileContextId: homepageCompile != null ? homepageCompile.activeContextId : null,
            homepageCompileViewId: homepageCompile != null ? homepageCompile.activeViewId : null,
            homepageCompileOutput: homepageCompile != null ? homepageCompile.output : null,
            homepageExplodeOk: homepageExplode != null ? homepageExplode.ok : null,
            homepageExplodeError: homepageExplode != null && homepageExplode.error != null ? homepageExplode.error.message : null,
            homepageEntryCount: homepageRuntime != null ? homepageRuntime.getEntries().length : 0,
            profileEntryCount: profileRuntime != null ? profileRuntime.getEntries().length : 0,
            listenerLog: listenerLog,
            homepageRuntimeRemovedAfterClose: tabbedPane.getEditorCommandRuntime('docsess-homepage') == null,
            profileRuntimeStillPresent: tabbedPane.getEditorCommandRuntime('docsess-profile') === profileRuntime,
            ok: false
        };

        report.ok =
            report.homepageRuntimeExists === true &&
            report.profileRuntimeExists === true &&
            report.profileCompileOk === true &&
            report.profileCompileSessionId === 'docsess-profile' &&
            report.profileCompileDocumentType === 'profile-json' &&
            report.profileCompileOutput != null &&
            report.profileCompileOutput.target === 'profile' &&
            report.profileCompileOutput.activeViewId === 'visual' &&
            report.homepageCompileOk === true &&
            report.homepageCompileSessionId === 'docsess-homepage' &&
            report.homepageCompileDocumentType === 'template-html' &&
            report.homepageCompileContextId === homepageSourceContextId &&
            report.homepageCompileViewId === 'source' &&
            report.homepageCompileOutput != null &&
            report.homepageCompileOutput.target === 'homepage' &&
            report.homepageCompileOutput.activeViewId === 'source' &&
            report.homepageExplodeOk === false &&
            report.homepageExplodeError === 'explode-homepage' &&
            report.homepageEntryCount === 2 &&
            report.profileEntryCount === 1 &&
            report.listenerLog.length === 4 &&
            report.listenerLog[0] === 'before:compile' &&
            report.listenerLog[1] === 'after:compile' &&
            report.listenerLog[2] === 'before:explode' &&
            report.listenerLog[3] === 'error:explode' &&
            report.homepageRuntimeRemovedAfterClose === true &&
            report.profileRuntimeStillPresent === true;

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t13EditorEventLogRuntime() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        clearTabbedPane(tabbedPane);
        disableBuiltinDemoEditors(tabbedPane);

        let homepageSourceContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Source',
            sessionId: 'docsess-homepage',
            sessionTitle: 'Homepage Template',
            documentType: 'template-html',
            editorType: 'source',
            resourceRef: 'workspace-document:homepage'
        });
        let homepageCanvasContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Canvas',
            sessionId: 'docsess-homepage',
            documentType: 'template-html',
            editorType: 'visual',
            resourceRef: 'workspace-document:homepage'
        });

        let commandRuntime = tabbedPane.getEditorCommandRuntime('docsess-homepage');
        let eventLogRuntime = tabbedPane.getEditorEventLogRuntime('docsess-homepage');

        commandRuntime.registerCommand('compile', function ({command, route}) {
            return {
                value: command.payload != null ? command.payload.value : null,
                activeViewId: route != null ? route.activeViewId : null
            };
        });
        commandRuntime.registerCommand('explode', function () {
            throw new Error('explode-homepage');
        });

        selectSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);
        let firstCompile = tabbedPane.executeActiveDocumentCommand({
            type: 'compile',
            payload: {value: 'first'}
        });
        let failedCompile = tabbedPane.executeActiveDocumentCommand({
            type: 'explode',
            payload: {value: 'boom'}
        });
        let cursorAfterFirstPass = eventLogRuntime.getCursor();
        let entryCountAfterFirstPass = eventLogRuntime.size();
        let currentAfterFirstPass = eventLogRuntime.getCurrentEntry();

        eventLogRuntime.moveCursorTo(0);

        let secondCompile = tabbedPane.executeActiveDocumentCommand({
            type: 'compile',
            payload: {value: 'second'}
        });

        let entries = eventLogRuntime.getEntries();

        closeSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);
        closeSmokeWorkspaceContext(tabbedPane, homepageCanvasContextId);

        let report = {
            hasSharedLogRuntime: commandRuntime.getEventLogRuntime() === eventLogRuntime,
            firstCompileOk: firstCompile != null ? firstCompile.ok : false,
            failedCompileOk: failedCompile != null ? failedCompile.ok : null,
            secondCompileOk: secondCompile != null ? secondCompile.ok : false,
            cursorAfterFirstPass: cursorAfterFirstPass,
            entryCountAfterFirstPass: entryCountAfterFirstPass,
            currentAfterFirstPassType: currentAfterFirstPass != null && currentAfterFirstPass.command != null ? currentAfterFirstPass.command.type : null,
            currentAfterFirstPassOk: currentAfterFirstPass != null ? currentAfterFirstPass.ok : null,
            cursorAfterBranch: eventLogRuntime.getCursor(),
            entryCountAfterBranch: eventLogRuntime.size(),
            finalTypes: entries.map((entry) => entry.command.type),
            finalOkFlags: entries.map((entry) => entry.ok),
            finalValues: entries.map((entry) => entry.output != null ? entry.output.value : null),
            logRuntimeRemovedAfterClose: tabbedPane.getEditorEventLogRuntime('docsess-homepage') == null,
            commandRuntimeRemovedAfterClose: tabbedPane.getEditorCommandRuntime('docsess-homepage') == null,
            ok: false
        };

        report.ok =
            report.hasSharedLogRuntime === true &&
            report.firstCompileOk === true &&
            report.failedCompileOk === false &&
            report.secondCompileOk === true &&
            report.cursorAfterFirstPass === 1 &&
            report.entryCountAfterFirstPass === 2 &&
            report.currentAfterFirstPassType === 'explode' &&
            report.currentAfterFirstPassOk === false &&
            report.cursorAfterBranch === 1 &&
            report.entryCountAfterBranch === 2 &&
            report.finalTypes.length === 2 &&
            report.finalTypes[0] === 'compile' &&
            report.finalTypes[1] === 'compile' &&
            report.finalOkFlags[0] === true &&
            report.finalOkFlags[1] === true &&
            report.finalValues[0] === 'first' &&
            report.finalValues[1] === 'second' &&
            report.logRuntimeRemovedAfterClose === true &&
            report.commandRuntimeRemovedAfterClose === true;

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t13TaskRuntime() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        clearTabbedPane(tabbedPane);

        let homepageSourceContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Source',
            sessionId: 'docsess-homepage',
            sessionTitle: 'Homepage Template',
            documentType: 'template-html',
            editorType: 'source',
            resourceRef: 'workspace-document:homepage'
        });
        let homepageCanvasContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Canvas',
            sessionId: 'docsess-homepage',
            documentType: 'template-html',
            editorType: 'visual',
            resourceRef: 'workspace-document:homepage'
        });
        let profileContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Profile Document',
            sessionId: 'docsess-profile',
            sessionTitle: 'Profile Document',
            documentType: 'profile-json',
            editorType: 'visual',
            resourceRef: 'workspace-document:profile'
        });

        let homepageRuntime = tabbedPane.getTaskRuntime('docsess-homepage');
        let profileRuntime = tabbedPane.getTaskRuntime('docsess-profile');
        let listenerLog = [];
        let deferredController = null;

        homepageRuntime.addListener({
            taskQueued(task) {
                listenerLog.push('queued:' + task.taskType);
            },
            taskStarted(task) {
                listenerLog.push('started:' + task.taskType);
            },
            taskProgress(task) {
                listenerLog.push('progress:' + task.taskType + ':' + task.progress);
            },
            taskCompleted(task) {
                listenerLog.push('completed:' + task.taskType);
            },
            taskFailed(task) {
                listenerLog.push('failed:' + task.taskType);
            },
            taskCancelled(task) {
                listenerLog.push('cancelled:' + task.taskType);
            }
        });

        profileRuntime.registerHandler('compile-preview', function ({task, route}) {
            return {
                target: 'profile',
                inputValue: task.input != null ? task.input.value : null,
                activeViewId: route != null ? route.activeViewId : null
            };
        });

        homepageRuntime.registerHandler('compile-preview', function ({task, route, controller}) {
            controller.progress(25, {step: 'prepare'});
            return new Promise(function (resolve) {
                setTimeout(function () {
                    controller.progress(75, {step: 'render'});
                    resolve({
                        target: 'homepage',
                        inputValue: task.input != null ? task.input.value : null,
                        activeContextId: route != null ? route.activeContextId : null,
                        activeViewId: route != null ? route.activeViewId : null
                    });
                }, 0);
            });
        });

        homepageRuntime.registerHandler('explode-preview', function () {
            throw new Error('explode-homepage-task');
        });

        homepageRuntime.registerHandler('wait-preview', function ({controller}) {
            deferredController = controller;
            controller.defer();
            return null;
        });

        let profileCompile = await tabbedPane.runActiveDocumentTask({
            taskType: 'compile-preview',
            input: {value: 'profile-pass'},
            meta: {source: 'menu'}
        });

        selectSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);

        let homepageCompilePromise = tabbedPane.runActiveDocumentTask({
            taskType: 'compile-preview',
            input: {value: 'homepage-pass'},
            meta: {source: 'menu'}
        });
        let runningTasksDuringCompile = homepageRuntime.getActiveTasks();
        let homepageCompile = await homepageCompilePromise;
        let homepageExplode = tabbedPane.runActiveDocumentTask({
            taskType: 'explode-preview',
            input: {value: 'boom'},
            meta: {source: 'menu'}
        });
        let deferredTask = tabbedPane.runActiveDocumentTask({
            taskType: 'wait-preview',
            input: {value: 'wait'},
            meta: {source: 'menu'}
        });
        let cancelledTask = tabbedPane.cancelActiveDocumentTask(deferredTask != null ? deferredTask.taskId : null, 'user-stop');

        closeSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);
        closeSmokeWorkspaceContext(tabbedPane, homepageCanvasContextId);

        let report = {
            homepageRuntimeExists: homepageRuntime instanceof yoomount.components.TaskRuntime,
            profileRuntimeExists: profileRuntime instanceof yoomount.components.TaskRuntime,
            profileCompileOk: profileCompile != null ? profileCompile.status === yoomount.components.TASK_STATUSES.COMPLETED : false,
            profileCompileSessionId: profileCompile != null ? profileCompile.sessionId : null,
            profileCompileDocumentType: profileCompile != null ? profileCompile.documentType : null,
            profileCompileOutput: profileCompile != null ? profileCompile.output : null,
            homepageCompileOk: homepageCompile != null ? homepageCompile.status === yoomount.components.TASK_STATUSES.COMPLETED : false,
            homepageCompileSessionId: homepageCompile != null ? homepageCompile.sessionId : null,
            homepageCompileDocumentType: homepageCompile != null ? homepageCompile.documentType : null,
            homepageCompileContextId: homepageCompile != null ? homepageCompile.activeContextId : null,
            homepageCompileViewId: homepageCompile != null ? homepageCompile.activeViewId : null,
            homepageCompileOutput: homepageCompile != null ? homepageCompile.output : null,
            runningTaskTypeDuringCompile: runningTasksDuringCompile.length > 0 ? runningTasksDuringCompile[0].taskType : null,
            runningTaskStatusDuringCompile: runningTasksDuringCompile.length > 0 ? runningTasksDuringCompile[0].status : null,
            homepageExplodeStatus: homepageExplode != null ? homepageExplode.status : null,
            homepageExplodeError: homepageExplode != null && homepageExplode.error != null ? homepageExplode.error.message : null,
            deferredTaskStatus: deferredTask != null ? deferredTask.status : null,
            deferredControllerDeferred: deferredController != null ? deferredController.isDeferred() : false,
            cancelledTaskStatus: cancelledTask != null ? cancelledTask.status : null,
            cancelledTaskError: cancelledTask != null && cancelledTask.error != null ? cancelledTask.error.message : null,
            homepageTaskCount: homepageRuntime != null ? homepageRuntime.size() : 0,
            profileTaskCount: profileRuntime != null ? profileRuntime.size() : 0,
            listenerLog: listenerLog,
            homepageRuntimeRemovedAfterClose: tabbedPane.getTaskRuntime('docsess-homepage') == null,
            profileRuntimeStillPresent: tabbedPane.getTaskRuntime('docsess-profile') === profileRuntime,
            ok: false
        };

        report.ok =
            report.homepageRuntimeExists === true &&
            report.profileRuntimeExists === true &&
            report.profileCompileOk === true &&
            report.profileCompileSessionId === 'docsess-profile' &&
            report.profileCompileDocumentType === 'profile-json' &&
            report.profileCompileOutput != null &&
            report.profileCompileOutput.target === 'profile' &&
            report.profileCompileOutput.inputValue === 'profile-pass' &&
            report.profileCompileOutput.activeViewId === 'visual' &&
            report.homepageCompileOk === true &&
            report.homepageCompileSessionId === 'docsess-homepage' &&
            report.homepageCompileDocumentType === 'template-html' &&
            report.homepageCompileContextId === homepageSourceContextId &&
            report.homepageCompileViewId === 'source' &&
            report.homepageCompileOutput != null &&
            report.homepageCompileOutput.target === 'homepage' &&
            report.homepageCompileOutput.inputValue === 'homepage-pass' &&
            report.homepageCompileOutput.activeViewId === 'source' &&
            report.runningTaskTypeDuringCompile === 'compile-preview' &&
            report.runningTaskStatusDuringCompile === yoomount.components.TASK_STATUSES.RUNNING &&
            report.homepageExplodeStatus === yoomount.components.TASK_STATUSES.FAILED &&
            report.homepageExplodeError === 'explode-homepage-task' &&
            report.deferredTaskStatus === yoomount.components.TASK_STATUSES.RUNNING &&
            report.deferredControllerDeferred === true &&
            report.cancelledTaskStatus === yoomount.components.TASK_STATUSES.CANCELLED &&
            report.cancelledTaskError === 'user-stop' &&
            report.homepageTaskCount === 3 &&
            report.profileTaskCount === 1 &&
            report.listenerLog.length === 11 &&
            report.listenerLog[0] === 'queued:compile-preview' &&
            report.listenerLog[1] === 'started:compile-preview' &&
            report.listenerLog[2] === 'progress:compile-preview:25' &&
            report.listenerLog[3] === 'progress:compile-preview:75' &&
            report.listenerLog[4] === 'completed:compile-preview' &&
            report.listenerLog[5] === 'queued:explode-preview' &&
            report.listenerLog[6] === 'started:explode-preview' &&
            report.listenerLog[7] === 'failed:explode-preview' &&
            report.listenerLog[8] === 'queued:wait-preview' &&
            report.listenerLog[9] === 'started:wait-preview' &&
            report.listenerLog[10] === 'cancelled:wait-preview' &&
            report.homepageRuntimeRemovedAfterClose === true &&
            report.profileRuntimeStillPresent === true;

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t13EditorUndoRuntime() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });

        clearTabbedPane(tabbedPane);
        tabbedPane.setDataManager(dataManager);
        disableBuiltinDemoEditors(tabbedPane);

        let homepageContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Source',
            sessionId: 'docsess-homepage',
            sessionTitle: 'Homepage Template',
            documentType: 'template-html',
            editorType: 'source',
            resourceRef: 'workspace-document:homepage'
        });
        let profileContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Profile Document',
            sessionId: 'docsess-profile',
            sessionTitle: 'Profile Document',
            documentType: 'profile-json',
            editorType: 'visual',
            resourceRef: 'workspace-document:profile'
        });

        let homepageRuntime = tabbedPane.getEditorUndoRuntime('docsess-homepage');
        let profileRuntime = tabbedPane.getEditorUndoRuntime('docsess-profile');
        let profileLogRuntime = tabbedPane.getEditorEventLogRuntime('docsess-profile');

        let profileCaptureOne = tabbedPane.captureActiveDocumentSnapshot({
            state: {step: 'P1'},
            messageKey: 'profile:one'
        });
        let profileCaptureTwo = tabbedPane.captureActiveDocumentSnapshot({
            state: {step: 'P2'},
            messageKey: 'profile:two'
        });
        let profileUndo = tabbedPane.undoActiveDocument();
        let profileRedo = tabbedPane.redoActiveDocument();

        selectSmokeWorkspaceContext(tabbedPane, homepageContextId);

        let homepageCaptureOne = tabbedPane.captureActiveDocumentSnapshot({
            state: {step: 'H1'},
            messageKey: 'homepage:one'
        });
        let homepageCaptureTwo = tabbedPane.captureActiveDocumentSnapshot({
            state: {step: 'H2'},
            messageKey: 'homepage:two'
        });
        let homepageCanUndo = tabbedPane.canUndoActiveDocument();
        let homepageUndo = tabbedPane.undoActiveDocument();
        let homepageCanRedo = tabbedPane.canRedoActiveDocument();
        let homepageRedo = tabbedPane.redoActiveDocument();
        let homepageSnapshot = tabbedPane.getCurrentActiveDocumentSnapshot();

        let profileSnapshotAfterHomepage = profileRuntime != null
            ? profileRuntime.getCurrentSnapshot({contextId: profileContextId})
            : null;
        let homepageLogTypes = tabbedPane.getEditorEventLogRuntime('docsess-homepage').getEntries().map(function (entry) {
            return entry.type;
        });
        let profileLogTypes = profileLogRuntime.getEntries().map(function (entry) {
            return entry.type;
        });

        closeSmokeWorkspaceContext(tabbedPane, homepageContextId);

        let report = {
            homepageRuntimeExists: homepageRuntime instanceof yoomount.components.EditorUndoRuntime,
            profileRuntimeExists: profileRuntime instanceof yoomount.components.EditorUndoRuntime,
            homepageCaptureOneStep: homepageCaptureOne != null ? homepageCaptureOne.getState().step : null,
            homepageCaptureTwoStep: homepageCaptureTwo != null ? homepageCaptureTwo.getState().step : null,
            homepageCanUndo: homepageCanUndo,
            homepageUndoStep: homepageUndo != null ? homepageUndo.getState().step : null,
            homepageCanRedo: homepageCanRedo,
            homepageRedoStep: homepageRedo != null ? homepageRedo.getState().step : null,
            homepageCurrentStep: homepageSnapshot != null ? homepageSnapshot.getState().step : null,
            profileCaptureOneStep: profileCaptureOne != null ? profileCaptureOne.getState().step : null,
            profileCaptureTwoStep: profileCaptureTwo != null ? profileCaptureTwo.getState().step : null,
            profileUndoStep: profileUndo != null ? profileUndo.getState().step : null,
            profileRedoStep: profileRedo != null ? profileRedo.getState().step : null,
            profileCurrentStepAfterHomepage: profileSnapshotAfterHomepage != null ? profileSnapshotAfterHomepage.getState().step : null,
            homepageLogTypes: homepageLogTypes,
            profileLogTypes: profileLogTypes,
            homepageRuntimeRemovedAfterClose: tabbedPane.getEditorUndoRuntime('docsess-homepage') == null,
            profileRuntimeStillPresent: tabbedPane.getEditorUndoRuntime('docsess-profile') === profileRuntime,
            ok: false
        };

        report.ok =
            report.homepageRuntimeExists === true &&
            report.profileRuntimeExists === true &&
            report.homepageCaptureOneStep === 'H1' &&
            report.homepageCaptureTwoStep === 'H2' &&
            report.homepageCanUndo === true &&
            report.homepageUndoStep === 'H1' &&
            report.homepageCanRedo === true &&
            report.homepageRedoStep === 'H2' &&
            report.homepageCurrentStep === 'H2' &&
            report.profileCaptureOneStep === 'P1' &&
            report.profileCaptureTwoStep === 'P2' &&
            report.profileUndoStep === 'P1' &&
            report.profileRedoStep === 'P2' &&
            report.profileCurrentStepAfterHomepage === 'P2' &&
            report.homepageLogTypes.join(',') === 'undo:capture,undo:capture,undo:undo,undo:redo' &&
            report.profileLogTypes.join(',') === 'undo:capture,undo:capture,undo:undo,undo:redo' &&
            report.homepageRuntimeRemovedAfterClose === true &&
            report.profileRuntimeStillPresent === true;

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t13ContributionRegistry() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        clearTabbedPane(tabbedPane);

        let homepageSourceContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Homepage Source',
            sessionId: 'docsess-homepage',
            sessionTitle: 'Homepage Template',
            documentType: 'template-html',
            editorType: 'source',
            resourceRef: 'workspace-document:homepage'
        });
        let profileContextId = openSmokeWorkspaceContext(tabbedPane, {
            title: 'Profile Document',
            sessionId: 'docsess-profile',
            sessionTitle: 'Profile Document',
            documentType: 'profile-json',
            editorType: 'visual',
            resourceRef: 'workspace-document:profile'
        });

        let registry = tabbedPane.getContributionRegistry();
        let defaultOutlineKey = tabbedPane.registerDefaultContribution({
            id: 'platform.panel.outline',
            category: 'panel',
            label: 'Outline',
            targetSlots: ['right'],
            order: 50
        });
        tabbedPane.registerDefaultContribution({
            id: 'platform.tool.save',
            category: 'tool',
            label: 'Save',
            order: 10
        });
        tabbedPane.registerDocumentTypeContribution('template-html', {
            id: 'template.panel.inspector',
            category: 'panel',
            label: 'Template Inspector',
            targetSlots: ['right'],
            order: 20
        });
        tabbedPane.registerDocumentTypeContribution('template-html', {
            id: 'template.tool.compile',
            category: 'tool',
            label: 'Compile',
            order: 30
        });
        tabbedPane.registerDocumentTypeContribution('profile-json', {
            id: 'profile.panel.preview-data',
            category: 'panel',
            label: 'Preview Data',
            targetSlots: ['right'],
            order: 25
        });
        tabbedPane.registerSessionContribution('docsess-profile', {
            id: 'profile.session.inspector',
            category: 'panel',
            label: 'Profile Session Inspector',
            targetSlots: ['right'],
            order: 5
        });
        tabbedPane.registerSessionContribution('docsess-profile', {
            id: 'profile.session.audit',
            category: 'panel',
            label: 'Profile Audit',
            targetSlots: ['left'],
            order: 40
        });

        let allPanels = tabbedPane.listContributions({category: 'panel'});
        let profileRightPanels = tabbedPane.getActiveDocumentContributions({
            category: 'panel',
            slot: 'right'
        });
        let profileLeftPanels = tabbedPane.getActiveDocumentContributions({
            category: 'panel',
            slot: 'left'
        });

        selectSmokeWorkspaceContext(tabbedPane, homepageSourceContextId);

        let homepageRightPanels = tabbedPane.getActiveDocumentContributions({
            category: 'panel',
            slot: 'right'
        });
        let homepageTools = tabbedPane.getActiveDocumentContributions({
            category: 'tool'
        });

        let unregisteredOutline = tabbedPane.unregisterContribution(defaultOutlineKey);
        let homepageRightPanelsAfterRemove = tabbedPane.getActiveDocumentContributions({
            category: 'panel',
            slot: 'right'
        });

        let report = {
            hasRegistry: registry instanceof yoomount.components.DocumentContributionRegistry,
            totalPanels: allPanels.length,
            profileRightLabels: profileRightPanels.map((item) => item.label),
            profileLeftLabels: profileLeftPanels.map((item) => item.label),
            homepageRightLabels: homepageRightPanels.map((item) => item.label),
            homepageToolLabels: homepageTools.map((item) => item.label),
            unregisteredOutline: unregisteredOutline,
            homepageRightLabelsAfterRemove: homepageRightPanelsAfterRemove.map((item) => item.label),
            profileSessionId: tabbedPane.getDocumentSessionManager().getActiveSessionId(),
            homepageContextId: homepageSourceContextId,
            profileContextId: profileContextId,
            ok: false
        };

        report.ok =
            report.hasRegistry === true &&
            report.totalPanels === 5 &&
            report.profileRightLabels.length === 3 &&
            report.profileRightLabels[0] === 'Profile Session Inspector' &&
            report.profileRightLabels[1] === 'Preview Data' &&
            report.profileRightLabels[2] === 'Outline' &&
            report.profileLeftLabels.length === 1 &&
            report.profileLeftLabels[0] === 'Profile Audit' &&
            report.homepageRightLabels.length === 2 &&
            report.homepageRightLabels[0] === 'Template Inspector' &&
            report.homepageRightLabels[1] === 'Outline' &&
            report.homepageToolLabels.length === 2 &&
            report.homepageToolLabels[0] === 'Save' &&
            report.homepageToolLabels[1] === 'Compile' &&
            report.unregisteredOutline === true &&
            report.homepageRightLabelsAfterRemove.length === 1 &&
            report.homepageRightLabelsAfterRemove[0] === 'Template Inspector';

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t12PlanExecution() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let visualId = 'visual';
        let sourceId = 'source';
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });
        let editorManager = createSmokeEditorManager();
        let visualEditor = null;
        let sourceEditor = null;
        let resolver = new yoomount.planning.ExecutionContextResolver(tabbedPane);
        let validator = new yoomount.planning.PlanValidator({resolver: resolver});
        let executor = new yoomount.planning.PlanExecutor({
            tabbedPane: tabbedPane,
            resolver: resolver,
            validator: validator
        });

        clearTabbedPane(tabbedPane);
        tabbedPane.setDataManager(dataManager);
        tabbedPane.setEditorManager(editorManager);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);

        tabbedPane.registerEditorView({
            viewId: visualId,
            type: 'visual',
            providerName: 'smoke',
            editor: visualEditor
        });
        tabbedPane.registerEditorView({
            viewId: sourceId,
            type: 'source',
            providerName: 'smoke',
            editor: sourceEditor
        });

        let plan = {
            planId: 'smoke-plan-execution',
            steps: [
                {
                    type: 'intent',
                    name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                    meta: {
                        title: 'Plan A',
                        resourceRef: 'workspace-document:plan-a',
                        projectData: {
                            source: 'json-menu',
                            menuPath: 'Debug/A'
                        }
                    }
                },
                {
                    type: 'intent',
                    name: getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW,
                    meta: {
                        contextRef: yoomount.planning.LAST_OPENED_CONTEXT_ALIAS,
                        viewId: sourceId
                    }
                },
                {
                    type: 'intent',
                    name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                    meta: {
                        title: 'Plan B',
                        resourceRef: 'workspace-document:plan-b',
                        projectData: {
                            source: 'json-menu',
                            menuPath: 'Debug/B'
                        }
                    }
                },
                {
                    type: 'intent',
                    name: getWorkspaceIntentNames(yoomount).SELECT_CONTEXT,
                    meta: {
                        contextRef: yoomount.planning.OPEN_CONTEXT_ALIAS_PREFIX + '1'
                    }
                },
                {
                    type: 'intent',
                    name: getWorkspaceIntentNames(yoomount).CLOSE_ACTIVE_CONTEXT,
                    meta: {}
                }
            ]
        };

        let validation = validator.validatePlan(plan);
        let execution = executor.execute(plan);
        let labels = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = getActiveSmokeContextId(tabbedPane);
        let activeContext = activeContextId != null && tabbedPane.getWorkspaceRuntime() != null
            ? tabbedPane.getWorkspaceRuntime().getContext(activeContextId)
            : null;
        let executedNames = execution.executed.map(function (step) {
            return step.name;
        });

        let report = {
            validationOk: validation.ok,
            validationErrors: validation.errors,
            executionOk: execution.ok,
            executedNames: executedNames,
            executedCount: execution.executed.length,
            executedAliases: execution.executed
                .filter(function (step) {
                    return typeof step.contextAlias === 'string' && step.contextAlias.length > 0;
                })
                .map(function (step) {
                    return step.contextAlias;
                }),
            labels: labels,
            activeLabel: activeContext != null ? activeContext.label : null,
            activeViewId: activeContext != null ? activeContext.activeViewId : null,
            ok: false
        };

        report.ok =
            report.validationOk === true &&
            report.validationErrors.length === 0 &&
            report.executionOk === true &&
            report.executedCount === 5 &&
            report.executedNames.join(',') === [
                getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW,
                getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                getWorkspaceIntentNames(yoomount).SELECT_CONTEXT,
                getWorkspaceIntentNames(yoomount).CLOSE_ACTIVE_CONTEXT
            ].join(',') &&
            report.executedAliases.join(',') === [
                yoomount.planning.OPEN_CONTEXT_ALIAS_PREFIX + '1',
                yoomount.planning.OPEN_CONTEXT_ALIAS_PREFIX + '2'
            ].join(',') &&
            report.labels.length === 1 &&
            report.labels[0] === 'Plan B' &&
            report.activeLabel === 'Plan B' &&
            report.activeViewId === visualId;

        clearTabbedPane(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.setEditorManager(null);
        tabbedPane.setDataManager(null);
        return report;
    }

    async function t12PlanningPluginLocal() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let visualId = 'visual';
        let sourceId = 'source';
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });
        let editorManager = createSmokeEditorManager();
        let visualEditor = null;
        let sourceEditor = null;
        let messageRouter = new yoomount.bus.BusRouter();
        let sentEnvelopes = [];
        let sender = {
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                yoomount.bus.recordBusSend(envelope);

                let body = envelope && envelope.body ? envelope.body : null;
                if (body == null || typeof body.name !== 'string') {
                    return false;
                }

                try {
                    messageRouter.dispatch(body);
                } catch (error) {
                }

                return true;
            }
        };
        let plugin = new yoomount.planning.PlanningPlugin({
            tabbedPane: tabbedPane
        });

        plugin.setPlanner(function (request) {
            return {
                explanation: 'Open the menu document and switch to source view.',
                plan: {
                    planId: 'smoke-planning-plugin-local',
                    steps: [
                        {
                            type: 'intent',
                            name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                            meta: {
                                title: 'Planned Menu Document',
                                editorType: visualId,
                                resourceRef: 'workspace-document:planned-menu',
                                projectData: {
                                    source: 'json-menu',
                                    menuPath: 'Debug/Planned Document',
                                    resourceRef: 'workspace-document:planned-menu'
                                }
                            }
                        },
                        {
                            type: 'intent',
                            name: getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW,
                            meta: {
                                contextRef: yoomount.planning.LAST_OPENED_CONTEXT_ALIAS,
                                viewId: sourceId
                            }
                        }
                    ]
                }
            };
        });

        clearTabbedPane(tabbedPane);
        tabbedPane.setDataManager(dataManager);
        tabbedPane.setEditorManager(editorManager);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.registerEditorView({
            viewId: visualId,
            type: 'visual',
            providerName: 'smoke',
            editor: visualEditor
        });
        tabbedPane.registerEditorView({
            viewId: sourceId,
            type: 'source',
            providerName: 'smoke',
            editor: sourceEditor
        });

        messageRouter.setSender(sender);
        messageRouter.registerPlugin(plugin);

        messageRouter.dispatch({
            name: yoomount.planning.PLANNING_MESSAGE_NAMES.BUILD_REQUEST,
            meta: {
                sessionId: 'smoke-planning-session',
                goal: 'Open the menu document and switch to source view'
            }
        });

        messageRouter.dispatch({
            name: yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_LOCAL,
            meta: {
                sessionId: 'smoke-planning-session',
                goal: 'Open the menu document and switch to source view',
                history: [
                    {name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT}
                ]
            }
        });

        await waitFor(function () {
            return sentEnvelopes.some(function (envelope) {
                return envelope != null
                    && envelope.body != null
                    && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.LOCAL_COMPLETE;
            });
        }, {
            timeoutMs: 4000,
            label: 'planning local complete'
        });

        let sentNames = sentEnvelopes.map(function (envelope) {
            return envelope && envelope.body ? envelope.body.name : null;
        });
        let builtEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.REQUEST_BUILT;
        });
        let localEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.LOCAL_COMPLETE;
        });
        let errorEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.ERROR;
        });
        let builtMeta = builtEnvelope != null && builtEnvelope.body != null ? builtEnvelope.body.meta : null;
        let localMeta = localEnvelope != null && localEnvelope.body != null ? localEnvelope.body.meta : null;
        let request = builtMeta != null ? builtMeta.request : null;
        let execution = localMeta != null ? localMeta.execution : null;
        let validation = localMeta != null ? localMeta.validation : null;
        let labels = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = getActiveSmokeContextId(tabbedPane);
        let activeContext = activeContextId != null && tabbedPane.getWorkspaceRuntime() != null
            ? tabbedPane.getWorkspaceRuntime().getContext(activeContextId)
            : null;
        let activeViewId = tabbedPane.getEditorHostRuntime().getActiveViewId();

        let report = {
            sentNames: sentNames,
            requestGoal: request != null && request.goal != null ? request.goal.text : null,
            requestActiveViewId: request != null && request.scope != null && request.scope.workspace != null
                ? request.scope.workspace.activeViewId
                : null,
            requestCapabilityViews: request != null && request.capabilities != null && Array.isArray(request.capabilities.views)
                ? request.capabilities.views.map(function (view) {
                    return view.viewId;
                })
                : [],
            localExplanation: localMeta != null ? localMeta.explanation : null,
            validationOk: validation != null ? validation.ok : null,
            executionOk: execution != null ? execution.ok : null,
            executedNames: execution != null && Array.isArray(execution.executed)
                ? execution.executed.map(function (step) {
                    return step.name;
                })
                : [],
            labels: labels,
            activeLabel: activeContext != null ? activeContext.label : null,
            activeViewId: activeViewId,
            hasErrorEnvelope: errorEnvelope != null,
            ok: false
        };

        report.ok =
            report.sentNames.indexOf(yoomount.planning.PLANNING_MESSAGE_NAMES.REQUEST_BUILT) !== -1 &&
            report.sentNames.indexOf(yoomount.planning.PLANNING_MESSAGE_NAMES.LOCAL_COMPLETE) !== -1 &&
            report.requestGoal === 'Open the menu document and switch to source view' &&
            report.requestActiveViewId == null &&
            report.requestCapabilityViews.join(',') === [visualId, sourceId].join(',') &&
            report.localExplanation === 'Open the menu document and switch to source view.' &&
            report.validationOk === true &&
            report.executionOk === true &&
            report.executedNames.join(',') === [
                getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW
            ].join(',') &&
            report.labels.length === 1 &&
            report.labels[0] === 'Planned Menu Document' &&
            report.activeLabel === 'Planned Menu Document' &&
            report.activeViewId === sourceId &&
            report.hasErrorEnvelope === false;

        messageRouter.unregisterPlugin(plugin);
        clearTabbedPane(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.setEditorManager(null);
        tabbedPane.setDataManager(null);
        return report;
    }

    async function t12PlanningPluginRemote() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let visualId = 'visual';
        let sourceId = 'source';
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });
        let editorManager = createSmokeEditorManager();
        let visualEditor = null;
        let sourceEditor = null;
        let messageRouter = new yoomount.bus.BusRouter();
        let sentEnvelopes = [];
        let capturedRequest = null;
        let sender = {
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                yoomount.bus.recordBusSend(envelope);

                let body = envelope && envelope.body ? envelope.body : null;
                if (body == null || typeof body.name !== 'string') {
                    return false;
                }

                try {
                    messageRouter.dispatch(body);
                } catch (error) {
                }

                return true;
            }
        };
        let remoteAdapter = new yoomount.planning.PlanningRemoteAdapter({
            requestPlan(request) {
                capturedRequest = request;
                return new Promise(function (resolve) {
                    setTimeout(function () {
                        resolve({
                            status: 'ok',
                            explanation: 'Remote planner opened the document and switched to source view.',
                            diagnostics: [
                                {
                                    level: 'info',
                                    code: 'REMOTE_SIMULATED'
                                }
                            ],
                            plan: {
                                planId: 'smoke-planning-plugin-remote',
                                steps: [
                                    {
                                        type: 'intent',
                                        name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                                        meta: {
                                            title: 'Remote Planned Document',
                                            editorType: visualId,
                                            resourceRef: 'workspace-document:remote-planned',
                                            projectData: {
                                                source: 'json-menu',
                                                menuPath: 'Debug/Remote Planned Document',
                                                resourceRef: 'workspace-document:remote-planned'
                                            }
                                        }
                                    },
                                    {
                                        type: 'intent',
                                        name: getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW,
                                        meta: {
                                            contextRef: yoomount.planning.LAST_OPENED_CONTEXT_ALIAS,
                                            viewId: sourceId
                                        }
                                    }
                                ]
                            }
                        });
                    }, 0);
                });
            }
        });
        let plugin = new yoomount.planning.PlanningPlugin({
            tabbedPane: tabbedPane,
            remoteAdapter: remoteAdapter
        });

        clearTabbedPane(tabbedPane);
        tabbedPane.setDataManager(dataManager);
        tabbedPane.setEditorManager(editorManager);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.registerEditorView({
            viewId: visualId,
            type: 'visual',
            providerName: 'smoke',
            editor: visualEditor
        });
        tabbedPane.registerEditorView({
            viewId: sourceId,
            type: 'source',
            providerName: 'smoke',
            editor: sourceEditor
        });

        messageRouter.setSender(sender);
        messageRouter.registerPlugin(plugin);

        messageRouter.dispatch({
            name: yoomount.planning.PLANNING_MESSAGE_NAMES.BUILD_REQUEST,
            meta: {
                sessionId: 'smoke-remote-planning-session',
                goal: 'Open the remote menu document and switch to source view'
            }
        });

        messageRouter.dispatch({
            name: yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_REMOTE,
            meta: {
                sessionId: 'smoke-remote-planning-session',
                goal: 'Open the remote menu document and switch to source view',
                history: [
                    {name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT}
                ]
            }
        });

        await waitFor(function () {
            return sentEnvelopes.some(function (envelope) {
                return envelope != null
                    && envelope.body != null
                    && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE;
            });
        }, {
            timeoutMs: 4000,
            label: 'planning remote complete'
        });

        let sentNames = sentEnvelopes.map(function (envelope) {
            return envelope && envelope.body ? envelope.body.name : null;
        });
        let remoteEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE;
        });
        let errorEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.ERROR;
        });
        let remoteMeta = remoteEnvelope != null && remoteEnvelope.body != null ? remoteEnvelope.body.meta : null;
        let execution = remoteMeta != null ? remoteMeta.execution : null;
        let validation = remoteMeta != null ? remoteMeta.validation : null;
        let diagnostics = remoteMeta != null && Array.isArray(remoteMeta.diagnostics) ? remoteMeta.diagnostics : [];
        let labels = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = getActiveSmokeContextId(tabbedPane);
        let activeContext = activeContextId != null && tabbedPane.getWorkspaceRuntime() != null
            ? tabbedPane.getWorkspaceRuntime().getContext(activeContextId)
            : null;
        let activeViewId = tabbedPane.getEditorHostRuntime().getActiveViewId();

        let report = {
            sentNames: sentNames,
            capturedRequestGoal: capturedRequest != null && capturedRequest.goal != null ? capturedRequest.goal.text : null,
            capturedRequestViews: capturedRequest != null && capturedRequest.capabilities != null && Array.isArray(capturedRequest.capabilities.views)
                ? capturedRequest.capabilities.views.map(function (view) {
                    return view.viewId;
                })
                : [],
            remoteStatus: remoteMeta != null ? remoteMeta.status : null,
            remoteExplanation: remoteMeta != null ? remoteMeta.explanation : null,
            validationOk: validation != null ? validation.ok : null,
            executionOk: execution != null ? execution.ok : null,
            executedNames: execution != null && Array.isArray(execution.executed)
                ? execution.executed.map(function (step) {
                    return step.name;
                })
                : [],
            diagnostics: diagnostics,
            labels: labels,
            activeLabel: activeContext != null ? activeContext.label : null,
            activeViewId: activeViewId,
            hasErrorEnvelope: errorEnvelope != null,
            ok: false
        };

        report.ok =
            report.sentNames.indexOf(yoomount.planning.PLANNING_MESSAGE_NAMES.REQUEST_BUILT) !== -1 &&
            report.sentNames.indexOf(yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE) !== -1 &&
            report.capturedRequestGoal === 'Open the remote menu document and switch to source view' &&
            report.capturedRequestViews.join(',') === [visualId, sourceId].join(',') &&
            report.remoteStatus === 'ok' &&
            report.remoteExplanation === 'Remote planner opened the document and switched to source view.' &&
            report.validationOk === true &&
            report.executionOk === true &&
            report.executedNames.join(',') === [
                getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW
            ].join(',') &&
            report.diagnostics.length === 1 &&
            report.diagnostics[0].code === 'REMOTE_SIMULATED' &&
            report.labels.length === 1 &&
            report.labels[0] === 'Remote Planned Document' &&
            report.activeLabel === 'Remote Planned Document' &&
            report.activeViewId === sourceId &&
            report.hasErrorEnvelope === false;

        messageRouter.unregisterPlugin(plugin);
        clearTabbedPane(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.setEditorManager(null);
        tabbedPane.setDataManager(null);
        return report;
    }

    async function t12PlanningPluginFetchRemote() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let visualId = 'visual';
        let sourceId = 'source';
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });
        let editorManager = createSmokeEditorManager();
        let visualEditor = null;
        let sourceEditor = null;
        let messageRouter = new yoomount.bus.BusRouter();
        let sentEnvelopes = [];
        let sender = {
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                yoomount.bus.recordBusSend(envelope);

                let body = envelope && envelope.body ? envelope.body : null;
                if (body == null || typeof body.name !== 'string') {
                    return false;
                }

                try {
                    messageRouter.dispatch(body);
                } catch (error) {
                }

                return true;
            }
        };
        let remoteAdapter = new yoomount.planning.FetchPlanningRemoteAdapter({
            url: '/__smoke/planning',
            timeoutMs: 2000
        });
        let plugin = new yoomount.planning.PlanningPlugin({
            tabbedPane: tabbedPane,
            remoteAdapter: remoteAdapter
        });

        clearTabbedPane(tabbedPane);
        tabbedPane.setDataManager(dataManager);
        tabbedPane.setEditorManager(editorManager);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.registerEditorView({
            viewId: visualId,
            type: 'visual',
            providerName: 'smoke',
            editor: visualEditor
        });
        tabbedPane.registerEditorView({
            viewId: sourceId,
            type: 'source',
            providerName: 'smoke',
            editor: sourceEditor
        });

        messageRouter.setSender(sender);
        messageRouter.registerPlugin(plugin);

        messageRouter.dispatch({
            name: yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_REMOTE,
            meta: {
                sessionId: 'smoke-http-planning-session',
                goal: 'Open the HTTP planned document and switch to source view',
                history: [
                    {name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT}
                ]
            }
        });

        await waitFor(function () {
            return sentEnvelopes.some(function (envelope) {
                return envelope != null
                    && envelope.body != null
                    && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE;
            });
        }, {
            timeoutMs: 4000,
            label: 'planning fetch remote complete'
        });

        let sentNames = sentEnvelopes.map(function (envelope) {
            return envelope && envelope.body ? envelope.body.name : null;
        });
        let remoteEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE;
        });
        let errorEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.ERROR;
        });
        let remoteMeta = remoteEnvelope != null && remoteEnvelope.body != null ? remoteEnvelope.body.meta : null;
        let execution = remoteMeta != null ? remoteMeta.execution : null;
        let validation = remoteMeta != null ? remoteMeta.validation : null;
        let diagnostics = remoteMeta != null && Array.isArray(remoteMeta.diagnostics) ? remoteMeta.diagnostics : [];
        let labels = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = getActiveSmokeContextId(tabbedPane);
        let activeContext = activeContextId != null && tabbedPane.getWorkspaceRuntime() != null
            ? tabbedPane.getWorkspaceRuntime().getContext(activeContextId)
            : null;
        let activeViewId = tabbedPane.getEditorHostRuntime().getActiveViewId();
        let firstDiagnostic = diagnostics.length > 0 ? diagnostics[0] : null;

        let report = {
            sentNames: sentNames,
            remoteStatus: remoteMeta != null ? remoteMeta.status : null,
            remoteExplanation: remoteMeta != null ? remoteMeta.explanation : null,
            validationOk: validation != null ? validation.ok : null,
            executionOk: execution != null ? execution.ok : null,
            executedNames: execution != null && Array.isArray(execution.executed)
                ? execution.executed.map(function (step) {
                    return step.name;
                })
                : [],
            diagnostics: diagnostics,
            firstDiagnosticGoal: firstDiagnostic != null ? firstDiagnostic.goal : null,
            firstDiagnosticViews: firstDiagnostic != null && Array.isArray(firstDiagnostic.views) ? firstDiagnostic.views : [],
            labels: labels,
            activeLabel: activeContext != null ? activeContext.label : null,
            activeViewId: activeViewId,
            hasErrorEnvelope: errorEnvelope != null,
            ok: false
        };

        report.ok =
            report.sentNames.indexOf(yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE) !== -1 &&
            report.remoteStatus === 'ok' &&
            report.remoteExplanation === 'Remote HTTP planner opened the document and switched to source view.' &&
            report.validationOk === true &&
            report.executionOk === true &&
            report.executedNames.join(',') === [
                getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW
            ].join(',') &&
            report.diagnostics.length === 1 &&
            report.diagnostics[0].code === 'REMOTE_HTTP_SIMULATED' &&
            report.firstDiagnosticGoal === 'Open the HTTP planned document and switch to source view' &&
            report.firstDiagnosticViews.join(',') === [visualId, sourceId].join(',') &&
            report.labels.length === 1 &&
            report.labels[0] === 'HTTP Planned Document' &&
            report.activeLabel === 'HTTP Planned Document' &&
            report.activeViewId === sourceId &&
            report.hasErrorEnvelope === false;

        messageRouter.unregisterPlugin(plugin);
        clearTabbedPane(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.setEditorManager(null);
        tabbedPane.setDataManager(null);
        return report;
    }

    async function t12PlanningPluginWorkerRemote() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let visualId = 'visual';
        let sourceId = 'source';
        let dataManager = new yoomount.components.DataManager({
            createManager() {
                return new yoomount.components.MemoryDataManager();
            }
        });
        let editorManager = createSmokeEditorManager();
        let visualEditor = null;
        let sourceEditor = null;
        let messageRouter = new yoomount.bus.BusRouter();
        let sentEnvelopes = [];
        let workerSource = [
            "self.addEventListener('message', function (event) {",
            "  var data = event.data;",
            "  if (data == null || data.channel !== 'yoomount-planning' || data.type !== 'request-plan') {",
            "    return;",
            "  }",
            "  var payload = data.payload || {};",
            "  var request = payload.request || null;",
            "  var views = request && request.capabilities && Array.isArray(request.capabilities.views)",
            "    ? request.capabilities.views.map(function (view) { return view && view.viewId ? view.viewId : null; }).filter(Boolean)",
            "    : [];",
            "  var openViewId = views.length > 0 ? views[0] : 'visual';",
            "  var sourceViewId = views.indexOf('source') !== -1 ? 'source' : (views[views.length - 1] || 'source');",
            "  self.postMessage({",
            "    channel: 'yoomount-planning',",
            "    type: 'plan-result',",
            "    requestId: data.requestId,",
            "    payload: {",
            "      status: 'ok',",
            "      explanation: 'Remote worker planner opened the document and switched to source view.',",
            "      diagnostics: [{",
            "        level: 'info',",
            "        code: 'REMOTE_WORKER_SIMULATED',",
            "        goal: request && request.goal ? request.goal.text : null,",
            "        views: views",
            "      }],",
            "      plan: {",
            "        planId: 'smoke-planning-plugin-worker',",
            "        steps: [{",
            "          type: 'intent',",
            "          name: 'WORKSPACE_OPEN_CONTEXT',",
            "          meta: {",
            "            title: 'Worker Planned Document',",
            "            editorType: openViewId,",
            "            resourceRef: 'workspace-document:remote-worker-planned',",
            "            projectData: {",
            "              source: 'json-menu',",
            "              menuPath: 'Debug/Remote Worker Planned Document',",
            "              resourceRef: 'workspace-document:remote-worker-planned'",
            "            }",
            "          }",
            "        }, {",
            "          type: 'intent',",
            "          name: 'WORKSPACE_SET_ACTIVE_VIEW',",
            "          meta: {",
            "            contextRef: '@last-opened',",
            "            viewId: sourceViewId",
            "          }",
            "        }]",
            "      }",
            "    }",
            "  });",
            "});"
        ].join('\n');
        let workerUrl = URL.createObjectURL(new Blob([workerSource], {
            type: 'application/javascript'
        }));
        let sender = {
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                yoomount.bus.recordBusSend(envelope);

                let body = envelope && envelope.body ? envelope.body : null;
                if (body == null || typeof body.name !== 'string') {
                    return false;
                }

                try {
                    messageRouter.dispatch(body);
                } catch (error) {
                }

                return true;
            }
        };
        let remoteAdapter = new yoomount.planning.WorkerPlanningRemoteAdapter({
            workerFactory() {
                return new Worker(workerUrl);
            },
            timeoutMs: 2000,
            terminateOnDispose: true
        });
        let plugin = new yoomount.planning.PlanningPlugin({
            tabbedPane: tabbedPane,
            remoteAdapter: remoteAdapter
        });

        clearTabbedPane(tabbedPane);
        tabbedPane.setDataManager(dataManager);
        tabbedPane.setEditorManager(editorManager);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.registerEditorView({
            viewId: visualId,
            type: 'visual',
            providerName: 'smoke',
            editor: visualEditor
        });
        tabbedPane.registerEditorView({
            viewId: sourceId,
            type: 'source',
            providerName: 'smoke',
            editor: sourceEditor
        });

        messageRouter.setSender(sender);
        messageRouter.registerPlugin(plugin);

        messageRouter.dispatch({
            name: yoomount.planning.PLANNING_MESSAGE_NAMES.RUN_REMOTE,
            meta: {
                sessionId: 'smoke-worker-planning-session',
                goal: 'Open the worker planned document and switch to source view',
                history: [
                    {name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT}
                ]
            }
        });

        await waitFor(function () {
            return sentEnvelopes.some(function (envelope) {
                return envelope != null
                    && envelope.body != null
                    && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE;
            });
        }, {
            timeoutMs: 4000,
            label: 'planning worker remote complete'
        });

        let sentNames = sentEnvelopes.map(function (envelope) {
            return envelope && envelope.body ? envelope.body.name : null;
        });
        let remoteEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE;
        });
        let errorEnvelope = sentEnvelopes.find(function (envelope) {
            return envelope != null
                && envelope.body != null
                && envelope.body.name === yoomount.planning.PLANNING_MESSAGE_NAMES.ERROR;
        });
        let remoteMeta = remoteEnvelope != null && remoteEnvelope.body != null ? remoteEnvelope.body.meta : null;
        let execution = remoteMeta != null ? remoteMeta.execution : null;
        let validation = remoteMeta != null ? remoteMeta.validation : null;
        let diagnostics = remoteMeta != null && Array.isArray(remoteMeta.diagnostics) ? remoteMeta.diagnostics : [];
        let labels = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = getActiveSmokeContextId(tabbedPane);
        let activeContext = activeContextId != null && tabbedPane.getWorkspaceRuntime() != null
            ? tabbedPane.getWorkspaceRuntime().getContext(activeContextId)
            : null;
        let activeViewId = tabbedPane.getEditorHostRuntime().getActiveViewId();
        let firstDiagnostic = diagnostics.length > 0 ? diagnostics[0] : null;

        let report = {
            sentNames: sentNames,
            remoteStatus: remoteMeta != null ? remoteMeta.status : null,
            remoteExplanation: remoteMeta != null ? remoteMeta.explanation : null,
            validationOk: validation != null ? validation.ok : null,
            executionOk: execution != null ? execution.ok : null,
            executedNames: execution != null && Array.isArray(execution.executed)
                ? execution.executed.map(function (step) {
                    return step.name;
                })
                : [],
            diagnostics: diagnostics,
            firstDiagnosticGoal: firstDiagnostic != null ? firstDiagnostic.goal : null,
            firstDiagnosticViews: firstDiagnostic != null && Array.isArray(firstDiagnostic.views) ? firstDiagnostic.views : [],
            labels: labels,
            activeLabel: activeContext != null ? activeContext.label : null,
            activeViewId: activeViewId,
            hasErrorEnvelope: errorEnvelope != null,
            ok: false
        };

        report.ok =
            report.sentNames.indexOf(yoomount.planning.PLANNING_MESSAGE_NAMES.REMOTE_COMPLETE) !== -1 &&
            report.remoteStatus === 'ok' &&
            report.remoteExplanation === 'Remote worker planner opened the document and switched to source view.' &&
            report.validationOk === true &&
            report.executionOk === true &&
            report.executedNames.join(',') === [
                getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW
            ].join(',') &&
            report.diagnostics.length === 1 &&
            report.diagnostics[0].code === 'REMOTE_WORKER_SIMULATED' &&
            report.firstDiagnosticGoal === 'Open the worker planned document and switch to source view' &&
            report.firstDiagnosticViews.join(',') === [visualId, sourceId].join(',') &&
            report.labels.length === 1 &&
            report.labels[0] === 'Worker Planned Document' &&
            report.activeLabel === 'Worker Planned Document' &&
            report.activeViewId === sourceId &&
            report.hasErrorEnvelope === false;

        messageRouter.unregisterPlugin(plugin);
        remoteAdapter.dispose();
        URL.revokeObjectURL(workerUrl);
        clearTabbedPane(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        tabbedPane.setEditorManager(null);
        tabbedPane.setDataManager(null);
        return report;
    }

    async function t5PlatformBootstrap() {
        let yoomount = await getYoomount();
        let previousDebugBus = window.__CH_DEBUG_BUS__;
        let rootId = 'ch-t5-bootstrap-smoke-root';
        let root = document.getElementById(rootId);
        if (root) {
            root.remove();
        }

        root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let bootstrap = new yoomount.bootstrap.PlatformBootstrap({
            frameFactory() {
                let frame = new yoomount.components.Frame();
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
            queueTransport: '/dist/queue-worker.js'
        });

        let frame = result.frame;
        let runtimeConfig = frame.getRuntimeConfig();
        let pluginAssemblyConfig = runtimeConfig != null && typeof runtimeConfig.getPluginAssemblyConfig === 'function'
            ? runtimeConfig.getPluginAssemblyConfig()
            : null;
        let report = {
            hasRuntimeConfig: !!runtimeConfig,
            queueTransport: runtimeConfig ? runtimeConfig.getQueueTransportConfig() : null,
            pluginsCount: Array.isArray(pluginAssemblyConfig != null ? pluginAssemblyConfig.assembly : null)
                ? pluginAssemblyConfig.assembly.length
                : null,
            rootRendered: root.querySelector('.cmln-frame') != null,
            busAvailable: !!(frame.getUI() && frame.getUI().bus),
            ok: false
        };

        report.ok =
            report.hasRuntimeConfig === true &&
            report.queueTransport != null &&
            report.queueTransport.type === 'worker' &&
            report.queueTransport.url === '/dist/queue-worker.js' &&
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
                pluginId: pluginName,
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
            loadError.pluginId === pluginName &&
            loadError.assetSrc === scriptUrl &&
            loadError.assetTag === 'script';

        URL.revokeObjectURL(scriptUrl);
        return report;
    }

    async function t7LoaderScriptError() {
        let bus = await getDebugBus();
        normalizeTrace(['REGISTER_START', 'REGISTER_COMPLETE', 'LOAD_ERROR']);

        let pluginName = '__ScriptLoadErrorSmoke_' + Date.now();
        let scriptUrl = window.location.origin + '/__missing_plugin_' + Date.now() + '.js';

        dispatchBusMessage(bus, {
            name: 'REGISTER_PLUGIN',
            meta: {
                pluginId: pluginName,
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
            label: 't7 loader script error records'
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
            loadError.code === 'SCRIPT_LOAD_ERROR' &&
            loadError.phase === 'register' &&
            loadError.pluginId === pluginName &&
            loadError.assetSrc === scriptUrl &&
            loadError.assetTag === 'script';

        return report;
    }

    async function t7DomModuleUpdate() {
        let bus = await getDebugBus();
        let instanceRegistry = typeof bus.getPluginInstanceRegistry === 'function'
            ? bus.getPluginInstanceRegistry()
            : null;
        if (!instanceRegistry) {
            throw new Error('Bus plugin instance registry not found');
        }

        normalizeTrace(['REGISTER_START', 'REGISTER_COMPLETE', 'UPDATE_START', 'UPDATE_COMPLETE', 'LOAD_ERROR']);

        let pluginName = '__DomModuleUpdateSmoke_' + Date.now();
        let counterKey = '__domModuleUpdateCounter_' + Date.now();
        let moduleUrl = URL.createObjectURL(new Blob([[
            'globalThis[' + JSON.stringify(counterKey) + '] = (globalThis[' + JSON.stringify(counterKey) + '] || 0) + 1;',
            'const version = globalThis[' + JSON.stringify(counterKey) + '];',
            'globalThis.__CH_REGISTER_MODULE_PLUGIN__(' + JSON.stringify(pluginName) + ', {',
            'createPlugin(context) {',
            'return {',
            'getName() { return context.pluginId; },',
            'getVersion() { return version; },',
            'setSender(sender) { this.sender = sender; },',
            'getTransportMessageDescriptors() { return {accept: {}, publish: {}, subscribe: {}}; },',
            'getTransportHandlers() { return {accept: {}, subscribe: {}}; }',
            '};',
            '}',
            '});'
        ].join('\n')], {type: 'text/javascript'}));

        let meta = {
            pluginId: pluginName,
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

        let beforeUpdatePlugin = instanceRegistry.getInstanceByPluginId(pluginName);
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

        let afterUpdatePlugin = instanceRegistry.getInstanceByPluginId(pluginName);
        let afterUpdateVersion = afterUpdatePlugin && typeof afterUpdatePlugin.getVersion === 'function'
            ? afterUpdatePlugin.getVersion()
            : null;
        let resolvedModule = typeof window.__CH_RESOLVE_MODULE_PLUGIN__ === 'function'
            ? window.__CH_RESOLVE_MODULE_PLUGIN__(pluginName)
            : null;
        let resolvedIsEntryPoint = !!(resolvedModule && typeof resolvedModule.createPlugin === 'function');
        let records = (Array.isArray(window.__CH_BUS_TRACE_LOG__) ? window.__CH_BUS_TRACE_LOG__ : []).filter(function (entry) {
            return getTraceMetaName(entry) === pluginName;
        });

        let report = {
            eventNames: records.map(function (entry) {
                return entry.phase + ':' + entry.name;
            }),
            beforeUpdateVersion: beforeUpdateVersion,
            afterUpdateVersion: afterUpdateVersion,
            resolvedIsEntryPoint: resolvedIsEntryPoint,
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
            report.resolvedIsEntryPoint === true &&
            report.replacedInstance === true;

        bus.unregisterPlugin(pluginName);
        if (typeof window.__CH_UNREGISTER_MODULE_PLUGIN__ === 'function') {
            window.__CH_UNREGISTER_MODULE_PLUGIN__(pluginName);
        }
        delete window[counterKey];
        URL.revokeObjectURL(moduleUrl);

        return report;
    }

    async function t9BusClassifier() {
        let yoomount = await getYoomount();
        let provisioning = yoomount.bus.classifyBusEnvelope({
            head: 'job',
            body: {
                name: 'SESSION_INIT'
            }
        });
        let lifecycle = yoomount.bus.classifyBusEnvelope({
            head: 'job',
            body: {
                name: yoomount.bus.SET_PLUGIN_ACCEPTING_MESSAGES
            }
        });
        let domain = yoomount.bus.classifyBusEnvelope({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT
            }
        });
        let transport = yoomount.bus.classifyBusEnvelope({
            head: 'remote',
            body: {
                cmd: 'removeFilter'
            }
        });

        let report = {
            provisioning: provisioning.classCode,
            lifecycle: lifecycle.classCode,
            domain: domain.classCode,
            transport: transport.classCode,
            ok: false
        };

        report.ok =
            report.provisioning === 'A' &&
            report.lifecycle === 'C' &&
            report.domain === 'G' &&
            report.transport === 'H';

        return report;
    }

    async function t4WorkspaceRuntime() {
        let ref = await getTabbedPanePlugin();
        let tabbedPane = ref.tabbedPane;
        let runtime = tabbedPane.getWorkspaceRuntime();

        clearTabbedPane(tabbedPane);

        let a = openSmokeWorkspaceContext(tabbedPane, {title: 'A'});
        let b = openSmokeWorkspaceContext(tabbedPane, {title: 'B'});
        let c = openSmokeWorkspaceContext(tabbedPane, {title: 'C'});

        let getActiveLabel = function () {
            let id = runtime.getActiveContextId();
            let context = id ? runtime.getContext(id) : null;
            return context ? context.label : null;
        };

        let report = {
            afterOpenLabels: runtime.getContexts().map(function (context) {
                return context.label;
            }),
            afterOpenActiveLabel: getActiveLabel(),
            afterOpenSelectedIndex: getSelectedSmokeTabIndex(tabbedPane),
            afterSelectFirstActiveLabel: null,
            afterCloseFirstActiveLabel: null,
            afterCloseFirstSelectedIndex: null,
            afterCloseSecondActiveLabel: null,
            afterCloseSecondSelectedIndex: null,
            finalLabels: [],
            ok: false
        };

        selectSmokeWorkspaceContext(tabbedPane, a);
        report.afterSelectFirstActiveLabel = getActiveLabel();

        closeActiveSmokeWorkspaceContext(tabbedPane);
        report.afterCloseFirstActiveLabel = getActiveLabel();
        report.afterCloseFirstSelectedIndex = getSelectedSmokeTabIndex(tabbedPane);

        closeSmokeWorkspaceContext(tabbedPane, b);
        report.afterCloseSecondActiveLabel = getActiveLabel();
        report.afterCloseSecondSelectedIndex = getSelectedSmokeTabIndex(tabbedPane);
        report.finalLabels = runtime.getContexts().map(function (context) {
            return context.label;
        });

        report.ok =
            report.afterOpenLabels.join(',') === 'A,B,C' &&
            report.afterOpenActiveLabel === 'C' &&
            report.afterOpenSelectedIndex === 2 &&
            report.afterSelectFirstActiveLabel === 'A' &&
            report.afterCloseFirstActiveLabel === 'B' &&
            report.afterCloseFirstSelectedIndex === 0 &&
            report.afterCloseSecondActiveLabel === 'C' &&
            report.afterCloseSecondSelectedIndex === 0 &&
            report.finalLabels.join(',') === 'C' &&
            getActiveSmokeContextId(tabbedPane) === c;

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t4TabbedPaneCoreApi() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane();

        let tabA = new yoomount.components.Tab();
        let tabB = new yoomount.components.Tab();
        let tabC = new yoomount.components.Tab();

        let addA = addSmokeTab(tabbedPane, tabA, {
            title: 'A',
            closable: false,
            select: true
        });
        let addB = addSmokeTab(tabbedPane, tabB, {
            title: 'B',
            select: false
        });
        let insertC = insertSmokeTab(tabbedPane, 1, tabC, {
            title: 'C',
            icon: 'icon-c',
            closable: true,
            select: true
        });

        let labelsAfterInsert = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let selectedAfterInsert = getSelectedSmokeTabId(tabbedPane);
        let countAfterInsert = countSmokeTabs(tabbedPane);

        let moved = moveSmokeTabById(tabbedPane, addB.tabId, addA.tabId, 'before');
        let labelsAfterMove = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let indexAAfterMove = getSmokeTabDescriptors(tabbedPane).findIndex(function (descriptor) {
            return descriptor.contextId === addA.tabId;
        });
        let setTitleOk = setSmokeTabTitle(tabbedPane, indexAAfterMove, 'A*');
        let setIconOk = setSmokeTabIcon(tabbedPane, indexAAfterMove, 'icon-a');
        let setClosableOk = setSmokeTabClosable(tabbedPane, indexAAfterMove, false);
        let selectBOk = selectSmokeTabById(tabbedPane, addB.tabId);
        let selectedAfterSelectB = getSelectedSmokeTabId(tabbedPane);
        let removedB = removeSmokeTabById(tabbedPane, addB.tabId);

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let labelsFinal = descriptors.map(function (descriptor) {
            return descriptor.label;
        });
        let selectedFinalId = getSelectedSmokeTabId(tabbedPane);
        let selectedFinalLabel = descriptors.filter(function (descriptor) {
            return descriptor.contextId === selectedFinalId;
        }).map(function (descriptor) {
            return descriptor.label;
        })[0] || null;
        let titleAtA = getSmokeTabTitle(tabbedPane, getSmokeTabIndexOfTitle(tabbedPane, 'A*'));
        let iconAtA = getSmokeTabIcon(tabbedPane, getSmokeTabIndexOfTitle(tabbedPane, 'A*'));
        let closableAtA = isSmokeTabClosable(tabbedPane, getSmokeTabIndexOfTitle(tabbedPane, 'A*'));

        let report = {
            addA: {
                index: addA != null ? addA.index : -1,
                tabId: addA != null ? addA.tabId : null
            },
            addB: {
                index: addB != null ? addB.index : -1,
                tabId: addB != null ? addB.tabId : null
            },
            insertC: {
                index: insertC != null ? insertC.index : -1,
                tabId: insertC != null ? insertC.tabId : null
            },
            countAfterInsert: countAfterInsert,
            labelsAfterInsert: labelsAfterInsert,
            selectedAfterInsert: selectedAfterInsert,
            moved: moved,
            labelsAfterMove: labelsAfterMove,
            setTitleOk: setTitleOk,
            setIconOk: setIconOk,
            setClosableOk: setClosableOk,
            selectBOk: selectBOk,
            selectedAfterSelectB: selectedAfterSelectB,
            removedBIsTab: removedB instanceof yoomount.components.Tab,
            countFinal: countSmokeTabs(tabbedPane),
            labelsFinal: labelsFinal,
            selectedFinalId: selectedFinalId,
            selectedFinalLabel: selectedFinalLabel,
            indexOfATitle: getSmokeTabIndexOfTitle(tabbedPane, 'A*'),
            titleAtA: titleAtA,
            iconAtA: iconAtA,
            closableAtA: closableAtA,
            ok: false
        };

        report.ok =
            report.addA.index === 0 &&
            report.addB.index === 1 &&
            report.insertC.index === 1 &&
            report.countAfterInsert === 3 &&
            report.labelsAfterInsert.join(',') === 'A,C,B' &&
            report.selectedAfterInsert === report.insertC.tabId &&
            report.moved === true &&
            report.labelsAfterMove.join(',') === 'B,A,C' &&
            report.setTitleOk === true &&
            report.setIconOk === true &&
            report.setClosableOk === true &&
            report.selectBOk === true &&
            report.selectedAfterSelectB === report.addB.tabId &&
            report.removedBIsTab === true &&
            report.countFinal === 2 &&
            report.labelsFinal.join(',') === 'A*,C' &&
            report.selectedFinalLabel === 'A*' &&
            report.indexOfATitle === 0 &&
            report.titleAtA === 'A*' &&
            report.iconAtA === 'icon-a' &&
            report.closableAtA === false;

        return report;
    }

    async function t4TabbedPaneIntentApi() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane();
        let intents = yoomount.components.TABBED_PANE_INTENTS || {
            SELECT_TAB: yoomount.components.TABBED_PANE_SELECT_TAB || 'TABBED_PANE_SELECT_TAB',
            CLOSE_TAB: yoomount.components.TABBED_PANE_CLOSE_TAB || 'TABBED_PANE_CLOSE_TAB',
            MOVE_TAB: yoomount.components.TABBED_PANE_MOVE_TAB || 'TABBED_PANE_MOVE_TAB',
            UPDATE_TAB: yoomount.components.TABBED_PANE_UPDATE_TAB || 'TABBED_PANE_UPDATE_TAB'
        };

        let addA = addSmokeTab(tabbedPane, new yoomount.components.Tab(), {
            title: 'A',
            select: false
        });
        let addB = addSmokeTab(tabbedPane, new yoomount.components.Tab(), {
            title: 'B',
            select: false
        });
        let addC = addSmokeTab(tabbedPane, new yoomount.components.Tab(), {
            title: 'C',
            select: true
        });

        let selectByIndexOk = applySmokeTabIntent(tabbedPane, intents, intents.SELECT_TAB, {
            index: 0
        });
        let selectedAfterSelectIndex = getSelectedSmokeTabId(tabbedPane);

        let selectByIdOk = applySmokeTabIntent(tabbedPane, intents, {
            name: intents.SELECT_TAB,
            meta: {
                tabId: addB.tabId
            }
        });
        let selectedAfterSelectId = getSelectedSmokeTabId(tabbedPane);

        let moveByIndexOk = applySmokeTabIntent(tabbedPane, intents, intents.MOVE_TAB, {
            fromIndex: 2,
            toIndex: 0
        });
        let labelsAfterMoveByIndex = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let moveByIdOk = applySmokeTabIntent(tabbedPane, intents, intents.MOVE_TAB, {
            sourceTabId: addB.tabId,
            targetTabId: addA.tabId,
            position: 'after'
        });
        let labelsAfterMoveById = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let updateOk = applySmokeTabIntent(tabbedPane, intents, intents.UPDATE_TAB, {
            tabId: addA.tabId,
            patch: {
                title: 'A*',
                icon: 'icon-a*',
                closable: false
            }
        });

        let closeOk = applySmokeTabIntent(tabbedPane, intents, intents.CLOSE_TAB, {
            tabId: addC.tabId
        });
        let labelsAfterClose = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });

        let sentEnvelopes = [];
        let selectedBeforeSenderRequest = getSelectedSmokeTabIndex(tabbedPane);
        tabbedPane.setSender({
            sendMessage(envelope) {
                sentEnvelopes.push(envelope);
                return true;
            }
        });
        let requestWithSender = requestSmokeSelectTab(tabbedPane, intents, {
            index: 0
        });
        let selectedAfterSenderRequest = getSelectedSmokeTabIndex(tabbedPane);
        tabbedPane.setSender(null);

        let requestLocalFallback = requestSmokeSelectTab(tabbedPane, intents, {
            index: 1
        });
        let selectedAfterLocalRequest = getSelectedSmokeTabId(tabbedPane);

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let descriptorA = descriptors.find(function (descriptor) {
            return descriptor.contextId === addA.tabId;
        }) || null;

        let report = {
            selectByIndexOk: selectByIndexOk,
            selectedAfterSelectIndex: selectedAfterSelectIndex,
            selectByIdOk: selectByIdOk,
            selectedAfterSelectId: selectedAfterSelectId,
            moveByIndexOk: moveByIndexOk,
            labelsAfterMoveByIndex: labelsAfterMoveByIndex,
            moveByIdOk: moveByIdOk,
            labelsAfterMoveById: labelsAfterMoveById,
            updateOk: updateOk,
            closeOk: closeOk,
            labelsAfterClose: labelsAfterClose,
            requestWithSender: requestWithSender,
            sentIntentName: sentEnvelopes[0] && sentEnvelopes[0].body ? sentEnvelopes[0].body.name : null,
            selectedBeforeSenderRequest: selectedBeforeSenderRequest,
            selectedAfterSenderRequest: selectedAfterSenderRequest,
            requestLocalFallback: requestLocalFallback,
            selectedAfterLocalRequest: selectedAfterLocalRequest,
            descriptorA: descriptorA,
            countFinal: countSmokeTabs(tabbedPane),
            ok: false
        };

        report.ok =
            report.selectByIndexOk === true &&
            report.selectedAfterSelectIndex === addA.tabId &&
            report.selectByIdOk === true &&
            report.selectedAfterSelectId === addB.tabId &&
            report.moveByIndexOk === true &&
            report.labelsAfterMoveByIndex.join(',') === 'C,A,B' &&
            report.moveByIdOk === true &&
            report.labelsAfterMoveById.join(',') === 'C,A,B' &&
            report.updateOk === true &&
            report.closeOk === true &&
            report.labelsAfterClose.join(',') === 'A*,B' &&
            report.requestWithSender === true &&
            report.sentIntentName === intents.SELECT_TAB &&
            report.selectedAfterSenderRequest === report.selectedBeforeSenderRequest &&
            report.requestLocalFallback === true &&
            report.selectedAfterLocalRequest === addB.tabId &&
            report.descriptorA != null &&
            report.descriptorA.label === 'A*' &&
            report.descriptorA.icon === 'icon-a*' &&
            report.descriptorA.closable === false &&
            report.countFinal === 2;

        return report;
    }

    async function t4EditorHostRuntime() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let runtime = tabbedPane.getWorkspaceRuntime();
        let host = tabbedPane.getEditorHostRuntime();

        clearTabbedPane(tabbedPane);

        let a = openSmokeWorkspaceContext(tabbedPane, {title: 'Host A'});
        let b = openSmokeWorkspaceContext(tabbedPane, {title: 'Host B'});
        let c = openSmokeWorkspaceContext(tabbedPane, {title: 'Host C'});

        let getRuntimeLabel = function () {
            let contextId = runtime.getActiveContextId();
            let context = contextId ? runtime.getContext(contextId) : null;
            return context ? context.label : null;
        };
        let getHostLabel = function () {
            let contextId = host.getActiveContextId();
            let context = contextId ? host.getContext(contextId) : null;
            return context ? context.label : null;
        };

        let report = {
            runtimeLabelsAfterOpen: runtime.getContexts().map(function (context) {
                return context.label;
            }),
            hostLabelsAfterOpen: host.getContexts().map(function (context) {
                return context.label;
            }),
            runtimeActiveAfterOpen: runtime.getActiveContextId(),
            hostActiveAfterOpen: host.getActiveContextId(),
            runtimeLabelAfterOpen: getRuntimeLabel(),
            hostLabelAfterOpen: getHostLabel(),
            runtimeActiveAfterSelect: null,
            hostActiveAfterSelect: null,
            runtimeLabelAfterSelect: null,
            hostLabelAfterSelect: null,
            runtimeActiveAfterCloseFirst: null,
            hostActiveAfterCloseFirst: null,
            runtimeLabelAfterCloseFirst: null,
            hostLabelAfterCloseFirst: null,
            runtimeActiveFinal: null,
            hostActiveFinal: null,
            runtimeLabelFinal: null,
            hostLabelFinal: null,
            hostLabelsFinal: [],
            ok: false
        };

        selectSmokeWorkspaceContext(tabbedPane, a);
        report.runtimeActiveAfterSelect = runtime.getActiveContextId();
        report.hostActiveAfterSelect = host.getActiveContextId();
        report.runtimeLabelAfterSelect = getRuntimeLabel();
        report.hostLabelAfterSelect = getHostLabel();

        closeActiveSmokeWorkspaceContext(tabbedPane);
        report.runtimeActiveAfterCloseFirst = runtime.getActiveContextId();
        report.hostActiveAfterCloseFirst = host.getActiveContextId();
        report.runtimeLabelAfterCloseFirst = getRuntimeLabel();
        report.hostLabelAfterCloseFirst = getHostLabel();

        closeSmokeWorkspaceContext(tabbedPane, b);
        report.runtimeActiveFinal = runtime.getActiveContextId();
        report.hostActiveFinal = host.getActiveContextId();
        report.runtimeLabelFinal = getRuntimeLabel();
        report.hostLabelFinal = getHostLabel();
        report.hostLabelsFinal = host.getContexts().map(function (context) {
            return context.label;
        });

        report.ok =
            report.runtimeLabelsAfterOpen.join(',') === 'Host A,Host B,Host C' &&
            report.hostLabelsAfterOpen.join(',') === 'Host A,Host B,Host C' &&
            report.runtimeActiveAfterOpen === c &&
            report.hostActiveAfterOpen === c &&
            report.runtimeLabelAfterOpen === 'Host C' &&
            report.hostLabelAfterOpen === 'Host C' &&
            report.runtimeActiveAfterSelect === a &&
            report.hostActiveAfterSelect === a &&
            report.runtimeLabelAfterSelect === 'Host A' &&
            report.hostLabelAfterSelect === 'Host A' &&
            report.runtimeActiveAfterCloseFirst === b &&
            report.hostActiveAfterCloseFirst === b &&
            report.runtimeLabelAfterCloseFirst === 'Host B' &&
            report.hostLabelAfterCloseFirst === 'Host B' &&
            report.runtimeActiveFinal === c &&
            report.hostActiveFinal === c &&
            report.runtimeLabelFinal === 'Host C' &&
            report.hostLabelFinal === 'Host C' &&
            report.hostLabelsFinal.join(',') === 'Host C';

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t4EditorViewBus() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let bus = createStandaloneWorkspaceBus(yoomount, tabbedPane);
        let sender = bus.getSender();
        let runtime = tabbedPane.getWorkspaceRuntime();
        let host = tabbedPane.getEditorHostRuntime();
        let suffix = String(Date.now());
        let visualId = 'smoke-visual-' + suffix;
        let sourceId = 'smoke-source-' + suffix;
        let visualEditor = null;
        let sourceEditor = null;
        let editorManager = createSmokeEditorManager();

        clearTabbedPane(tabbedPane);
        tabbedPane.setEditorManager(editorManager);
        disableBuiltinDemoEditors(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).REGISTER_EDITOR_VIEW,
                meta: {
                    viewId: visualId,
                    type: 'visual',
                    providerName: 'smoke',
                    editor: visualEditor
                },
                priority: 1
            }
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).REGISTER_EDITOR_VIEW,
                meta: {
                    viewId: sourceId,
                    type: 'source',
                    providerName: 'smoke',
                    editor: sourceEditor
                },
                priority: 1
            }
        });

        let registeredViews = host.getViews().map(function (view) {
            return view.viewId;
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Editor View Doc',
                    editorType: visualId
                },
                priority: 1
            }
        });

        let contextId = runtime.getActiveContextId();
        if (contextId == null) {
            throw new Error('Workspace context was not opened');
        }

        let runtimeViewAfterOpen = runtime.getContext(contextId)
            ? runtime.getContext(contextId).activeViewId
            : null;
        let hostViewAfterOpen = host.getActiveViewId();

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).SET_ACTIVE_VIEW,
                meta: {
                    contextId: contextId,
                    viewId: sourceId
                },
                priority: 1
            }
        });

        let runtimeViewAfterBusSwitch = runtime.getContext(contextId)
            ? runtime.getContext(contextId).activeViewId
            : null;
        let hostViewAfterBusSwitch = host.getActiveViewId();

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).UNREGISTER_EDITOR_VIEW,
                meta: {
                    viewId: visualId
                },
                priority: 1
            }
        });

        let remainingViews = host.getViews().map(function (view) {
            return view.viewId;
        });

        let report = {
            registeredViews: registeredViews,
            runtimeViewAfterOpen: runtimeViewAfterOpen,
            hostViewAfterOpen: hostViewAfterOpen,
            runtimeViewAfterBusSwitch: runtimeViewAfterBusSwitch,
            hostViewAfterBusSwitch: hostViewAfterBusSwitch,
            unregisterVisual: !host.hasView(visualId),
            remainingViews: remainingViews,
            ok: false
        };

        report.ok =
            report.registeredViews.join(',') === [visualId, sourceId].join(',') &&
            report.runtimeViewAfterOpen === visualId &&
            report.hostViewAfterOpen === visualId &&
            report.runtimeViewAfterBusSwitch === sourceId &&
            report.hostViewAfterBusSwitch === sourceId &&
            report.unregisterVisual === true &&
            report.remainingViews.join(',') === sourceId;

        clearTabbedPane(tabbedPane);
        tabbedPane.unregisterEditorView(visualId);
        tabbedPane.unregisterEditorView(sourceId);
        return report;
    }

    async function t4DemoEditorWorkflow() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't4-demo-editor-workflow-root');
        let frame = host.frame;
        let root = host.root;
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let sender = createDirectWorkspaceSender(yoomount, tabbedPane);
        let editors = installStandaloneDemoEditors(yoomount, tabbedPane, 't4-demo-editor-workflow');

        tabbedPane.setSender(sender);

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);

        await waitFor(function () {
            return document.querySelectorAll('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor').length === 2;
        }, {
            timeoutMs: 4000,
            label: 'demo editor views inserted'
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Demo Document',
                    projectData: {
                        resourceRef: 'demo:document'
                    }
                },
                priority: 1
            }
        });

        let resolveVisibleEditor = function () {
            return Array.from(document.querySelectorAll('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor')).find(function (element) {
                return window.getComputedStyle(element).display !== 'none';
            }) || null;
        };

        let visualRoot = await waitFor(function () {
            let element = resolveVisibleEditor();
            return element != null && element.querySelector('.cmln-workspace-demo-visual-input') != null
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'visual demo editor visible'
        });

        let visualInput = visualRoot.querySelector('.cmln-workspace-demo-visual-input');
        let saveButton = visualRoot.querySelector('[data-action="apply"]');

        dispatchInput(visualInput, 'Changed from visual');
        dispatchMouse(saveButton, 'click');

        let visualAfterSave = await waitFor(function () {
            let element = resolveVisibleEditor();
            let input = element != null ? element.querySelector('.cmln-workspace-demo-visual-input') : null;
            return input != null && input.value === 'Changed from visual'
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'visual demo editor saved'
        });

        let sourceSwitchButton = visualAfterSave.querySelector('[data-action="switch-view"][data-view-id="source"]');
        dispatchMouse(sourceSwitchButton, 'click');

        let sourceRoot = await waitFor(function () {
            let element = resolveVisibleEditor();
            return element != null && element.querySelector('.cmln-workspace-demo-source-input') != null
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'source demo editor visible'
        });

        let sourceInput = sourceRoot.querySelector('.cmln-workspace-demo-source-input');
        let sourceReflectsVisual = sourceInput.value.indexOf('Changed from visual') !== -1;
        let sourceDraft = JSON.parse(sourceInput.value);
        sourceDraft.content = 'Changed from source';
        sourceDraft.notes = 'Updated from source';

        let applySourceButton = sourceRoot.querySelector('[data-action="apply"]');

        dispatchInput(sourceInput, JSON.stringify(sourceDraft, null, 2));
        dispatchMouse(applySourceButton, 'click');

        let sourceAfterApply = await waitFor(function () {
            let element = resolveVisibleEditor();
            let input = element != null ? element.querySelector('.cmln-workspace-demo-source-input') : null;
            return input != null && input.value.indexOf('Changed from source') !== -1
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'source demo editor applied'
        });

        let visualSwitchButton = sourceAfterApply.querySelector('[data-action="switch-view"][data-view-id="visual"]');
        dispatchMouse(visualSwitchButton, 'click');

        let visualAfterSource = await waitFor(function () {
            let element = resolveVisibleEditor();
            let input = element != null ? element.querySelector('.cmln-workspace-demo-visual-input') : null;
            return input != null && input.value === 'Changed from source'
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'visual demo editor refreshed from source'
        });

        let visualInputAfterSource = visualAfterSource.querySelector('.cmln-workspace-demo-visual-input');
        let undoButton = visualAfterSource.querySelector('[data-action="undo"]');

        dispatchMouse(undoButton, 'click');

        let visualAfterUndo = await waitFor(function () {
            let element = resolveVisibleEditor();
            let input = element != null ? element.querySelector('.cmln-workspace-demo-visual-input') : null;
            return input != null && input.value === 'Changed from visual'
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'demo editor undo'
        });

        let valueAfterUndo = visualAfterUndo.querySelector('.cmln-workspace-demo-visual-input').value;
        let redoButton = visualAfterUndo.querySelector('[data-action="redo"]');

        dispatchMouse(redoButton, 'click');

        let visualAfterRedo = await waitFor(function () {
            let element = resolveVisibleEditor();
            let input = element != null ? element.querySelector('.cmln-workspace-demo-visual-input') : null;
            return input != null && input.value === 'Changed from source'
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'demo editor redo'
        });

        let snapshot = tabbedPane.getCurrentWorkspaceSnapshot();
        let snapshotState = snapshot != null && typeof snapshot.getState === 'function'
            ? snapshot.getState()
            : null;
        let report = {
            defaultViewIsVisual: visualRoot.querySelector('.cmln-workspace-demo-visual-input') != null,
            sourceReflectsVisual: sourceReflectsVisual,
            visualReflectsSource: visualAfterRedo.querySelector('.cmln-workspace-demo-visual-input').value === 'Changed from source',
            valueAfterUndo: valueAfterUndo,
            snapshotContent: snapshotState != null ? snapshotState.content : null,
            snapshotCount: tabbedPane.getSnapshotHistoryRuntime().size(),
            ok: false
        };

        report.ok =
            report.defaultViewIsVisual === true &&
            report.sourceReflectsVisual === true &&
            report.visualReflectsSource === true &&
            report.valueAfterUndo === 'Changed from visual' &&
            report.snapshotContent === 'Changed from source' &&
            report.snapshotCount >= 3;

        clearTabbedPane(tabbedPane);
        editors.cleanup();
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t4PaletteResourceWorkflow() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't4-palette-resource-workflow-root');
        let frame = host.frame;
        let root = host.root;
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let sender = createDirectWorkspaceSender(yoomount, tabbedPane);
        let editors = installStandaloneDemoEditors(yoomount, tabbedPane, 't4-palette-resource-workflow');

        tabbedPane.setSender(sender);

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);

        await waitFor(function () {
            return document.querySelectorAll('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor').length === 2;
        }, {
            timeoutMs: 4000,
            label: 'palette resource editor views inserted'
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Palette Widget',
                    projectData: {
                        resourceRef: 'PaletteWidgetPlugin',
                        dndContentType: yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT,
                        dndPayload: {
                            pluginName: 'PaletteWidgetPlugin',
                            label: 'Palette Widget'
                        }
                    }
                },
                priority: 1
            }
        });

        let visualRoot = await waitFor(function () {
            let element = document.querySelector('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor:not([style*=\"display: none\"])');
            return element != null && element.querySelector('.cmln-workspace-demo-visual-input') != null
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'palette resource visual editor visible'
        });

        let titleText = visualRoot.querySelector('.cmln-workspace-demo-title');
        let resourceText = visualRoot.querySelector('.cmln-workspace-demo-resource');
        let notesText = visualRoot.querySelector('.cmln-workspace-demo-preview-notes');
        let pluginMeta = Array.from(visualRoot.querySelectorAll('.cmln-workspace-demo-meta-row')).find(function (row) {
            let key = row.querySelector('.cmln-workspace-demo-meta-key');
            return key != null && key.textContent === 'Plugin';
        });
        let contentTypeMeta = Array.from(visualRoot.querySelectorAll('.cmln-workspace-demo-meta-row')).find(function (row) {
            let key = row.querySelector('.cmln-workspace-demo-meta-key');
            return key != null && key.textContent === 'Content type';
        });
        let sourceSwitchButton = visualRoot.querySelector('[data-action="switch-view"][data-view-id="source"]');

        dispatchMouse(sourceSwitchButton, 'click');

        let sourceRoot = await waitFor(function () {
            let element = document.querySelector('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor:not([style*=\"display: none\"])');
            return element != null && element.querySelector('.cmln-workspace-demo-source-input') != null
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'palette resource source editor visible'
        });

        let sourceInput = sourceRoot.querySelector('.cmln-workspace-demo-source-input');
        let report = {
            title: titleText != null ? titleText.textContent : null,
            resourceRef: resourceText != null ? resourceText.textContent : null,
            notes: notesText != null ? notesText.textContent : null,
            pluginMeta: pluginMeta != null ? pluginMeta.querySelector('.cmln-workspace-demo-meta-value').textContent : null,
            contentTypeMeta: contentTypeMeta != null ? contentTypeMeta.querySelector('.cmln-workspace-demo-meta-value').textContent : null,
            sourceContainsPluginName: sourceInput != null && sourceInput.value.indexOf('"pluginName": "PaletteWidgetPlugin"') !== -1,
            sourceContainsOrigin: sourceInput != null && sourceInput.value.indexOf('"origin": "palette-drop"') !== -1,
            ok: false
        };

        report.ok =
            report.title === 'Palette Widget' &&
            report.resourceRef === 'PaletteWidgetPlugin' &&
            report.notes === 'Plugin resource: PaletteWidgetPlugin' &&
            report.pluginMeta === 'PaletteWidgetPlugin' &&
            report.contentTypeMeta === 'plugin-slot' &&
            report.sourceContainsPluginName === true &&
            report.sourceContainsOrigin === true;

        clearTabbedPane(tabbedPane);
        editors.cleanup();
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t4JsonMenuResourceWorkflow() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't4-json-menu-resource-workflow-root');
        let frame = host.frame;
        let root = host.root;
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let sender = createDirectWorkspaceSender(yoomount, tabbedPane);
        let editors = installStandaloneDemoEditors(yoomount, tabbedPane, 't4-json-menu-resource-workflow');

        tabbedPane.setSender(sender);

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);

        await waitFor(function () {
            return document.querySelectorAll('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor').length === 2;
        }, {
            timeoutMs: 4000,
            label: 'json menu resource editor views inserted'
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Menu Document',
                    tooltip: 'Created from JSON menu',
                    projectData: {
                        source: 'json-menu',
                        label: 'Menu Document',
                        menuPath: 'Debug/Open Demo Document',
                        resourceRef: 'workspace-document:json-menu'
                    }
                },
                priority: 1
            }
        });

        let visualRoot = await waitFor(function () {
            let element = document.querySelector('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor:not([style*=\"display: none\"])');
            return element != null && element.querySelector('.cmln-workspace-demo-visual-input') != null
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'json menu resource visual editor visible'
        });

        let titleText = visualRoot.querySelector('.cmln-workspace-demo-title');
        let resourceText = visualRoot.querySelector('.cmln-workspace-demo-resource');
        let notesText = visualRoot.querySelector('.cmln-workspace-demo-preview-notes');
        let sourceMeta = Array.from(visualRoot.querySelectorAll('.cmln-workspace-demo-meta-row')).find(function (row) {
            let key = row.querySelector('.cmln-workspace-demo-meta-key');
            return key != null && key.textContent === 'Source';
        });
        let menuPathMeta = Array.from(visualRoot.querySelectorAll('.cmln-workspace-demo-meta-row')).find(function (row) {
            let key = row.querySelector('.cmln-workspace-demo-meta-key');
            return key != null && key.textContent === 'Menu path';
        });
        let sourceSwitchButton = visualRoot.querySelector('[data-action="switch-view"][data-view-id="source"]');

        dispatchMouse(sourceSwitchButton, 'click');

        let sourceRoot = await waitFor(function () {
            let element = document.querySelector('#' + tabbedPane.getId() + ' .cmln-workspace-demo-editor:not([style*=\"display: none\"])');
            return element != null && element.querySelector('.cmln-workspace-demo-source-input') != null
                ? element
                : null;
        }, {
            timeoutMs: 4000,
            label: 'json menu resource source editor visible'
        });

        let sourceInput = sourceRoot.querySelector('.cmln-workspace-demo-source-input');
        let report = {
            title: titleText != null ? titleText.textContent : null,
            resourceRef: resourceText != null ? resourceText.textContent : null,
            notes: notesText != null ? notesText.textContent : null,
            sourceMeta: sourceMeta != null ? sourceMeta.querySelector('.cmln-workspace-demo-meta-value').textContent : null,
            menuPathMeta: menuPathMeta != null ? menuPathMeta.querySelector('.cmln-workspace-demo-meta-value').textContent : null,
            sourceContainsMenuPath: sourceInput != null && sourceInput.value.indexOf('"menuPath": "Debug/Open Demo Document"') !== -1,
            sourceContainsOrigin: sourceInput != null && sourceInput.value.indexOf('"origin": "json-menu"') !== -1,
            kindIsJsonMenuResource: sourceInput != null && sourceInput.value.indexOf('"kind": "json-menu-resource"') !== -1,
            ok: false
        };

        report.ok =
            report.title === 'Menu Document' &&
            report.resourceRef === 'workspace-document:json-menu' &&
            report.notes === 'Config resource from JSON menu.' &&
            report.sourceMeta === 'json-menu' &&
            report.menuPathMeta === 'Debug/Open Demo Document' &&
            report.sourceContainsMenuPath === true &&
            report.sourceContainsOrigin === true &&
            report.kindIsJsonMenuResource === true;

        clearTabbedPane(tabbedPane);
        editors.cleanup();
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t8ContainerSlotSchema() {
        let yoomount = await getYoomount();
        let frame = new yoomount.components.Frame();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let slot = new yoomount.components.Slot();
        let menuItem = new yoomount.components.MenuItem();
        let plainContainer = new yoomount.components.Container();
        let frameChild = new yoomount.components.Frame();
        let tabbedChild = new yoomount.components.Frame();
        let slotChild = new yoomount.components.Frame();
        let menuItemChild = new yoomount.components.Frame();
        let plainChild = new yoomount.components.Frame();

        plainContainer.setSpaceSelector('.plain-space');

        frame.addTo('default', frameChild);
        tabbedPane.add(tabbedChild);
        slot.add(slotChild);
        menuItem.add(menuItemChild);
        plainContainer.addTo('custom-space', plainChild);

        let report = {
            frameInsertSpace: frameChild.getInsertSpaceName(),
            frameSelectorMatches: frameChild.getInsertSpaceSelector() === frame.getSpaceSelector(),
            tabbedInsertSpace: tabbedChild.getInsertSpaceName(),
            tabbedSelectorMatches: tabbedChild.getInsertSpaceSelector() === tabbedPane.getSelectorOfEditorSpace(),
            slotInsertSpace: slotChild.getInsertSpaceName(),
            slotSelectorMatches: slotChild.getInsertSpaceSelector() === slot.getSpaceSelector(),
            menuItemInsertSpace: menuItemChild.getInsertSpaceName(),
            menuItemSelectorMatches: menuItemChild.getInsertSpaceSelector() === menuItem.getSelectorOfLabelSpace(),
            plainInsertSpace: plainChild.getInsertSpaceName(),
            plainSelectorMatches: plainChild.getInsertSpaceSelector() === '.plain-space',
            frameSerializedSpace: frame.serializeSlotSpace(frameChild.getInsertSpaceName(), frameChild.getInsertSpaceSelector()),
            tabbedSerializedSpace: tabbedPane.serializeSlotSpace(tabbedChild.getInsertSpaceName(), tabbedChild.getInsertSpaceSelector()),
            slotSerializedSpace: slot.serializeSlotSpace(slotChild.getInsertSpaceName(), slotChild.getInsertSpaceSelector()),
            menuItemSerializedSpace: menuItem.serializeSlotSpace(menuItemChild.getInsertSpaceName(), menuItemChild.getInsertSpaceSelector()),
            plainSerializedSpace: plainContainer.serializeSlotSpace(plainChild.getInsertSpaceName(), plainChild.getInsertSpaceSelector()),
            ok: false
        };

        report.ok =
            report.frameInsertSpace === 'center' &&
            report.frameSelectorMatches === true &&
            report.tabbedInsertSpace === 'editor' &&
            report.tabbedSelectorMatches === true &&
            report.slotInsertSpace === 'control' &&
            report.slotSelectorMatches === true &&
            report.menuItemInsertSpace === 'label' &&
            report.menuItemSelectorMatches === true &&
            report.plainInsertSpace === 'custom-space' &&
            report.plainSelectorMatches === true &&
            report.frameSerializedSpace === 'center' &&
            report.tabbedSerializedSpace === 'editor' &&
            report.slotSerializedSpace === 'control' &&
            report.menuItemSerializedSpace === 'label' &&
            report.plainSerializedSpace === 'custom-space';

        return report;
    }

    async function t8GenericSlotOverrides() {
        let yoomount = await getYoomount();

        let slot = new yoomount.components.Slot();
        let slotEnvironment = createComponentEnvironment(yoomount, {
            component: 'Slot',
            slots: {
                head: '.probe-slot-head',
                control: '.probe-slot-control'
            }
        });
        slot.buildFromEnvironment(slotEnvironment);

        let menuItem = new yoomount.components.MenuItem();
        let menuItemEnvironment = createComponentEnvironment(yoomount, {
            component: 'MenuItem',
            slots: {
                icon: '.probe-menu-icon',
                label: '.probe-menu-label',
                info: '.probe-menu-info'
            }
        });
        menuItem.buildFromEnvironment(menuItemEnvironment);

        let topBarError = null;
        try {
            let topBar = new yoomount.components.TopBar();
            let topBarEnvironment = createComponentEnvironment(yoomount, {
                component: 'TopBar',
                slots: {
                    default: '.probe-topbar'
                }
            });
            topBar.buildFromEnvironment(topBarEnvironment);
        } catch (error) {
            topBarError = String(error.message || error);
        }

        let slotConfig = slot.toConfig();
        let menuItemConfig = menuItem.toConfig();
        let report = {
            slotHeadSelector: slot.getHeadSpaceSelector(),
            slotControlSelector: slot.getSpaceSelector(),
            slotConfigSlots: slotConfig.slots || null,
            menuItemIconSelector: menuItem.getSelectorOfIconSpace(),
            menuItemLabelSelector: menuItem.getSelectorOfLabelSpace(),
            menuItemInfoSelector: menuItem.getSelectorOfInfoSpace(),
            menuItemConfigSlots: menuItemConfig.slots || null,
            topBarError: topBarError,
            ok: false
        };

        report.ok =
            report.slotHeadSelector === '.probe-slot-head' &&
            report.slotControlSelector === '.probe-slot-control' &&
            report.slotConfigSlots != null &&
            report.slotConfigSlots.head === '.probe-slot-head' &&
            report.slotConfigSlots.control === '.probe-slot-control' &&
            report.menuItemIconSelector === '.probe-menu-icon' &&
            report.menuItemLabelSelector === '.probe-menu-label' &&
            report.menuItemInfoSelector === '.probe-menu-info' &&
            report.menuItemConfigSlots != null &&
            report.menuItemConfigSlots.icon === '.probe-menu-icon' &&
            report.menuItemConfigSlots.label === '.probe-menu-label' &&
            report.menuItemConfigSlots.info === '.probe-menu-info' &&
            report.topBarError === 'TopBar does not support slot overrides';

        return report;
    }

    async function t8PlainHostSlotPolicy() {
        let yoomount = await getYoomount();
        let debug = await getDebugApi();

        function getSlotOverrideError(componentType, instance, slots) {
            let errorText = null;

            try {
                let environment = createComponentEnvironment(yoomount, {
                    component: componentType,
                    slots: slots
                });
                instance.buildFromEnvironment(environment);
            } catch (error) {
                errorText = String(error.message || error);
            }

            return errorText;
        }

        let topBarError = getSlotOverrideError('TopBar', new yoomount.components.TopBar(), {
            default: '.probe-topbar'
        });
        let menuBarError = getSlotOverrideError('MenuBar', new debug.MenuBar(), {
            default: '.probe-menubar'
        });
        let popupMenuError = getSlotOverrideError('PopUpMenu', new debug.PopUpMenu(), {
            default: '.probe-popup'
        });

        let report = {
            topBarError: topBarError,
            menuBarError: menuBarError,
            popupMenuError: popupMenuError,
            ok: false
        };

        report.ok =
            report.topBarError === 'TopBar does not support slot overrides' &&
            report.menuBarError === 'MenuBar does not support slot overrides' &&
            report.popupMenuError === 'PopUpMenu does not support slot overrides';

        return report;
    }

    async function t6TabListPopup() {
        let yoomount = await getYoomount();
        let rootId = 't6-tab-list-popup-smoke-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let root = host.root;
        let frame = host.frame;
        root.style.width = '320px';

        let tabbedPane = new yoomount.components.TabbedPane();

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);

        let tabListTriggerSelector = '[data-ym-role="tabs-overflow-trigger"]';

        await waitFor(function () {
            return document.querySelector('#' + tabbedPane.getId() + ' ' + tabListTriggerSelector);
        }, {
            timeoutMs: 4000,
            label: 'standalone tabbed pane button'
        });

        let tabContainer = typeof tabbedPane.getTabContainer === 'function'
            ? tabbedPane.getTabContainer()
            : null;
        let buttonSelector = '#' + tabbedPane.getId() + ' ' + tabListTriggerSelector;
        let tabsListSelector = '#' + tabContainer.getId() + ' [data-ym-role="tabs-list"]';
        let outsideButton = document.createElement('button');
        outsideButton.type = 'button';
        outsideButton.textContent = 'outside';
        root.appendChild(outsideButton);

        clearTabbedPane(tabbedPane);

        for (let i = 1; i <= 8; i++) {
            addSmokeTab(tabbedPane, null, {title: 'Tab ' + i + ' document workspace'});
        }

        function isVisibleElement(element) {
            if (!(element instanceof Element)) {
                return false;
            }
            let style = window.getComputedStyle(element);
            return style.display !== 'none' && style.visibility !== 'hidden';
        }

        function getHiddenTabLabels() {
            let tabsList = document.querySelector(tabsListSelector);
            if (!(tabsList instanceof Element)) {
                return [];
            }

            let listRect = tabsList.getBoundingClientRect();
            return getSmokeTabDescriptors(tabbedPane).filter(function (descriptor) {
                let tabId = descriptor != null ? descriptor.contextId : null;
                let tabElement = typeof tabId === 'string'
                    ? document.getElementById(tabId)
                    : null;
                if (!(tabElement instanceof Element)) {
                    return false;
                }
                let rect = tabElement.getBoundingClientRect();
                return rect.left < listRect.left - 1 || rect.right > listRect.right + 1;
            }).map(function (descriptor) {
                return descriptor.label;
            });
        }

        function getOpenPopupElement() {
            let popups = getVisiblePopupElements();
            return popups.length > 0 ? popups[0] : null;
        }

        await waitFor(function () {
            let button = document.querySelector(buttonSelector);
            return isVisibleElement(button) && getHiddenTabLabels().length > 0;
        }, {
            timeoutMs: 4000,
            label: 'tab list overflow visible'
        });

        let button = document.querySelector(buttonSelector);
        if (!button) {
            throw new Error('Tab list button not found');
        }

        let hiddenLabelsBefore = getHiddenTabLabels();
        dispatchMouse(button, 'click');

        let firstPopupElement = await waitFor(function () {
            return getOpenPopupElement();
        }, {
            timeoutMs: 4000,
            label: 'tab list popup open'
        });

        let firstVisibleCount = getVisiblePopupCount();
        let firstItemCount = firstPopupElement
            ? firstPopupElement.querySelectorAll('.cmln-popup-menu-item').length
            : 0;

        dispatchMouse(outsideButton, 'mousedown');
        dispatchMouse(outsideButton, 'click');
        outsideButton.focus();

        await waitFor(function () {
            return getVisiblePopupCount() === 0;
        }, {
            timeoutMs: 4000,
            label: 'tab list popup outside close'
        });

        let visibleAfterOutsideClose = getVisiblePopupCount();

        dispatchMouse(button, 'click');

        let secondPopupElement = await waitFor(function () {
            return getOpenPopupElement();
        }, {
            timeoutMs: 4000,
            label: 'tab list popup reopen'
        });

        let secondVisibleCount = getVisiblePopupCount();
        let secondPopupItem = secondPopupElement
            ? secondPopupElement.querySelector('[data-ym-role="menu-item-root"]')
            : null;

        if (!secondPopupItem) {
            throw new Error('Popup item not found');
        }

        let selectedLabel = hiddenLabelsBefore[0] || null;
        dispatchMouse(secondPopupItem, 'click');

        await waitFor(function () {
            let activeLabel = getSmokeTabDescriptors(tabbedPane).find(function (descriptor) {
                return descriptor.active === true;
            });
            return selectedLabel != null
                && activeLabel != null
                && activeLabel.label === selectedLabel
                && getVisiblePopupCount() === 0;
        }, {
            timeoutMs: 4000,
            label: 'tab list popup select action'
        });

        let report = {
            firstVisibleCount: firstVisibleCount,
            firstItemCount: firstItemCount,
            visibleAfterOutsideClose: visibleAfterOutsideClose,
            secondVisibleCount: secondVisibleCount,
            activeLabel: (getSmokeTabDescriptors(tabbedPane).find(function (descriptor) {
                return descriptor.active === true;
            }) || {}).label || null,
            remainingLabels: getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
                return descriptor.label;
            }),
            ok: false
        };

        report.ok =
            report.firstVisibleCount === 1 &&
            report.firstItemCount === hiddenLabelsBefore.length &&
            report.visibleAfterOutsideClose === 0 &&
            report.secondVisibleCount === 1 &&
            selectedLabel != null &&
            report.activeLabel === selectedLabel &&
            report.remainingLabels.length === 8;

        clearTabbedPane(tabbedPane);
        frame.setVisible(false);
        root.remove();
        return report;
    }

    async function t6MenuBarHoverBlur() {
        let yoomount = await getYoomount();
        removePopupMenus();
        let fixture = await createStandaloneMenuBarFixture(yoomount, 't6-menu-bar-hover-blur-root');
        let menuBar = fixture.menuBar;
        let fileRoot = document.getElementById(fixture.roots.file.getId());
        let editRoot = document.getElementById(fixture.roots.edit.getId());
        let outsideButton = fixture.outsideButton;

        if (!fileRoot || !editRoot) {
            throw new Error('Menu bar roots not found');
        }

        fileRoot.focus();
        dispatchMouse(fileRoot, 'click');

        await waitFor(function () {
            return fixture.menus.file.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'menu bar first root open'
        });

        let selectedAfterClick = menuBar.getSelectedModel().getSelectedIndex();
        let popupCountAfterClick = getVisiblePopupCount();

        editRoot.dispatchEvent(new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            view: window
        }));

        await waitFor(function () {
            return fixture.menus.file.isVisible() === false && fixture.menus.edit.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'menu bar root hover switch'
        });

        let selectedAfterHover = menuBar.getSelectedModel().getSelectedIndex();
        let popupCountAfterHover = getVisiblePopupCount();

        editRoot.focus();
        outsideButton.focus();

        await waitFor(function () {
            return fixture.menus.file.isVisible() === false &&
                fixture.menus.edit.isVisible() === false &&
                menuBar.getSelectedModel().isSelected() === false;
        }, {
            timeoutMs: 4000,
            label: 'menu bar outside blur close'
        });

        let report = {
            selectedAfterClick: selectedAfterClick,
            popupCountAfterClick: popupCountAfterClick,
            selectedAfterHover: selectedAfterHover,
            popupCountAfterHover: popupCountAfterHover,
            selectedAfterBlur: menuBar.getSelectedModel().isSelected(),
            popupCountAfterBlur: getVisiblePopupCount(),
            ok: false
        };

        report.ok =
            report.selectedAfterClick === 0 &&
            report.popupCountAfterClick === 1 &&
            report.selectedAfterHover === 1 &&
            report.popupCountAfterHover === 1 &&
            report.selectedAfterBlur === false &&
            report.popupCountAfterBlur === 0;

        fixture.frame.setVisible(false);
        removePopupMenus();
        fixture.root.remove();
        return report;
    }

    async function t6MenuNestedPopupChain() {
        let yoomount = await getYoomount();
        removePopupMenus();
        let fixture = await createStandaloneMenuBarFixture(yoomount, 't6-menu-nested-popup-chain-root');
        let menuBar = fixture.menuBar;
        let fileRoot = document.getElementById(fixture.roots.file.getId());
        let recentItem = document.getElementById(fixture.items.fileRecent.getId());
        let recentProjectItem = document.getElementById(fixture.items.fileRecentProject.getId());
        let outsideButton = fixture.outsideButton;

        if (!fileRoot) {
            throw new Error('File root menu item not found');
        }

        fileRoot.focus();
        dispatchMouse(fileRoot, 'click');

        await waitFor(function () {
            return fixture.menus.file.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'nested chain root popup open'
        });

        recentItem = document.getElementById(fixture.items.fileRecent.getId());
        if (!recentItem) {
            throw new Error('Recent submenu item not found');
        }

        recentItem.dispatchEvent(new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            view: window
        }));

        await waitFor(function () {
            return fixture.menus.fileRecent.isVisible() === true;
        }, {
            timeoutMs: 4000,
            label: 'nested submenu open'
        });

        let popupCountAfterNestedOpen = getVisiblePopupCount();

        recentProjectItem = document.getElementById(fixture.items.fileRecentProject.getId());
        if (!recentProjectItem) {
            throw new Error('Recent submenu leaf not found');
        }

        recentProjectItem.focus();

        await waitFor(function () {
            return fixture.menus.file.isVisible() === true &&
                fixture.menus.fileRecent.isVisible() === true &&
                menuBar.getSelectedModel().isSelected() === true;
        }, {
            timeoutMs: 4000,
            label: 'nested submenu chain stable'
        });

        let popupCountInsideChain = getVisiblePopupCount();
        let selectedIndexInsideChain = menuBar.getSelectedModel().getSelectedIndex();

        outsideButton.focus();

        await waitFor(function () {
            return fixture.menus.file.isVisible() === false &&
                fixture.menus.fileRecent.isVisible() === false &&
                menuBar.getSelectedModel().isSelected() === false;
        }, {
            timeoutMs: 4000,
            label: 'nested submenu outside blur close'
        });

        let report = {
            popupCountAfterNestedOpen: popupCountAfterNestedOpen,
            popupCountInsideChain: popupCountInsideChain,
            selectedIndexInsideChain: selectedIndexInsideChain,
            popupCountAfterBlur: getVisiblePopupCount(),
            selectedAfterBlur: menuBar.getSelectedModel().isSelected(),
            ok: false
        };

        report.ok =
            report.popupCountAfterNestedOpen === 2 &&
            report.popupCountInsideChain === 2 &&
            report.selectedIndexInsideChain === 0 &&
            report.popupCountAfterBlur === 0 &&
            report.selectedAfterBlur === false;

        fixture.frame.setVisible(false);
        removePopupMenus();
        fixture.root.remove();
        return report;
    }

    async function t6MenuRuntimeMutations() {
        let yoomount = await getYoomount();
        removePopupMenus();

        let fixture = await createStandaloneFrameRoot(yoomount, 't6-menu-runtime-mutations-root');
        let root = fixture.root;
        let frame = fixture.frame;
        let outsideButton = document.createElement('button');
        outsideButton.id = 't6-menu-runtime-mutations-root-outside';
        outsideButton.textContent = 'outside';
        root.append(outsideButton);

        let DEV_FAMILY = 'smoke-local-dev';
        let DEV_ROOM = 'smoke.local.dev.menu';
        let DEV_COMMANDS = Object.freeze({
            removeTargets: 'SMOKE_MENU_REMOVE_TARGETS',
            restoreTargets: 'SMOKE_MENU_RESTORE_TARGETS',
            updateTargets: 'SMOKE_MENU_UPDATE_TARGETS',
            alpha: 'SMOKE_MENU_TARGET_ALPHA',
            beta: 'SMOKE_MENU_TARGET_BETA'
        });

        function createFreeCommand(message) {
            return {
                message: message,
                family: DEV_FAMILY,
                room: DEV_ROOM
            };
        }

        function createActionMenus() {
            return [
                {
                    path: 'Dev/Remove Targets',
                    command: createFreeCommand(DEV_COMMANDS.removeTargets),
                    info: 'REMOVE_MENU_ITEMS'
                },
                {
                    path: 'Dev/Restore Targets',
                    command: createFreeCommand(DEV_COMMANDS.restoreTargets),
                    info: 'CREATE_MENU_ITEMS'
                },
                {
                    path: 'Dev/Update Targets',
                    command: createFreeCommand(DEV_COMMANDS.updateTargets),
                    info: 'UPDATE_MENU_ITEMS'
                }
            ];
        }

        function createTargetMenus(alphaInfo, betaInfo) {
            return [
                {
                    path: 'Dev/Targets/Alpha',
                    command: createFreeCommand(DEV_COMMANDS.alpha),
                    info: alphaInfo
                },
                {
                    path: 'Dev/Targets/Beta',
                    command: createFreeCommand(DEV_COMMANDS.beta),
                    info: betaInfo
                }
            ];
        }

        function createLocalParticipant() {
            return {
                sender: null,
                acceptedMessages: [],
                platformUiMessages: [],
                setSender(sender) {
                    this.sender = sender || null;
                },
                getTransportMessageDescriptors() {
                    return {
                        accept: {
                            [DEV_COMMANDS.removeTargets]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.restoreTargets]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.updateTargets]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.alpha]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            },
                            [DEV_COMMANDS.beta]: {
                                family: DEV_FAMILY,
                                room: DEV_ROOM
                            }
                        },
                        publish: {},
                        subscribe: {}
                    };
                },
                getTransportHandlers() {
                    return {
                        accept: {
                            [DEV_COMMANDS.removeTargets]: this.removeTargets.bind(this),
                            [DEV_COMMANDS.restoreTargets]: this.restoreTargets.bind(this),
                            [DEV_COMMANDS.updateTargets]: this.updateTargets.bind(this),
                            [DEV_COMMANDS.alpha]: this.handleTargetAction.bind(this),
                            [DEV_COMMANDS.beta]: this.handleTargetAction.bind(this)
                        },
                        subscribe: {}
                    };
                },
                sendPlatformUiMessage(name, meta) {
                    if (this.sender == null || typeof this.sender.sendMessage !== 'function') {
                        return false;
                    }

                    this.platformUiMessages.push(name);
                    this.sender.sendMessage(yoomount.bus.createPlatformUiJobMessage(name, meta));
                    return true;
                },
                removeTargets() {
                    this.acceptedMessages.push(DEV_COMMANDS.removeTargets);
                    return this.sendPlatformUiMessage(yoomount.bus.REMOVE_MENU_ITEMS, {
                        menus: [
                            {path: 'Dev/Targets/Alpha'},
                            {path: 'Dev/Targets/Beta'}
                        ]
                    });
                },
                restoreTargets() {
                    this.acceptedMessages.push(DEV_COMMANDS.restoreTargets);
                    return this.sendPlatformUiMessage(yoomount.bus.CREATE_MENU_ITEMS, {
                        menus: createTargetMenus('seeded', 'seeded')
                    });
                },
                updateTargets() {
                    this.acceptedMessages.push(DEV_COMMANDS.updateTargets);
                    return this.sendPlatformUiMessage(yoomount.bus.UPDATE_MENU_ITEMS, {
                        menus: [
                            {
                                path: 'Dev/Targets/Alpha',
                                info: 'updated'
                            },
                            {
                                path: 'Dev/Targets/Beta',
                                info: 'patched'
                            }
                        ]
                    });
                },
                handleTargetAction() {
                    this.acceptedMessages.push('TARGET_ACTION');
                    return true;
                }
            };
        }

        function collectComponents(component, output) {
            if (component == null) {
                return;
            }

            output.push(component);

            if (typeof component.getComponents === 'function') {
                let children = component.getComponents() || [];
                for (let i = 0; i < children.length; i++) {
                    collectComponents(children[i], output);
                }
            }
        }

        function findFirstComponent(frameComponent, Constructor) {
            let components = [];
            collectComponents(frameComponent, components);
            for (let i = 0; i < components.length; i++) {
                if (components[i] instanceof Constructor) {
                    return components[i];
                }
            }
            return null;
        }

        function getMenuItemByPath(menuBar, path) {
            let parts = typeof path === 'string' && path.length > 0
                ? path.split('/')
                : [];
            if (parts.length === 0 || menuBar == null || typeof menuBar.getComponentOf !== 'function') {
                return null;
            }

            let current = menuBar.getComponentOf(parts[0]);
            for (let i = 1; i < parts.length; i++) {
                let menu = current != null && typeof current.getMenu === 'function'
                    ? current.getMenu()
                    : null;
                current = menu != null && typeof menu.getComponentOf === 'function'
                    ? menu.getComponentOf(parts[i])
                    : null;
            }

            return current;
        }

        function getCommandStorageSize(menuBar) {
            let handler = menuBar != null ? menuBar.menuHandler : null;
            let storage = handler != null ? handler.commandStorage : null;
            return storage instanceof Map ? storage.size : -1;
        }

        function getVisiblePopupLabels() {
            return getVisiblePopupElements().flatMap(function (popupElement) {
                return Array.from(popupElement.querySelectorAll('.cmln-popup-menu-item .cmln-item-text')).map(function (element) {
                    return element.textContent.trim();
                });
            });
        }

        function clickRoot(menuBar, label) {
            let rootItem = menuBar != null && typeof menuBar.getComponents === 'function'
                ? menuBar.getComponents().find(function (item) {
                    return item.getLabel() === label;
                })
                : null;

            if (rootItem == null) {
                return false;
            }

            let element = document.getElementById(rootItem.getId());
            if (element == null) {
                return false;
            }

            element.click();
            return true;
        }

        function findVisiblePopupItemElement(label) {
            let popups = getVisiblePopupElements();
            for (let i = popups.length - 1; i >= 0; i--) {
                let item = Array.from(popups[i].querySelectorAll('.cmln-popup-menu-item')).find(function (element) {
                    let text = element.querySelector('.cmln-item-text');
                    return text != null && text.textContent.trim() === label;
                });
                if (item != null) {
                    return item;
                }
            }
            return null;
        }

        function hoverVisiblePopupItem(label) {
            let item = findVisiblePopupItemElement(label);
            if (item == null) {
                return false;
            }

            item.dispatchEvent(new MouseEvent('mouseover', {
                bubbles: true,
                cancelable: true,
                view: window
            }));
            return true;
        }

        function clickVisiblePopupItem(label) {
            let item = findVisiblePopupItemElement(label);
            if (item == null) {
                return false;
            }

            item.click();
            return true;
        }

        async function closeMenus(menuBar, stageLabel = 'popup close') {
            if (menuBar != null && typeof menuBar.clearSelection === 'function') {
                menuBar.clearSelection();
            }
            return waitFor(function () {
                return getVisiblePopupCount() === 0 &&
                    menuBar.getSelectedModel().isSelected() === false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke ' + stageLabel
            });
        }

        let participant = null;
        let bus = null;

        try {
            let app = yoomount.app.createYoomountApp({
                bootstrap: new yoomount.bootstrap.PlatformBootstrap({
                    frameFactory() {
                        return frame;
                    }
                })
            });

            let started = await app.start({
                jsonObject: {
                    name: 'Smoke',
                    title: 'Smoke',
                    description: 'Menu mutation smoke',
                    children: [
                        {
                            component: 'TopBar',
                            space: 'top',
                            children: [
                                {
                                    component: 'MenuBar',
                                    space: 'default'
                                }
                            ]
                        }
                    ],
                    plugins: [],
                    styles: {}
                },
                queueTransport: '/dist/queue-worker.js'
            });

            bus = started.bus;
            participant = createLocalParticipant();
            bus.registerPlugin(participant);

            let menuBar = await waitFor(function () {
                let resolved = findFirstComponent(started.frame, yoomount.components.MenuBar);
                return resolved instanceof yoomount.components.MenuBar
                    ? resolved
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke menu bar component'
            });

            if (!participant.sendPlatformUiMessage(yoomount.bus.CREATE_MENU_ITEMS, {
                menus: createActionMenus().concat(createTargetMenus('seeded', 'seeded'))
            })) {
                throw new Error('Failed to seed initial menu mutation smoke menus');
            }

            await waitFor(function () {
                let devRoot = menuBar.getComponentOf('Dev');
                let alpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
                let beta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
                return devRoot != null &&
                    alpha != null &&
                    beta != null &&
                    typeof alpha.getActionCommand() === 'string' &&
                    alpha.getActionCommand().length > 0 &&
                    typeof beta.getActionCommand() === 'string' &&
                    beta.getActionCommand().length > 0;
            }, {
                timeoutMs: 8000,
                label: 'menu mutation smoke initial menu creation'
            });

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to open Dev root menu');
            }

            let initialRootPopupLabels = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Remove Targets') !== -1 &&
                    labels.indexOf('Restore Targets') !== -1 &&
                    labels.indexOf('Update Targets') !== -1 &&
                    labels.indexOf('Targets') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke root popup labels'
            });

            if (!hoverVisiblePopupItem('Targets')) {
                throw new Error('Failed to open Targets submenu');
            }

            let initialNestedLabels = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Alpha') !== -1 && labels.indexOf('Beta') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke targets submenu labels'
            });

            let initialAlpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
            let initialBeta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
            let initialStorageSize = getCommandStorageSize(menuBar);
            let initialAlphaCommand = initialAlpha != null ? initialAlpha.getActionCommand() : null;
            let initialBetaCommand = initialBeta != null ? initialBeta.getActionCommand() : null;

            await closeMenus(menuBar, 'close after initial nested labels');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu for remove action');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Remove Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root before remove'
            });

            if (!clickVisiblePopupItem('Remove Targets')) {
                throw new Error('Failed to trigger Remove Targets menu action');
            }

            await waitFor(function () {
                return participant.acceptedMessages.indexOf(DEV_COMMANDS.removeTargets) !== -1 &&
                    participant.platformUiMessages.indexOf(yoomount.bus.REMOVE_MENU_ITEMS) !== -1;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke remove command dispatch'
            });

            await waitFor(function () {
                return getMenuItemByPath(menuBar, 'Dev/Targets/Alpha') == null &&
                    getMenuItemByPath(menuBar, 'Dev/Targets/Beta') == null &&
                    getMenuItemByPath(menuBar, 'Dev/Targets') == null;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke remove targets'
            });

            let storageAfterRemove = getCommandStorageSize(menuBar);
            await closeMenus(menuBar, 'close after remove');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu after remove');
            }

            let labelsAfterRemove = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Targets') === -1 &&
                    labels.indexOf('Restore Targets') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke labels after remove'
            });

            await closeMenus(menuBar, 'close after restore');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu for restore action');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Restore Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root before restore'
            });

            if (!clickVisiblePopupItem('Restore Targets')) {
                throw new Error('Failed to trigger Restore Targets menu action');
            }

            await waitFor(function () {
                return participant.acceptedMessages.indexOf(DEV_COMMANDS.restoreTargets) !== -1 &&
                    participant.platformUiMessages.indexOf(yoomount.bus.CREATE_MENU_ITEMS) !== -1;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke restore command dispatch'
            });

            await waitFor(function () {
                let alpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
                let beta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
                return alpha != null &&
                    beta != null &&
                    typeof alpha.getActionCommand() === 'string' &&
                    alpha.getActionCommand().length > 0 &&
                    typeof beta.getActionCommand() === 'string' &&
                    beta.getActionCommand().length > 0;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke restore targets'
            });

            let restoredAlpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
            let restoredBeta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
            let storageAfterRestore = getCommandStorageSize(menuBar);
            let restoredAlphaInfo = restoredAlpha != null ? restoredAlpha.getLabelInfo() : null;
            let restoredBetaInfo = restoredBeta != null ? restoredBeta.getLabelInfo() : null;

            await closeMenus(menuBar, 'close after update');

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu for update action');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Update Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root before update'
            });

            if (!clickVisiblePopupItem('Update Targets')) {
                throw new Error('Failed to trigger Update Targets menu action');
            }

            await waitFor(function () {
                return participant.acceptedMessages.indexOf(DEV_COMMANDS.updateTargets) !== -1 &&
                    participant.platformUiMessages.indexOf(yoomount.bus.UPDATE_MENU_ITEMS) !== -1;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke update command dispatch'
            });

            let updatedTargets = await waitFor(function () {
                let alpha = getMenuItemByPath(menuBar, 'Dev/Targets/Alpha');
                let beta = getMenuItemByPath(menuBar, 'Dev/Targets/Beta');
                return alpha != null &&
                    beta != null &&
                    alpha.getLabelInfo() === 'updated' &&
                    beta.getLabelInfo() === 'patched'
                    ? {
                        alpha: alpha,
                        beta: beta
                    }
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke update targets'
            });

            let storageAfterUpdate = getCommandStorageSize(menuBar);
            await closeMenus(menuBar);

            if (!clickRoot(menuBar, 'Dev')) {
                throw new Error('Failed to reopen Dev root menu after update');
            }

            await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Targets') !== -1 ? labels : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke reopen root after update'
            });

            if (!hoverVisiblePopupItem('Targets')) {
                throw new Error('Failed to reopen Targets submenu after update');
            }

            let visibleAfterUpdate = await waitFor(function () {
                let labels = getVisiblePopupLabels();
                return labels.indexOf('Alpha') !== -1 && labels.indexOf('Beta') !== -1
                    ? labels
                    : false;
            }, {
                timeoutMs: 4000,
                label: 'menu mutation smoke labels after update'
            });

            let report = {
                hasMenuBar: menuBar instanceof yoomount.components.MenuBar,
                initialRootPopupLabels: initialRootPopupLabels,
                initialNestedLabels: initialNestedLabels,
                initialStorageSize: initialStorageSize,
                initialAlphaCommand: initialAlphaCommand,
                initialBetaCommand: initialBetaCommand,
                storageAfterRemove: storageAfterRemove,
                labelsAfterRemove: labelsAfterRemove,
                storageAfterRestore: storageAfterRestore,
                restoredAlphaInfo: restoredAlphaInfo,
                restoredBetaInfo: restoredBetaInfo,
                storageAfterUpdate: storageAfterUpdate,
                updatedAlphaInfo: updatedTargets.alpha.getLabelInfo(),
                updatedBetaInfo: updatedTargets.beta.getLabelInfo(),
                visibleAfterUpdate: visibleAfterUpdate,
                ok: false
            };

            report.ok =
                report.hasMenuBar === true &&
                report.initialRootPopupLabels.indexOf('Remove Targets') !== -1 &&
                report.initialRootPopupLabels.indexOf('Targets') !== -1 &&
                report.initialNestedLabels.indexOf('Alpha') !== -1 &&
                report.initialNestedLabels.indexOf('Beta') !== -1 &&
                typeof report.initialAlphaCommand === 'string' &&
                report.initialAlphaCommand.length > 0 &&
                typeof report.initialBetaCommand === 'string' &&
                report.initialBetaCommand.length > 0 &&
                report.initialStorageSize === 5 &&
                report.storageAfterRemove === 3 &&
                report.labelsAfterRemove.indexOf('Targets') === -1 &&
                report.storageAfterRestore === 5 &&
                report.restoredAlphaInfo === 'seeded' &&
                report.restoredBetaInfo === 'seeded' &&
                report.storageAfterUpdate === 5 &&
                report.updatedAlphaInfo === 'updated' &&
                report.updatedBetaInfo === 'patched' &&
                report.visibleAfterUpdate.indexOf('Alpha') !== -1 &&
                report.visibleAfterUpdate.indexOf('Beta') !== -1;

            return report;
        } finally {
            if (bus != null && participant != null && typeof bus.unregisterPlugin === 'function') {
                bus.unregisterPlugin(participant);
            }
            frame.setVisible(false);
            removePopupMenus();
            root.remove();
        }
    }

    async function t10DndDomBridgeClasses() {
        let yoomount = await getYoomount();
        let rootId = 't10-dnd-dom-bridge-smoke-root';
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        document.body.append(root);

        let source = document.createElement('div');
        source.id = rootId + '-source';
        let acceptTarget = document.createElement('div');
        acceptTarget.id = rootId + '-accept';
        let rejectTarget = document.createElement('div');
        rejectTarget.id = rootId + '-reject';
        root.append(source, acceptTarget, rejectTarget);

        let service = new yoomount.dnd.DnDRuntime();
        let bridge = new yoomount.dnd.DnDDomBridge(service);
        let dropResult = null;

        bridge.attachSource(source, {
            id: 'smoke-source',
            type: yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT,
            allowedEffects: [yoomount.dnd.DND_EFFECTS.COPY],
            createPayload() {
                return {
                    type: yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT,
                    data: {
                        label: 'Bridge Probe'
                    }
                };
            }
        });

        bridge.attachTarget(acceptTarget, {
            id: 'smoke-target-accept',
            feedbackLabel: 'Workspace editor',
            accept(input) {
                if (input.session.payload.type !== yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT) {
                    return false;
                }
                return {
                    accepted: true,
                    effect: yoomount.dnd.DND_EFFECTS.COPY
                };
            },
            drop(input) {
                dropResult = input.session.payload.data;
                return {
                    inserted: true
                };
            }
        });

        bridge.attachTarget(rejectTarget, {
            id: 'smoke-target-reject',
            feedbackLabel: 'Blocked target',
            accept() {
                return {
                    accepted: false,
                    reason: 'unsupported-target'
                };
            }
        });

        let dataTransfer = {
            effectAllowed: null,
            dropEffect: null,
            setData() {
                return true;
            }
        };

        dispatchDrag(source, 'dragstart', dataTransfer, {clientX: 32, clientY: 48});
        let draggingAfterStart = isDndSourceDragging(source);
        let bodyAfterStart = readDndBodyState();
        let overlayAfterStart = readDndOverlay();

        dispatchDrag(acceptTarget, 'dragenter', dataTransfer, {clientX: 220, clientY: 120});
        let acceptClassesAfterEnter = readDndTargetState(acceptTarget);
        let acceptDropEffect = dataTransfer.dropEffect;
        let bodyAfterAcceptEnter = Object.assign({
            effectCopy: getDndValue(document.body, 'data-ym-dnd-effect', 'cmlnDndEffect') === yoomount.dnd.DND_EFFECTS.COPY
        }, readDndBodyState());
        let overlayAfterAcceptEnter = readDndOverlay();

        dispatchDrag(acceptTarget, 'dragleave', dataTransfer, {clientX: 220, clientY: 120});
        let acceptClassesAfterLeave = readDndTargetState(acceptTarget);
        let bodyAfterAcceptLeave = readDndBodyState();
        let overlayAfterAcceptLeave = readDndOverlay();

        dispatchDrag(rejectTarget, 'dragenter', dataTransfer, {clientX: 360, clientY: 210});
        let rejectClassesAfterEnter = readDndTargetState(rejectTarget);
        let bodyAfterRejectEnter = readDndBodyState();
        let overlayAfterRejectEnter = readDndOverlay();

        dispatchDrag(acceptTarget, 'dragenter', dataTransfer, {clientX: 240, clientY: 160});
        dispatchDrag(acceptTarget, 'drop', dataTransfer, {clientX: 240, clientY: 160});
        dispatchDrag(source, 'dragend', dataTransfer);

        let bodyAfterDrop = Object.assign({
            effectCopy: getDndValue(document.body, 'data-ym-dnd-effect', 'cmlnDndEffect') === yoomount.dnd.DND_EFFECTS.COPY
        }, readDndBodyState());
        let overlayAfterDrop = readDndOverlay();

        let report = {
            sourceAttached: isDndSourceAttached(source),
            draggingAfterStart: draggingAfterStart,
            bodyAfterStart: bodyAfterStart,
            overlayAfterStart: overlayAfterStart,
            effectAllowed: dataTransfer.effectAllowed,
            acceptClassesAfterEnter: acceptClassesAfterEnter,
            acceptDropEffect: acceptDropEffect,
            bodyAfterAcceptEnter: bodyAfterAcceptEnter,
            overlayAfterAcceptEnter: overlayAfterAcceptEnter,
            acceptClassesAfterLeave: acceptClassesAfterLeave,
            bodyAfterAcceptLeave: bodyAfterAcceptLeave,
            overlayAfterAcceptLeave: overlayAfterAcceptLeave,
            rejectClassesAfterEnter: rejectClassesAfterEnter,
            bodyAfterRejectEnter: bodyAfterRejectEnter,
            overlayAfterRejectEnter: overlayAfterRejectEnter,
            sourceDraggingAfterEnd: isDndSourceDragging(source),
            bodyAfterDrop: bodyAfterDrop,
            overlayAfterDrop: overlayAfterDrop,
            dropInserted: dropResult != null && dropResult.label === 'Bridge Probe',
            ok: false
        };

        report.ok =
            report.sourceAttached === true &&
            report.draggingAfterStart === true &&
            report.bodyAfterStart.active === true &&
            report.bodyAfterStart.accept === false &&
            report.bodyAfterStart.reject === false &&
            report.bodyAfterStart.state === 'dragging' &&
            report.bodyAfterStart.effect === null &&
            report.overlayAfterStart.present === true &&
            report.overlayAfterStart.visible === true &&
            report.overlayAfterStart.accept === false &&
            report.overlayAfterStart.reject === false &&
            report.overlayAfterStart.state === 'dragging' &&
            report.overlayAfterStart.sourceType === yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT &&
            report.overlayAfterStart.targetId === null &&
            report.overlayAfterStart.effectValue === null &&
            (report.overlayAfterStart.positionMode === 'source' || report.overlayAfterStart.positionMode === 'cursor') &&
            isPixelValue(report.overlayAfterStart.left) &&
            isPixelValue(report.overlayAfterStart.top) &&
            report.overlayAfterStart.statusText === 'Dragging' &&
            report.overlayAfterStart.sourceText === 'Palette item: Bridge Probe' &&
            report.overlayAfterStart.targetText === 'Waiting for target' &&
            report.overlayAfterStart.effectText === 'Copy' &&
            report.effectAllowed === yoomount.dnd.DND_EFFECTS.COPY &&
            report.acceptClassesAfterEnter.accept === true &&
            report.acceptClassesAfterEnter.over === true &&
            report.acceptClassesAfterEnter.reject === false &&
            report.acceptDropEffect === yoomount.dnd.DND_EFFECTS.COPY &&
            report.bodyAfterAcceptEnter.active === true &&
            report.bodyAfterAcceptEnter.accept === true &&
            report.bodyAfterAcceptEnter.reject === false &&
            report.bodyAfterAcceptEnter.effectCopy === true &&
            report.bodyAfterAcceptEnter.state === 'over' &&
            report.bodyAfterAcceptEnter.effect === yoomount.dnd.DND_EFFECTS.COPY &&
            report.bodyAfterAcceptEnter.target === 'smoke-target-accept' &&
            report.overlayAfterAcceptEnter.visible === true &&
            report.overlayAfterAcceptEnter.accept === true &&
            report.overlayAfterAcceptEnter.reject === false &&
            report.overlayAfterAcceptEnter.state === 'over' &&
            report.overlayAfterAcceptEnter.targetId === 'smoke-target-accept' &&
            report.overlayAfterAcceptEnter.effectValue === yoomount.dnd.DND_EFFECTS.COPY &&
            report.overlayAfterAcceptEnter.positionMode === 'cursor' &&
            isPixelValue(report.overlayAfterAcceptEnter.left) &&
            report.overlayAfterAcceptEnter.top === '138px' &&
            report.overlayAfterAcceptEnter.statusText === 'Ready to drop' &&
            report.overlayAfterAcceptEnter.sourceText === 'Palette item: Bridge Probe' &&
            report.overlayAfterAcceptEnter.targetText === 'Workspace editor' &&
            report.overlayAfterAcceptEnter.effectText === 'Copy' &&
            report.acceptClassesAfterLeave.accept === false &&
            report.acceptClassesAfterLeave.over === false &&
            report.acceptClassesAfterLeave.reject === false &&
            report.bodyAfterAcceptLeave.active === true &&
            report.bodyAfterAcceptLeave.accept === false &&
            report.bodyAfterAcceptLeave.reject === false &&
            report.bodyAfterAcceptLeave.state === 'dragging' &&
            report.bodyAfterAcceptLeave.effect === null &&
            report.overlayAfterAcceptLeave.visible === true &&
            report.overlayAfterAcceptLeave.accept === false &&
            report.overlayAfterAcceptLeave.reject === false &&
            report.overlayAfterAcceptLeave.state === 'dragging' &&
            report.overlayAfterAcceptLeave.targetId === null &&
            report.overlayAfterAcceptLeave.effectValue === null &&
            report.overlayAfterAcceptLeave.positionMode === 'cursor' &&
            isPixelValue(report.overlayAfterAcceptLeave.left) &&
            report.overlayAfterAcceptLeave.top === '138px' &&
            report.overlayAfterAcceptLeave.statusText === 'Dragging' &&
            report.overlayAfterAcceptLeave.sourceText === 'Palette item: Bridge Probe' &&
            report.overlayAfterAcceptLeave.targetText === 'Waiting for target' &&
            report.rejectClassesAfterEnter.accept === false &&
            report.rejectClassesAfterEnter.over === false &&
            report.rejectClassesAfterEnter.reject === true &&
            report.bodyAfterRejectEnter.active === true &&
            report.bodyAfterRejectEnter.accept === false &&
            report.bodyAfterRejectEnter.reject === true &&
            report.bodyAfterRejectEnter.state === 'dragging' &&
            report.bodyAfterRejectEnter.effect === null &&
            report.bodyAfterRejectEnter.target === 'smoke-target-reject' &&
            report.overlayAfterRejectEnter.visible === true &&
            report.overlayAfterRejectEnter.accept === false &&
            report.overlayAfterRejectEnter.reject === true &&
            report.overlayAfterRejectEnter.state === 'dragging' &&
            report.overlayAfterRejectEnter.targetId === 'smoke-target-reject' &&
            report.overlayAfterRejectEnter.effectValue === null &&
            report.overlayAfterRejectEnter.positionMode === 'cursor' &&
            isPixelValue(report.overlayAfterRejectEnter.left) &&
            report.overlayAfterRejectEnter.top === '228px' &&
            report.overlayAfterRejectEnter.statusText === 'Drop blocked' &&
            report.overlayAfterRejectEnter.sourceText === 'Palette item: Bridge Probe' &&
            report.overlayAfterRejectEnter.targetText === 'Blocked target' &&
            report.overlayAfterRejectEnter.effectText === 'Target does not accept this item' &&
            report.sourceDraggingAfterEnd === false &&
            report.bodyAfterDrop.active === false &&
            report.bodyAfterDrop.accept === false &&
            report.bodyAfterDrop.reject === false &&
            report.bodyAfterDrop.effectCopy === false &&
            report.bodyAfterDrop.state === null &&
            report.bodyAfterDrop.effect === null &&
            report.bodyAfterDrop.target === null &&
            report.overlayAfterDrop.visible === false &&
            report.overlayAfterDrop.targetId === null &&
            report.overlayAfterDrop.effectValue === null &&
            report.overlayAfterDrop.positionMode === null &&
            report.dropInserted === true;

        bridge.detachSource(source);
        bridge.detachTarget(acceptTarget);
        bridge.detachTarget(rejectTarget);
        root.remove();
        return report;
    }

    async function t10DndNestedTargetArbitration() {
        let yoomount = await getYoomount();
        let rootId = 't10-dnd-nested-target-smoke-root';
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        let source = document.createElement('div');
        source.id = rootId + '-source';
        let parentTarget = document.createElement('div');
        parentTarget.id = rootId + '-parent';
        let childTarget = document.createElement('div');
        childTarget.id = rootId + '-child';
        parentTarget.append(childTarget);
        root.append(source, parentTarget);
        document.body.append(root);

        let service = new yoomount.dnd.DnDRuntime();
        let bridge = new yoomount.dnd.DnDDomBridge(service);

        bridge.attachSource(source, {
            id: 'nested-source',
            type: yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT,
            allowedEffects: [yoomount.dnd.DND_EFFECTS.COPY, yoomount.dnd.DND_EFFECTS.MOVE],
            createPayload() {
                return {
                    type: yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT,
                    data: {label: 'Nested Probe'}
                };
            }
        });

        bridge.attachTarget(parentTarget, {
            id: 'nested-parent-target',
            feedbackLabel: 'Parent target',
            accept() {
                return {
                    accepted: true,
                    effect: yoomount.dnd.DND_EFFECTS.COPY
                };
            },
            drop() {
                return {
                    target: 'parent'
                };
            }
        });

        bridge.attachTarget(childTarget, {
            id: 'nested-child-target',
            feedbackLabel: 'Child target',
            accept() {
                return {
                    accepted: true,
                    effect: yoomount.dnd.DND_EFFECTS.MOVE
                };
            },
            drop() {
                return {
                    target: 'child'
                };
            }
        });

        let dataTransfer = {
            effectAllowed: null,
            dropEffect: null,
            setData() {
                return true;
            }
        };

        dispatchDrag(source, 'dragstart', dataTransfer, {clientX: 40, clientY: 56});
        dispatchDrag(parentTarget, 'dragenter', dataTransfer, {clientX: 180, clientY: 120});

        let parentAfterEnter = {
            accept: readDndTargetState(parentTarget).accept,
            over: readDndTargetState(parentTarget).over,
            reject: readDndTargetState(parentTarget).reject,
            bodyTarget: getDndValue(document.body, 'data-ym-dnd-target', 'cmlnDndTarget'),
            bodyEffect: getDndValue(document.body, 'data-ym-dnd-effect', 'cmlnDndEffect'),
            overlay: readDndOverlay()
        };

        dispatchDrag(childTarget, 'dragenter', dataTransfer, {clientX: 260, clientY: 170});

        let nestedAfterChildEnter = {
            parentAccept: readDndTargetState(parentTarget).accept,
            parentOver: readDndTargetState(parentTarget).over,
            childAccept: readDndTargetState(childTarget).accept,
            childOver: readDndTargetState(childTarget).over,
            bodyTarget: getDndValue(document.body, 'data-ym-dnd-target', 'cmlnDndTarget'),
            bodyEffect: getDndValue(document.body, 'data-ym-dnd-effect', 'cmlnDndEffect'),
            overlay: readDndOverlay()
        };

        dispatchDrag(childTarget, 'dragleave', dataTransfer, {clientX: 260, clientY: 170});

        let nestedAfterChildLeave = {
            parentAccept: readDndTargetState(parentTarget).accept,
            parentOver: readDndTargetState(parentTarget).over,
            childAccept: readDndTargetState(childTarget).accept,
            childOver: readDndTargetState(childTarget).over,
            bodyTarget: getDndValue(document.body, 'data-ym-dnd-target', 'cmlnDndTarget'),
            bodyEffect: getDndValue(document.body, 'data-ym-dnd-effect', 'cmlnDndEffect'),
            overlay: readDndOverlay()
        };

        dispatchDrag(parentTarget, 'drop', dataTransfer, {clientX: 180, clientY: 120});
        dispatchDrag(source, 'dragend', dataTransfer);

        let report = {
            parentAfterEnter: parentAfterEnter,
            nestedAfterChildEnter: nestedAfterChildEnter,
            nestedAfterChildLeave: nestedAfterChildLeave,
            bodyAfterDrop: {
                active: hasDndFlag(document.body, 'data-ym-dnd-feedback-active', 'cmln-dnd-feedback-active'),
                target: getDndValue(document.body, 'data-ym-dnd-target', 'cmlnDndTarget'),
                effect: getDndValue(document.body, 'data-ym-dnd-effect', 'cmlnDndEffect')
            },
            ok: false
        };

        report.ok =
            report.parentAfterEnter.accept === true &&
            report.parentAfterEnter.over === true &&
            report.parentAfterEnter.reject === false &&
            report.parentAfterEnter.bodyTarget === 'nested-parent-target' &&
            report.parentAfterEnter.bodyEffect === yoomount.dnd.DND_EFFECTS.COPY &&
            report.parentAfterEnter.overlay.visible === true &&
            report.parentAfterEnter.overlay.accept === true &&
            report.parentAfterEnter.overlay.targetId === 'nested-parent-target' &&
            report.parentAfterEnter.overlay.effectValue === yoomount.dnd.DND_EFFECTS.COPY &&
            report.parentAfterEnter.overlay.positionMode === 'cursor' &&
            isPixelValue(report.parentAfterEnter.overlay.left) &&
            report.parentAfterEnter.overlay.top === '138px' &&
            report.parentAfterEnter.overlay.sourceText === 'Palette item: Nested Probe' &&
            report.parentAfterEnter.overlay.targetText === 'Parent target' &&
            report.parentAfterEnter.overlay.effectText === 'Copy' &&
            report.nestedAfterChildEnter.parentAccept === false &&
            report.nestedAfterChildEnter.parentOver === false &&
            report.nestedAfterChildEnter.childAccept === true &&
            report.nestedAfterChildEnter.childOver === true &&
            report.nestedAfterChildEnter.bodyTarget === 'nested-child-target' &&
            report.nestedAfterChildEnter.bodyEffect === yoomount.dnd.DND_EFFECTS.MOVE &&
            report.nestedAfterChildEnter.overlay.visible === true &&
            report.nestedAfterChildEnter.overlay.accept === true &&
            report.nestedAfterChildEnter.overlay.targetId === 'nested-child-target' &&
            report.nestedAfterChildEnter.overlay.effectValue === yoomount.dnd.DND_EFFECTS.MOVE &&
            report.nestedAfterChildEnter.overlay.positionMode === 'cursor' &&
            isPixelValue(report.nestedAfterChildEnter.overlay.left) &&
            report.nestedAfterChildEnter.overlay.top === '188px' &&
            report.nestedAfterChildEnter.overlay.sourceText === 'Palette item: Nested Probe' &&
            report.nestedAfterChildEnter.overlay.targetText === 'Child target' &&
            report.nestedAfterChildEnter.overlay.effectText === 'Move' &&
            report.nestedAfterChildLeave.parentAccept === true &&
            report.nestedAfterChildLeave.parentOver === true &&
            report.nestedAfterChildLeave.childAccept === false &&
            report.nestedAfterChildLeave.childOver === false &&
            report.nestedAfterChildLeave.bodyTarget === 'nested-parent-target' &&
            report.nestedAfterChildLeave.bodyEffect === yoomount.dnd.DND_EFFECTS.COPY &&
            report.nestedAfterChildLeave.overlay.visible === true &&
            report.nestedAfterChildLeave.overlay.accept === true &&
            report.nestedAfterChildLeave.overlay.targetId === 'nested-parent-target' &&
            report.nestedAfterChildLeave.overlay.effectValue === yoomount.dnd.DND_EFFECTS.COPY &&
            report.nestedAfterChildLeave.overlay.positionMode === 'cursor' &&
            isPixelValue(report.nestedAfterChildLeave.overlay.left) &&
            report.nestedAfterChildLeave.overlay.top === '188px' &&
            report.nestedAfterChildLeave.overlay.sourceText === 'Palette item: Nested Probe' &&
            report.nestedAfterChildLeave.overlay.targetText === 'Parent target' &&
            report.nestedAfterChildLeave.overlay.effectText === 'Copy' &&
            report.bodyAfterDrop.active === false &&
            report.bodyAfterDrop.target === null &&
            report.bodyAfterDrop.effect === null;

        bridge.detachSource(source);
        bridge.detachTarget(childTarget);
        bridge.detachTarget(parentTarget);
        root.remove();
        return report;
    }

    async function t9WorkspaceSessionMacro() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let bus = createStandaloneWorkspaceBus(yoomount, tabbedPane);
        let sender = bus.getSender();

        clearTabbedPane(tabbedPane);

        window.__CH_BUS_RECORDER_LOG__ = [];
        window.__CH_BUS_RECORDER__ = {
            enabled: true,
            mode: yoomount.bus.BUS_RECORDER_MODES.MACRO_RECORD,
            store: true,
            console: false,
            max: 100,
            phases: ['send'],
            allow: yoomount.bus.WORKSPACE_SESSION_MACRO_ALLOWLIST
        };

        let beforeCount = getSmokeTabDescriptors(tabbedPane).length;

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Session A',
                    projectData: {probe: 'T9-session-A'}
                },
                priority: 1
            }
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Session B',
                    projectData: {probe: 'T9-session-B'}
                },
                priority: 1
            }
        });

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let selectedDescriptor = descriptors.find(function (descriptor) {
            return descriptor.label === 'Session A';
        });
        if (!selectedDescriptor) {
            throw new Error('Session A tab not found');
        }

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).SELECT_CONTEXT,
                meta: {
                    contextId: selectedDescriptor.contextId
                },
                priority: 1
            }
        });

        let recorded = Array.isArray(window.__CH_BUS_RECORDER_LOG__)
            ? window.__CH_BUS_RECORDER_LOG__.slice()
            : [];
        let preflight = yoomount.bus.createBusReplayPreflight(bus, recorded, {
            allow: yoomount.bus.WORKSPACE_SESSION_MACRO_ALLOWLIST
        });
        let selectedBeforeReplay = getActiveSmokeContextId(tabbedPane);
        let replayResult = await yoomount.bus.replayBusRecords(bus, recorded, {
            allow: yoomount.bus.WORKSPACE_SESSION_MACRO_ALLOWLIST
        });

        let descriptorsAfterReplay = getSmokeTabDescriptors(tabbedPane);
        let selectedAfterReplay = getActiveSmokeContextId(tabbedPane);
        let report = {
            recordedNames: recorded.map(function (item) {
                return item.normalizedName;
            }),
            beforeCount: beforeCount,
            countAfterRecord: descriptors.length,
            countAfterReplay: descriptorsAfterReplay.length,
            selectedBeforeReplay: selectedBeforeReplay,
            selectedAfterReplay: selectedAfterReplay,
            preflightOk: preflight.ok,
            replayOk: replayResult.ok,
            validationErrors: preflight.validationErrors,
            ok: false
        };

        report.ok =
            report.recordedNames.length === 3 &&
            report.recordedNames[0] === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT &&
            report.recordedNames[1] === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT &&
            report.recordedNames[2] === getWorkspaceIntentNames(yoomount).SELECT_CONTEXT &&
            report.preflightOk === true &&
            report.replayOk === true &&
            report.countAfterRecord === report.beforeCount + 2 &&
            report.countAfterReplay === report.countAfterRecord + 2 &&
            report.selectedBeforeReplay === selectedDescriptor.contextId &&
            report.selectedAfterReplay === selectedDescriptor.contextId &&
            Array.isArray(report.validationErrors) &&
            report.validationErrors.length === 0;

        window.__CH_BUS_RECORDER__.enabled = false;
        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t9WorkspaceCloseActiveAlias() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let bus = createStandaloneWorkspaceBus(yoomount, tabbedPane);
        let sender = bus.getSender();

        clearTabbedPane(tabbedPane);

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 0;
        }, {
            timeoutMs: 8000,
            label: 'workspace clear before alias macro'
        });

        window.__CH_BUS_RECORDER_LOG__ = [];
        window.__CH_BUS_RECORDER__ = {
            enabled: true,
            mode: yoomount.bus.BUS_RECORDER_MODES.MACRO_RECORD,
            store: true,
            console: false,
            max: 100,
            phases: ['send'],
            allow: yoomount.bus.WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST,
            getBus() {
                return bus;
            }
        };

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Alias A',
                    projectData: {probe: 'T9-alias-A'}
                },
                priority: 1
            }
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Alias B',
                    projectData: {probe: 'T9-alias-B'}
                },
                priority: 1
            }
        });

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 2;
        }, {
            timeoutMs: 8000,
            label: 'workspace alias opens'
        });

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let aliasA = descriptors.find(function (descriptor) {
            return descriptor.label === 'Alias A';
        });
        if (!aliasA) {
            throw new Error('Alias A tab not found');
        }

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).SELECT_CONTEXT,
                meta: {
                    contextId: aliasA.contextId
                },
                priority: 1
            }
        });

        await waitFor(function () {
            return getActiveSmokeContextId(tabbedPane) === aliasA.contextId;
        }, {
            timeoutMs: 8000,
            label: 'workspace alias select'
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).CLOSE_ACTIVE_CONTEXT,
                meta: {},
                priority: 1
            }
        });

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 1;
        }, {
            timeoutMs: 8000,
            label: 'workspace alias close active'
        });

        let recorded = Array.isArray(window.__CH_BUS_RECORDER_LOG__)
            ? window.__CH_BUS_RECORDER_LOG__.slice()
            : [];
        let recordedAliases = recorded.map(function (item) {
            let raw = item && item.raw ? item.raw : null;
            let body = raw && raw.body ? raw.body : null;
            let meta = body && body.meta ? body.meta : null;
            return meta ? meta.contextAlias || null : null;
        });

        window.__CH_BUS_RECORDER__.enabled = false;

        clearTabbedPane(tabbedPane);

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 0;
        }, {
            timeoutMs: 8000,
            label: 'workspace alias clear before replay'
        });

        let preflight = yoomount.bus.createBusReplayPreflight(bus, recorded, {
            allow: yoomount.bus.WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST
        });
        let replayResult = await yoomount.bus.replayBusRecords(bus, recorded, {
            allow: yoomount.bus.WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST
        });

        await sleep(50);

        let descriptorsAfterReplay = getSmokeTabDescriptors(tabbedPane);
        let report = {
            recordedNames: recorded.map(function (item) {
                return item.normalizedName;
            }),
            recordedAliases: recordedAliases,
            preflightOk: preflight.ok,
            replayOk: replayResult.ok,
            replayedCount: replayResult.replayedCount,
            finalLabels: descriptorsAfterReplay.map(function (descriptor) {
                return descriptor.label;
            }),
            finalSelectedLabel: (descriptorsAfterReplay.find(function (descriptor) {
                return descriptor.active;
            }) || {}).label || null,
            validationErrors: preflight.validationErrors,
            ok: false
        };

        report.ok =
            report.recordedNames.length === 4 &&
            report.recordedNames[0] === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT &&
            report.recordedNames[1] === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT &&
            report.recordedNames[2] === getWorkspaceIntentNames(yoomount).SELECT_CONTEXT &&
            report.recordedNames[3] === getWorkspaceIntentNames(yoomount).CLOSE_ACTIVE_CONTEXT &&
            report.recordedAliases[0] === '@open:1' &&
            report.recordedAliases[1] === '@open:2' &&
            report.recordedAliases[2] === '@open:1' &&
            report.recordedAliases[3] === yoomount.bus.WORKSPACE_REPLAY_CONTEXT_ALIASES.ACTIVE &&
            report.preflightOk === true &&
            report.replayOk === true &&
            report.replayedCount === 4 &&
            report.finalLabels.join(',') === 'Alias B' &&
            report.finalSelectedLabel === 'Alias B' &&
            Array.isArray(report.validationErrors) &&
            report.validationErrors.length === 0;

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t9WorkspaceDirectCloseAlias() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        let bus = createStandaloneWorkspaceBus(yoomount, tabbedPane);
        let sender = bus.getSender();

        clearTabbedPane(tabbedPane);

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 0;
        }, {
            timeoutMs: 8000,
            label: 'workspace clear before direct close macro'
        });

        window.__CH_BUS_RECORDER_LOG__ = [];
        window.__CH_BUS_RECORDER__ = {
            enabled: true,
            mode: yoomount.bus.BUS_RECORDER_MODES.MACRO_RECORD,
            store: true,
            console: false,
            max: 100,
            phases: ['send'],
            allow: yoomount.bus.WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST,
            getBus() {
                return bus;
            }
        };

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Direct Alias A',
                    projectData: {probe: 'T9-direct-alias-A'}
                },
                priority: 1
            }
        });

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).OPEN_CONTEXT,
                meta: {
                    title: 'Direct Alias B',
                    projectData: {probe: 'T9-direct-alias-B'}
                },
                priority: 1
            }
        });

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 2;
        }, {
            timeoutMs: 8000,
            label: 'workspace direct close opens'
        });

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let aliasA = descriptors.find(function (descriptor) {
            return descriptor.label === 'Direct Alias A';
        });
        if (!aliasA) {
            throw new Error('Direct Alias A tab not found');
        }

        sender.sendMessage({
            head: 'job',
            body: {
                name: getWorkspaceIntentNames(yoomount).CLOSE_CONTEXT,
                meta: {
                    contextId: aliasA.contextId
                },
                priority: 1
            }
        });

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 1;
        }, {
            timeoutMs: 8000,
            label: 'workspace direct close count'
        });

        let recorded = Array.isArray(window.__CH_BUS_RECORDER_LOG__)
            ? window.__CH_BUS_RECORDER_LOG__.slice()
            : [];
        let recordedAliases = recorded.map(function (item) {
            let raw = item && item.raw ? item.raw : null;
            let body = raw && raw.body ? raw.body : null;
            let meta = body && body.meta ? body.meta : null;
            return meta ? meta.contextAlias || null : null;
        });

        window.__CH_BUS_RECORDER__.enabled = false;

        clearTabbedPane(tabbedPane);

        await waitFor(function () {
            return getSmokeTabDescriptors(tabbedPane).length === 0;
        }, {
            timeoutMs: 8000,
            label: 'workspace direct close clear before replay'
        });

        let preflight = yoomount.bus.createBusReplayPreflight(bus, recorded, {
            allow: yoomount.bus.WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST
        });
        let replayResult = await yoomount.bus.replayBusRecords(bus, recorded, {
            allow: yoomount.bus.WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST
        });

        await sleep(50);

        let descriptorsAfterReplay = getSmokeTabDescriptors(tabbedPane);
        let report = {
            recordedNames: recorded.map(function (item) {
                return item.normalizedName;
            }),
            recordedAliases: recordedAliases,
            preflightOk: preflight.ok,
            replayOk: replayResult.ok,
            replayedCount: replayResult.replayedCount,
            finalLabels: descriptorsAfterReplay.map(function (descriptor) {
                return descriptor.label;
            }),
            finalSelectedLabel: (descriptorsAfterReplay.find(function (descriptor) {
                return descriptor.active;
            }) || {}).label || null,
            validationErrors: preflight.validationErrors,
            ok: false
        };

        report.ok =
            report.recordedNames.length === 3 &&
            report.recordedNames[0] === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT &&
            report.recordedNames[1] === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT &&
            report.recordedNames[2] === getWorkspaceIntentNames(yoomount).CLOSE_CONTEXT &&
            report.recordedAliases[0] === '@open:1' &&
            report.recordedAliases[1] === '@open:2' &&
            report.recordedAliases[2] === '@open:1' &&
            report.preflightOk === true &&
            report.replayOk === true &&
            report.replayedCount === 3 &&
            report.finalLabels.join(',') === 'Direct Alias B' &&
            report.finalSelectedLabel === 'Direct Alias B' &&
            Array.isArray(report.validationErrors) &&
            report.validationErrors.length === 0;

        clearTabbedPane(tabbedPane);
        return report;
    }

    async function t10PaletteWorkspace() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        tabbedPane.setSender({
            sendMessage(envelope) {
                let body = envelope && envelope.body ? envelope.body : {};
                let meta = body.meta || {};

                if (body.name === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT) {
                    openSmokeWorkspaceContext(tabbedPane, meta);
                    return true;
                }

                return false;
            }
        });

        let slot = new yoomount.components.Slot();
        slot.setPluginName('ProbePalettePlugin');
        slot.setLabel('Probe Palette Item');
        slot.setIcon('<svg viewBox="0 0 16 16"><rect width="16" height="16" fill="#ffffff"/></svg>');

        let service = new yoomount.dnd.DnDRuntime();
        service.registerSource(slot);
        service.registerTarget(tabbedPane);

        let beforeCount = getSmokeTabDescriptors(tabbedPane).length;
        let sourceSpec = slot.getDnDSourceSpec();
        let targetSpec = tabbedPane.getDnDTargetSpec();

        let started = service.startSession({sourceId: sourceSpec.id});
        let accepted = service.enterTarget(targetSpec.id);
        let dropped = service.drop(targetSpec.id);

        let descriptors = getSmokeTabDescriptors(tabbedPane);
        let openedDescriptor = descriptors[descriptors.length - 1] || null;
        let openedContext = openedDescriptor
            ? tabbedPane.getWorkspaceRuntime().getContext(openedDescriptor.contextId)
            : null;
        let report = {
            sourceType: started.payload.type,
            accepted: accepted.accepted,
            effect: accepted.effect,
            droppedOpened: dropped.result ? dropped.result.opened : null,
            beforeCount: beforeCount,
            afterCount: descriptors.length,
            openedLabel: openedDescriptor ? openedDescriptor.label : null,
            openedResourceRef: openedContext ? openedContext.resourceRef : null,
            ok: false
        };

        report.ok =
            report.sourceType === yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT &&
            report.accepted === true &&
            report.effect === yoomount.dnd.DND_EFFECTS.COPY &&
            report.droppedOpened === true &&
            report.afterCount === report.beforeCount + 1 &&
            typeof report.openedLabel === 'string' &&
            report.openedLabel.length > 0 &&
            typeof report.openedResourceRef === 'string' &&
            report.openedResourceRef.length > 0;

        clearTabbedPane(tabbedPane);
        return report;
    }

    function createDnd2DataTransfer(effect = 'move') {
        let data = {};
        return {
            effectAllowed: effect,
            dropEffect: effect,
            types: ['text/plain'],
            setData(type, value) {
                data[type] = String(value);
                return true;
            },
            getData(type) {
                return Object.prototype.hasOwnProperty.call(data, type) ? data[type] : '';
            },
            setDragImage() {
                return true;
            }
        };
    }

    function getDnd2Engine(component) {
        let ui = component != null && typeof component.getUI === 'function'
            ? component.getUI()
            : null;
        return ui != null && ui.dragEngine != null ? ui.dragEngine : null;
    }

    function readDnd2EngineBody(engine, targetName) {
        let active = engine != null && engine.currentDragged != null;
        let ghostVisible = engine != null &&
            engine.demoFragment instanceof Element &&
            engine.demoFragment.parentElement instanceof Element;
        let previewIndex = engine != null && Number.isInteger(engine.demoFragmentIndex)
            ? engine.demoFragmentIndex
            : null;

        return {
            active: active,
            accept: active && ghostVisible && previewIndex !== null,
            reject: false,
            state: active ? 'active' : null,
            effect: active ? 'move' : null,
            target: active && previewIndex !== null ? targetName : null
        };
    }

    function readDnd2EngineOverlay(engine) {
        let active = engine != null && engine.currentDragged != null;
        let visible = engine != null &&
            engine.demoFragment instanceof Element &&
            engine.demoFragment.parentElement instanceof Element;
        let previewIndex = engine != null && Number.isInteger(engine.demoFragmentIndex)
            ? engine.demoFragmentIndex
            : null;

        return {
            present: active || visible,
            visible: visible,
            accept: active && visible && previewIndex !== null,
            reject: false,
            state: active ? 'active' : null,
            sourceType: engine != null && engine.currentDragged != null && typeof engine.currentDragged.getName === 'function'
                ? engine.currentDragged.getName()
                : null,
            targetId: active && previewIndex !== null ? 'dnd2-preview' : null,
            effectValue: active ? 'move' : null,
            positionMode: active ? 'cursor' : null,
            left: null,
            top: null,
            statusText: null,
            sourceText: null,
            targetText: null,
            effectText: active ? 'Move' : null
        };
    }

    function getDnd2PreviewIndex(engine) {
        return engine != null && Number.isInteger(engine.demoFragmentIndex)
            ? engine.demoFragmentIndex
            : null;
    }

    function createDnd2Report(engine, labels, targetName, extra = {}) {
        let report = {
            tabCount: labels.length,
            labels: labels,
            body: readDnd2EngineBody(engine, targetName),
            overlay: readDnd2EngineOverlay(engine),
            previewIndex: getDnd2PreviewIndex(engine)
        };
        return Object.assign(report, extra);
    }

    function getDnd2BeforePoint(rect, direction) {
        if (rect == null) {
            return null;
        }

        if (direction === 'horizontal') {
            return {
                centerX: rect.left + Math.max(4, Math.min(12, rect.width / 4)),
                centerY: rect.centerY
            };
        }

        return {
            centerX: rect.centerX,
            centerY: rect.top + Math.max(4, Math.min(12, rect.height / 4))
        };
    }

    function getDnd2AfterPoint(rect, direction) {
        if (rect == null) {
            return null;
        }

        if (direction === 'horizontal') {
            return {
                centerX: rect.right - Math.max(4, Math.min(12, rect.width / 4)),
                centerY: rect.centerY
            };
        }

        return {
            centerX: rect.centerX,
            centerY: rect.bottom - Math.max(4, Math.min(12, rect.height / 4))
        };
    }

    function styleDnd2Frame(frame, options = {}) {
        let frameElement = document.getElementById(frame.getId());
        if (!(frameElement instanceof Element)) {
            return null;
        }

        frameElement.style.position = 'fixed';
        frameElement.style.left = options.left || '24px';
        frameElement.style.top = options.top || '24px';
        frameElement.style.width = options.width || '760px';
        frameElement.style.height = options.height || '420px';
        frameElement.style.minHeight = options.height || '420px';
        frameElement.style.zIndex = '1000';
        frameElement.style.background = '#2f3236';
        frameElement.style.overflow = 'hidden';

        let bottom = frameElement.querySelector('[data-ym-role="frame-bottom"]');
        if (bottom instanceof Element) {
            bottom.style.minHeight = options.bottomHeight || '64px';
        }

        return frameElement;
    }

    function completeDnd2Drop(fixture) {
        let elements = fixture.getElements();
        let target = elements.target;
        if (!(target instanceof Element)) {
            throw new Error('DnD2 target element not found');
        }

        let targetRect = getRectSnapshot(target);
        let targetPoint = fixture.resolveTargetPoint(targetRect);
        let dataTransfer = createDnd2DataTransfer('move');
        dispatchDrag(target, 'dragenter', dataTransfer, {
            clientX: targetPoint.centerX,
            clientY: targetPoint.centerY
        });
        dispatchDrag(target, 'dragover', dataTransfer, {
            clientX: targetPoint.centerX,
            clientY: targetPoint.centerY
        });

        let hover = fixture.getReport();

        dispatchDrag(target, 'drop', dataTransfer, {
            clientX: targetPoint.centerX,
            clientY: targetPoint.centerY
        });

        let afterDropElement = fixture.getElements().source || elements.source;
        if (afterDropElement instanceof Element) {
            dispatchDrag(afterDropElement, 'dragend', dataTransfer, {
                clientX: targetPoint.centerX,
                clientY: targetPoint.centerY
            });
        }

        return {
            hover: hover,
            afterDrop: fixture.getReport()
        };
    }

    function resolveDnd2Point(rect, direction, placement) {
        return placement === 'after'
            ? getDnd2AfterPoint(rect, direction)
            : getDnd2BeforePoint(rect, direction);
    }

    function completeDnd2ForbiddenThenAllowedDrop(fixture, direction, targetErrorMessage, options = {}) {
        let elements = fixture.getElements();
        let forbiddenTarget = elements.forbiddenTarget;
        let allowedTarget = elements.allowedTarget;
        if (!(forbiddenTarget instanceof Element) || !(allowedTarget instanceof Element)) {
            throw new Error(targetErrorMessage || 'DnD2 restricted target element not found');
        }

        let forbiddenPlacement = options.forbiddenPlacement || 'before';
        let allowedPlacement = options.allowedPlacement || 'after';
        let dataTransfer = createDnd2DataTransfer('move');
        let forbiddenRect = getRectSnapshot(forbiddenTarget);
        let forbiddenPoint = resolveDnd2Point(forbiddenRect, direction, forbiddenPlacement);
        dispatchDrag(forbiddenTarget, 'dragenter', dataTransfer, {
            clientX: forbiddenPoint.centerX,
            clientY: forbiddenPoint.centerY
        });
        dispatchDrag(forbiddenTarget, 'dragover', dataTransfer, {
            clientX: forbiddenPoint.centerX,
            clientY: forbiddenPoint.centerY
        });
        let forbidden = fixture.getReport();

        let allowedRect = getRectSnapshot(allowedTarget);
        let allowedPoint = resolveDnd2Point(allowedRect, direction, allowedPlacement);
        dispatchDrag(allowedTarget, 'dragover', dataTransfer, {
            clientX: allowedPoint.centerX,
            clientY: allowedPoint.centerY
        });
        let hover = fixture.getReport();

        dispatchDrag(allowedTarget, 'drop', dataTransfer, {
            clientX: allowedPoint.centerX,
            clientY: allowedPoint.centerY
        });

        let afterDropElement = fixture.getElements().source || elements.source;
        if (afterDropElement instanceof Element) {
            dispatchDrag(afterDropElement, 'dragend', dataTransfer, {
                clientX: allowedPoint.centerX,
                clientY: allowedPoint.centerY
            });
        }

        return {
            hover: hover,
            afterDrop: fixture.getReport(),
            extraReports: {
                forbidden: forbidden
            }
        };
    }

    function createRealDnd2FixtureApi({
        type,
        frame,
        root,
        engine,
        getElements,
        getLabels,
        targetName,
        direction,
        cleanup
    }) {
        let fixture = {
            ready: true,
            type: type,
            getElements: getElements,
            getGeometry() {
                let elements = getElements();
                let targetRect = getRectSnapshot(elements.target);
                return {
                    sourceId: elements.source ? elements.source.id : null,
                    targetSelector: targetName,
                    source: getRectSnapshot(elements.source),
                    target: targetRect,
                    targetPoint: this.resolveTargetPoint(targetRect)
                };
            },
            resolveTargetPoint(targetRect) {
                return getDnd2BeforePoint(targetRect, direction);
            },
            getReport() {
                return createDnd2Report(engine, getLabels(), targetName, {
                    source: getRectSnapshot(getElements().source),
                    target: getRectSnapshot(getElements().target)
                });
            },
            completeDrop() {
                return completeDnd2Drop(this);
            },
            cleanup() {
                cleanup();
                if (frame != null && typeof frame.setVisible === 'function') {
                    frame.setVisible(false);
                }
                if (root instanceof Element) {
                    root.remove();
                }
                delete window.__CH_REAL_DRAG_FIXTURE__;
                return true;
            }
        };

        window.__CH_REAL_DRAG_FIXTURE__ = fixture;
        return fixture;
    }

    function createDnd2FixtureReadyResponse(fixture, engine) {
        let geometry = fixture.getGeometry();
        return {
            ready: true,
            sourceId: geometry.sourceId,
            targetSelector: geometry.targetSelector,
            source: geometry.source,
            target: geometry.target,
            targetPoint: geometry.targetPoint,
            ok: geometry.source != null && geometry.target != null && engine != null
        };
    }

    function getDnd2StripPairLabels(sourceStrip, targetStrip) {
        let sourceLabels = sourceStrip.getItems().map(function (item) {
            return 'source:' + item.getLabel();
        });
        let targetLabels = targetStrip.getItems().map(function (item) {
            return 'target:' + item.getLabel();
        });
        return sourceLabels.concat(targetLabels);
    }

    async function createDnd2HorizontalStripTransferFixture({
        rootId,
        type,
        sourceItems,
        targetItems,
        sourceId,
        targetName,
        resolveTargetElement,
        waitLabel
    }) {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;
        let sourceStrip = new yoomount.components.HorizontalDndStrip({
            items: sourceItems
        });
        let targetStrip = new yoomount.components.HorizontalDndStrip({
            items: targetItems || []
        });

        frame.addTo('center', sourceStrip);
        frame.addTo('bottom', targetStrip);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '760px', height: '300px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById(sourceId);
            let target = resolveTargetElement(targetStrip);
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: waitLabel
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: type,
            frame: frame,
            root: root,
            engine: engine,
            targetName: targetName,
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById(sourceId),
                    target: resolveTargetElement(targetStrip)
                };
            },
            getLabels() {
                return getDnd2StripPairLabels(sourceStrip, targetStrip);
            },
            cleanup() {
                sourceStrip.clearItems();
                targetStrip.clearItems();
            }
        });

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDnd2PalettesReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd2-palettes-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let palettes = factory.create('Palettes');
        let slots = [];

        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        for (let i = 1; i <= 5; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd2-palette-slot-' + i);
            slot.setPluginId('PalettePlugin' + i);
            slot.setLabel('Palette ' + i);
            slots.push(slot);
            palettes.add(slot);
        }

        frame.addTo('right', palettes);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '360px', height: '420px'});

        await waitFor(function () {
            let source = document.getElementById(slots[4].getId());
            let target = document.getElementById(slots[0].getId());
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd2 palettes reorder fixture'
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: 't10-real-dnd2-palettes-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'palettes/default',
            direction: 'vertical',
            getElements() {
                return {
                    source: document.getElementById('dnd2-palette-slot-5'),
                    target: document.getElementById('dnd2-palette-slot-1')
                };
            },
            getLabels() {
                return palettes.getSlots().map(function (slot) {
                    return slot.getLabel();
                });
            },
            cleanup() {
                palettes.clearSlots();
            }
        });

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDnd2PalettesRejectThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd2-palettes-reject-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let palettes = factory.create('Palettes');
        let slots = [];

        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        for (let i = 1; i <= 5; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd2-palette-restricted-slot-' + i);
            slot.setPluginId('RestrictedPalettePlugin' + i);
            slot.setLabel('Palette ' + i);
            slots.push(slot);
            palettes.add(slot);
        }

        let baseDropZone = palettes.getDropZoneProgram('slots');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 0) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        palettes.setDropZoneProgram('slots', restrictedDropZone);

        frame.addTo('right', palettes);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '360px', height: '420px'});

        await waitFor(function () {
            let source = document.getElementById(slots[4].getId());
            let target = document.getElementById(slots[0].getId());
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd2 palettes reject then reorder fixture'
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: 't10-real-dnd2-palettes-reject-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'palettes/default',
            direction: 'vertical',
            getElements() {
                let target = document.getElementById('dnd2-palette-restricted-slot-1');
                return {
                    source: document.getElementById('dnd2-palette-restricted-slot-5'),
                    target: target,
                    forbiddenTarget: target,
                    allowedTarget: target
                };
            },
            getLabels() {
                return palettes.getSlots().map(function (slot) {
                    return slot.getLabel();
                });
            },
            cleanup() {
                palettes.clearSlots();
            }
        });

        fixture.completeDrop = function () {
            return completeDnd2ForbiddenThenAllowedDrop(
                this,
                'vertical',
                'DnD2 restricted palette target element not found'
            );
        };

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDnd2PalettesRejectEndThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd2-palettes-reject-end-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let factory = new yoomount.bootstrap.ComponentFactory();
        let palettes = factory.create('Palettes');
        let slots = [];

        palettes.setSizeMode('normal');
        palettes.setPosition('right');

        for (let i = 1; i <= 5; i++) {
            let slot = new yoomount.components.Slot();
            slot.setId('dnd2-palette-end-restricted-slot-' + i);
            slot.setPluginId('EndRestrictedPalettePlugin' + i);
            slot.setLabel('Palette ' + i);
            slots.push(slot);
            palettes.add(slot);
        }

        let baseDropZone = palettes.getDropZoneProgram('slots');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 4) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        palettes.setDropZoneProgram('slots', restrictedDropZone);

        frame.addTo('right', palettes);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '360px', height: '420px'});

        await waitFor(function () {
            let source = document.getElementById(slots[0].getId());
            let target = document.getElementById(slots[4].getId());
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd2 palettes reject end then reorder fixture'
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: 't10-real-dnd2-palettes-reject-end-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'palettes-end/default',
            direction: 'vertical',
            getElements() {
                let target = document.getElementById('dnd2-palette-end-restricted-slot-5');
                return {
                    source: document.getElementById('dnd2-palette-end-restricted-slot-1'),
                    target: target,
                    forbiddenTarget: target,
                    allowedTarget: target
                };
            },
            getLabels() {
                return palettes.getSlots().map(function (slot) {
                    return slot.getLabel();
                });
            },
            cleanup() {
                palettes.clearSlots();
            }
        });

        fixture.completeDrop = function () {
            return completeDnd2ForbiddenThenAllowedDrop(
                this,
                'vertical',
                'DnD2 restricted palette end target element not found',
                {
                    forbiddenPlacement: 'after',
                    allowedPlacement: 'before'
                }
            );
        };

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDnd2HorizontalStripReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd2-horizontal-strip-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let strip = new yoomount.components.HorizontalDndStrip({
            items: [
                {id: 'dnd2-strip-alpha', label: 'Alpha'},
                {id: 'dnd2-strip-bravo', label: 'Bravo'},
                {id: 'dnd2-strip-charlie', label: 'Charlie'},
                {id: 'dnd2-strip-delta', label: 'Delta'},
                {id: 'dnd2-strip-echo', label: 'Echo'}
            ]
        });

        frame.addTo('bottom', strip);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '760px', height: '240px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById('dnd2-strip-echo');
            let target = document.getElementById('dnd2-strip-alpha');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd2 horizontal strip reorder fixture'
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: 't10-real-dnd2-horizontal-strip-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'horizontal-strip/items',
            direction: 'horizontal',
            getElements() {
                return {
                    source: document.getElementById('dnd2-strip-echo'),
                    target: document.getElementById('dnd2-strip-alpha')
                };
            },
            getLabels() {
                return strip.getItems().map(function (item) {
                    return item.getLabel();
                });
            },
            cleanup() {
                strip.clearItems();
            }
        });

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDnd2HorizontalStripRejectThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd2-horizontal-strip-reject-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let strip = new yoomount.components.HorizontalDndStrip({
            items: [
                {id: 'dnd2-strip-restricted-alpha', label: 'Alpha'},
                {id: 'dnd2-strip-restricted-bravo', label: 'Bravo'},
                {id: 'dnd2-strip-restricted-charlie', label: 'Charlie'},
                {id: 'dnd2-strip-restricted-delta', label: 'Delta'},
                {id: 'dnd2-strip-restricted-echo', label: 'Echo'}
            ]
        });

        let baseDropZone = strip.getDropZoneProgram('items');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 0) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        strip.setDropZoneProgram('items', restrictedDropZone);

        frame.addTo('bottom', strip);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '760px', height: '240px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById('dnd2-strip-restricted-echo');
            let target = document.getElementById('dnd2-strip-restricted-alpha');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd2 horizontal strip reject then reorder fixture'
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: 't10-real-dnd2-horizontal-strip-reject-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'horizontal-strip-reject/items',
            direction: 'horizontal',
            getElements() {
                let target = document.getElementById('dnd2-strip-restricted-alpha');
                return {
                    source: document.getElementById('dnd2-strip-restricted-echo'),
                    target: target,
                    forbiddenTarget: target,
                    allowedTarget: target
                };
            },
            getLabels() {
                return strip.getItems().map(function (item) {
                    return item.getLabel();
                });
            },
            cleanup() {
                strip.clearItems();
            }
        });

        fixture.completeDrop = function () {
            return completeDnd2ForbiddenThenAllowedDrop(
                this,
                'horizontal',
                'DnD2 restricted horizontal strip target element not found'
            );
        };

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDnd2HorizontalStripRejectEndThenReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd2-horizontal-strip-reject-end-then-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let strip = new yoomount.components.HorizontalDndStrip({
            items: [
                {id: 'dnd2-strip-end-restricted-alpha', label: 'Alpha'},
                {id: 'dnd2-strip-end-restricted-bravo', label: 'Bravo'},
                {id: 'dnd2-strip-end-restricted-charlie', label: 'Charlie'},
                {id: 'dnd2-strip-end-restricted-delta', label: 'Delta'},
                {id: 'dnd2-strip-end-restricted-echo', label: 'Echo'}
            ]
        });

        let baseDropZone = strip.getDropZoneProgram('items');
        let restrictedDropZone = Object.create(baseDropZone);
        restrictedDropZone.dropCondition = function (
            draggableComponent,
            fromDropzoneComponent,
            oldIndex,
            oldRole,
            toDropzoneComponent,
            newIndex,
            newRole
        ) {
            if (newIndex === 4) {
                return false;
            }

            return baseDropZone.dropCondition(
                draggableComponent,
                fromDropzoneComponent,
                oldIndex,
                oldRole,
                toDropzoneComponent,
                newIndex,
                newRole
            );
        };
        strip.setDropZoneProgram('items', restrictedDropZone);

        frame.addTo('bottom', strip);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '760px', height: '240px', bottomHeight: '78px'});

        await waitFor(function () {
            let source = document.getElementById('dnd2-strip-end-restricted-alpha');
            let target = document.getElementById('dnd2-strip-end-restricted-echo');
            return source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd2 horizontal strip reject end then reorder fixture'
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: 't10-real-dnd2-horizontal-strip-reject-end-then-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'horizontal-strip-reject-end/items',
            direction: 'horizontal',
            getElements() {
                let target = document.getElementById('dnd2-strip-end-restricted-echo');
                return {
                    source: document.getElementById('dnd2-strip-end-restricted-alpha'),
                    target: target,
                    forbiddenTarget: target,
                    allowedTarget: target
                };
            },
            getLabels() {
                return strip.getItems().map(function (item) {
                    return item.getLabel();
                });
            },
            cleanup() {
                strip.clearItems();
            }
        });

        fixture.completeDrop = function () {
            return completeDnd2ForbiddenThenAllowedDrop(
                this,
                'horizontal',
                'DnD2 restricted horizontal strip end target element not found',
                {
                    forbiddenPlacement: 'after',
                    allowedPlacement: 'before'
                }
            );
        };

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDnd2HorizontalStripTransferFixture() {
        return createDnd2HorizontalStripTransferFixture({
            rootId: 't10-real-dnd2-horizontal-strip-transfer-root',
            type: 't10-real-dnd2-horizontal-strip-transfer',
            sourceItems: [
                {id: 'dnd2-transfer-source-alpha', label: 'Alpha'},
                {id: 'dnd2-transfer-source-bravo', label: 'Bravo'},
                {id: 'dnd2-transfer-source-charlie', label: 'Charlie'},
                {id: 'dnd2-transfer-source-delta', label: 'Delta'},
                {id: 'dnd2-transfer-source-echo', label: 'Echo'}
            ],
            targetItems: [
                {id: 'dnd2-transfer-target-alpha', label: 'Target Alpha'},
                {id: 'dnd2-transfer-target-bravo', label: 'Target Bravo'}
            ],
            sourceId: 'dnd2-transfer-source-echo',
            targetName: 'horizontal-strip-transfer/items',
            resolveTargetElement() {
                return document.getElementById('dnd2-transfer-target-alpha');
            },
            waitLabel: 'real dnd2 horizontal strip transfer fixture'
        });
    }

    async function t10RealDnd2HorizontalStripEmptyTransferFixture() {
        return createDnd2HorizontalStripTransferFixture({
            rootId: 't10-real-dnd2-horizontal-strip-empty-transfer-root',
            type: 't10-real-dnd2-horizontal-strip-empty-transfer',
            sourceItems: [
                {id: 'dnd2-empty-transfer-source-alpha', label: 'Alpha'},
                {id: 'dnd2-empty-transfer-source-bravo', label: 'Bravo'},
                {id: 'dnd2-empty-transfer-source-charlie', label: 'Charlie'},
                {id: 'dnd2-empty-transfer-source-delta', label: 'Delta'},
                {id: 'dnd2-empty-transfer-source-echo', label: 'Echo'}
            ],
            targetItems: [],
            sourceId: 'dnd2-empty-transfer-source-echo',
            targetName: 'horizontal-strip-empty-transfer/items',
            resolveTargetElement(targetStrip) {
                return targetStrip.getRoleTarget('items');
            },
            waitLabel: 'real dnd2 horizontal strip empty transfer fixture'
        });
    }

    async function t10RealDnd2TabReorderFixture() {
        let yoomount = await getYoomount();
        let host = await createStandaloneFrameRoot(yoomount, 't10-real-dnd2-tab-reorder-root');
        let frame = host.frame;
        let root = host.root;
        let tabbedPane = new yoomount.components.TabbedPane();

        tabbedPane.setSender({
            sendMessage() {
                return true;
            }
        });

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);
        styleDnd2Frame(frame, {width: '760px', height: '260px'});

        addSmokeTab(tabbedPane, null, {title: 'Tab 1'});
        addSmokeTab(tabbedPane, null, {title: 'Tab 2'});
        let third = addSmokeTab(tabbedPane, null, {title: 'Tab 3'});
        selectSmokeTabById(tabbedPane, third.tabId);

        await waitFor(function () {
            let tabs = getSmokeTabs(tabbedPane);
            let source = tabs[2] ? document.getElementById(tabs[2].getId()) : null;
            let target = tabs[0] ? document.getElementById(tabs[0].getId()) : null;
            return tabs.length === 3 &&
                source instanceof Element &&
                target instanceof Element &&
                source.getAttribute('draggable') === 'true';
        }, {
            timeoutMs: 4000,
            label: 'real dnd2 tab reorder fixture'
        });

        let engine = getDnd2Engine(frame);
        let fixture = createRealDnd2FixtureApi({
            type: 't10-real-dnd2-tab-reorder',
            frame: frame,
            root: root,
            engine: engine,
            targetName: 'tab-container/tabs',
            direction: 'horizontal',
            getElements() {
                let tabs = getSmokeTabs(tabbedPane);
                return {
                    source: tabs[2] ? document.getElementById(tabs[2].getId()) : null,
                    target: tabs[0] ? document.getElementById(tabs[0].getId()) : null
                };
            },
            getLabels() {
                return getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
                    return descriptor.label;
                });
            },
            cleanup() {
                clearTabbedPane(tabbedPane);
            }
        });

        return createDnd2FixtureReadyResponse(fixture, engine);
    }

    async function t10RealDragPaletteWorkspaceFixture() {
        let yoomount = await getYoomount();
        let rootId = 't10-real-drag-palette-workspace-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;

        root.style.position = 'fixed';
        root.style.left = '24px';
        root.style.top = '24px';
        root.style.width = 'calc(100vw - 48px)';
        root.style.height = '640px';
        root.style.padding = '24px';
        root.style.zIndex = '1000';
        root.style.background = '#f4f1e8';

        let slot = new yoomount.components.Slot();
        slot.setPluginName('ProbePalettePlugin');
        slot.setLabel('Probe Palette Item');
        slot.setIcon('<svg viewBox="0 0 16 16"><rect width="16" height="16" fill=\"#ffffff\"/></svg>');

        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});
        tabbedPane.setSender({
            sendMessage(envelope) {
                let body = envelope && envelope.body ? envelope.body : {};
                let meta = body.meta || {};

                if (body.name === getWorkspaceIntentNames(yoomount).OPEN_CONTEXT) {
                    openSmokeWorkspaceContext(tabbedPane, meta);
                    return true;
                }

                return false;
            }
        });

        frame.addTo('left', slot);
        frame.addTo('center', tabbedPane);
        frame.setVisible(true);

        await waitFor(function () {
            let frameElement = document.getElementById(frame.getId());
            let source = document.getElementById(slot.getId());
            let target = document.querySelector('#' + tabbedPane.getId() + ' ' + tabbedPane.getSelectorOfEditorSpace());
            return frameElement && source && target;
        }, {
            timeoutMs: 4000,
            label: 'real drag palette workspace fixture'
        });

        let frameElement = document.getElementById(frame.getId());
        let editorSpaceElement = frameElement.querySelector(frame.getSpaceSelector());
        let tabbedPaneElement = document.getElementById(tabbedPane.getId());
        let paneContainerElement = tabbedPaneElement
            ? tabbedPaneElement.querySelector(tabbedPane.getSelectorOfEditorSpace())
            : null;
        frameElement.style.height = '100%';
        frameElement.style.width = '100%';
        root.style.overflow = 'hidden';
        if (editorSpaceElement != null) {
            editorSpaceElement.style.height = '360px';
        }
        if (tabbedPaneElement != null) {
            tabbedPaneElement.style.position = 'fixed';
            tabbedPaneElement.style.left = '48px';
            tabbedPaneElement.style.top = '160px';
            tabbedPaneElement.style.width = '1392px';
            tabbedPaneElement.style.height = '360px';
        }
        if (paneContainerElement != null) {
            paneContainerElement.style.height = '320px';
        }

        await sleep(50);

        let getElements = function () {
            return {
                source: document.getElementById(slot.getId()),
                target: document.querySelector('#' + tabbedPane.getId() + ' ' + tabbedPane.getSelectorOfEditorSpace())
            };
        };

        window.__CH_REAL_DRAG_FIXTURE__ = {
            ready: true,
            type: 't10-real-drag-palette-workspace',
            getGeometry() {
                let elements = getElements();
                return {
                    sourceId: slot.getId(),
                    targetSelector: '#' + tabbedPane.getId() + ' ' + tabbedPane.getSelectorOfEditorSpace(),
                    source: getRectSnapshot(elements.source),
                    target: getRectSnapshot(elements.target)
                };
            },
            getReport() {
                let elements = getElements();
                let descriptors = getSmokeTabDescriptors(tabbedPane);
                let openedDescriptor = descriptors[descriptors.length - 1] || null;
                let openedContext = openedDescriptor
                    ? tabbedPane.getWorkspaceRuntime().getContext(openedDescriptor.contextId)
                    : null;

                return {
                    tabCount: descriptors.length,
                    labels: descriptors.map(function (descriptor) {
                        return descriptor.label;
                    }),
                    openedLabel: openedDescriptor ? openedDescriptor.label : null,
                    openedResourceRef: openedContext ? openedContext.resourceRef : null,
                    body: readDndBodyState(),
                    overlay: readDndOverlay(),
                    source: getRectSnapshot(elements.source),
                    target: getRectSnapshot(elements.target)
                };
            },
            completeDrop() {
                let elements = getElements();
                let target = elements.target;
                if (target == null) {
                    throw new Error('Real drag target element not found');
                }

                let targetRect = getRectSnapshot(target);
                let dataTransfer = {
                    effectAllowed: 'copy',
                    dropEffect: 'copy',
                    types: ['text/plain'],
                    setData() {
                        return true;
                    },
                    getData() {
                        return '';
                    }
                };

                dispatchDrag(target, 'dragenter', dataTransfer, {
                    clientX: targetRect.centerX,
                    clientY: targetRect.centerY
                });
                dispatchDrag(target, 'dragover', dataTransfer, {
                    clientX: targetRect.centerX,
                    clientY: targetRect.centerY
                });

                let hover = this.getReport();

                dispatchDrag(target, 'drop', dataTransfer, {
                    clientX: targetRect.centerX,
                    clientY: targetRect.centerY
                });

                return {
                    hover: hover,
                    afterDrop: this.getReport()
                };
            },
            cleanup() {
                clearTabbedPane(tabbedPane);
                frame.setVisible(false);
                root.remove();
                delete window.__CH_REAL_DRAG_FIXTURE__;
                return true;
            }
        };

        let geometry = window.__CH_REAL_DRAG_FIXTURE__.getGeometry();
        return {
            ready: true,
            sourceId: geometry.sourceId,
            targetSelector: geometry.targetSelector,
            source: geometry.source,
            target: geometry.target,
            ok: geometry.source != null && geometry.target != null
        };
    }

    async function t10RealDragRejectFixture() {
        let yoomount = await getYoomount();
        let rootId = 't10-real-drag-reject-root';
        let existingRoot = document.getElementById(rootId);
        if (existingRoot) {
            existingRoot.remove();
        }

        let root = document.createElement('div');
        root.id = rootId;
        root.style.position = 'fixed';
        root.style.left = '24px';
        root.style.top = '24px';
        root.style.width = '720px';
        root.style.height = '260px';
        root.style.padding = '24px';
        root.style.zIndex = '1000';
        root.style.background = '#f4f1e8';
        root.style.display = 'flex';
        root.style.alignItems = 'center';
        root.style.gap = '24px';
        document.body.append(root);

        let source = document.createElement('div');
        let target = document.createElement('div');
        source.id = rootId + '-source';
        target.id = rootId + '-target';
        source.textContent = 'Reject Source';
        target.textContent = 'Reject Target';
        source.style.width = '220px';
        source.style.height = '72px';
        source.style.display = 'flex';
        source.style.alignItems = 'center';
        source.style.justifyContent = 'center';
        source.style.background = '#111111';
        source.style.color = '#ffffff';
        source.style.userSelect = 'none';
        target.style.width = '320px';
        target.style.height = '120px';
        target.style.display = 'flex';
        target.style.alignItems = 'center';
        target.style.justifyContent = 'center';
        target.style.border = '2px dashed #333333';
        target.style.background = '#f8f6ef';
        target.style.userSelect = 'none';
        root.append(source, target);

        let service = new yoomount.dnd.DnDRuntime();
        let bridge = new yoomount.dnd.DnDDomBridge(service);
        let dropCalls = 0;

        bridge.attachSource(source, {
            id: 'real-drag-reject-source',
            type: yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT,
            allowedEffects: [yoomount.dnd.DND_EFFECTS.COPY],
            createPayload() {
                return {
                    type: yoomount.dnd.DND_CONTENT_TYPES.PLUGIN_SLOT,
                    data: {
                        label: 'Reject Source'
                    }
                };
            }
        });

        bridge.attachTarget(target, {
            id: 'real-drag-reject-target',
            accept() {
                return {
                    accepted: false,
                    reason: 'blocked-target'
                };
            },
            drop() {
                dropCalls += 1;
                return {
                    inserted: false
                };
            }
        });

        let getElements = function () {
            return {
                source: document.getElementById(source.id),
                target: document.getElementById(target.id)
            };
        };

        window.__CH_REAL_DRAG_FIXTURE__ = {
            ready: true,
            type: 't10-real-drag-reject',
            getGeometry() {
                let elements = getElements();
                return {
                    sourceId: elements.source ? elements.source.id : null,
                    targetSelector: '#' + target.id,
                    source: getRectSnapshot(elements.source),
                    target: getRectSnapshot(elements.target)
                };
            },
            getReport() {
                let elements = getElements();
                return {
                    tabCount: 0,
                    body: readDndBodyState(),
                    overlay: readDndOverlay(),
                    targetReject: elements.target ? readDndTargetState(elements.target).reject : false,
                    targetAccept: elements.target ? readDndTargetState(elements.target).accept : false,
                    dropCalls: dropCalls,
                    lastCompletedSession: service.getLastCompletedSession(),
                    source: getRectSnapshot(elements.source),
                    target: getRectSnapshot(elements.target)
                };
            },
            completeDrop() {
                let elements = getElements();
                let targetElement = elements.target;
                if (targetElement == null) {
                    throw new Error('Real drag reject target element not found');
                }

                let targetRect = getRectSnapshot(targetElement);
                let dataTransfer = {
                    effectAllowed: 'copy',
                    dropEffect: 'none',
                    types: ['text/plain'],
                    setData() {
                        return true;
                    },
                    getData() {
                        return '';
                    }
                };

                dispatchDrag(targetElement, 'dragenter', dataTransfer, {
                    clientX: targetRect.centerX,
                    clientY: targetRect.centerY
                });
                dispatchDrag(targetElement, 'dragover', dataTransfer, {
                    clientX: targetRect.centerX,
                    clientY: targetRect.centerY
                });

                return {
                    hover: this.getReport()
                };
            },
            finalizeReject() {
                let elements = getElements();
                if (elements.source != null) {
                    dispatchDrag(elements.source, 'dragend', {
                        effectAllowed: 'copy',
                        dropEffect: 'none'
                    }, {
                        clientX: 0,
                        clientY: 0
                    });
                }
                return this.getReport();
            },
            cleanup() {
                bridge.detachSource(source);
                bridge.detachTarget(target);
                root.remove();
                delete window.__CH_REAL_DRAG_FIXTURE__;
                return true;
            }
        };

        let geometry = window.__CH_REAL_DRAG_FIXTURE__.getGeometry();
        return {
            ready: true,
            sourceId: geometry.sourceId,
            targetSelector: geometry.targetSelector,
            source: geometry.source,
            target: geometry.target,
            ok: geometry.source != null && geometry.target != null
        };
    }

    async function createRealDragTabReorderFixture(yoomount, {
        rootId,
        type,
        targetSelector,
        targetSelectorLabel,
        targetPointResolver = null
    }) {
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        tabbedPane.setSender({
            sendMessage() {
                return true;
            }
        });

        root.style.position = 'fixed';
        root.style.left = '24px';
        root.style.top = '24px';
        root.style.width = '720px';
        root.style.height = '240px';
        root.style.padding = '24px';
        root.style.zIndex = '1000';
        root.style.background = '#f4f1e8';

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);

        addSmokeTab(tabbedPane, null, {title: 'Tab 1'});
        addSmokeTab(tabbedPane, null, {title: 'Tab 2'});
        let thirdId = addSmokeTab(tabbedPane, null, {title: 'Tab 3'}).tabId;

        await waitFor(function () {
            return getSmokeTabs(tabbedPane).length === 3;
        }, {
            timeoutMs: 4000,
            label: 'real drag tab reorder fixture'
        });

        let getElements = function () {
            let tabs = getSmokeTabs(tabbedPane);
            let firstTab = tabs[0];
            let thirdTab = tabs[2];

            return {
                source: thirdTab ? document.getElementById(thirdTab.getId()) : null,
                target: firstTab ? document.querySelector('#' + firstTab.getId() + ' ' + targetSelector) : null
            };
        };

        window.__CH_REAL_DRAG_FIXTURE__ = {
            ready: true,
            type: type,
            getGeometry() {
                let elements = getElements();
                let targetRect = getRectSnapshot(elements.target);
                return {
                    sourceId: elements.source ? elements.source.id : null,
                    targetSelector: targetSelectorLabel,
                    source: getRectSnapshot(elements.source),
                    target: targetRect,
                    targetPoint: targetPointResolver != null && targetRect != null
                        ? targetPointResolver(targetRect)
                        : targetRect
                };
            },
            getReport() {
                let elements = getElements();
                let descriptors = getSmokeTabDescriptors(tabbedPane);
                let activeDescriptor = descriptors.find(function (descriptor) {
                    return descriptor.active;
                });

                return {
                    tabCount: descriptors.length,
                    labels: descriptors.map(function (descriptor) {
                        return descriptor.label;
                    }),
                    activeLabel: activeDescriptor ? activeDescriptor.label : null,
                    activeContextId: getActiveSmokeContextId(tabbedPane),
                    body: readDndBodyState(),
                    overlay: readDndOverlay(),
                    source: getRectSnapshot(elements.source),
                    target: getRectSnapshot(elements.target)
                };
            },
            completeDrop() {
                let elements = getElements();
                let target = elements.target;
                if (target == null) {
                    throw new Error('Real drag tab reorder target element not found');
                }

                let targetRect = getRectSnapshot(target);
                let targetPoint = targetPointResolver != null
                    ? targetPointResolver(targetRect)
                    : targetRect;
                let dataTransfer = {
                    effectAllowed: 'move',
                    dropEffect: 'move',
                    types: ['text/plain'],
                    setData() {
                        return true;
                    },
                    getData() {
                        return '';
                    }
                };

                dispatchDrag(target, 'dragenter', dataTransfer, {
                    clientX: targetPoint.centerX,
                    clientY: targetPoint.centerY
                });
                dispatchDrag(target, 'dragover', dataTransfer, {
                    clientX: targetPoint.centerX,
                    clientY: targetPoint.centerY
                });

                let hover = this.getReport();

                dispatchDrag(target, 'drop', dataTransfer, {
                    clientX: targetPoint.centerX,
                    clientY: targetPoint.centerY
                });

                return {
                    hover: hover,
                    afterDrop: this.getReport()
                };
            },
            cleanup() {
                frame.setVisible(false);
                root.remove();
                delete window.__CH_REAL_DRAG_FIXTURE__;
                return true;
            }
        };

        let geometry = window.__CH_REAL_DRAG_FIXTURE__.getGeometry();
        return {
            ready: true,
            sourceId: geometry.sourceId,
            targetSelector: geometry.targetSelector,
            source: geometry.source,
            target: geometry.target,
            targetPoint: geometry.targetPoint,
            expectedActiveContextId: thirdId,
            ok: geometry.source != null && geometry.target != null
        };
    }

    async function t10RealDragTabReorderFixture() {
        let yoomount = await getYoomount();
        return createRealDragTabReorderFixture(yoomount, {
            rootId: 't10-real-drag-tab-reorder-root',
            type: 't10-real-drag-tab-reorder',
            targetSelector: '.cmln-tab-text',
            targetSelectorLabel: '.cmln-tab-text'
        });
    }

    async function t10RealDragTabReorderHitAreaFixture() {
        let yoomount = await getYoomount();
        return createRealDragTabReorderFixture(yoomount, {
            rootId: 't10-real-drag-tab-reorder-hit-area-root',
            type: 't10-real-drag-tab-reorder-hit-area',
            targetSelector: '.cmln-tab-content',
            targetSelectorLabel: '.cmln-tab-content[right-gap]',
            targetPointResolver(targetRect) {
                return {
                    centerX: targetRect.right - 14,
                    centerY: targetRect.centerY
                };
            }
        });
    }

    async function t9SnapshotHistory() {
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        disableBuiltinDemoEditors(tabbedPane);

        let contextA = openSmokeWorkspaceContext(tabbedPane, {title: 'A'});
        tabbedPane.captureWorkspaceSnapshot({step: 'A1'}, 'A1');
        tabbedPane.captureWorkspaceSnapshot({step: 'A2'}, 'A2');
        let undoA = tabbedPane.undoWorkspaceSnapshot();
        tabbedPane.captureWorkspaceSnapshot({step: 'A3'}, 'A3');

        let contextB = openSmokeWorkspaceContext(tabbedPane, {title: 'B'});
        tabbedPane.captureWorkspaceSnapshot({step: 'B1'}, 'B1');
        tabbedPane.captureWorkspaceSnapshot({step: 'B2'}, 'B2');
        let undoB = tabbedPane.undoWorkspaceSnapshot();
        let redoB = tabbedPane.redoWorkspaceSnapshot();

        selectSmokeWorkspaceContext(tabbedPane, contextA);
        let currentA = tabbedPane.getCurrentWorkspaceSnapshot();

        selectSmokeWorkspaceContext(tabbedPane, contextB);
        closeSmokeWorkspaceContext(tabbedPane, contextB);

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
        let yoomount = await getYoomount();
        let tabbedPane = new yoomount.components.TabbedPane();

        let firstId = addSmokeTab(tabbedPane, null, {title: 'A'}).tabId;
        addSmokeTab(tabbedPane, null, {title: 'B'});
        let thirdId = addSmokeTab(tabbedPane, null, {title: 'C'}).tabId;

        let tabs = getSmokeTabs(tabbedPane);
        let firstTab = tabs.find(function (tab) {
            return tab.getId() === firstId;
        });
        let thirdTab = tabs.find(function (tab) {
            return tab.getId() === thirdId;
        });

        let service = new yoomount.dnd.DnDRuntime();
        service.registerSource(thirdTab);
        service.registerTarget(firstTab);
        service.registerTarget(thirdTab);

        service.startSession({sourceId: thirdTab.getDnDSourceSpec().id});
        let rejectSelf = service.enterTarget(thirdTab.getDnDTargetSpec().id);
        service.cancelSession('self-check');

        service.startSession({sourceId: thirdTab.getDnDSourceSpec().id});
        let accepted = service.enterTarget(firstTab.getDnDTargetSpec().id);
        let dropped = service.drop(firstTab.getDnDTargetSpec().id);

        let labels = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = getActiveSmokeContextId(tabbedPane);
        let activeDescriptor = getSmokeTabDescriptors(tabbedPane).find(function (descriptor) {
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
            report.effect === yoomount.dnd.DND_EFFECTS.MOVE &&
            report.moved === true &&
            report.labels.length === 3 &&
            report.labels[0] === 'C' &&
            report.labels[1] === 'A' &&
            report.labels[2] === 'B' &&
            report.activeContextId === thirdId &&
            report.activeLabel === 'C';

        return report;
    }

    async function t10TabReorderDescendantHitArea() {
        let yoomount = await getYoomount();
        let rootId = 't10-tab-reorder-descendant-hit-area-root';
        let host = await createStandaloneFrameRoot(yoomount, rootId);
        let frame = host.frame;
        let root = host.root;
        let tabbedPane = new yoomount.components.TabbedPane({installLegacyRuntime: true});

        tabbedPane.setSender({
            sendMessage() {
                return true;
            }
        });

        root.style.position = 'fixed';
        root.style.left = '24px';
        root.style.top = '24px';
        root.style.width = '720px';
        root.style.height = '240px';
        root.style.padding = '24px';
        root.style.background = '#f4f1e8';
        root.style.zIndex = '1000';

        frame.addTo('center', tabbedPane);
        frame.setVisible(true);
        addSmokeTab(tabbedPane, null, {title: 'Tab 1'});
        addSmokeTab(tabbedPane, null, {title: 'Tab 2'});
        let thirdId = addSmokeTab(tabbedPane, null, {title: 'Tab 3'}).tabId;

        await waitFor(function () {
            return getSmokeTabs(tabbedPane).length === 3;
        }, {
            timeoutMs: 2000,
            label: 'tab reorder descendant fixture tabs'
        });

        let tabs = getSmokeTabs(tabbedPane);
        let firstTab = tabs[0];
        let thirdTab = tabs[2];
        let firstText = document.querySelector('#' + firstTab.getId() + ' .cmln-tab-text');
        let thirdElement = document.getElementById(thirdTab.getId());

        if (!(firstText instanceof Element) || !(thirdElement instanceof Element)) {
            throw new Error('Tab reorder descendant elements not found');
        }

        let dataTransfer = {
            effectAllowed: 'move',
            dropEffect: 'move',
            setData() {
                return true;
            },
            getData() {
                return '';
            }
        };

        dispatchDrag(thirdElement, 'dragstart', dataTransfer, {
            clientX: 12,
            clientY: 12
        });
        dispatchDrag(firstText, 'dragenter', dataTransfer, {
            clientX: 18,
            clientY: 8
        });
        dispatchDrag(firstText, 'dragover', dataTransfer, {
            clientX: 18,
            clientY: 8
        });

        let beforeDropBody = readDndBodyState();
        let beforeDropOverlay = readDndOverlay();

        dispatchDrag(firstText, 'drop', dataTransfer, {
            clientX: 18,
            clientY: 8
        });
        dispatchDrag(thirdElement, 'dragend', dataTransfer, {
            clientX: 12,
            clientY: 12
        });

        let labels = getSmokeTabDescriptors(tabbedPane).map(function (descriptor) {
            return descriptor.label;
        });
        let activeContextId = getActiveSmokeContextId(tabbedPane);
        let report = {
            beforeDropBody: beforeDropBody,
            beforeDropOverlay: beforeDropOverlay,
            labels: labels,
            activeContextId: activeContextId,
            ok: false
        };

        report.ok =
            report.beforeDropBody.accept === true &&
            report.beforeDropBody.effect === yoomount.dnd.DND_EFFECTS.MOVE &&
            typeof report.beforeDropBody.target === 'string' &&
            report.beforeDropOverlay.accept === true &&
            report.beforeDropOverlay.effectValue === yoomount.dnd.DND_EFFECTS.MOVE &&
            report.beforeDropOverlay.sourceText === 'Tab: Tab 3' &&
            report.beforeDropOverlay.targetText === 'Insert before: Tab 1' &&
            report.beforeDropOverlay.effectText === 'Move' &&
            report.labels.length === 3 &&
            report.labels[0] === 'Tab 3' &&
            report.labels[1] === 'Tab 1' &&
            report.labels[2] === 'Tab 2' &&
            report.activeContextId === thirdId;

        frame.setVisible(false);
        root.remove();
        return report;
    }

    let scenarios = {
        't11-public-api': t11PublicApi,
        't12-plan-request-builder': t12PlanRequestBuilder,
        't12-planning-plugin-local': t12PlanningPluginLocal,
        't12-planning-plugin-remote': t12PlanningPluginRemote,
        't12-planning-plugin-fetch-remote': t12PlanningPluginFetchRemote,
        't12-planning-plugin-worker-remote': t12PlanningPluginWorkerRemote,
        't13-document-sessions': t13DocumentSessions,
        't13-active-document-router': t13ActiveDocumentRouter,
        't13-editor-command-runtime': t13EditorCommandRuntime,
        't13-editor-event-log-runtime': t13EditorEventLogRuntime,
        't13-editor-undo-runtime': t13EditorUndoRuntime,
        't13-task-runtime': t13TaskRuntime,
        't13-contribution-registry': t13ContributionRegistry,
        't12-plan-execution': t12PlanExecution,
        't5-platform-bootstrap': t5PlatformBootstrap,
        't7-loader-error': t7LoaderError,
        't7-loader-script-error': t7LoaderScriptError,
        't7-dom-module-update': t7DomModuleUpdate,
        't4-workspace-runtime': t4WorkspaceRuntime,
        't4-tabbedpane-core-api': t4TabbedPaneCoreApi,
        't4-tabbedpane-intent-api': t4TabbedPaneIntentApi,
        't4-editor-host-runtime': t4EditorHostRuntime,
        't4-editor-view-bus': t4EditorViewBus,
        't4-demo-editor-workflow': t4DemoEditorWorkflow,
        't4-palette-resource-workflow': t4PaletteResourceWorkflow,
        't4-json-menu-resource-workflow': t4JsonMenuResourceWorkflow,
        't10-palette-workspace': t10PaletteWorkspace,
        't10-real-drag-palette-workspace-fixture': t10RealDragPaletteWorkspaceFixture,
        't10-real-drag-reject-fixture': t10RealDragRejectFixture,
        't10-real-drag-tab-reorder-fixture': t10RealDragTabReorderFixture,
        't10-real-drag-tab-reorder-hit-area-fixture': t10RealDragTabReorderHitAreaFixture,
        't10-real-dnd2-palettes-reorder-fixture': t10RealDnd2PalettesReorderFixture,
        't10-real-dnd2-palettes-reject-then-reorder-fixture': t10RealDnd2PalettesRejectThenReorderFixture,
        't10-real-dnd2-palettes-reject-end-then-reorder-fixture': t10RealDnd2PalettesRejectEndThenReorderFixture,
        't10-real-dnd2-horizontal-strip-reorder-fixture': t10RealDnd2HorizontalStripReorderFixture,
        't10-real-dnd2-horizontal-strip-reject-then-reorder-fixture': t10RealDnd2HorizontalStripRejectThenReorderFixture,
        't10-real-dnd2-horizontal-strip-reject-end-then-reorder-fixture': t10RealDnd2HorizontalStripRejectEndThenReorderFixture,
        't10-real-dnd2-horizontal-strip-transfer-fixture': t10RealDnd2HorizontalStripTransferFixture,
        't10-real-dnd2-horizontal-strip-empty-transfer-fixture': t10RealDnd2HorizontalStripEmptyTransferFixture,
        't10-real-dnd2-tab-reorder-fixture': t10RealDnd2TabReorderFixture,
        't8-container-slot-schema': t8ContainerSlotSchema,
        't8-generic-slot-overrides': t8GenericSlotOverrides,
        't8-plain-host-slot-policy': t8PlainHostSlotPolicy,
        't6-tab-list-popup': t6TabListPopup,
        't6-menu-bar-hover-blur': t6MenuBarHoverBlur,
        't6-menu-nested-popup-chain': t6MenuNestedPopupChain,
        't6-menu-runtime-mutations': t6MenuRuntimeMutations,
        't9-bus-classifier': t9BusClassifier,
        't9-workspace-session-macro': t9WorkspaceSessionMacro,
        't9-workspace-close-active-alias': t9WorkspaceCloseActiveAlias,
        't9-workspace-direct-close-alias': t9WorkspaceDirectCloseAlias,
        't9-snapshot-history': t9SnapshotHistory,
    };

    let suites = {
        core: [
            't11-public-api',
            't5-platform-bootstrap',
            't7-loader-error',
            't7-loader-script-error',
            't7-dom-module-update',
            't4-tabbedpane-core-api',
            't4-tabbedpane-intent-api',
            't8-container-slot-schema',
            't8-generic-slot-overrides',
            't8-plain-host-slot-policy',
            't9-bus-classifier'
        ],
        'ui-regression': [
            't6-tab-list-popup',
            't6-menu-bar-hover-blur',
            't6-menu-nested-popup-chain',
            't6-menu-runtime-mutations'
        ]
    };

    suites.full = suites.core
        .concat(suites['ui-regression']);

    window.__CH_SMOKE_SCENARIOS__ = scenarios;
    window.__CH_SMOKE_SUITES__ = suites;
    window.__CH_SMOKE_DEFAULT_SUITE__ = suites.full.slice();
})();
