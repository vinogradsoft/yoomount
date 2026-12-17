export default {
    identity: {
        id: "Plug",
        version: "0.1.0",
        title: "Plug"
    },
    runtime: {
        visual: false,
        lazyLoad: false,
        deferredEndpointAllowed: false,
        singleton: true
    },
    transport: {
        accept: {
            accept: {
                family: "command",
                room: "debug.plug"
            }
        },
        publish: {
            acceptComplite: {
                family: "fact",
                room: "debug.plug"
            },
            acceptProgress: {
                family: "fact",
                room: "debug.plug"
            }
        },
        subscribe: {
            REGISTER_COMPLETE: {
                family: "runtime",
                room: "platform.lifecycle"
            }
        }
    },
    capabilities: [],
    requires: {
        capabilities: [],
        optionalCapabilities: []
    },
    config: {
        schema: {},
        defaults: {}
    }
};
