import Frame from "../components/Frame";
import StaticConfigProvider from "./StaticConfigProvider";

export default class PlatformBootstrap {

    constructor({frameFactory = null} = {}) {
        this.frameFactory = typeof frameFactory === 'function'
            ? frameFactory
            : () => new Frame();
    }

    start(source) {
        let provider = this.resolveProvider(source);
        return provider.load().then((config) => {
            let frame = this.frameFactory();
            if (frame && typeof frame.setRuntimeConfig === 'function') {
                frame.setRuntimeConfig(config);
            } else {
                frame.setMaster(config);
            }
            return {
                frame: frame,
                config: config
            };
        });
    }

    resolveProvider(source) {
        if (source && typeof source.load === 'function') {
            return source;
        }
        return new StaticConfigProvider(source);
    }
}
