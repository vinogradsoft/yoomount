import DnDCoordinator from "./DnDCoordinator";
import DnDZone from "./DnDZone";

export default class DnDProgram extends DnDCoordinator {

    getZones(component) {
        return [];
    }

    getSurfaces(component) {
        let zones = this.getZones(component);
        if (!Array.isArray(zones)) {
            return [];
        }

        return zones
            .filter((zone) => zone instanceof DnDZone)
            .map((zone) => zone.toSurface(component, this));
    }

}
