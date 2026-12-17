export default class DocumentHeadAssetLoader {

    constructor(doc = document) {
        this.document = doc;
        this.owned = new Set();
    }

    append(descriptor, elementName) {
        let element = this.document.createElement(elementName);
        let entries = Object.entries(descriptor);

        for (let [qualifiedName, value] of entries) {
            if (value === 'noValue') {
                element.setAttribute(qualifiedName, '');
            } else {
                element.setAttribute(qualifiedName, value);
            }
        }

        this.document.head.append(element);
        this.owned.add(element);
        return element;
    }

    release(element) {
        if (this.owned.delete(element)) element.remove();
    }

    transfer(element, loader) {
        if (this.owned.delete(element)) loader.owned.add(element);
    }

    dispose() {
        for (const element of this.owned) this.release(element);
    }

    appendAll(descriptors, elementName) {
        let elements = [];
        let max = descriptors.length;
        for (let i = 0; i < max; i++) {
            elements.push(this.append(descriptors[i], elementName));
        }
        return elements;
    }

    remove(descriptor, elementName) {
        let element = this.find(descriptor, elementName);
        if (element != null) {
            this.owned.delete(element);
            element.remove();
        }
        return element;
    }

    removeAll(descriptors, elementName) {
        let elements = [];
        let max = descriptors.length;
        for (let i = 0; i < max; i++) {
            elements.push(this.remove(descriptors[i], elementName));
        }
        return elements;
    }

    find(descriptor, elementName) {
        let attributeName = this.resolveLookupAttribute(descriptor);
        if (attributeName == null) {
            return null;
        }

        let attributeValue = descriptor[attributeName];
        for (const element of this.owned) {
            if (element.localName === elementName && element.getAttribute(attributeName) === attributeValue) {
                return element;
            }
        }

        return null;
    }

    resolveLookupAttribute(descriptor) {
        let candidates = ['src', 'href', 'id'];
        let max = candidates.length;

        for (let i = 0; i < max; i++) {
            let qualifiedName = candidates[i];
            if (typeof descriptor[qualifiedName] === 'string' && descriptor[qualifiedName].length > 0) {
                return qualifiedName;
            }
        }

        return null;
    }
}
