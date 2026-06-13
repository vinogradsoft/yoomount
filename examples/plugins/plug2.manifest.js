export default {
    identity: {
        id: "Plug2",
        version: "0.1.0",
        title: "Plug2"
    },
    runtime: {
        visual: false,
        lazyLoad: false,
        deferredEndpointAllowed: false,
        singleton: true
    },
    transport: {
        accept: {
            acceptt: {
                family: "command",
                room: "debug.plug2"
            }
        },
        publish: {
            acceptComplitee: {
                family: "fact",
                room: "debug.plug2"
            },
            acceptProgresss: {
                family: "fact",
                room: "debug.plug2"
            }
        },
        subscribe: {
            UPDATE_COMPLETE: {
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
