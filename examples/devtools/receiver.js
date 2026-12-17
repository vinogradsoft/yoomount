// Условные данные трёх каналов. У каждого свой рисунок сигнала.
const channels = [
    ["luna", "Луна", "A–01", "#ff925a", 9],
    ["mars", "Марс", "A–02", "#9c98ff", 16],
    ["vega", "Вега", "A–03", "#71dcba", 25]
];

function signal([id, title, code, color, period]) {
    const bars = Array.from({length: 92}, (_, i) => {
        const wave = Math.cos(i * .28) * Math.sin(i / period) + Math.cos(i * 1.29) * .27;
        const height = (Math.abs(wave) * 80 + 6).toFixed(1);
        return `<rect x="${i * 5}" y="${55 - height / 2}" width="3" height="${height}" rx="1.5"/>`;
    });
    return {
        contextId: id, title, closable: false,
        content: {component: "HtmlSurface", state: {documentHtml: `
            <style>
                body{margin:0;padding:22px 24px;background:#161527;color:white;font:13px monospace}
                div{display:flex;align-items:center;justify-content:space-between;color:${color}}
                h2{margin:0;font:600 32px system-ui;color:white;letter-spacing:-.04em}
                svg{width:100%;height:122px;display:block}
                small{font:12px monospace;color:#c0c0d6}
            </style>
            <div><h2>${title}</h2>${code} / RX</div>
            <svg viewBox="0 0 460 110" preserveAspectRatio="none" fill="${color}" aria-hidden="true">${bars.join("")}</svg>
            <small>Демонстрационный сигнал</small>`}}
    };
}

export const tabs = {
    component: "TabbedPane", role: "center",
    runtime: {
        pluginId: "Channels", instanceId: "radio",
        transport: {accept: {
            TABBED_PANE_SELECT_TAB: {family: "command"},
            TABBED_PANE_MOVE_TAB: {family: "command"}
        }}
    },
    state: {activeContextId: "luna", contexts: channels.map(signal)}
};

export function connectReceiver({frame, bus}, output) {
    const room = "space.radio";
    const target = {pluginId: "Receiver", instanceId: "antenna"};
    let sequence = 0;
    const fact = {SIGNAL_RECEIVED: {family: "fact", room}};
    bus.registerPlugin({
        getName: () => target.pluginId,
        getInstanceId: () => target.instanceId,
        getType: () => "hidden",
        setSender(sender) { this.sender = sender; },
        getTransportMessageDescriptors: () => ({accept: {RECEIVE_SIGNAL: {family: "command", room}}, publish: fact}),
        getTransportHandlers() {
            return {accept: {RECEIVE_SIGNAL: ({meta}) => {
                this.sender.sendMessage(Yoomount.bus.createJobMessage("SIGNAL_RECEIVED", {
                    meta: {channel: meta.channel, number: ++sequence}
                }));
            }}};
        }
    });
    bus.registerPlugin({
        getName: () => "Screen",
        getInstanceId: () => "display",
        getType: () => "system",
        getTransportMessageDescriptors: () => ({subscribe: fact}),
        getTransportHandlers: () => ({subscribe: {SIGNAL_RECEIVED: ({meta}) => {
            const [, title] = channels.find(([id]) => id === meta.channel);
            output.textContent = `${title} · сигнал ${meta.number}`;
        }}})
    });
    const [pane] = frame.getChildComponents();
    return () => bus.getSender().sendMessage(Yoomount.bus.createJobMessage("RECEIVE_SIGNAL", {
        family: "command", room, meta: {target, channel: pane.getActiveContextId()}
    }));
}
