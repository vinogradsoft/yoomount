export default class GlobalPluginResolver {

    constructor(scope = window) {
        this.scope = scope;
    }

    resolve(name) {
        if (typeof name !== 'string' || name.length === 0) {
            return null;
        }

        let parts = name.split('.');
        let target = this.scope;
        let max = parts.length;

        for (let i = 0; i < max; i++) {
            if (target == null) {
                return null;
            }
            target = target[parts[i]];
        }

        return target == null ? null : target;
    }
}
