export default class DependencyFactory {

    create(dependencies, elementName) {
        let max = dependencies.length;
        for (let i = 0; i < max; i++) {

            let element = document.createElement(elementName);
            let dependency = dependencies[i];

            for (let qualifiedName in dependency) {
                let value = dependency[qualifiedName];
                value === 'noValue' ? element.setAttribute(qualifiedName, "")
                    : element.setAttribute(qualifiedName, value);
            }
            document.head.append(element);
        }
    }
}