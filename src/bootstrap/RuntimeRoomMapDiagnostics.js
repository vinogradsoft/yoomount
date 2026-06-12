import {createPluginRuntimeDebugApi} from "./PluginRuntimeDebugApi";
import {UNSCOPED_ROUTE_KEY} from "../bus/RoomPath";
import {
    isFanOutMessage,
    isOwnerRoutedMessage
} from "../bus/MessageRoutingPolicy";
import {createDndTemplateDiagnostics} from "../dnd2/DnDTemplateDiagnostics";

function resolveRuntime(getRuntime = null) {
    if (typeof getRuntime !== "function") {
        return null;
    }

    let runtime = getRuntime();
    return runtime != null && typeof runtime === "object" ? runtime : null;
}

function resolveRuntimeBus(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);
    return runtime != null && runtime.bus != null ? runtime.bus : null;
}

function resolveRuntimeFrame(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);
    return runtime != null && runtime.frame != null ? runtime.frame : null;
}

function resolveRouteTableDiagnostics(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    let router = bus != null && typeof bus.getMessageRouter === "function"
        ? bus.getMessageRouter()
        : null;
    return router != null && typeof router.getRouteTableDiagnostics === "function"
        ? router.getRouteTableDiagnostics()
        : null;
}

function resolveDiagnosticSummaryNumber(summary = null, key) {
    let value = summary != null && typeof summary === "object" ? summary[key] : null;
    return Number.isFinite(value) ? value : 0;
}

function resolveNonEmptyString(value = null) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function resolveRoomKey(room = null) {
    let resolvedRoom = resolveNonEmptyString(room);
    return resolvedRoom != null ? resolvedRoom : UNSCOPED_ROUTE_KEY;
}

function createRoomMapBucket(room = null) {
    let roomKey = resolveRoomKey(room);
    return {
        room: roomKey === UNSCOPED_ROUTE_KEY ? null : roomKey,
        roomKey: roomKey,
        componentCount: 0,
        pluginCount: 0,
        deferredCount: 0,
        routeCount: 0,
        subscriptionRouteCount: 0,
        subscriberCount: 0,
        broadSubscriptionCount: 0,
        transportAcceptCount: 0,
        transportPublishCount: 0,
        transportSubscribeCount: 0,
        ownerPublishCount: 0,
        fanOutPublishCount: 0,
        components: [],
        plugins: [],
        deferred: [],
        transportDeclarations: [],
        routes: [],
        subscriptions: []
    };
}

function getRoomMapBucket(buckets, room = null) {
    let roomKey = resolveRoomKey(room);
    if (!buckets.has(roomKey)) {
        buckets.set(roomKey, createRoomMapBucket(room));
    }
    return buckets.get(roomKey);
}

function compareRoomMapBuckets(left, right) {
    if (left.roomKey === UNSCOPED_ROUTE_KEY && right.roomKey !== UNSCOPED_ROUTE_KEY) {
        return 1;
    }
    if (right.roomKey === UNSCOPED_ROUTE_KEY && left.roomKey !== UNSCOPED_ROUTE_KEY) {
        return -1;
    }
    return left.roomKey.localeCompare(right.roomKey);
}

function resolveComponentMethodValue(component, methodName) {
    return component != null && typeof component[methodName] === "function"
        ? component[methodName]()
        : null;
}

function resolveComponentConstructorName(component) {
    return component != null
        && component.constructor != null
        && typeof component.constructor.name === "string"
        && component.constructor.name.length > 0
        ? component.constructor.name
        : null;
}

function resolveComponentRoleIndex(parent, child, role = null, fallbackIndex = 0) {
    if (parent != null
        && typeof parent.getChildIndexInRole === "function"
        && typeof role === "string"
        && role.length > 0) {
        let index = parent.getChildIndexInRole(child, role);
        if (Number.isInteger(index) && index >= 0) {
            return index;
        }
    }
    return Number.isInteger(fallbackIndex) && fallbackIndex >= 0 ? fallbackIndex : 0;
}

function resolveComponentChildren(component = null) {
    if (component != null && typeof component.getChildComponents === "function") {
        let children = component.getChildComponents();
        return Array.isArray(children) ? children : [];
    }
    return [];
}

function resolveComponentDndCapabilities(component = null) {
    if (component == null || typeof component.getDndCapabilityDeclarations !== "function") {
        return [];
    }

    let capabilities = component.getDndCapabilityDeclarations();
    return Array.isArray(capabilities) ? capabilities : [];
}

function shouldIncludeDndTemplateDiagnostics(diagnostics = null) {
    let summary = diagnostics != null && diagnostics.summary != null
        ? diagnostics.summary
        : null;
    let draggable = diagnostics != null && diagnostics.draggable != null
        ? diagnostics.draggable
        : null;
    if (summary == null) {
        return false;
    }

    return summary.draggableMarkerCount > 0
        || summary.dropzoneMarkerCount > 0
        || summary.dropzoneProgramCount > 0
        || (draggable != null && draggable.programName != null);
}

function createComponentRoomMapEntry(component, {
    path,
    role = null,
    index = 0,
    parentPath = null
} = {}) {
    let pluginId = resolveNonEmptyString(resolveComponentMethodValue(component, "getRuntimePluginId"));
    let instanceId = resolveNonEmptyString(resolveComponentMethodValue(component, "getRuntimeInstanceId"));
    let room = resolveNonEmptyString(resolveComponentMethodValue(component, "getRuntimeRoom"));
    let target = pluginId != null || instanceId != null
        ? {
            pluginId: pluginId,
            instanceId: instanceId
        }
        : null;

    let entry = {
        path: path,
        parentPath: parentPath,
        role: resolveNonEmptyString(role),
        index: Number.isInteger(index) ? index : 0,
        component: resolveComponentConstructorName(component),
        name: resolveNonEmptyString(resolveComponentMethodValue(component, "getName")),
        configName: resolveNonEmptyString(resolveComponentMethodValue(component, "getComponentConfigName")),
        pluginId: pluginId,
        instanceId: instanceId,
        runtimeTarget: target,
        room: room,
        roomKey: resolveRoomKey(room),
        visible: component != null && typeof component.isVisible === "function"
            ? component.isVisible() === true
            : null
    };
    let dnd = resolveComponentDndCapabilities(component);
    if (dnd.length > 0) {
        entry.dnd = dnd;
    }
    let dndTemplate = createDndTemplateDiagnostics(component);
    if (shouldIncludeDndTemplateDiagnostics(dndTemplate)) {
        entry.dndTemplate = dndTemplate;
    }
    return entry;
}

function collectComponentRoomMapEntries(root = null) {
    if (root == null || typeof root !== "object") {
        return [];
    }

    let entries = [];
    let seen = new Set();

    function walk(component, context = {}) {
        if (component == null || typeof component !== "object" || seen.has(component)) {
            return;
        }
        seen.add(component);

        let entry = createComponentRoomMapEntry(component, context);
        entries.push(entry);

        let children = resolveComponentChildren(component);
        for (let i = 0; i < children.length; i++) {
            let child = children[i];
            let role = resolveComponentMethodValue(child, "getRole");
            let roleIndex = resolveComponentRoleIndex(component, child, role, i);
            let roleSegment = resolveNonEmptyString(role) || "default";
            walk(child, {
                path: entry.path + "/" + roleSegment + "[" + roleIndex + "]",
                parentPath: entry.path,
                role: role,
                index: roleIndex
            });
        }
    }

    walk(root, {
        path: "frame",
        parentPath: null,
        role: resolveComponentMethodValue(root, "getRole"),
        index: 0
    });

    return entries;
}

function createPluginRoomMapEntry(descriptor = null) {
    let room = descriptor != null ? resolveNonEmptyString(descriptor.room) : null;
    return {
        pluginId: descriptor != null ? resolveNonEmptyString(descriptor.pluginId) : null,
        instanceId: descriptor != null ? resolveNonEmptyString(descriptor.instanceId) : null,
        room: room,
        roomKey: resolveRoomKey(room),
        pluginType: descriptor != null ? resolveNonEmptyString(descriptor.pluginType) : null,
        runtimeState: descriptor != null ? resolveNonEmptyString(descriptor.runtimeState) : null,
        ready: descriptor != null && typeof descriptor.ready === "boolean" ? descriptor.ready : null,
        lifecycle: descriptor != null && descriptor.lifecycle != null ? descriptor.lifecycle : null,
        transport: descriptor != null && descriptor.transport != null ? descriptor.transport : null,
        transportDescriptors: descriptor != null && descriptor.transportDescriptors != null
            ? descriptor.transportDescriptors
            : null,
        capabilities: Array.isArray(descriptor != null ? descriptor.capabilities : null)
            ? descriptor.capabilities
            : []
    };
}

function collectPluginRoomMapEntries(getRuntime = null) {
    let api = createPluginRuntimeDebugApi(getRuntime);
    let descriptors = api != null && typeof api.listPlugins === "function"
        ? api.listPlugins()
        : [];
    return Array.isArray(descriptors)
        ? descriptors.map((descriptor) => createPluginRoomMapEntry(descriptor)).filter(Boolean)
        : [];
}

function createDeferredRoomMapEntry(record = null) {
    let room = record != null ? resolveNonEmptyString(record.room) : null;
    return {
        pluginId: record != null ? resolveNonEmptyString(record.pluginId) : null,
        instanceId: record != null ? resolveNonEmptyString(record.instanceId) : null,
        room: room,
        roomKey: resolveRoomKey(room),
        definitionState: record != null ? resolveNonEmptyString(record.definitionState) : null,
        endpointState: record != null ? resolveNonEmptyString(record.endpointState) : null,
        activationState: record != null ? resolveNonEmptyString(record.activationState) : null,
        ready: record != null && typeof record.ready === "boolean" ? record.ready : null,
        activationTrigger: record != null ? resolveNonEmptyString(record.activationTrigger) : null,
        bufferedCount: resolveDiagnosticSummaryNumber(record, "bufferedCount"),
        droppedCount: resolveDiagnosticSummaryNumber(record, "droppedCount"),
        expiredCount: resolveDiagnosticSummaryNumber(record, "expiredCount"),
        overflowDroppedCount: resolveDiagnosticSummaryNumber(record, "overflowDroppedCount"),
        overflowRejectedCount: resolveDiagnosticSummaryNumber(record, "overflowRejectedCount"),
        rejectedCount: resolveDiagnosticSummaryNumber(record, "rejectedCount"),
        transportDescriptors: record != null && record.transportDescriptors != null
            ? record.transportDescriptors
            : null,
        deferredMessages: record != null && record.deferredMessages != null
            ? record.deferredMessages
            : null
    };
}

function collectDeferredRoomMapEntries(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    let inspector = bus != null && typeof bus.getDeferredEndpointInspector === "function"
        ? bus.getDeferredEndpointInspector()
        : null;
    let records = inspector != null && typeof inspector.list === "function"
        ? inspector.list()
        : [];
    return Array.isArray(records)
        ? records.map((record) => createDeferredRoomMapEntry(record)).filter(Boolean)
        : [];
}

function createRouteRoomMapEntry(route = null) {
    return {
        name: route != null ? resolveNonEmptyString(route.name) : null,
        family: route != null ? resolveNonEmptyString(route.family) : null,
        familyKey: route != null ? resolveNonEmptyString(route.familyKey) : null,
        room: route != null ? resolveNonEmptyString(route.room) : null,
        roomKey: resolveRoomKey(route != null ? route.room : null),
        routeType: route != null ? resolveNonEmptyString(route.routeType) : null,
        owner: route != null && route.owner != null ? route.owner : null,
        publisher: route != null && route.publisher != null ? route.publisher : null,
        publisherCount: resolveDiagnosticSummaryNumber(route, "publisherCount"),
        publishers: Array.isArray(route != null ? route.publishers : null) ? route.publishers : [],
        subscriptionRouteCount: resolveDiagnosticSummaryNumber(route, "subscriptionRouteCount"),
        subscriberCount: resolveDiagnosticSummaryNumber(route, "subscriberCount")
    };
}

function createSubscriptionRoomMapEntry(route = null, subscription = null) {
    let room = subscription != null
        ? resolveNonEmptyString(subscription.room)
        : null;
    return {
        name: subscription != null && resolveNonEmptyString(subscription.name) != null
            ? subscription.name
            : (route != null ? resolveNonEmptyString(route.name) : null),
        family: subscription != null && resolveNonEmptyString(subscription.family) != null
            ? subscription.family
            : (route != null ? resolveNonEmptyString(route.family) : null),
        familyKey: subscription != null && resolveNonEmptyString(subscription.familyKey) != null
            ? subscription.familyKey
            : (route != null ? resolveNonEmptyString(route.familyKey) : null),
        scope: subscription != null ? resolveNonEmptyString(subscription.scope) : null,
        room: room,
        roomKey: resolveRoomKey(room),
        routeRoom: route != null ? resolveNonEmptyString(route.room) : null,
        routeRoomKey: resolveRoomKey(route != null ? route.room : null),
        subscriberCount: resolveDiagnosticSummaryNumber(subscription, "subscriberCount"),
        subscribers: Array.isArray(subscription != null ? subscription.subscribers : null)
            ? subscription.subscribers
            : []
    };
}

function isBroadSubscription(subscription = null) {
    return subscription != null
        && (subscription.scope === "branch" || subscription.scope === "global");
}

function collectRouteRoomMapEntries(getRuntime = null) {
    let routeTable = resolveRouteTableDiagnostics(getRuntime);
    let routes = routeTable != null && Array.isArray(routeTable.routes)
        ? routeTable.routes
        : [];
    let result = {
        routes: [],
        subscriptions: [],
        routeTable: routeTable
    };

    for (let i = 0; i < routes.length; i++) {
        let route = routes[i];
        result.routes.push(createRouteRoomMapEntry(route));

        let subscriptions = Array.isArray(route != null ? route.subscriptions : null)
            ? route.subscriptions
            : [];
        for (let j = 0; j < subscriptions.length; j++) {
            result.subscriptions.push(createSubscriptionRoomMapEntry(route, subscriptions[j]));
        }
    }

    return result;
}

function countRoutesByType(routes = [], routeType) {
    return Array.isArray(routes)
        ? routes.filter((route) => route != null && route.routeType === routeType).length
        : 0;
}

function countSubscriptionsByScope(subscriptions = [], scope) {
    return Array.isArray(subscriptions)
        ? subscriptions.filter((subscription) => subscription != null && subscription.scope === scope).length
        : 0;
}

function resolveTransportSectionMap(entry = null, sectionName = "") {
    let transportDescriptors = entry != null && entry.transportDescriptors != null &&
        typeof entry.transportDescriptors === "object"
        ? entry.transportDescriptors
        : null;
    let descriptorSection = transportDescriptors != null &&
        transportDescriptors[sectionName] != null &&
        typeof transportDescriptors[sectionName] === "object"
        ? transportDescriptors[sectionName]
        : null;
    if (descriptorSection != null) {
        return descriptorSection;
    }

    let transport = entry != null && entry.transport != null && typeof entry.transport === "object"
        ? entry.transport
        : null;
    let names = transport != null && Array.isArray(transport[sectionName])
        ? transport[sectionName]
        : [];
    let result = {};
    for (let i = 0; i < names.length; i++) {
        let name = resolveNonEmptyString(names[i]);
        if (name != null) {
            result[name] = {};
        }
    }
    return result;
}

function createTransportDeclarationEntries(entry = null, sourceType = null) {
    let result = [];
    let sections = ["accept", "publish", "subscribe"];
    for (let s = 0; s < sections.length; s++) {
        let sectionName = sections[s];
        let section = resolveTransportSectionMap(entry, sectionName);
        for (let name of Object.getOwnPropertyNames(section)) {
            let descriptor = section[name] != null && typeof section[name] === "object"
                ? section[name]
                : {};
            let room = resolveNonEmptyString(descriptor.room) || resolveNonEmptyString(entry != null ? entry.room : null);
            let family = resolveNonEmptyString(descriptor.family);
            result.push({
                sourceType: sourceType,
                pluginId: entry != null ? resolveNonEmptyString(entry.pluginId) : null,
                instanceId: entry != null ? resolveNonEmptyString(entry.instanceId) : null,
                section: sectionName,
                name: name,
                family: family,
                room: room,
                roomKey: resolveRoomKey(room),
                ownerRouted: isOwnerRoutedMessage(descriptor),
                fanOutRouted: isFanOutMessage(descriptor)
            });
        }
    }
    return result;
}

function addTransportDeclarationCounts(bucket, declaration = null) {
    if (declaration == null || typeof declaration !== "object") {
        return;
    }
    if (declaration.section === "accept") {
        bucket.transportAcceptCount++;
    } else if (declaration.section === "publish") {
        bucket.transportPublishCount++;
        if (declaration.ownerRouted === true) {
            bucket.ownerPublishCount++;
        }
        if (declaration.fanOutRouted === true) {
            bucket.fanOutPublishCount++;
        }
    } else if (declaration.section === "subscribe") {
        bucket.transportSubscribeCount++;
    }
}

function createRoomMapRow(room = null) {
    return {
        room: room != null ? room.room : null,
        roomKey: room != null ? room.roomKey : UNSCOPED_ROUTE_KEY,
        components: resolveDiagnosticSummaryNumber(room, "componentCount"),
        plugins: resolveDiagnosticSummaryNumber(room, "pluginCount"),
        deferred: resolveDiagnosticSummaryNumber(room, "deferredCount"),
        routes: resolveDiagnosticSummaryNumber(room, "routeCount"),
        ownerRoutes: countRoutesByType(room != null ? room.routes : null, "owner"),
        fanOutRoutes: countRoutesByType(room != null ? room.routes : null, "fan-out"),
        subscriptions: resolveDiagnosticSummaryNumber(room, "subscriptionRouteCount"),
        subscribers: resolveDiagnosticSummaryNumber(room, "subscriberCount"),
        broadSubscriptions: resolveDiagnosticSummaryNumber(room, "broadSubscriptionCount"),
        branchSubscriptions: countSubscriptionsByScope(room != null ? room.subscriptions : null, "branch"),
        globalSubscriptions: countSubscriptionsByScope(room != null ? room.subscriptions : null, "global"),
        acceptDeclarations: resolveDiagnosticSummaryNumber(room, "transportAcceptCount"),
        publishDeclarations: resolveDiagnosticSummaryNumber(room, "transportPublishCount"),
        ownerPublishDeclarations: resolveDiagnosticSummaryNumber(room, "ownerPublishCount"),
        fanOutPublishDeclarations: resolveDiagnosticSummaryNumber(room, "fanOutPublishCount"),
        subscribeDeclarations: resolveDiagnosticSummaryNumber(room, "transportSubscribeCount")
    };
}

function createComponentTreeRow(entry = null) {
    let row = {
        path: entry != null ? entry.path : null,
        parentPath: entry != null ? entry.parentPath : null,
        role: entry != null ? entry.role : null,
        index: entry != null ? entry.index : 0,
        component: entry != null ? entry.component : null,
        name: entry != null ? entry.name : null,
        configName: entry != null ? entry.configName : null,
        pluginId: entry != null ? entry.pluginId : null,
        instanceId: entry != null ? entry.instanceId : null,
        room: entry != null ? entry.room : null,
        visible: entry != null ? entry.visible : null
    };
    if (Array.isArray(entry != null ? entry.dnd : null) && entry.dnd.length > 0) {
        row.dnd = entry.dnd;
    }
    if (entry != null && entry.dndTemplate != null) {
        row.dndTemplate = entry.dndTemplate;
    }
    return row;
}

function joinNames(values = []) {
    return Array.isArray(values)
        ? values
            .map((value) => resolveNonEmptyString(value))
            .filter(Boolean)
            .join(",")
        : "";
}

function createDndTemplateDebugEntry(entry = null) {
    return {
        path: entry != null ? entry.path : null,
        parentPath: entry != null ? entry.parentPath : null,
        role: entry != null ? entry.role : null,
        index: entry != null ? entry.index : 0,
        component: entry != null ? entry.component : null,
        name: entry != null ? entry.name : null,
        configName: entry != null ? entry.configName : null,
        pluginId: entry != null ? entry.pluginId : null,
        instanceId: entry != null ? entry.instanceId : null,
        room: entry != null ? entry.room : null,
        visible: entry != null ? entry.visible : null,
        dnd: Array.isArray(entry != null ? entry.dnd : null) ? entry.dnd : [],
        dndTemplate: entry != null ? entry.dndTemplate || null : null
    };
}

function createDndTemplateDebugRow(entry = null) {
    let dndTemplate = entry != null ? entry.dndTemplate : null;
    let summary = dndTemplate != null && dndTemplate.summary != null
        ? dndTemplate.summary
        : {};
    let draggable = dndTemplate != null && dndTemplate.draggable != null
        ? dndTemplate.draggable
        : {};
    let dropzones = Array.isArray(dndTemplate != null ? dndTemplate.dropzones : null)
        ? dndTemplate.dropzones
        : [];
    let handles = Array.isArray(draggable.handles) ? draggable.handles : [];
    let issues = Array.isArray(dndTemplate != null ? dndTemplate.issues : null)
        ? dndTemplate.issues
        : [];

    return {
        path: entry != null ? entry.path : null,
        parentPath: entry != null ? entry.parentPath : null,
        role: entry != null ? entry.role : null,
        index: entry != null ? entry.index : 0,
        component: entry != null ? entry.component : null,
        name: entry != null ? entry.name : null,
        configName: entry != null ? entry.configName : null,
        pluginId: entry != null ? entry.pluginId : null,
        instanceId: entry != null ? entry.instanceId : null,
        room: entry != null ? entry.room : null,
        visible: entry != null ? entry.visible : null,
        ok: dndTemplate != null ? summary.ok === true : null,
        issues: resolveDiagnosticSummaryNumber(summary, "issueCount"),
        issueCodes: joinNames(issues.map((issue) => issue != null ? issue.code : null)),
        draggableProgram: draggable.programName || null,
        draggableMarkers: resolveDiagnosticSummaryNumber(draggable, "markerCount"),
        draghandles: resolveDiagnosticSummaryNumber(draggable, "handleCount"),
        draghandleNames: joinNames(handles.map((handle) => handle != null ? handle.name : null)),
        dropzones: resolveDiagnosticSummaryNumber(summary, "dropzoneMarkerCount"),
        dropzonePrograms: resolveDiagnosticSummaryNumber(summary, "dropzoneProgramCount"),
        dropzoneNames: joinNames(dropzones.map((dropzone) => dropzone != null ? dropzone.name : null)),
        capabilityCount: Array.isArray(entry != null ? entry.dnd : null) ? entry.dnd.length : 0
    };
}

function shouldIncludeDndDebugEntry(entry = null) {
    return entry != null && (entry.dndTemplate != null || Array.isArray(entry.dnd) && entry.dnd.length > 0);
}

export function createRuntimeComponentTreeDiagnostics(getRuntime = null) {
    let components = collectComponentRoomMapEntries(resolveRuntimeFrame(getRuntime));
    return {
        componentCount: components.length,
        components: components
    };
}

export function createRuntimeComponentTreeRows(getRuntime = null) {
    return createRuntimeComponentTreeDiagnostics(getRuntime)
        .components
        .map((entry) => createComponentTreeRow(entry));
}

export function createRuntimeDndTemplateDiagnostics(getRuntime = null) {
    let components = collectComponentRoomMapEntries(resolveRuntimeFrame(getRuntime));
    let dndComponents = components
        .filter((entry) => shouldIncludeDndDebugEntry(entry))
        .map((entry) => createDndTemplateDebugEntry(entry));
    let issueCount = dndComponents.reduce((count, entry) => {
        let summary = entry.dndTemplate != null ? entry.dndTemplate.summary : null;
        return count + resolveDiagnosticSummaryNumber(summary, "issueCount");
    }, 0);

    return {
        ok: issueCount === 0,
        componentCount: components.length,
        dndComponentCount: dndComponents.length,
        issueCount: issueCount,
        components: dndComponents
    };
}

export function createRuntimeDndTemplateRows(getRuntime = null) {
    return createRuntimeDndTemplateDiagnostics(getRuntime)
        .components
        .map((entry) => createDndTemplateDebugRow(entry));
}

export function createRuntimeRoomMapDiagnostics(getRuntime = null) {
    let buckets = new Map();
    let componentEntries = collectComponentRoomMapEntries(resolveRuntimeFrame(getRuntime));
    let pluginEntries = collectPluginRoomMapEntries(getRuntime);
    let deferredEntries = collectDeferredRoomMapEntries(getRuntime);
    let routeEntries = collectRouteRoomMapEntries(getRuntime);
    let transportDeclarationEntries = [];

    for (let i = 0; i < componentEntries.length; i++) {
        let entry = componentEntries[i];
        let bucket = getRoomMapBucket(buckets, entry.room);
        bucket.components.push(entry);
        bucket.componentCount++;
    }
    for (let i = 0; i < pluginEntries.length; i++) {
        let entry = pluginEntries[i];
        let bucket = getRoomMapBucket(buckets, entry.room);
        bucket.plugins.push(entry);
        bucket.pluginCount++;
        transportDeclarationEntries.push(...createTransportDeclarationEntries(entry, "plugin"));
    }
    for (let i = 0; i < deferredEntries.length; i++) {
        let entry = deferredEntries[i];
        let bucket = getRoomMapBucket(buckets, entry.room);
        bucket.deferred.push(entry);
        bucket.deferredCount++;
        transportDeclarationEntries.push(...createTransportDeclarationEntries(entry, "deferred"));
    }
    for (let i = 0; i < transportDeclarationEntries.length; i++) {
        let entry = transportDeclarationEntries[i];
        let bucket = getRoomMapBucket(buckets, entry.room);
        bucket.transportDeclarations.push(entry);
        addTransportDeclarationCounts(bucket, entry);
    }
    for (let i = 0; i < routeEntries.routes.length; i++) {
        let entry = routeEntries.routes[i];
        let bucket = getRoomMapBucket(buckets, entry.room);
        bucket.routes.push(entry);
        bucket.routeCount++;
    }
    for (let i = 0; i < routeEntries.subscriptions.length; i++) {
        let entry = routeEntries.subscriptions[i];
        let bucket = getRoomMapBucket(buckets, entry.room);
        bucket.subscriptions.push(entry);
        bucket.subscriptionRouteCount++;
        bucket.subscriberCount += entry.subscriberCount;
        if (isBroadSubscription(entry)) {
            bucket.broadSubscriptionCount++;
        }
    }

    let rooms = Array.from(buckets.values()).sort(compareRoomMapBuckets);
    let subscriptionRouteCount = routeEntries.subscriptions.length;
    let subscriberCount = routeEntries.subscriptions.reduce((count, entry) => count + entry.subscriberCount, 0);
    let broadSubscriptionCount = routeEntries.subscriptions.filter((entry) => isBroadSubscription(entry)).length;
    let transportAcceptCount = rooms.reduce((count, room) => count + room.transportAcceptCount, 0);
    let transportPublishCount = rooms.reduce((count, room) => count + room.transportPublishCount, 0);
    let transportSubscribeCount = rooms.reduce((count, room) => count + room.transportSubscribeCount, 0);
    let ownerPublishCount = rooms.reduce((count, room) => count + room.ownerPublishCount, 0);
    let fanOutPublishCount = rooms.reduce((count, room) => count + room.fanOutPublishCount, 0);

    return {
        roomCount: rooms.length,
        componentCount: componentEntries.length,
        pluginCount: pluginEntries.length,
        deferredCount: deferredEntries.length,
        routeCount: routeEntries.routes.length,
        subscriptionRouteCount: subscriptionRouteCount,
        subscriberCount: subscriberCount,
        broadSubscriptionCount: broadSubscriptionCount,
        transportDeclarationCount: transportDeclarationEntries.length,
        transportAcceptCount: transportAcceptCount,
        transportPublishCount: transportPublishCount,
        transportSubscribeCount: transportSubscribeCount,
        ownerPublishCount: ownerPublishCount,
        fanOutPublishCount: fanOutPublishCount,
        unscopedRoomKey: UNSCOPED_ROUTE_KEY,
        routeTable: routeEntries.routeTable != null
            ? {
                routeCount: resolveDiagnosticSummaryNumber(routeEntries.routeTable, "routeCount"),
                roomCount: resolveDiagnosticSummaryNumber(routeEntries.routeTable, "roomCount"),
                ownerRouteCount: resolveDiagnosticSummaryNumber(routeEntries.routeTable, "ownerRouteCount"),
                fanOutRouteCount: resolveDiagnosticSummaryNumber(routeEntries.routeTable, "fanOutRouteCount"),
                unknownRouteCount: resolveDiagnosticSummaryNumber(routeEntries.routeTable, "unknownRouteCount"),
                unscopedRouteCount: resolveDiagnosticSummaryNumber(routeEntries.routeTable, "unscopedRouteCount"),
                subscriptionRouteCount: resolveDiagnosticSummaryNumber(routeEntries.routeTable, "subscriptionRouteCount"),
                subscriptionSubscriberCount: resolveDiagnosticSummaryNumber(
                    routeEntries.routeTable,
                    "subscriptionSubscriberCount"
                ),
                globalSubscriptionRouteCount: resolveDiagnosticSummaryNumber(
                    routeEntries.routeTable,
                    "globalSubscriptionRouteCount"
                ),
                globalSubscriptionSubscriberCount: resolveDiagnosticSummaryNumber(
                    routeEntries.routeTable,
                    "globalSubscriptionSubscriberCount"
                )
            }
            : null,
        rooms: rooms
    };
}

export function createRuntimeRoomMapRows(getRuntime = null) {
    let roomMap = createRuntimeRoomMapDiagnostics(getRuntime);
    return Array.isArray(roomMap.rooms)
        ? roomMap.rooms.map((room) => createRoomMapRow(room))
        : [];
}
