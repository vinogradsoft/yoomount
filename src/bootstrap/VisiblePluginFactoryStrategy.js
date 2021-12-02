import HiddenPluginFactoryStrategy from "./HiddenPluginFactoryStrategy";

export default class VisiblePluginFactoryStrategy extends HiddenPluginFactoryStrategy{

    isSurrogate() {
        return this.env.load === 'lazy';
    }

}