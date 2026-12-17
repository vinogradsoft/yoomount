export default {
    identity: {id: "RoutePlanner", version: "1.0.0", title: "Длина маршрута"},
    runtime: {
        visual: false,
        singleton: true,
        lazyLoad: true,
        deferredEndpointAllowed: true,
        room: "trail.route"
    },
    transport: {
        accept: {
            ADD_WAYPOINT: {
                family: "command", room: "trail.route",
                deferredPolicy: "buffer", deferredBufferLimit: 6
            }
        },
        publish: {
            WAYPOINT_ADDED: {family: "fact", room: "trail.route"}
        }
    }
};
