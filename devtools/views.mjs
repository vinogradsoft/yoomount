export const sections = ["Components", "Plugins", "Rooms", "Messages", "Timeline", "Replay", "DnD"];

const componentName = entry => (entry.path === "frame" ? "Frame" : entry.name || entry.configName || entry.component);
const address = entry => [entry.pluginId, entry.instanceId].filter(Boolean).join(" / ");
const message = record => record.raw?.body ?? record.payload;
const destination = record => {
    const meta = message(record).meta;
    return [record.room, meta?.target?.instanceId || meta?.source?.instanceId, meta?.contextId]
        .filter(Boolean)
        .join(" · ");
};

function collectElements(frame) {
    const nodes = [];
    const seen = new Set();
    function visit(component) {
        if (seen.has(component)) return;
        seen.add(component);
        nodes.push(component);
        for (const child of component.getChildComponents?.() ?? []) visit(child);
    }
    visit(frame);
    return nodes;
}

function componentElement(component) {
    // A DOM-bound plugin can supply an HTML string and receive its element later on mount.
    const html = component?.getHtml?.();
    const node = html instanceof Element ? html : (html?.get?.() ?? component?.mountedElement);
    return node instanceof Element ? node : null;
}

function components(session, dnd) {
    const elements = collectElements(session.editor.frame);
    return session.runtime.getComponentTreeRows().flatMap((row, i) => {
        const name = componentName(row);
        const element = componentElement(elements[i]);
        const label = element?.dataset.ymContextId;
        const capabilities = row.dndTemplate;
        if (dnd && !capabilities && !row.dnd?.length) return [];
        const programs = row.dnd?.map(item => item.programName).filter(Boolean) ?? [];
        const detail = dnd
            ? {path: row.path, programs: row.dnd, ...capabilities}
            : {
                  path: row.path,
                  role: row.role,
                  name,
                  visible: row.visible,
                  pluginId: row.pluginId,
                  instanceId: row.instanceId,
                  room: row.room,
                  contextId: label,
                  dnd: row.dnd
              };
        return [
            {
                key: row.path,
                title: label ? name + " · " + label : name,
                subtitle: dnd ? programs.join(", ") || row.path : address(row) || row.room,
                tag: dnd ? (capabilities?.summary.ok === false ? "issue" : "ok") : row.role || "root",
                depth: dnd ? 0 : row.path.split("/").length - 1,
                element,
                detail
            }
        ];
    });
}

function plugins(session) {
    return session.plugins.describePluginInstances().map(plugin => {
        const deferred = session.editor.bus.getDeferredPluginRuntime().getByInstanceId(plugin.instanceId);
        return {
            key: plugin.instanceId,
            title: plugin.pluginId,
            subtitle: [plugin.instanceId, plugin.room].filter(Boolean).join(" · "),
            tag: deferred?.bufferedCount
                ? "buffer " + deferred.bufferedCount
                : plugin.pluginType || plugin.runtimeState,
            detail: {...plugin, deferred: deferred ?? undefined}
        };
    });
}

function rooms(session) {
    return session.runtime.getRoomMap().rooms.map(row => ({
        key: row.roomKey,
        title: row.room || "Без комнаты",
        subtitle: `Маршрутов — ${row.routeCount} · подписчиков — ${row.subscriberCount}`,
        tag: String(row.transportDeclarationCount ?? row.transportDeclarations.length),
        detail: {
            room: row.room,
            subscribers: row.subscriberCount,
            routes: row.routes,
            declarations: row.transportDeclarations
        }
    }));
}

function events(session, records) {
    return records.map(record => ({
        key: String(record.id),
        title: record.normalizedName || message(record).name || record.channel,
        subtitle: [record.family, destination(record)].filter(Boolean).join(" · "),
        tag: record.replaying ? "replay" : record.phase,
        detail: () => ({
            phase: record.phase,
            time: new Date(record.ts).toISOString(),
            message: message(record),
            route: session.editor.bus.getMessageDiagnostics(message(record)).routeSummary
        })
    }));
}

function timeline(session) {
    const chains = new Map();
    for (const record of session.records) {
        const {messageId, correlationId, causationId} = record.causality;
        const id = correlationId || causationId || messageId || "#" + record.id;
        if (!chains.has(id)) chains.set(id, []);
        chains.get(id).push(record);
    }
    return [...chains].reverse().map(([id, records]) => {
        const start = records[0].ts;
        const steps = records.map(item => ({
            ms: item.ts - start,
            phase: item.phase,
            name: item.normalizedName,
            messageId: item.causality.messageId,
            causedBy: item.causality.causationId
        }));
        return {
            key: id,
            title: steps[0].name || id,
            subtitle: id + " · этапов " + steps.length,
            tag: steps.at(-1).ms + " ms",
            detail: {correlationId: id, steps},
            steps
        };
    });
}

export function itemsFor(section, session) {
    switch (section) {
        case "Components":
            return components(session, false);
        case "Plugins":
            return plugins(session);
        case "Rooms":
            return rooms(session);
        case "Messages":
            return events(session, [...session.records].reverse());
        case "Timeline":
            return timeline(session);
        case "Replay":
            return events(session, session.commands());
        case "DnD":
            return components(session, true);
    }
}
