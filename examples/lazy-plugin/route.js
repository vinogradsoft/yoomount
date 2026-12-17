// Обычный скрипт. Его запрашивает загрузчик Yoomount по первой команде.
window.RoutePlanner = {
    createPlugin({pluginId}) {
        const points = [];
        let length = 0;

        function addWaypoint({meta}) {
            const {x, y, id} = meta.point;
            const previous = points.at(-1);
            if (previous) length += Math.hypot(x - previous.x, y - previous.y);
            points.push({x, y, id});

            // Одна единица на схеме соответствует десяти метрам.
            this.sender.sendMessage(Yoomount.bus.createJobMessage("WAYPOINT_ADDED", {
                meta: {points: points.slice(), meters: Math.round(length * 10)}
            }));
        }

        return {
            getName() { return pluginId; },
            getType() { return "hidden"; },
            setSender(sender) { this.sender = sender; },
            getTransportHandlers() {
                return {accept: {ADD_WAYPOINT: addWaypoint}, subscribe: {}};
            }
        };
    }
};
