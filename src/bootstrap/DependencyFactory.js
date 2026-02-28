import DocumentHeadAssetLoader from "./DocumentHeadAssetLoader";

export default class DependencyFactory {

    constructor(assetLoader = new DocumentHeadAssetLoader()) {
        this.assetLoader = assetLoader;
    }

    create(dependencies, elementName) {
        return this.assetLoader.appendAll(dependencies, elementName);
    }

    createOne(dependency, elementName) {
        return this.assetLoader.append(dependency, elementName);
    }

    remove(dependencies, elementName) {
        return this.assetLoader.removeAll(dependencies, elementName);
    }

    removeOne(dependency, elementName) {
        return this.assetLoader.remove(dependency, elementName);
    }
}
