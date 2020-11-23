import TopBar from "../components/TopBar";
import MenuBar from "../components/MenuBar";
import Instruments from "../components/Instruments";
import Palettes from "../components/Palettes";
import TabbedPane from "../components/TabbedPane";

export default class ComponentFactory {

    constructor() {
        this.mapFactory = new Map();
        this.mapFactory.set('TopBar', TopBar);
        this.mapFactory.set('MenuBar', MenuBar);
        this.mapFactory.set('Instruments', Instruments);
        this.mapFactory.set('Palettes', Palettes);
        this.mapFactory.set('TabbedPane', TabbedPane);
    }

    create(params) {
        let componentProto = this.mapFactory.get(params);
        return new componentProto();
    }

}