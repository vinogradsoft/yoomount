export default class HierarchyManager {

    buildHierarchy(childComponents, initiator) {
        for (let component of childComponents) {
            component.transform(initiator);
        }
    }

}
