import Instruments from "../Instruments";
import MenuBar from "../MenuBar";
import Palettes from "../Palettes";
import TabbedPane from "../TabbedPane";
import InstrumentsTransportAdapter from "./InstrumentsTransportAdapter";
import MenuBarTransportAdapter from "./MenuBarTransportAdapter";
import PalettesTransportAdapter from "./PalettesTransportAdapter";
import TabbedPaneTransportAdapter from "./TabbedPaneTransportAdapter";

export function createComponentTransportParticipant(component = null) {
    if (component instanceof TabbedPane) {
        return new TabbedPaneTransportAdapter(component);
    }

    if (component instanceof MenuBar) {
        return new MenuBarTransportAdapter(component);
    }

    if (component instanceof Palettes) {
        return new PalettesTransportAdapter(component);
    }

    if (component instanceof Instruments) {
        return new InstrumentsTransportAdapter(component);
    }

    return null;
}
