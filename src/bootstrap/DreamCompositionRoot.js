import Frame from "../components/Frame";
import JsonUrlConfigProvider from "./JsonUrlConfigProvider";
import PlatformBootstrap from "./PlatformBootstrap";
import RuntimeConfig from "./RuntimeConfig";
import StaticConfigProvider from "./StaticConfigProvider";

export function createDefaultDreamArgs() {
    let args = new Map();
    args.set('env', 'dist/env/studio.json');
    args.set('eventqueue', 'dist/eventqueue.js');
    return args;
}

export function createDefaultPlatformBootstrap() {
    return new PlatformBootstrap({
        frameFactory() {
            return new Frame();
        }
    });
}

export function createBootstrapDebugApi() {
    return {
        PlatformBootstrap: PlatformBootstrap,
        JsonUrlConfigProvider: JsonUrlConfigProvider,
        RuntimeConfig: RuntimeConfig,
        StaticConfigProvider: StaticConfigProvider,
        Frame: Frame
    };
}

export function exposeBootstrapDebugApi(target = globalThis) {
    if (typeof target === 'undefined' || target == null) {
        return null;
    }
    let api = createBootstrapDebugApi();
    target.__CH_BOOTSTRAP_DEBUG__ = api;
    return api;
}

export function startDreamWithArgs(args, {
    bootstrap = null,
    debugTarget = globalThis
} = {}) {
    let runtimeBootstrap = bootstrap || createDefaultPlatformBootstrap();
    exposeBootstrapDebugApi(debugTarget);

    let provider = new JsonUrlConfigProvider({
        url: args.get('env'),
        eventQueue: args.get('eventqueue'),
        splashScreen: args.get('splashScreen')
    });

    return runtimeBootstrap.start(provider);
}

export function startDefaultDreamApp(options = {}) {
    return startDreamWithArgs(createDefaultDreamArgs(), options);
}
